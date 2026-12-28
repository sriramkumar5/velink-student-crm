import requests

BASE = "http://127.0.0.1:8000/api"
results = []


def check(name, cond, detail=""):
    results.append((name, cond, detail))
    print(f"[{'PASS' if cond else 'FAIL'}] {name} {detail}")


admin_tok = requests.post(f"{BASE}/auth/login", json={"email": "admin@velink.in", "password": "velink123"}).json()["access_token"]
tel_tok = requests.post(f"{BASE}/auth/login", json={"email": "telecaller@velink.in", "password": "velink123"}).json()["access_token"]

# 1. Unauthenticated chat blocked (401)
r = requests.post(f"{BASE}/ai/chat", json={"message": "What courses are available?"})
check("Unauthenticated AI chat blocked (401)", r.status_code == 401)

# 2. Empty message validation (422 / 400)
r = requests.post(f"{BASE}/ai/chat", json={"message": "   "}, headers={"Authorization": f"Bearer {tel_tok}"})
check("Empty message rejected (400)", r.status_code == 400)

# 3. Missing OPENAI_API_KEY returns clear 503 config error (never fake AI)
r = requests.post(f"{BASE}/ai/chat", json={"message": "What courses are available?"}, headers={"Authorization": f"Bearer {tel_tok}"})
check("Missing OPENAI_API_KEY returns 503 config error", r.status_code == 503 and "OPENAI_API_KEY" in r.json().get("detail", ""), f"status={r.status_code}")

# 4. Non-admin blocked from Knowledge Base (403)
r = requests.get(f"{BASE}/ai/knowledge/documents", headers={"Authorization": f"Bearer {tel_tok}"})
check("Telecaller blocked from Knowledge Base (403)", r.status_code == 403)

# 5. Admin can list documents & FAQs
r_docs = requests.get(f"{BASE}/ai/knowledge/documents", headers={"Authorization": f"Bearer {admin_tok}"})
r_faqs = requests.get(f"{BASE}/ai/knowledge/faqs", headers={"Authorization": f"Bearer {admin_tok}"})
check("Admin Knowledge Base endpoints (200)", r_docs.status_code == 200 and r_faqs.status_code == 200)

# 6. Invalid file extension rejected (400)
r_bad = requests.post(
    f"{BASE}/ai/knowledge/upload",
    headers={"Authorization": f"Bearer {admin_tok}"},
    files={"file": ("malware.exe", b"bad", "application/octet-stream")},
)
check("Invalid file extension rejected (400)", r_bad.status_code == 400)

# 7. Conversation list & ownership check
r_convs = requests.get(f"{BASE}/ai/conversations", headers={"Authorization": f"Bearer {tel_tok}"})
check("List user conversations (200)", r_convs.status_code == 200)

passed = sum(1 for _, ok, _ in results if ok)
print(f"AI QA SUMMARY: {passed}/{len(results)} passed")
