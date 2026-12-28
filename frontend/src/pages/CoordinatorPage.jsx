import { useEffect, useState } from 'react';
import { Search, CreditCard, CalendarCheck, BookOpen, MessageSquareWarning, CheckCircle2, Plus, IdCard, Printer, X } from 'lucide-react';
import { apiFetch } from '../lib/api';

const STATUS_OPTIONS = ['Active', 'On Hold', 'Long Absent', 'Completed', 'Discontinued'];

export default function CoordinatorPage() {
  const [students, setStudents] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [payForm, setPayForm] = useState({ amount_paid: '', payment_mode: 'UPI', remarks: '' });
  const [attForm, setAttForm] = useState({ attendance_date: new Date().toISOString().slice(0, 10), status: 'Present', remarks: '' });
  const [progForm, setProgForm] = useState({ module_name: '', score_pct: '', remarks: '' });
  const [compForm, setCompForm] = useState({ entry_type: 'Feedback', message: '' });
  const [showIdModal, setShowIdModal] = useState(false);

  async function loadStudents() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (statusFilter !== 'All') params.set('status_filter', statusFilter);
      const res = await apiFetch(`/coordinator/students?${params.toString()}`);
      setStudents(res.students);
      if (selected) {
        const updated = res.students.find((s) => s.id === selected.id);
        setSelected(updated || res.students[0] || null);
      } else if (res.students.length > 0) {
        setSelected(res.students[0]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      loadStudents();
    }, 200);
    return () => clearTimeout(timer);
  }, [search, statusFilter]);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  }

  async function handleStatusChange(newStatus) {
    if (!selected) return;
    try {
      await apiFetch('/coordinator/status', {
        method: 'PUT',
        body: JSON.stringify({ registration_id: selected.id, status: newStatus }),
      });
      notify(`Status updated to ${newStatus}`);
      loadStudents();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handlePayment(e) {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiFetch('/coordinator/payments', {
        method: 'POST',
        body: JSON.stringify({
          registration_id: selected.id,
          amount_paid: Number(payForm.amount_paid),
          payment_mode: payForm.payment_mode,
          remarks: payForm.remarks || null,
        }),
      });
      setPayForm({ amount_paid: '', payment_mode: 'UPI', remarks: '' });
      notify('Payment recorded');
      loadStudents();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAttendance(e) {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiFetch('/coordinator/attendance', {
        method: 'POST',
        body: JSON.stringify({ registration_id: selected.id, ...attForm }),
      });
      setAttForm({ ...attForm, remarks: '' });
      notify('Attendance saved');
      loadStudents();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleProgress(e) {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiFetch('/coordinator/progress', {
        method: 'POST',
        body: JSON.stringify({
          registration_id: selected.id,
          module_name: progForm.module_name,
          score_pct: Number(progForm.score_pct),
          remarks: progForm.remarks || null,
        }),
      });
      setProgForm({ module_name: '', score_pct: '', remarks: '' });
      notify('Academic progress added');
      loadStudents();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleComplaint(e) {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiFetch('/coordinator/complaints', {
        method: 'POST',
        body: JSON.stringify({ registration_id: selected.id, ...compForm }),
      });
      setCompForm({ entry_type: 'Feedback', message: '' });
      notify(`${compForm.entry_type} logged`);
      loadStudents();
    } catch (err) {
      setError(err.message);
    }
  }

  async function resolveComplaint(id) {
    try {
      await apiFetch(`/coordinator/complaints/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Resolved', resolution_remarks: 'Resolved by Centre Coordinator' }),
      });
      notify('Marked as Resolved');
      loadStudents();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Centre Coordinator Module</h2>
        <p className="text-sm text-slate-500">Manage registered students, payments, daily attendance, academic progress & complaints</p>
      </div>

      {toast && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
      )}

      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by Student ID (VLK-...), name, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadStudents()}
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <button onClick={loadStudents} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-medium">
          Search
        </button>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        >
          <option value="All">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Student List */}
        <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2 h-fit">
          <h3 className="text-xs font-bold text-slate-500 uppercase px-2 pt-1">Registered Students ({students.length})</h3>
          {loading ? (
            <p className="text-xs text-slate-400 p-2">Loading...</p>
          ) : students.length === 0 ? (
            <p className="text-xs text-slate-400 p-2">No registered students.</p>
          ) : (
            students.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelected(s)}
                className={`w-full text-left p-3 rounded-lg border transition ${
                  selected?.id === s.id
                    ? 'bg-emerald-50 border-emerald-300'
                    : 'bg-white border-slate-100 hover:bg-slate-50'
                }`}
              >
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-indigo-700">{s.student_code}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">{s.status}</span>
                </div>
                <div className="font-semibold text-sm text-slate-900 mt-1">{s.student_name}</div>
                <div className="text-xs text-slate-500">{s.course_name}</div>
              </button>
            ))
          )}
        </div>

        {/* Selected Student Workspace */}
        <div className="lg:col-span-3 space-y-5">
          {!selected ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400 text-sm">
              Select a registered student to manage profile, payments, attendance, and complaints.
            </div>
          ) : (
            <>
              {/* 4-Stage Student Journey Stepper */}
              <div className="bg-white rounded-xl border border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <span className="text-emerald-700 flex items-center gap-1.5">✓ 1. Enquiry</span>
                <span className="text-slate-300">→</span>
                <span className="text-emerald-700 flex items-center gap-1.5">✓ 2. Counselling</span>
                <span className="text-slate-300">→</span>
                <span className="text-emerald-700 flex items-center gap-1.5">✓ 3. Registered ({selected.student_code})</span>
                <span className="text-slate-300">→</span>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">● 4. {selected.status}</span>
              </div>

              {/* Profile Banner */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-xs font-bold">
                      {selected.student_code}
                    </span>
                    <h3 className="text-xl font-bold text-slate-900">{selected.student_name}</h3>
                    {selected.risk_level && (
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        selected.risk_level === 'High Risk'
                          ? 'bg-red-100 text-red-700'
                          : selected.risk_level === 'Medium Risk'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {selected.risk_level}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {selected.course_name} • Batch: <strong>{selected.batch_code}</strong> ({selected.batch_timing}) • Faculty: <strong>{selected.faculty_name}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setShowIdModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold"
                  >
                    <IdCard className="w-4 h-4" /> ID Card & Receipt
                  </button>
                  <span className="text-xs font-semibold text-slate-500">Status:</span>
                  <select
                    value={selected.status}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm font-semibold bg-white"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* 1. Payment Ledger */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <h4 className="font-bold text-slate-900 flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-emerald-600" /> Fee & Payment Ledger
                  </h4>
                  <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 p-3 rounded-lg">
                    <div>
                      <div className="text-[11px] text-slate-500">Course Fee</div>
                      <div className="font-bold text-slate-900">₹{selected.course_fee.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Paid</div>
                      <div className="font-bold text-emerald-600">₹{selected.amount_paid.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Pending</div>
                      <div className="font-bold text-red-600">₹{selected.pending_balance.toLocaleString()}</div>
                    </div>
                  </div>
                  {selected.pending_balance > 0 && (
                    <form onSubmit={handlePayment} className="flex flex-wrap gap-2">
                      <input
                        type="number"
                        required
                        min={1}
                        max={selected.pending_balance}
                        placeholder="Amount ₹"
                        value={payForm.amount_paid}
                        onChange={(e) => setPayForm({ ...payForm, amount_paid: e.target.value })}
                        className="w-28 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                      />
                      <select
                        value={payForm.payment_mode}
                        onChange={(e) => setPayForm({ ...payForm, payment_mode: e.target.value })}
                        className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                      >
                        <option value="UPI">UPI</option>
                        <option value="Cash">Cash</option>
                        <option value="Card">Card</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                      </select>
                      <button type="submit" className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1">
                        <Plus className="w-3.5 h-3.5" /> Pay
                      </button>
                    </form>
                  )}
                  <div className="space-y-1.5 max-h-32 overflow-y-auto text-xs">
                    {selected.payments.map((p) => (
                      <div key={p.id} className="flex justify-between py-1 border-b border-slate-100">
                        <span>₹{p.amount_paid.toLocaleString()} ({p.payment_mode})</span>
                        <span className="text-slate-400">{p.paid_at.slice(0, 10)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Daily Attendance */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex justify-between items-center">
                    <h4 className="font-bold text-slate-900 flex items-center gap-2">
                      <CalendarCheck className="w-4 h-4 text-indigo-600" /> Daily Attendance
                    </h4>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                      {selected.attendance_pct}% Present
                    </span>
                  </div>
                  <form onSubmit={handleAttendance} className="flex flex-wrap gap-2">
                    <input
                      type="date"
                      required
                      value={attForm.attendance_date}
                      onChange={(e) => setAttForm({ ...attForm, attendance_date: e.target.value })}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                    <select
                      value={attForm.status}
                      onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                    >
                      <option value="Present">Present</option>
                      <option value="Absent">Absent</option>
                      <option value="Late">Late</option>
                    </select>
                    <button type="submit" className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold">
                      Mark
                    </button>
                  </form>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto text-xs">
                    {selected.attendance_records.map((a) => (
                      <div key={a.id} className="flex justify-between py-1 border-b border-slate-100">
                        <span>{a.attendance_date}</span>
                        <span className={`font-semibold ${a.status === 'Absent' ? 'text-red-600' : 'text-emerald-600'}`}>{a.status}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Academic Progress */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <h4 className="font-bold text-slate-900 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-amber-600" /> Academic Progress
                  </h4>
                  <form onSubmit={handleProgress} className="flex flex-wrap gap-2">
                    <input
                      required
                      placeholder="Module name"
                      value={progForm.module_name}
                      onChange={(e) => setProgForm({ ...progForm, module_name: e.target.value })}
                      className="flex-1 min-w-[120px] px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                    <input
                      type="number"
                      required
                      min={0}
                      max={100}
                      placeholder="Score %"
                      value={progForm.score_pct}
                      onChange={(e) => setProgForm({ ...progForm, score_pct: e.target.value })}
                      className="w-20 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                    <button type="submit" className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold">
                      Add
                    </button>
                  </form>
                  <div className="space-y-2 max-h-32 overflow-y-auto text-xs">
                    {selected.academic_records.map((r) => (
                      <div key={r.id} className="p-2 rounded bg-slate-50 flex justify-between">
                        <span className="font-medium">{r.module_name}</span>
                        <span className="font-bold text-indigo-700">{r.score_pct}%</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 4. Feedback & Complaints */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <h4 className="font-bold text-slate-900 flex items-center gap-2">
                    <MessageSquareWarning className="w-4 h-4 text-rose-600" /> Feedback & Complaints
                  </h4>
                  <form onSubmit={handleComplaint} className="flex flex-wrap gap-2">
                    <select
                      value={compForm.entry_type}
                      onChange={(e) => setCompForm({ ...compForm, entry_type: e.target.value })}
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                    >
                      <option value="Feedback">Feedback</option>
                      <option value="Complaint">Complaint</option>
                    </select>
                    <input
                      required
                      placeholder="Details..."
                      value={compForm.message}
                      onChange={(e) => setCompForm({ ...compForm, message: e.target.value })}
                      className="flex-1 min-w-[140px] px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                    <button type="submit" className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold">
                      Log
                    </button>
                  </form>
                  <div className="space-y-2 max-h-36 overflow-y-auto text-xs">
                    {selected.feedback_complaints.map((f) => (
                      <div key={f.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-slate-800">{f.entry_type}</span>
                          {f.status === 'Open' ? (
                            <button
                              onClick={() => resolveComplaint(f.id)}
                              className="px-2 py-0.5 bg-emerald-600 text-white rounded text-[11px] font-semibold"
                            >
                              Mark Resolved
                            </button>
                          ) : (
                            <span className="text-emerald-700 font-semibold">Resolved</span>
                          )}
                        </div>
                        <p className="text-slate-600">{f.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Digital Student ID & Fee Receipt Modal */}
      {showIdModal && selected && (
        <div className="print-id-modal fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Digital Student ID & Fee Receipt</h3>
              <button onClick={() => setShowIdModal(false)} className="print:hidden"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-xl overflow-hidden border border-slate-200 shadow-sm">
                <div className="bg-gradient-to-r from-emerald-700 to-indigo-800 text-white p-4">
                  <div className="text-xs uppercase tracking-wider opacity-80">Velink Student ID</div>
                  <div className="text-lg font-bold mt-0.5">{selected.student_code}</div>
                </div>
                <div className="p-4 space-y-1.5 text-xs">
                  <div className="text-base font-bold text-slate-900">{selected.student_name}</div>
                  <div className="text-slate-600">Course: <strong>{selected.course_name}</strong></div>
                  <div className="text-slate-600">Batch: <strong>{selected.batch_code}</strong></div>
                  <div className="text-slate-600">Faculty: <strong>{selected.faculty_name}</strong></div>
                  <div className="pt-1">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">{selected.status}</span>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 p-4 bg-slate-50 space-y-2.5 text-xs">
                <div className="font-bold text-slate-800 text-sm">Fee Summary</div>
                <div className="flex justify-between"><span>Course Fee</span><strong>₹{selected.course_fee.toLocaleString()}</strong></div>
                <div className="flex justify-between text-emerald-700"><span>Total Paid</span><strong>₹{selected.amount_paid.toLocaleString()}</strong></div>
                <div className="flex justify-between text-red-600 border-t border-slate-200 pt-2"><span>Pending Balance</span><strong>₹{selected.pending_balance.toLocaleString()}</strong></div>
                <div className="text-[11px] text-slate-400 pt-1">Registered: {selected.registered_at.slice(0, 10)}</div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 print:hidden">
              <button onClick={() => setShowIdModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg"
              >
                <Printer className="w-4 h-4" /> Print ID & Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
