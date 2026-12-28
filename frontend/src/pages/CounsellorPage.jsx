import { useEffect, useState } from 'react';
import { GraduationCap, MessageSquarePlus, Search, CheckCircle2, X } from 'lucide-react';
import { apiFetch } from '../lib/api';

export default function CounsellorPage({ catalog }) {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [counselModal, setCounselModal] = useState(null);
  const [counselForm, setCounselForm] = useState({ preferred_course_id: '', remarks: '', eligibility_status: 'Eligible' });

  const [regModal, setRegModal] = useState(null);
  const [regForm, setRegForm] = useState({
    course_id: '',
    batch_id: '',
    course_fee: 45000,
    initial_payment: 15000,
    payment_mode: 'UPI',
  });

  async function loadLeads() {
    setLoading(true);
    setError('');
    try {
      const q = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await apiFetch(`/counsellor/leads${q}`);
      setLeads(res.leads);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      loadLeads();
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  }

  async function submitCounselling(e) {
    e.preventDefault();
    try {
      await apiFetch('/counsellor/counselling', {
        method: 'POST',
        body: JSON.stringify({
          enquiry_id: counselModal.id,
          preferred_course_id: Number(counselForm.preferred_course_id),
          remarks: counselForm.remarks,
          eligibility_status: counselForm.eligibility_status,
        }),
      });
      setCounselModal(null);
      notify('Counselling remarks saved');
      loadLeads();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitRegistration(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch('/counsellor/register', {
        method: 'POST',
        body: JSON.stringify({
          enquiry_id: regModal.id,
          course_id: Number(regForm.course_id),
          batch_id: Number(regForm.batch_id),
          course_fee: Number(regForm.course_fee),
          initial_payment: Number(regForm.initial_payment),
          payment_mode: regForm.payment_mode,
        }),
      });
      setRegModal(null);
      notify(`Registered! Generated Student ID: ${res.student_code}`);
      loadLeads();
    } catch (err) {
      setError(err.message);
    }
  }

  function openRegModal(lead) {
    const course = catalog.courses.find((c) => c.id === lead.interested_course_id) || catalog.courses[0];
    const batch = catalog.batches.find((b) => b.course_id === course?.id) || catalog.batches[0];
    setRegForm({
      course_id: String(course?.id || ''),
      batch_id: String(batch?.id || ''),
      course_fee: course?.default_fee || 45000,
      initial_payment: 15000,
      payment_mode: 'UPI',
    });
    setRegModal(lead);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Counsellor Module</h2>
          <p className="text-sm text-slate-500">Manage walk-ins & referred leads, add counselling remarks, and convert to Registration</p>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
      )}

      <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search lead by name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadLeads()}
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <button onClick={loadLeads} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-medium">
          Search
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500 text-sm">Loading leads...</div>
        ) : leads.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">No leads found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Interested Course</th>
                  <th className="px-4 py-3 font-semibold">Lead Status</th>
                  <th className="px-4 py-3 font-semibold">Counselling Notes</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{lead.full_name}</div>
                      <div className="text-xs text-slate-500">
                        {lead.phone} • {lead.source}
                        {lead.student_code && (
                          <span className="ml-2 px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded font-semibold whitespace-nowrap inline-block">
                            {lead.student_code}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-800">{lead.course_name}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        lead.lead_status === 'Converted' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {lead.lead_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                      {lead.counselling_records.length > 0 ? (
                        <div>
                          <span className="font-semibold text-slate-800">{lead.counselling_records[0].eligibility_status}:</span>{' '}
                          {lead.counselling_records[0].remarks}
                        </div>
                      ) : (
                        <span className="text-slate-400">No counselling yet</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        onClick={() => {
                          setCounselForm({
                            preferred_course_id: String(lead.interested_course_id),
                            remarks: '',
                            eligibility_status: 'Eligible',
                          });
                          setCounselModal(lead);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" /> Counsel
                      </button>
                      {lead.lead_status !== 'Converted' && (
                        <button
                          onClick={() => openRegModal(lead)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                        >
                          <GraduationCap className="w-3.5 h-3.5" /> Register
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Counselling Modal */}
      {counselModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Counselling: {counselModal.full_name}</h3>
              <button onClick={() => setCounselModal(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={submitCounselling} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Preferred Course</label>
                <select
                  value={counselForm.preferred_course_id}
                  onChange={(e) => setCounselForm({ ...counselForm, preferred_course_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {catalog.courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Eligibility</label>
                <select
                  value={counselForm.eligibility_status}
                  onChange={(e) => setCounselForm({ ...counselForm, eligibility_status: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="Eligible">Eligible</option>
                  <option value="Pending">Pending</option>
                  <option value="Not Eligible">Not Eligible</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Counselling Remarks</label>
                <textarea
                  required
                  rows={3}
                  value={counselForm.remarks}
                  onChange={(e) => setCounselForm({ ...counselForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCounselModal(null)} className="px-4 py-2 text-sm text-slate-600 rounded-lg">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg">
                  Save Remarks
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Registration Modal */}
      {regModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Register Student: {regModal.full_name}</h3>
              <button onClick={() => setRegModal(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={submitRegistration} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
                <select
                  value={regForm.course_id}
                  onChange={(e) => {
                    const c = catalog.courses.find((x) => x.id === Number(e.target.value));
                    const b = catalog.batches.find((x) => x.course_id === Number(e.target.value));
                    setRegForm({
                      ...regForm,
                      course_id: e.target.value,
                      batch_id: b ? String(b.id) : regForm.batch_id,
                      course_fee: c ? c.default_fee : regForm.course_fee,
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {catalog.courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} (₹{c.default_fee})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Batch</label>
                <select
                  value={regForm.batch_id}
                  onChange={(e) => setRegForm({ ...regForm, batch_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {catalog.batches
                    .filter((b) => b.course_id === Number(regForm.course_id))
                    .map((b) => (
                      <option key={b.id} value={b.id}>{b.batch_code} • {b.faculty_name} ({b.timing})</option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Course Fee (₹)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={regForm.course_fee}
                    onChange={(e) => setRegForm({ ...regForm, course_fee: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Payment (₹)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={regForm.initial_payment}
                    onChange={(e) => setRegForm({ ...regForm, initial_payment: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Mode</label>
                <select
                  value={regForm.payment_mode}
                  onChange={(e) => setRegForm({ ...regForm, payment_mode: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex justify-between">
                <span className="text-slate-600">Pending Balance after registration:</span>
                <span className="font-bold text-red-600">
                  ₹{Math.max(0, Number(regForm.course_fee) - Number(regForm.initial_payment)).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRegModal(null)} className="px-4 py-2 text-sm text-slate-600 rounded-lg">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg">
                  Confirm & Generate Student ID
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
