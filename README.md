# Velink Student CRM

A full-stack, database-driven Student Lifecycle CRM built for the **Velink Developer Technical Round**.

**Workflow:** `Telecaller → Counsellor → Registration → Centre Coordinator`

---

## Tech Stack
- **Frontend:** React 18 + Vite + JavaScript + Tailwind CSS + Lucide Icons
- **Backend:** Python + FastAPI + SQLAlchemy ORM + Pydantic + JWT (`python-jose`, `passlib/bcrypt`)
- **Database:** SQLite (`velink_crm.db`, PostgreSQL-compatible SQLAlchemy models)
- **API Docs:** FastAPI Swagger UI at `http://127.0.0.1:8000/docs`

---

## Role-Wise Test Logins
All test accounts use the password: **`velink123`**

| Role | Email | Access |
|---|---|---|
| **Telecaller** | `telecaller@velink.in` | Telecaller Dashboard (Enquiries, Call Logs, Follow-ups) |
| **Counsellor** | `counsellor@velink.in` | Telecaller + Counsellor + Coordinator Views |
| **Centre Coordinator** | `coordinator@velink.in` | Centre Coordinator (Profiles, Payments, Attendance, Progress, Complaints) |
| **Admin** | `admin@velink.in` | Full Access to all 3 Modules |

---

## Database Schema (12 Connected Tables)
1. `users` — Role-based accounts (`admin`, `telecaller`, `counsellor`, `coordinator`)
2. `courses` — Course catalog & default fees
3. `faculty` — Faculty directory
4. `batches` — Linked to `courses` and `faculty`
5. `students` — Single source of truth (`phone` UNIQUE, `student_code` UNIQUE e.g. `VLK-2026-0001`)
6. `enquiries` — Telecaller & Walk-in leads
7. `call_logs` — Call history per enquiry
8. `counselling_records` — Counsellor remarks & eligibility
9. `registrations` — Course/Batch enrollment & status (`Active`, `On Hold`, `Long Absent`, `Completed`, `Discontinued`)
10. `payments` — Transaction ledger (`pending_balance = course_fee - SUM(Success payments)`)
11. `attendance` — Daily attendance records (`UNIQUE(registration_id, attendance_date)`)
12. `academic_progress` & `feedback_complaints` — Scores, feedback & complaint resolution

---

## Setup & Run Commands

### 1. Start Backend (FastAPI)
```powershell
cd D:\claude\velink-crm\backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
- API & Swagger Docs: `http://127.0.0.1:8000/docs`
- SQLite database (`velink_crm.db`) and demo seed data are created automatically on startup.

### 2. Start Frontend (React + Vite)
```powershell
cd D:\claude\velink-crm\frontend
npm install
npm run dev
```
- App URL: `http://localhost:5173`
