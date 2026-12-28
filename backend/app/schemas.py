from datetime import date, datetime
from typing import Optional, Literal
from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=4)


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class EnquiryCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=10, max_length=15)
    email: Optional[EmailStr] = None
    city: Optional[str] = None
    interested_course_id: int
    source: Literal["Phone", "Website", "Walk-in", "Referral", "Social Media"]
    lead_status: Literal["Hot", "Warm", "Cold", "Not Interested"] = "Warm"
    follow_up_date: Optional[date] = None
    remarks: Optional[str] = None
    reuse_existing_student: bool = False


class CallLogCreate(BaseModel):
    remarks: str = Field(min_length=2)
    lead_status: Literal["Hot", "Warm", "Cold", "Not Interested"]
    next_follow_up: Optional[date] = None


class CounsellingCreate(BaseModel):
    enquiry_id: int
    preferred_course_id: int
    remarks: str = Field(min_length=2)
    eligibility_status: Literal["Eligible", "Pending", "Not Eligible"] = "Eligible"


class RegistrationCreate(BaseModel):
    enquiry_id: Optional[int] = None
    student_id: Optional[int] = None
    course_id: int
    batch_id: int
    course_fee: float = Field(ge=0)
    initial_payment: float = Field(ge=0, default=0)
    payment_mode: Literal["Cash", "UPI", "Card", "Bank Transfer"] = "UPI"
    payment_remarks: Optional[str] = "Initial registration payment"


class PaymentCreate(BaseModel):
    registration_id: int
    amount_paid: float = Field(gt=0)
    payment_mode: Literal["Cash", "UPI", "Card", "Bank Transfer"]
    remarks: Optional[str] = None


class StatusUpdate(BaseModel):
    registration_id: int
    status: Literal["Active", "On Hold", "Long Absent", "Completed", "Discontinued"]


class AttendanceCreate(BaseModel):
    registration_id: int
    attendance_date: date
    status: Literal["Present", "Absent", "Late"]
    remarks: Optional[str] = None


class ProgressCreate(BaseModel):
    registration_id: int
    module_name: str = Field(min_length=2, max_length=120)
    score_pct: float = Field(ge=0, le=100)
    remarks: Optional[str] = None


class FeedbackComplaintCreate(BaseModel):
    registration_id: int
    entry_type: Literal["Feedback", "Complaint"]
    message: str = Field(min_length=2)


class FeedbackResolve(BaseModel):
    status: Literal["Open", "Resolved"]
    resolution_remarks: Optional[str] = None
