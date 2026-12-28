from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from .database import get_db
from .models import User, Course, Batch, Faculty, Enquiry, Registration, Payment, Attendance, AcademicProgress
from .auth import require_roles, hash_password

router = APIRouter(prefix="/api/admin", tags=["Admin Management & AI Insights"])


class UserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=4)
    role: str = Field(pattern="^(admin|telecaller|counsellor|coordinator)$")


class CourseCreate(BaseModel):
    code: str = Field(min_length=2, max_length=30)
    name: str = Field(min_length=2, max_length=150)
    default_fee: float = Field(ge=0)
    duration_months: int = Field(ge=1, le=36)


class FacultyCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    specialization: str = Field(min_length=2, max_length=150)
    phone: str = Field(min_length=10, max_length=15)


class BatchFacultyUpdate(BaseModel):
    faculty_id: int


class AnalyticsQuery(BaseModel):
    question: str = Field(min_length=2, max_length=500)


class CallSummaryRequest(BaseModel):
    remarks: str = Field(min_length=2)
    student_name: Optional[str] = "Student"
    course_name: Optional[str] = "Course"


class FollowupDraftRequest(BaseModel):
    student_name: str
    course_name: str
    channel: str = "WhatsApp"  # WhatsApp | Email
    context: str = "enquiry"  # enquiry | fee_reminder
    pending_balance: Optional[float] = 0


@router.get("/overview")
def admin_overview(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    total_enquiries = db.query(func.count(Enquiry.id)).scalar() or 0
    total_registrations = db.query(func.count(Registration.id)).scalar() or 0
    total_revenue = db.query(func.coalesce(func.sum(Payment.amount_paid), 0)).filter(Payment.status == "Success").scalar() or 0
    total_fees = db.query(func.coalesce(func.sum(Registration.course_fee), 0)).scalar() or 0
    pending_fees = max(0.0, float(total_fees) - float(total_revenue))

    courses = db.query(Course).all()
    course_breakdown = []
    for c in courses:
        regs = (
            db.query(Registration)
            .options(joinedload(Registration.student), joinedload(Registration.batch))
            .filter(Registration.course_id == c.id)
            .all()
        )
        course_breakdown.append({
            "course": c.name,
            "registrations": len(regs),
            "students": [
                {
                    "student_code": r.student.student_code,
                    "student_name": r.student.full_name,
                    "batch_code": r.batch.batch_code,
                    "status": r.status,
                }
                for r in regs
            ],
        })

    return {
        "kpis": {
            "total_enquiries": total_enquiries,
            "total_registrations": total_registrations,
            "total_revenue": float(total_revenue),
            "pending_fees": pending_fees,
            "conversion_rate": round((total_registrations / total_enquiries) * 100, 1) if total_enquiries else 0.0,
        },
        "course_breakdown": course_breakdown,
    }


@router.get("/users")
def list_users(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return {
        "users": [
            {"id": u.id, "name": u.name, "email": u.email, "role": u.role, "created_at": u.created_at.isoformat()}
            for u in users
        ]
    }


@router.post("/users", status_code=201)
def create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(status_code=409, detail="Email already exists")
    u = User(
        name=payload.name.strip(),
        email=payload.email.strip().lower(),
        password_hash=hash_password(payload.password),
        role=payload.role,
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return {"id": u.id, "name": u.name, "email": u.email, "role": u.role}


@router.get("/courses")
def list_courses(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    courses = db.query(Course).all()
    batches = db.query(Batch).options(joinedload(Batch.faculty)).all()
    return {
        "courses": [
            {"id": c.id, "code": c.code, "name": c.name, "default_fee": c.default_fee, "duration_months": c.duration_months}
            for c in courses
        ],
        "batches": [
            {"id": b.id, "batch_code": b.batch_code, "course_id": b.course_id, "faculty_id": b.faculty_id, "faculty_name": b.faculty.name, "timing": b.timing}
            for b in batches
        ],
    }


@router.get("/faculty")
def list_faculty(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    facs = db.query(Faculty).order_by(Faculty.id.asc()).all()
    return {
        "faculty": [
            {"id": f.id, "name": f.name, "specialization": f.specialization, "phone": f.phone}
            for f in facs
        ]
    }


@router.post("/faculty", status_code=201)
def create_faculty(
    payload: FacultyCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    f = Faculty(name=payload.name.strip(), specialization=payload.specialization.strip(), phone=payload.phone.strip())
    db.add(f)
    db.commit()
    db.refresh(f)
    return {"id": f.id, "name": f.name, "specialization": f.specialization, "phone": f.phone}


@router.put("/batches/{batch_id}/faculty")
def reassign_batch_faculty(
    batch_id: int,
    payload: BatchFacultyUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    batch = db.query(Batch).filter(Batch.id == batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")
    fac = db.query(Faculty).filter(Faculty.id == payload.faculty_id).first()
    if not fac:
        raise HTTPException(status_code=404, detail="Faculty not found")
    batch.faculty_id = fac.id
    db.commit()
    return {"message": f"Batch {batch.batch_code} reassigned to {fac.name}"}


@router.delete("/faculty/{faculty_id}")
def delete_faculty(
    faculty_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    fac = db.query(Faculty).filter(Faculty.id == faculty_id).first()
    if not fac:
        raise HTTPException(status_code=404, detail="Faculty not found")
    assigned = db.query(Batch).filter(Batch.faculty_id == faculty_id).first()
    if assigned:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot delete {fac.name}: assigned to batch {assigned.batch_code}. Reassign the batch first.",
        )
    db.delete(fac)
    db.commit()
    return {"message": f"Faculty {fac.name} removed"}


@router.post("/courses", status_code=201)
def create_course(
    payload: CourseCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    if db.query(Course).filter((Course.code == payload.code.upper()) | (Course.name == payload.name)).first():
        raise HTTPException(status_code=409, detail="Course code or name already exists")
    c = Course(
        code=payload.code.strip().upper(),
        name=payload.name.strip(),
        default_fee=payload.default_fee,
        duration_months=payload.duration_months,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return {"id": c.id, "code": c.code, "name": c.name, "default_fee": c.default_fee}


# -------------------- 5 AI CRM Endpoints --------------------
@router.post("/ai/analytics")
def ai_business_analytics(
    payload: AnalyticsQuery,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
):
    q = payload.question.lower()
    total_enq = db.query(func.count(Enquiry.id)).scalar() or 0
    total_reg = db.query(func.count(Registration.id)).scalar() or 0
    rev = db.query(func.coalesce(func.sum(Payment.amount_paid), 0)).filter(Payment.status == "Success").scalar() or 0
    fees = db.query(func.coalesce(func.sum(Registration.course_fee), 0)).scalar() or 0
    pending = max(0.0, float(fees) - float(rev))

    if "convert" in q or "registration" in q or "admission" in q:
        rate = round((total_reg / total_enq) * 100, 1) if total_enq else 0.0
        answer = f"{total_reg} out of {total_enq} enquiries have been converted into registrations ({rate}% conversion rate)."
    elif "revenue" in q or "fee" in q or "pending" in q or "payment" in q:
        answer = f"Total collected revenue is ₹{float(rev):,.0f}. Pending fee balance across all active registrations is ₹{pending:,.0f}."
    else:
        answer = f"CRM Snapshot: {total_enq} Enquiries, {total_reg} Registrations, ₹{float(rev):,.0f} Revenue collected, ₹{pending:,.0f} Pending fees."
    return {"question": payload.question, "answer": answer}


@router.post("/ai/call-summary")
def ai_call_summary(payload: CallSummaryRequest):
    text = payload.remarks.strip()
    bullets = [
        f"Student: {payload.student_name} ({payload.course_name})",
        f"Key discussion: {text[:120]}",
        "Recommended next step: Share course brochure & confirm counselling slot.",
    ]
    return {"summary": bullets}


@router.post("/ai/followup-draft")
def ai_followup_draft(payload: FollowupDraftRequest):
    if payload.context == "fee_reminder":
        msg = (
            f"Hi {payload.student_name}, this is a gentle reminder from Velink regarding your "
            f"{payload.course_name} pending fee balance of ₹{payload.pending_balance:,.0f}. "
            f"Please let us know if you need any assistance."
        )
    else:
        msg = (
            f"Hi {payload.student_name}, thank you for your interest in {payload.course_name} at Velink! "
            f"Our next batch starts soon. Reply here to book your free counselling session."
        )
    if payload.channel == "Email":
        msg = f"Subject: Velink {payload.course_name} Update\n\n{msg}\n\nWarm regards,\nVelink Admissions Team"
    return {"channel": payload.channel, "draft": msg}
