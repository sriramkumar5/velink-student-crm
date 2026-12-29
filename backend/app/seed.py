from datetime import date, timedelta
from sqlalchemy.orm import Session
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
from .auth import hash_password


def seed_database(db: Session):
    if db.query(User).count() > 0:
        return

    # 1. Role-wise test users
    users = [
        User(name="Admin User", email="admin@velink.in", password_hash=hash_password("velink123"), role="admin"),
        User(name="Priya (Telecaller)", email="telecaller@velink.in", password_hash=hash_password("velink123"), role="telecaller"),
        User(name="Karthik (Counsellor)", email="counsellor@velink.in", password_hash=hash_password("velink123"), role="counsellor"),
        User(name="Meena (Coordinator)", email="coordinator@velink.in", password_hash=hash_password("velink123"), role="coordinator"),
    ]
    db.add_all(users)
    db.flush()

    telecaller = users[1]
    counsellor = users[2]
    coordinator = users[3]

    # 2. Courses
    courses = [
        Course(code="FSD", name="Full Stack Development", default_fee=45000, duration_months=6),
        Course(code="DSAI", name="Data Science & AI", default_fee=55000, duration_months=6),
        Course(code="UIUX", name="UI/UX & Product Design", default_fee=35000, duration_months=4),
        Course(code="CLOUD", name="Cloud & DevOps Engineering", default_fee=48000, duration_months=5),
    ]
    db.add_all(courses)
    db.flush()

    # 3. Faculty
    faculty_list = [
        Faculty(name="Aravind S.", specialization="Full Stack & React/Python", phone="9876500001"),
        Faculty(name="Divya R.", specialization="Data Science & ML", phone="9876500002"),
        Faculty(name="Surya K.", specialization="UI/UX & Design Systems", phone="9876500003"),
    ]
    db.add_all(faculty_list)
    db.flush()

    # 4. Batches
    batches = [
        Batch(batch_code="FSD-MORN-01", course_id=courses[0].id, faculty_id=faculty_list[0].id, timing="9:30 AM - 12:30 PM"),
        Batch(batch_code="DSAI-EVE-02", course_id=courses[1].id, faculty_id=faculty_list[1].id, timing="6:00 PM - 8:30 PM"),
        Batch(batch_code="UIUX-WKND-01", course_id=courses[2].id, faculty_id=faculty_list[2].id, timing="Sat-Sun 10:00 AM - 1:00 PM"),
        Batch(batch_code="CLOUD-MORN-01", course_id=courses[3].id, faculty_id=faculty_list[0].id, timing="10:00 AM - 1:00 PM"),
    ]
    db.add_all(batches)
    db.flush()

    # 5. Students & Enquiries
    s1 = Student(student_code="VLK-2026-0001", full_name="Aarav Kumar", phone="9876543210", email="aarav@example.com", city="Chennai")
    s2 = Student(student_code=None, full_name="Sneha Krishnan", phone="9876543211", email="sneha@example.com", city="Madurai")
    s3 = Student(student_code=None, full_name="Vikram Raj", phone="9876543212", email="vikram@example.com", city="Coimbatore")
    s4 = Student(student_code="VLK-2026-0002", full_name="Nithya Balasubramanian", phone="9876543213", email="nithya@example.com", city="Trichy")
    db.add_all([s1, s2, s3, s4])
    db.flush()

    today = date.today()
    e1 = Enquiry(student_id=s1.id, interested_course_id=courses[0].id, source="Website", lead_status="Converted", follow_up_date=today, assigned_to_id=telecaller.id, remarks="Interested in morning batch")
    e2 = Enquiry(student_id=s2.id, interested_course_id=courses[1].id, source="Walk-in", lead_status="Hot", follow_up_date=today, assigned_to_id=telecaller.id, remarks="Walk-in enquiry, wants weekend/evening demo")
    e3 = Enquiry(student_id=s3.id, interested_course_id=courses[2].id, source="Phone", lead_status="Warm", follow_up_date=today + timedelta(days=1), assigned_to_id=telecaller.id, remarks="Asked for fee structure")
    e4 = Enquiry(student_id=s4.id, interested_course_id=courses[0].id, source="Referral", lead_status="Converted", follow_up_date=today, assigned_to_id=telecaller.id, remarks="Referred by alumni")
    db.add_all([e1, e2, e3, e4])
    db.flush()

    # 6. Call Logs
    db.add_all([
        CallLog(enquiry_id=e1.id, called_by_id=telecaller.id, remarks="Initial call completed, scheduled counselling", lead_status="Hot", next_follow_up=today),
        CallLog(enquiry_id=e2.id, called_by_id=telecaller.id, remarks="Walk-in attended, very interested in DSAI", lead_status="Hot", next_follow_up=today),
        CallLog(enquiry_id=e3.id, called_by_id=telecaller.id, remarks="Requested syllabus PDF, call back tomorrow", lead_status="Warm", next_follow_up=today + timedelta(days=1)),
    ])

    # 7. Counselling
    db.add_all([
        CounsellingRecord(enquiry_id=e1.id, counsellor_id=counsellor.id, preferred_course_id=courses[0].id, remarks="Strong Python basics, eligible for FSD-MORN-01", eligibility_status="Eligible"),
        CounsellingRecord(enquiry_id=e2.id, counsellor_id=counsellor.id, preferred_course_id=courses[1].id, remarks="Needs EMI option, eligible", eligibility_status="Eligible"),
    ])

    # 8. Registrations
    r1 = Registration(student_id=s1.id, enquiry_id=e1.id, course_id=courses[0].id, batch_id=batches[0].id, course_fee=45000, status="Active", registered_by_id=counsellor.id)
    r2 = Registration(student_id=s4.id, enquiry_id=e4.id, course_id=courses[0].id, batch_id=batches[0].id, course_fee=45000, status="Active", registered_by_id=counsellor.id)
    db.add_all([r1, r2])
    db.flush()

    # 9. Payments
    db.add_all([
        Payment(registration_id=r1.id, amount_paid=25000, payment_mode="UPI", status="Success", remarks="Admission fee", recorded_by_id=counsellor.id),
        Payment(registration_id=r1.id, amount_paid=5000, payment_mode="Cash", status="Success", remarks="Second installment", recorded_by_id=coordinator.id),
        Payment(registration_id=r2.id, amount_paid=45000, payment_mode="Bank Transfer", status="Success", remarks="Full fee paid", recorded_by_id=counsellor.id),
    ])

    # 10. Daily Attendance
    db.add_all([
        Attendance(registration_id=r1.id, attendance_date=today - timedelta(days=2), status="Present", remarks="On time", marked_by_id=coordinator.id),
        Attendance(registration_id=r1.id, attendance_date=today - timedelta(days=1), status="Present", remarks="Lab completed", marked_by_id=coordinator.id),
        Attendance(registration_id=r1.id, attendance_date=today, status="Present", remarks="Active in class", marked_by_id=coordinator.id),
        Attendance(registration_id=r2.id, attendance_date=today, status="Late", remarks="10 mins late", marked_by_id=coordinator.id),
    ])

    # 11. Academic Progress
    db.add_all([
        AcademicProgress(registration_id=r1.id, module_name="HTML, CSS & JavaScript", score_pct=90, remarks="Strong frontend fundamentals", updated_by_id=coordinator.id),
        AcademicProgress(registration_id=r1.id, module_name="React & State Management", score_pct=86, remarks="Good component architecture", updated_by_id=coordinator.id),
    ])

    # 12. Feedback & Complaints
    db.add_all([
        FeedbackComplaint(registration_id=r1.id, entry_type="Feedback", message="Lab sessions are very practical and helpful.", resolution_remarks="Shared with faculty", status="Resolved", created_by_id=coordinator.id),
        FeedbackComplaint(registration_id=r2.id, entry_type="Complaint", message="Projector brightness is low in Room 2.", resolution_remarks=None, status="Open", created_by_id=coordinator.id),
    ])

    db.commit()


def seed_default_faqs(db: Session):
    from .ai.models import KnowledgeFAQ
    if db.query(KnowledgeFAQ).count() > 0:
        return
    admin = db.query(User).filter(User.role == "admin").first()
    if not admin:
        return
    faqs = [
        KnowledgeFAQ(
            question="What courses are available at Velink?",
            answer="Velink offers Full Stack Development (6 months), Python Full Stack (5 months), Java Full Stack (6 months), Data Science & AI (6 months), UI/UX & Product Design (4 months), and Cloud & DevOps Engineering (5 months).",
            category="Courses",
            created_by_id=admin.id,
        ),
        KnowledgeFAQ(
            question="What are the course fees?",
            answer="Course fees: UI/UX & Product Design Rs.35,000, Python Full Stack Rs.42,000, Full Stack Development Rs.45,000, Java Full Stack Rs.46,000, Cloud & DevOps Rs.48,000, and Data Science & AI Rs.55,000. Installment options are available.",
            category="Fees",
            created_by_id=admin.id,
        ),
        KnowledgeFAQ(
            question="What is the admission and registration process?",
            answer="Step 1: Submit an enquiry via Phone, Website, or Walk-in. Step 2: Attend a free counselling session to pick your course and batch. Step 3: Pay the initial admission installment to receive your unique Velink Student ID (e.g., VLK-2026-0001).",
            category="Admissions",
            created_by_id=admin.id,
        ),
        KnowledgeFAQ(
            question="What are the available batch schedules and timings?",
            answer="We offer Morning Batch (9:30 AM - 12:30 PM, Mon-Fri), Evening Batch (6:00 PM - 8:30 PM, Mon-Fri), and Weekend Batch (10:00 AM - 1:00 PM, Sat-Sun).",
            category="Schedules",
            created_by_id=admin.id,
        ),
        KnowledgeFAQ(
            question="Which course do you recommend for AI or web development?",
            answer="For AI and Machine Learning careers, we recommend Data Science & AI (Rs.55,000). For rapid web and AI-app development, choose Python Full Stack (Rs.42,000) or Full Stack Development (Rs.45,000).",
            category="Recommendations",
            created_by_id=admin.id,
        ),
    ]
    db.add_all(faqs)
    db.commit()
