import time
import requests

BASE = "http://127.0.0.1:8000/api"
results = []


def check(name, cond, detail=""):
    results.append((name, cond, detail))
    status = "PASS" if cond else "FAIL"
    print(f"[{status}] {name} {detail}")


# 1. All 4 role logins
tokens = {}
for role, email in [
    ("admin", "admin@velink.in"),
    ("telecaller", "telecaller@velink.in"),
    ("counsellor", "counsellor@velink.in"),
    ("coordinator", "coordinator@velink.in"),
]:
    r = requests.post(f"{BASE}/auth/login", json={"email": email, "password": "velink123"})
    ok = r.status_code == 200 and r.json()["user"]["role"] == role
    if ok:
        tokens[role] = r.json()["access_token"]
    check(f"Login {role}", ok, f"status={r.status_code}")

# 2. Unauthorized API access
r_unauth = requests.get(f"{BASE}/telecaller/dashboard")
check("Unauthenticated blocked (401)", r_unauth.status_code == 401)

r_t_coord = requests.get(
    f"{BASE}/coordinator/students",
    headers={"Authorization": f"Bearer {tokens['telecaller']}"},
)
check("Telecaller blocked from Coordinator (403)", r_t_coord.status_code == 403)

r_c_tel = requests.post(
    f"{BASE}/enquiries/1/calls",
    json={"remarks": "x", "lead_status": "Hot"},
    headers={"Authorization": f"Bearer {tokens['counsellor']}"},
)
check("Counsellor blocked from Telecaller call log (403)", r_c_tel.status_code == 403)

r_coord_couns = requests.get(
    f"{BASE}/counsellor/leads",
    headers={"Authorization": f"Bearer {tokens['coordinator']}"},
)
check("Coordinator blocked from Counsellor (403)", r_coord_couns.status_code == 403)

# 3. Telecaller creates new enquiry + duplicate phone detection + reuse
phone = f"999{int(time.time()) % 10000000:07d}"
enq_payload = {
    "full_name": "QA Test Student",
    "phone": phone,
    "email": "qa@velink.in",
    "city": "Chennai",
    "interested_course_id": 1,
    "source": "Phone",
    "lead_status": "Hot",
}
r_enq = requests.post(
    f"{BASE}/enquiries",
    json=enq_payload,
    headers={"Authorization": f"Bearer {tokens['telecaller']}"},
)
check("Telecaller create enquiry", r_enq.status_code == 201, f"id={r_enq.json().get('id')}")
enq_id = r_enq.json()["id"]
student_id = r_enq.json()["student_id"]

r_dup = requests.post(
    f"{BASE}/enquiries",
    json=enq_payload,
    headers={"Authorization": f"Bearer {tokens['telecaller']}"},
)
check(
    "Duplicate phone detection (409)",
    r_dup.status_code == 409 and r_dup.json()["detail"]["code"] == "DUPLICATE_PHONE",
)

enq_payload["reuse_existing_student"] = True
enq_payload["interested_course_id"] = 2
r_reuse = requests.post(
    f"{BASE}/enquiries",
    json=enq_payload,
    headers={"Authorization": f"Bearer {tokens['telecaller']}"},
)
check(
    "Reuse existing student",
    r_reuse.status_code == 201 and r_reuse.json()["student_id"] == student_id,
)

# 4. Counsellor sees enquiry, counsels, registers
r_cleads = requests.get(
    f"{BASE}/counsellor/leads?search={phone}",
    headers={"Authorization": f"Bearer {tokens['counsellor']}"},
)
check(
    "Enquiry visible in Counsellor",
    r_cleads.status_code == 200 and len(r_cleads.json()["leads"]) >= 1,
)

r_counsel = requests.post(
    f"{BASE}/counsellor/counselling",
    json={
        "enquiry_id": enq_id,
        "preferred_course_id": 1,
        "remarks": "QA Eligible",
        "eligibility_status": "Eligible",
    },
    headers={"Authorization": f"Bearer {tokens['counsellor']}"},
)
check("Counselling remarks saved", r_counsel.status_code == 201)

r_reg = requests.post(
    f"{BASE}/counsellor/register",
    json={
        "enquiry_id": enq_id,
        "course_id": 1,
        "batch_id": 1,
        "course_fee": 45000,
        "initial_payment": 15000,
        "payment_mode": "UPI",
    },
    headers={"Authorization": f"Bearer {tokens['counsellor']}"},
)
check(
    "Student registered & ID generated",
    r_reg.status_code == 201 and r_reg.json()["student_code"].startswith("VLK-"),
    f"code={r_reg.json().get('student_code')}",
)
reg_id = r_reg.json()["registration_id"]
scode = r_reg.json()["student_code"]

r_dup_reg = requests.post(
    f"{BASE}/counsellor/register",
    json={
        "student_id": student_id,
        "course_id": 1,
        "batch_id": 1,
        "course_fee": 45000,
        "initial_payment": 0,
    },
    headers={"Authorization": f"Bearer {tokens['counsellor']}"},
)
check("Duplicate active course registration blocked (409)", r_dup_reg.status_code == 409)

# 5. Coordinator sees student, multiple payments, attendance, progress, status, complaints
r_coord = requests.get(
    f"{BASE}/coordinator/students?search={scode}",
    headers={"Authorization": f"Bearer {tokens['coordinator']}"},
)
check(
    "Registered student visible in Coordinator",
    r_coord.status_code == 200 and len(r_coord.json()["students"]) == 1,
)

r_pay2 = requests.post(
    f"{BASE}/coordinator/payments",
    json={
        "registration_id": reg_id,
        "amount_paid": 10000,
        "payment_mode": "Cash",
        "remarks": "2nd installment",
    },
    headers={"Authorization": f"Bearer {tokens['coordinator']}"},
)
check("Record 2nd payment", r_pay2.status_code == 201)

r_coord2 = requests.get(
    f"{BASE}/coordinator/students?search={scode}",
    headers={"Authorization": f"Bearer {tokens['coordinator']}"},
)
st = r_coord2.json()["students"][0]
check(
    "Pending balance = 20000 (45000 - 15000 - 10000)",
    st["amount_paid"] == 25000 and st["pending_balance"] == 20000,
    f"paid={st['amount_paid']} pending={st['pending_balance']}",
)

r_att = requests.post(
    f"{BASE}/coordinator/attendance",
    json={"registration_id": reg_id, "attendance_date": "2026-12-28", "status": "Present"},
    headers={"Authorization": f"Bearer {tokens['coordinator']}"},
)
check("Mark daily attendance", r_att.status_code == 201)

r_prog = requests.post(
    f"{BASE}/coordinator/progress",
    json={"registration_id": reg_id, "module_name": "QA Module", "score_pct": 95},
    headers={"Authorization": f"Bearer {tokens['coordinator']}"},
)
check("Add academic progress", r_prog.status_code == 201)

r_stat = requests.put(
    f"{BASE}/coordinator/status",
    json={"registration_id": reg_id, "status": "On Hold"},
    headers={"Authorization": f"Bearer {tokens['coordinator']}"},
)
check("Update student status", r_stat.status_code == 200)

r_comp = requests.post(
    f"{BASE}/coordinator/complaints",
    json={"registration_id": reg_id, "entry_type": "Complaint", "message": "QA test complaint"},
    headers={"Authorization": f"Bearer {tokens['coordinator']}"},
)
check("Log complaint", r_comp.status_code == 201)

passed = sum(1 for _, ok, _ in results if ok)
print(f"SUMMARY: {passed}/{len(results)} API QA checks passed")
