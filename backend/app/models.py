from datetime import datetime, date
from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Date,
    DateTime,
    ForeignKey,
    Text,
    UniqueConstraint,
    CheckConstraint,
)
from sqlalchemy.orm import relationship
from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(30), nullable=False)  # admin | telecaller | counsellor | coordinator
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class Course(Base):
    __tablename__ = "courses"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(30), unique=True, nullable=False)
    name = Column(String(150), unique=True, nullable=False)
    default_fee = Column(Float, nullable=False)
    duration_months = Column(Integer, nullable=False, default=6)

    batches = relationship("Batch", back_populates="course")


class Faculty(Base):
    __tablename__ = "faculty"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    specialization = Column(String(150), nullable=False)
    phone = Column(String(20), nullable=False)

    batches = relationship("Batch", back_populates="faculty")


class Batch(Base):
    __tablename__ = "batches"

    id = Column(Integer, primary_key=True, index=True)
    batch_code = Column(String(50), unique=True, nullable=False)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    faculty_id = Column(Integer, ForeignKey("faculty.id"), nullable=False)
    timing = Column(String(80), nullable=False)

    course = relationship("Course", back_populates="batches")
    faculty = relationship("Faculty", back_populates="batches")


class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    student_code = Column(String(30), unique=True, nullable=True, index=True)
    full_name = Column(String(120), nullable=False)
    phone = Column(String(20), unique=True, nullable=False, index=True)
    email = Column(String(150), nullable=True)
    city = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    enquiries = relationship("Enquiry", back_populates="student", cascade="all, delete-orphan")
    registrations = relationship("Registration", back_populates="student", cascade="all, delete-orphan")


class Enquiry(Base):
    __tablename__ = "enquiries"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False, index=True)
    interested_course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    source = Column(String(50), nullable=False)  # Phone | Website | Walk-in | Referral | Social Media
    lead_status = Column(String(30), nullable=False, default="Warm")  # Hot | Warm | Cold | Not Interested | Converted
    follow_up_date = Column(Date, nullable=True)
    assigned_to_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    remarks = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    student = relationship("Student", back_populates="enquiries")
    course = relationship("Course")
    assigned_to = relationship("User")
    call_logs = relationship("CallLog", back_populates="enquiry", cascade="all, delete-orphan")
    counselling_records = relationship("CounsellingRecord", back_populates="enquiry", cascade="all, delete-orphan")


class CallLog(Base):
    __tablename__ = "call_logs"

    id = Column(Integer, primary_key=True, index=True)
    enquiry_id = Column(Integer, ForeignKey("enquiries.id"), nullable=False, index=True)
    called_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    remarks = Column(Text, nullable=False)
    lead_status = Column(String(30), nullable=False)
    next_follow_up = Column(Date, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    enquiry = relationship("Enquiry", back_populates="call_logs")
    called_by = relationship("User")


class CounsellingRecord(Base):
    __tablename__ = "counselling_records"

    id = Column(Integer, primary_key=True, index=True)
    enquiry_id = Column(Integer, ForeignKey("enquiries.id"), nullable=False, index=True)
    counsellor_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    preferred_course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    remarks = Column(Text, nullable=False)
    eligibility_status = Column(String(30), nullable=False, default="Eligible")  # Eligible | Pending | Not Eligible
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    enquiry = relationship("Enquiry", back_populates="counselling_records")
    counsellor = relationship("User")
    preferred_course = relationship("Course")


class Registration(Base):
    __tablename__ = "registrations"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False, index=True)
    enquiry_id = Column(Integer, ForeignKey("enquiries.id"), nullable=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    batch_id = Column(Integer, ForeignKey("batches.id"), nullable=False)
    course_fee = Column(Float, nullable=False)
    status = Column(String(30), nullable=False, default="Active")  # Active | On Hold | Long Absent | Completed | Discontinued
    registered_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    registered_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("course_fee >= 0", name="ck_registration_fee_non_negative"),
    )

    student = relationship("Student", back_populates="registrations")
    course = relationship("Course")
    batch = relationship("Batch")
    payments = relationship("Payment", back_populates="registration", cascade="all, delete-orphan")
    attendance_records = relationship("Attendance", back_populates="registration", cascade="all, delete-orphan")
    academic_records = relationship("AcademicProgress", back_populates="registration", cascade="all, delete-orphan")
    feedback_complaints = relationship("FeedbackComplaint", back_populates="registration", cascade="all, delete-orphan")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    registration_id = Column(Integer, ForeignKey("registrations.id"), nullable=False, index=True)
    amount_paid = Column(Float, nullable=False)
    payment_mode = Column(String(30), nullable=False)  # Cash | UPI | Card | Bank Transfer
    status = Column(String(20), nullable=False, default="Success")  # Success | Failed | Refunded
    remarks = Column(Text, nullable=True)
    recorded_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    paid_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("amount_paid > 0", name="ck_payment_amount_positive"),
    )

    registration = relationship("Registration", back_populates="payments")


class Attendance(Base):
    __tablename__ = "attendance"

    id = Column(Integer, primary_key=True, index=True)
    registration_id = Column(Integer, ForeignKey("registrations.id"), nullable=False, index=True)
    attendance_date = Column(Date, nullable=False, default=date.today)
    status = Column(String(20), nullable=False)  # Present | Absent | Late
    remarks = Column(Text, nullable=True)
    marked_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    __table_args__ = (
        UniqueConstraint("registration_id", "attendance_date", name="uq_attendance_reg_date"),
    )

    registration = relationship("Registration", back_populates="attendance_records")


class AcademicProgress(Base):
    __tablename__ = "academic_progress"

    id = Column(Integer, primary_key=True, index=True)
    registration_id = Column(Integer, ForeignKey("registrations.id"), nullable=False, index=True)
    module_name = Column(String(120), nullable=False)
    score_pct = Column(Float, nullable=False)
    remarks = Column(Text, nullable=True)
    updated_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    registration = relationship("Registration", back_populates="academic_records")


class FeedbackComplaint(Base):
    __tablename__ = "feedback_complaints"

    id = Column(Integer, primary_key=True, index=True)
    registration_id = Column(Integer, ForeignKey("registrations.id"), nullable=False, index=True)
    entry_type = Column(String(20), nullable=False)  # Feedback | Complaint
    message = Column(Text, nullable=False)
    resolution_remarks = Column(Text, nullable=True)
    status = Column(String(20), nullable=False, default="Open")  # Open | Resolved
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    registration = relationship("Registration", back_populates="feedback_complaints")
