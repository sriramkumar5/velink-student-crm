import { useEffect, useState } from 'react';
import { PhoneCall, Plus, Search, Clock, Users, UserCheck, Footprints, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { apiFetch } from '../lib/api';

const STATUS_BADGES = {
  Hot: 'bg-red-100 text-red-700',
  Warm: 'bg-amber-100 text-amber-700',
  Cold: 'bg-blue-100 text-blue-700',
  'Not Interested': 'bg-slate-200 text-slate-600',
  Converted: 'bg-emerald-100 text-emerald-700',
};

export default function TelecallerPage({ catalog }) {
  const [data, setData] = useState({ counts: { total_leads: 0, total_calls: 0, walk_ins: 0, conversions: 0 }, enquiries: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [pendingOnly, setPendingOnly] = useState(false);

  const [showNewModal, setShowNewModal] = useState(false);
  const [duplicateStudent, setDuplicateStudent] = useState(null);
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    city: '',
    interested_course_id: '',
    source: 'Phone',
    lead_status: 'Warm',
    follow_up_date: '',
    remarks: '',
  });

  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [callForm, setCallForm] = useState({ remarks: '', lead_status: 'Warm', next_follow_up: '' });
  const [aiSummary, setAiSummary] = useState([]);
  const [aiDraft, setAiDraft] = useState('');

  async function handleAiSummary() {
    if (!selectedEnquiry) return;
    const text = callForm.remarks || selectedEnquiry.remarks || 'Enquired about course details';
    const res = await apiFetch('/admin/ai/call-summary', {
      method: 'POST',
      body: JSON.stringify({ remarks: text, student_name: selectedEnquiry.full_name, course_name: selectedEnquiry.course_name }),
    });
    setAiSummary(res.summary || []);
  }

  async function handleAiDraft(channel) {
    if (!selectedEnquiry) return;
    const res = await apiFetch('/admin/ai/followup-draft', {
      method: 'POST',
      body: JSON.stringify({ student_name: selectedEnquiry.full_name, course_name: selectedEnquiry.course_name, channel }),
    });
    setAiDraft(res.draft || '');
  }

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (statusFilter !== 'All') params.set('status_filter', statusFilter);
      if (pendingOnly) params.set('pending_only', 'true');
      const res = await apiFetch(`/telecaller/dashboard?${params.toString()}`);
      setData(res);
      if (selectedEnquiry) {
        const updated = res.enquiries.find((e) => e.id === selectedEnquiry.id);
        if (updated) setSelectedEnquiry(updated);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      loadDashboard();
    }, 200);
    return () => clearTimeout(timer);
  }, [search, statusFilter, pendingOnly]);

  useEffect(() => {
    if (catalog.courses.length > 0 && !form.interested_course_id) {
      setForm((f) => ({ ...f, interested_course_id: String(catalog.courses[0].id) }));
    }
  }, [catalog.courses]);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  }

  async function handleCreateEnquiry(e, reuseExisting = false) {
    if (e) e.preventDefault();
    setError('');
    try {
      await apiFetch('/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          email: form.email || null,
          follow_up_date: form.follow_up_date || null,
          interested_course_id: Number(form.interested_course_id),
          reuse_existing_student: reuseExisting,
        }),
      });
      setShowNewModal(false);
      setDuplicateStudent(null);
      setForm({
        full_name: '',
        phone: '',
        email: '',
        city: '',
        interested_course_id: catalog.courses[0]?.id ? String(catalog.courses[0].id) : '',
        source: 'Phone',
        lead_status: 'Warm',
        follow_up_date: '',
        remarks: '',
      });
      notify('Enquiry created successfully');
      loadDashboard();
    } catch (err) {
      if (err.status === 409 && err.detail?.code === 'DUPLICATE_PHONE') {
        setDuplicateStudent(err.detail.existing_student);
      } else {
        setError(err.message);
      }
    }
  }

  async function handleLogCall(e) {
    e.preventDefault();
    if (!selectedEnquiry) return;
    try {
      await apiFetch(`/enquiries/${selectedEnquiry.id}/calls`, {
        method: 'POST',
        body: JSON.stringify({
          ...callForm,
          next_follow_up: callForm.next_follow_up || null,
        }),
      });
      setCallForm({ remarks: '', lead_status: callForm.lead_status, next_follow_up: '' });
      notify('Call logged & follow-up updated');
      loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Telecaller Dashboard</h2>
          <p className="text-sm text-slate-500">Capture enquiries, log calls, and schedule follow-ups</p>
        </div>
        <button
          onClick={() => {
            setDuplicateStudent(null);
            setShowNewModal(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg shadow-sm"
        >
          <Plus className="w-4 h-4" /> New Enquiry
        </button>
      </div>

      {toast && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard icon={Users} label="Total Leads" value={data.counts.total_leads} color="text-indigo-600 bg-indigo-50" />
        <KpiCard icon={PhoneCall} label="Calls Logged" value={data.counts.total_calls} color="text-emerald-600 bg-emerald-50" />
        <KpiCard icon={Footprints} label="Walk-ins" value={data.counts.walk_ins} color="text-amber-600 bg-amber-50" />
        <KpiCard icon={UserCheck} label="Conversions" value={data.counts.conversions} color="text-purple-600 bg-purple-50" />
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search student name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadDashboard()}
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <button onClick={loadDashboard} className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-medium">
          Search
        </button>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        >
          <option value="All">All Statuses</option>
          <option value="Hot">Hot</option>
          <option value="Warm">Warm</option>
          <option value="Cold">Cold</option>
          <option value="Not Interested">Not Interested</option>
          <option value="Converted">Converted</option>
        </select>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={pendingOnly}
            onChange={(e) => setPendingOnly(e.target.checked)}
            className="rounded text-emerald-600"
          />
          Pending Follow-ups
        </label>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-slate-500 text-sm">Loading enquiries...</div>
          ) : data.enquiries.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">No enquiries found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Course & Source</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold whitespace-nowrap">Follow-up</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.enquiries.map((enq) => (
                    <tr key={enq.id} className={`hover:bg-slate-50 ${selectedEnquiry?.id === enq.id ? 'bg-emerald-50/40' : ''}`}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{enq.full_name}</div>
                        <div className="text-xs text-slate-500">{enq.phone}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-800">{enq.course_name}</div>
                        <div className="text-xs text-slate-500">{enq.source}</div>
                      </td>
                      <td className="px-4 py-3 space-x-1.5 whitespace-nowrap">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${STATUS_BADGES[enq.lead_status] || 'bg-slate-100'}`}>
                          {enq.lead_status}
                        </span>
                        {enq.lead_score != null && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700">
                            {enq.lead_score}%
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {enq.follow_up_date || '—'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => {
                            setSelectedEnquiry(enq);
                            setCallForm({ remarks: '', lead_status: enq.lead_status === 'Converted' ? 'Hot' : enq.lead_status, next_follow_up: enq.follow_up_date || '' });
                          }}
                          className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold whitespace-nowrap"
                        >
                          Log Call
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Call History & Logger Panel */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 h-fit">
          {!selectedEnquiry ? (
            <div className="text-center py-10 text-slate-400 text-sm">
              <PhoneCall className="w-8 h-8 mx-auto mb-2 opacity-50" />
              Select an enquiry to view call history and log a call.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h3 className="font-bold text-slate-900">{selectedEnquiry.full_name}</h3>
                <p className="text-xs text-slate-500">{selectedEnquiry.phone} • {selectedEnquiry.course_name}</p>
              </div>

              <form onSubmit={handleLogCall} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lead Status</label>
                  <select
                    value={callForm.lead_status}
                    onChange={(e) => setCallForm({ ...callForm, lead_status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="Hot">Hot</option>
                    <option value="Warm">Warm</option>
                    <option value="Cold">Cold</option>
                    <option value="Not Interested">Not Interested</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Next Follow-up Date</label>
                  <input
                    type="date"
                    value={callForm.next_follow_up}
                    onChange={(e) => setCallForm({ ...callForm, next_follow_up: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Call Remarks</label>
                  <textarea
                    required
                    rows={2}
                    placeholder="Summary of conversation..."
                    value={callForm.remarks}
                    onChange={(e) => setCallForm({ ...callForm, remarks: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <button type="submit" className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg">
                  Save Call Log
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <button type="button" onClick={handleAiSummary} className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold">
                  AI Call Summary
                </button>
                <button type="button" onClick={() => handleAiDraft('WhatsApp')} className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-semibold">
                  Draft WhatsApp
                </button>
                <button type="button" onClick={() => handleAiDraft('Email')} className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold">
                  Draft Email
                </button>
              </div>
              {aiSummary.length > 0 && (
                <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 space-y-1">
                  {aiSummary.map((b, i) => <div key={i}>• {b}</div>)}
                </div>
              )}
              {aiDraft && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 whitespace-pre-wrap">
                  {aiDraft}
                </div>
              )}

              <div className="pt-3 border-t border-slate-200">
                <h4 className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Call History ({selectedEnquiry.call_logs.length})
                </h4>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {selectedEnquiry.call_logs.length === 0 ? (
                    <p className="text-xs text-slate-400">No calls logged yet.</p>
                  ) : (
                    selectedEnquiry.call_logs.map((log) => (
                      <div key={log.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                        <div className="flex justify-between font-semibold text-slate-700 mb-1">
                          <span>{log.lead_status}</span>
                          <span className="text-slate-400">{log.created_at.slice(0, 10)}</span>
                        </div>
                        <p className="text-slate-600">{log.remarks}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* New Enquiry Modal */}
      {showNewModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Create New Enquiry</h3>
              <button onClick={() => setShowNewModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            {duplicateStudent && (
              <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-2">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Existing Student Found with Phone {duplicateStudent.phone}
                </div>
                <p>
                  <strong>{duplicateStudent.full_name}</strong>
                  {duplicateStudent.student_code ? ` (${duplicateStudent.student_code})` : ''} already exists.
                  Reuse this student record instead of creating a duplicate?
                </p>
                <button
                  type="button"
                  onClick={() => handleCreateEnquiry(null, true)}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold"
                >
                  Reuse Existing Student & Add Enquiry
                </button>
              </div>
            )}

            <form onSubmit={(e) => handleCreateEnquiry(e, false)} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Full Name *"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                required
                placeholder="Phone (10 digits) *"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                type="email"
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                placeholder="City"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <select
                value={form.interested_course_id}
                onChange={(e) => setForm({ ...form, interested_course_id: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                {catalog.courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="Phone">Phone</option>
                <option value="Walk-in">Walk-in</option>
                <option value="Website">Website</option>
                <option value="Referral">Referral</option>
                <option value="Social Media">Social Media</option>
              </select>
              <select
                value={form.lead_status}
                onChange={(e) => setForm({ ...form, lead_status: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="Hot">Hot</option>
                <option value="Warm">Warm</option>
                <option value="Cold">Cold</option>
                <option value="Not Interested">Not Interested</option>
              </select>
              <input
                type="date"
                value={form.follow_up_date}
                onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <textarea
                placeholder="Initial remarks..."
                rows={2}
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <div className="sm:col-span-2 flex justify-end gap-2 mt-2">
                <button type="button" onClick={() => setShowNewModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg">
                  Save Enquiry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({ icon: Icon, label, value, color }) {
  return (
    <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-3.5">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <div className="text-xs font-medium text-slate-500">{label}</div>
        <div className="text-xl font-bold text-slate-900">{value}</div>
      </div>
    </div>
  );
}
