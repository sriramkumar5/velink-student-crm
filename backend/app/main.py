from datetime import date, datetime
from typing import Optional
from fastapi import FastAPI, Depends, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from .database import Base, engine, get_db, SessionLocal
from .models import (
    User,
    Course,
    Faculty,
    Batch,
    Student,
    Enquiry,
    CallLog,
    CounsellingRecord,
    Registration,
    Payment,
    Attendance,
    AcademicProgress,
    FeedbackComplaint,
)
from .schemas import (
    LoginRequest,
    TokenResponse,
    EnquiryCreate,
    CallLogCreate,
    CounsellingCreate,
    RegistrationCreate,
    PaymentCreate,
    StatusUpdate,
    AttendanceCreate,
    ProgressCreate,
    FeedbackComplaintCreate,
    FeedbackResolve,
)
from .auth import verify_password, create_access_token, get_current_user, require_roles
from .seed import seed_database, seed_default_faqs
from .ai import models as ai_models  # noqa: F401 - register AI tables on Base
from .ai.routes import router as ai_router
from .admin_routes import router as admin_router

app = FastAPI(
    title="Velink Student CRM API",
    description="Database-driven Student Journey CRM: Telecaller → Counsellor → Registration → Centre Coordinator",
    version="1.0.0",
)

app.include_router(ai_router)
app.include_router(admin_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://velink-student-crm-frontend.vercel.app",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        seed_default_faqs(db)
        from .ai.models import KnowledgeFAQ
        from .ai.vector_store import _collection, upsert_chunks
        from .ai.rag_service import generate_embeddings
        if _collection.count() == 0:
            faqs = db.query(KnowledgeFAQ).all()
            if faqs:
                texts = [f"FAQ Question: {f.question}\nAnswer: {f.answer}" for f in faqs]
                try:
                    embs = await generate_embeddings(texts)
                    upsert_chunks(
                        ids=[f"faq_{f.id}_0" for f in faqs],
                        embeddings=embs,
                        documents=texts,
                        metadatas=[{"source_key": f"faq_{f.id}", "document_name": f"FAQ: {f.category}", "category": f.category, "page": 1} for f in faqs],
                    )
                except Exception:
                    pass
    finally:
        db.close()


# -------------------- Helpers --------------------
def generate_next_student_code(db: Session) -> str:
    year = datetime.utcnow().year
    prefix = f"VLK-{year}-"
    existing = (
        db.query(Student.student_code)
        .filter(Student.student_code.like(f"{prefix}%"))
        .order_by(Student.student_code.desc())
        .first()
    )
    if not existing or not existing[0]:
        return f"{prefix}0001"
    last_num = int(existing[0].split("-")[-1])
    return f"{prefix}{last_num + 1:04d}"


def serialize_registration(reg: Registration) -> dict:
    paid = sum(p.amount_paid for p in reg.payments if p.status == "Success")
    pending = max(0.0, reg.course_fee - paid)
    total_att = len(reg.attendance_records)
    present_att = sum(1 for a in reg.attendance_records if a.status in ("Present", "Late"))
    att_pct = round((present_att / total_att) * 100, 1) if total_att > 0 else 0.0
    avg_score = (
        round(sum(r.score_pct for r in reg.academic_records) / len(reg.academic_records), 1)
        if reg.academic_records
        else 100.0
    )
    if (total_att > 0 and att_pct < 65) or avg_score < 50 or reg.status in ("Long Absent", "On Hold"):
        risk_level = "High Risk"
    elif (total_att > 0 and att_pct < 80) or avg_score < 70:
        risk_level = "Medium Risk"
    else:
        risk_level = "Low Risk"

    return {
        "id": reg.id,
        "student_id": reg.student_id,
        "student_code": reg.student.student_code,
        "student_name": reg.student.full_name,
        "phone": reg.student.phone,
        "email": reg.student.email,
        "city": reg.student.city,
        "course_id": reg.course_id,
        "course_name": reg.course.name,
        "batch_id": reg.batch_id,
        "batch_code": reg.batch.batch_code,
        "batch_timing": reg.batch.timing,
        "faculty_name": reg.batch.faculty.name,
        "course_fee": reg.course_fee,
        "amount_paid": paid,
        "pending_balance": pending,
        "status": reg.status,
        "registered_at": reg.registered_at.isoformat(),
        "attendance_pct": att_pct,
        "risk_level": risk_level,
        "attendance_records": [
            {
                "id": a.id,
                "attendance_date": a.attendance_date.isoformat(),
                "status": a.status,
                "remarks": a.remarks,
            }
            for a in sorted(reg.attendance_records, key=lambda x: x.attendance_date, reverse=True)
        ],
        "payments": [
            {
                "id": p.id,
                "amount_paid": p.amount_paid,
                "payment_mode": p.payment_mode,
                "status": p.status,
                "remarks": p.remarks,
                "paid_at": p.paid_at.isoformat(),
            }
            for p in sorted(reg.payments, key=lambda x: x.paid_at, reverse=True)
        ],
        "academic_records": [
            {
                "id": r.id,
                "module_name": r.module_name,
                "score_pct": r.score_pct,
                "remarks": r.remarks,
                "updated_at": r.updated_at.isoformat(),
            }
            for r in sorted(reg.academic_records, key=lambda x: x.updated_at, reverse=True)
        ],
        "feedback_complaints": [
            {
                "id": f.id,
                "entry_type": f.entry_type,
                "message": f.message,
                "resolution_remarks": f.resolution_remarks,
                "status": f.status,
                "created_at": f.created_at.isoformat(),
            }
            for f in sorted(reg.feedback_complaints, key=lambda x: x.created_at, reverse=True)
        ],
    }


# -------------------- Auth & Reference --------------------
@app.post("/api/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": user}


@app.get("/api/auth/me")
def me(current_user: User = Depends(get_current_user)):
    return {"id": current_user.id, "name": current_user.name, "email": current_user.email, "role": current_user.role}


@app.get("/api/meta/catalog")
def get_catalog(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    courses = db.query(Course).all()
    batches = db.query(Batch).options(joinedload(Batch.faculty)).all()
    return {
        "courses": [
            {"id": c.id, "code": c.code, "name": c.name, "default_fee": c.default_fee, "duration_months": c.duration_months}
            for c in courses
        ],
        "batches": [
            {
                "id": b.id,
                "batch_code": b.batch_code,
                "course_id": b.course_id,
                "faculty_name": b.faculty.name,
                "timing": b.timing,
            }
            for b in batches
        ],
    }


# -------------------- 1. Telecaller Module --------------------
@app.get("/api/telecaller/dashboard")
def telecaller_dashboard(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None),
    pending_only: bool = Query(default=False),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["telecaller", "counsellor"])),
):
    q = (
        db.query(Enquiry)
        .options(joinedload(Enquiry.student), joinedload(Enquiry.course), joinedload(Enquiry.call_logs))
        .order_by(Enquiry.created_at.desc())
    )
    enquiries = q.all()

    total_leads = len(enquiries)
    total_calls = db.query(func.count(CallLog.id)).scalar() or 0
    walk_ins = sum(1 for e in enquiries if e.source == "Walk-in")
    conversions = sum(1 for e in enquiries if e.lead_status == "Converted")

    filtered = []
    today = date.today()
    for e in enquiries:
        if status_filter and status_filter != "All" and e.lead_status != status_filter:
            continue
        if pending_only and (not e.follow_up_date or e.follow_up_date > today or e.lead_status in ("Converted", "Not Interested")):
            continue
        if search:
            s = search.lower()
            if s not in e.student.full_name.lower() and s not in e.student.phone.lower():
                continue
        filtered.append(
            {
                "id": e.id,
                "student_id": e.student_id,
                "student_code": e.student.student_code,
                "full_name": e.student.full_name,
                "phone": e.student.phone,
                "email": e.student.email,
                "city": e.student.city,
                "interested_course_id": e.interested_course_id,
                "course_name": e.course.name,
                "source": e.source,
                "lead_status": e.lead_status,
                "lead_score": min(98, (85 if e.lead_status == "Hot" else 60 if e.lead_status == "Warm" else 30 if e.lead_status == "Cold" else 10) + (5 if e.source == "Walk-in" else 0) + min(8, len(e.call_logs) * 3)),
                "follow_up_date": e.follow_up_date.isoformat() if e.follow_up_date else None,
                "remarks": e.remarks,
                "created_at": e.created_at.isoformat(),
                "call_logs": [
                    {
                        "id": c.id,
                        "remarks": c.remarks,
                        "lead_status": c.lead_status,
                        "next_follow_up": c.next_follow_up.isoformat() if c.next_follow_up else None,
                        "created_at": c.created_at.isoformat(),
                    }
                    for c in sorted(e.call_logs, key=lambda x: x.created_at, reverse=True)
                ],
            }
        )

    return {
        "counts": {
            "total_leads": total_leads,
            "total_calls": total_calls,
            "walk_ins": walk_ins,
            "conversions": conversions,
        },
        "enquiries": filtered,
    }


@app.post("/api/enquiries", status_code=201)
def create_enquiry(
    payload: EnquiryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["telecaller", "counsellor"])),
):
    existing_student = db.query(Student).filter(Student.phone == payload.phone.strip()).first()
    if existing_student and not payload.reuse_existing_student:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "DUPLICATE_PHONE",
                "message": f"Student with phone {payload.phone} already exists.",
                "existing_student": {
                    "id": existing_student.id,
                    "student_code": existing_student.student_code,
                    "full_name": existing_student.full_name,
                    "phone": existing_student.phone,
                    "email": existing_student.email,
                },
            },
        )

    if existing_student:
        student = existing_student
    else:
        student = Student(
            full_name=payload.full_name.strip(),
            phone=payload.phone.strip(),
            email=payload.email,
            city=payload.city,
        )
        db.add(student)
        db.flush()

    enquiry = Enquiry(
        student_id=student.id,
        interested_course_id=payload.interested_course_id,
        source=payload.source,
        lead_status=payload.lead_status,
        follow_up_date=payload.follow_up_date,
        assigned_to_id=current_user.id,
        remarks=payload.remarks,
    )
    db.add(enquiry)
    db.commit()
    db.refresh(enquiry)
    return {"id": enquiry.id, "student_id": student.id, "message": "Enquiry created successfully"}


@app.post("/api/enquiries/{enquiry_id}/calls", status_code=201)
def log_call(
    enquiry_id: int,
    payload: CallLogCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["telecaller"])),
):
    enquiry = db.query(Enquiry).filter(Enquiry.id == enquiry_id).first()
    if not enquiry:
        raise HTTPException(status_code=404, detail="Enquiry not found")

    call = CallLog(
        enquiry_id=enquiry_id,
        called_by_id=current_user.id,
        remarks=payload.remarks,
        lead_status=payload.lead_status,
        next_follow_up=payload.next_follow_up,
    )
    enquiry.lead_status = payload.lead_status
    if payload.next_follow_up:
        enquiry.follow_up_date = payload.next_follow_up

    db.add(call)
    db.commit()
    return {"message": "Call logged successfully"}


# -------------------- 2. Counsellor Module --------------------
@app.get("/api/counsellor/leads")
def counsellor_leads(
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["counsellor"])),
):
    enquiries = (
        db.query(Enquiry)
        .options(
            joinedload(Enquiry.student),
            joinedload(Enquiry.course),
            joinedload(Enquiry.counselling_records).joinedload(CounsellingRecord.preferred_course),
        )
        .order_by(Enquiry.created_at.desc())
        .all()
    )
    result = []
    for e in enquiries:
        if search:
            s = search.lower()
            if s not in e.student.full_name.lower() and s not in e.student.phone.lower():
                continue
        latest_c = sorted(e.counselling_records, key=lambda x: x.created_at, reverse=True)
        result.append(
            {
                "id": e.id,
                "student_id": e.student_id,
                "student_code": e.student.student_code,
                "full_name": e.student.full_name,
                "phone": e.student.phone,
                "email": e.student.email,
                "source": e.source,
                "lead_status": e.lead_status,
                "interested_course_id": e.interested_course_id,
                "course_name": e.course.name,
                "default_fee": e.course.default_fee,
                "counselling_records": [
                    {
                        "id": c.id,
                        "preferred_course": c.preferred_course.name,
                        "preferred_course_id": c.preferred_course_id,
                        "remarks": c.remarks,
                        "eligibility_status": c.eligibility_status,
                        "created_at": c.created_at.isoformat(),
                    }
                    for c in latest_c
                ],
            }
        )
    return {"leads": result}


@app.post("/api/counsellor/counselling", status_code=201)
def add_counselling(
    payload: CounsellingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["counsellor"])),
):
    enquiry = db.query(Enquiry).filter(Enquiry.id == payload.enquiry_id).first()
    if not enquiry:
        raise HTTPException(status_code=404, detail="Enquiry not found")

    rec = CounsellingRecord(
        enquiry_id=payload.enquiry_id,
        counsellor_id=current_user.id,
        preferred_course_id=payload.preferred_course_id,
        remarks=payload.remarks,
        eligibility_status=payload.eligibility_status,
    )
    db.add(rec)
    db.commit()
    return {"message": "Counselling remarks saved"}


@app.post("/api/counsellor/register", status_code=201)
def convert_to_registration(
    payload: RegistrationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["counsellor"])),
):
    try:
        student = None
        enquiry = None
        if payload.enquiry_id:
            enquiry = db.query(Enquiry).filter(Enquiry.id == payload.enquiry_id).first()
            if not enquiry:
                raise HTTPException(status_code=404, detail="Enquiry not found")
            student = db.query(Student).filter(Student.id == enquiry.student_id).first()
        elif payload.student_id:
            student = db.query(Student).filter(Student.id == payload.student_id).first()

        if not student:
            raise HTTPException(status_code=404, detail="Student not found")

        # Prevent duplicate active registration for the same course
        dup_reg = (
            db.query(Registration)
            .filter(
                Registration.student_id == student.id,
                Registration.course_id == payload.course_id,
                Registration.status.in_(["Active", "On Hold", "Long Absent"]),
            )
            .first()
        )
        if dup_reg:
            raise HTTPException(status_code=409, detail="Student already has an active registration for this course.")

        # Generate unique common Student ID once
        if not student.student_code:
            student.student_code = generate_next_student_code(db)

        reg = Registration(
            student_id=student.id,
            enquiry_id=enquiry.id if enquiry else None,
            course_id=payload.course_id,
            batch_id=payload.batch_id,
            course_fee=payload.course_fee,
            status="Active",
            registered_by_id=current_user.id,
        )
        db.add(reg)
        db.flush()

        if payload.initial_payment > 0:
            if payload.initial_payment > payload.course_fee:
                raise HTTPException(status_code=400, detail="Initial payment cannot exceed course fee")
            pay = Payment(
                registration_id=reg.id,
                amount_paid=payload.initial_payment,
                payment_mode=payload.payment_mode,
                status="Success",
                remarks=payload.payment_remarks or "Initial registration payment",
                recorded_by_id=current_user.id,
            )
            db.add(pay)

        if enquiry:
            enquiry.lead_status = "Converted"

        db.commit()
        return {
            "message": "Student registered successfully",
            "student_code": student.student_code,
            "registration_id": reg.id,
        }
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(exc))


# -------------------- 3. Centre Coordinator Module --------------------
@app.get("/api/coordinator/students")
def coordinator_students(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["coordinator", "counsellor"])),
):
    regs = (
        db.query(Registration)
        .options(
            joinedload(Registration.student),
            joinedload(Registration.course),
            joinedload(Registration.batch).joinedload(Batch.faculty),
            joinedload(Registration.payments),
            joinedload(Registration.attendance_records),
            joinedload(Registration.academic_records),
            joinedload(Registration.feedback_complaints),
        )
        .order_by(Registration.registered_at.desc())
        .all()
    )

    out = []
    for r in regs:
        if status_filter and status_filter != "All" and r.status != status_filter:
            continue
        if search:
            s = search.lower()
            if (
                s not in (r.student.student_code or "").lower()
                and s not in r.student.full_name.lower()
                and s not in r.student.phone.lower()
            ):
                continue
        out.append(serialize_registration(r))
    return {"students": out}


@app.post("/api/coordinator/payments", status_code=201)
def record_payment(
    payload: PaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["coordinator", "counsellor"])),
):
    reg = db.query(Registration).options(joinedload(Registration.payments)).filter(Registration.id == payload.registration_id).first()
    if not reg:
        raise HTTPException(status_code=404, detail="Registration not found")

    paid = sum(p.amount_paid for p in reg.payments if p.status == "Success")
    pending = reg.course_fee - paid
    if payload.amount_paid > pending:
        raise HTTPException(status_code=400, detail=f"Payment exceeds pending balance (₹{pending:.2f})")

    pay = Payment(
        registration_id=reg.id,
        amount_paid=payload.amount_paid,
        payment_mode=payload.payment_mode,
        status="Success",
        remarks=payload.remarks,
        recorded_by_id=current_user.id,
    )
    db.add(pay)
    db.commit()
    return {"message": "Payment recorded successfully"}


@app.put("/api/coordinator/status")
def update_student_status(
    payload: StatusUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["coordinator"])),
):
    reg = db.query(Registration).filter(Registration.id == payload.registration_id).first()
    if not reg:
        raise HTTPException(status_code=404, detail="Registration not found")
    reg.status = payload.status
    db.commit()
    return {"message": f"Status updated to {payload.status}"}


@app.post("/api/coordinator/attendance", status_code=201)
def mark_attendance(
    payload: AttendanceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["coordinator"])),
):
    existing = (
        db.query(Attendance)
        .filter(Attendance.registration_id == payload.registration_id, Attendance.attendance_date == payload.attendance_date)
        .first()
    )
    if existing:
        existing.status = payload.status
        existing.remarks = payload.remarks
        existing.marked_by_id = current_user.id
    else:
        db.add(
            Attendance(
                registration_id=payload.registration_id,
                attendance_date=payload.attendance_date,
                status=payload.status,
                remarks=payload.remarks,
                marked_by_id=current_user.id,
            )
        )
    db.commit()
    return {"message": "Attendance saved"}


@app.post("/api/coordinator/progress", status_code=201)
def add_progress(
    payload: ProgressCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["coordinator"])),
):
    rec = AcademicProgress(
        registration_id=payload.registration_id,
        module_name=payload.module_name,
        score_pct=payload.score_pct,
        remarks=payload.remarks,
        updated_by_id=current_user.id,
    )
    db.add(rec)
    db.commit()
    return {"message": "Academic progress recorded"}


@app.post("/api/coordinator/complaints", status_code=201)
def add_feedback_complaint(
    payload: FeedbackComplaintCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["coordinator"])),
):
    item = FeedbackComplaint(
        registration_id=payload.registration_id,
        entry_type=payload.entry_type,
        message=payload.message,
        status="Open",
        created_by_id=current_user.id,
    )
    db.add(item)
    db.commit()
    return {"message": f"{payload.entry_type} logged"}


@app.put("/api/coordinator/complaints/{item_id}")
def resolve_feedback_complaint(
    item_id: int,
    payload: FeedbackResolve,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["coordinator"])),
):
    item = db.query(FeedbackComplaint).filter(FeedbackComplaint.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Record not found")
    item.status = payload.status
    item.resolution_remarks = payload.resolution_remarks
    db.commit()
    return {"message": "Updated successfully"}
