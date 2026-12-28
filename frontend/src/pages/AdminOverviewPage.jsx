import { useEffect, useState } from 'react';
import { BarChart3, Users, BookOpen, IndianRupee, TrendingUp, Plus, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../lib/api';

export default function AdminOverviewPage() {
  const [subTab, setSubTab] = useState('overview'); // overview | users | courses
  const [overview, setOverview] = useState({
    kpis: { total_enquiries: 0, total_registrations: 0, total_revenue: 0, pending_fees: 0, conversion_rate: 0 },
    course_breakdown: [],
  });
  const [users, setUsers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [facultyList, setFacultyList] = useState([]);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const [aiQ, setAiQ] = useState('How many enquiries were converted into registrations?');
  const [aiAns, setAiAns] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('All');

  const [userForm, setUserForm] = useState({ name: '', email: '', password: '', role: 'telecaller' });
  const [courseForm, setCourseForm] = useState({ code: '', name: '', default_fee: '', duration_months: 6 });
  const [facultyForm, setFacultyForm] = useState({ name: '', specialization: '', phone: '' });

  async function loadAll() {
    try {
      const [ov, us, co, fa] = await Promise.all([
        apiFetch('/admin/overview'),
        apiFetch('/admin/users'),
        apiFetch('/admin/courses'),
        apiFetch('/admin/faculty'),
      ]);
      setOverview(ov);
      setUsers(us.users || []);
      setCourses(co.courses || []);
      setBatches(co.batches || []);
      setFacultyList(fa.faculty || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  }

  async function askAnalytics(e) {
    e.preventDefault();
    try {
      const res = await apiFetch('/admin/ai/analytics', {
        method: 'POST',
        body: JSON.stringify({ question: aiQ }),
      });
      setAiAns(res.answer);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddUser(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/admin/users', { method: 'POST', body: JSON.stringify(userForm) });
      setUserForm({ name: '', email: '', password: '', role: 'telecaller' });
      notify('User created');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddCourse(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/admin/courses', {
        method: 'POST',
        body: JSON.stringify({
          ...courseForm,
          default_fee: Number(courseForm.default_fee),
          duration_months: Number(courseForm.duration_months),
        }),
      });
      setCourseForm({ code: '', name: '', default_fee: '', duration_months: 6 });
      notify('Course created');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddFaculty(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/admin/faculty', { method: 'POST', body: JSON.stringify(facultyForm) });
      setFacultyForm({ name: '', specialization: '', phone: '' });
      notify('Faculty added');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReassignFaculty(batchId, facultyId) {
    setError('');
    try {
      const res = await apiFetch(`/admin/batches/${batchId}/faculty`, {
        method: 'PUT',
        body: JSON.stringify({ faculty_id: Number(facultyId) }),
      });
      notify(res.message);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteFaculty(facultyId) {
    setError('');
    try {
      const res = await apiFetch(`/admin/faculty/${facultyId}`, { method: 'DELETE' });
      notify(res.message);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Admin Dashboard</h2>
          <p className="text-sm text-slate-500">Analytics, User Management, Courses & AI Business Insights</p>
        </div>
        <div className="flex gap-1 bg-white p-1 rounded-xl border border-slate-200">
          {[
            { id: 'overview', label: 'Overview & AI' },
            { id: 'users', label: 'Users' },
            { id: 'courses', label: 'Courses & Batches' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                subTab === t.id ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}
      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}

      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* AI Business Analytics */}
          <div className="bg-gradient-to-r from-emerald-900 to-indigo-900 text-white p-5 rounded-2xl space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold">
              <BarChart3 className="w-4 h-4 text-emerald-300" /> Business Analytics Assistant
            </div>
            <form onSubmit={askAnalytics} className="flex flex-col sm:flex-row gap-2">
              <input
                value={aiQ}
                onChange={(e) => setAiQ(e.target.value)}
                placeholder="Ask about conversions, revenue, pending fees..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-sm text-white placeholder-white/60 outline-none"
              />
              <button type="submit" className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm rounded-xl">
                Ask AI
              </button>
            </form>
            {aiAns && (
              <div className="p-3 rounded-xl bg-white/10 border border-white/15 text-sm text-emerald-100">
                {aiAns}
              </div>
            )}
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Stat icon={Users} label="Total Enquiries" value={overview.kpis.total_enquiries} color="text-indigo-600 bg-indigo-50" />
            <Stat icon={TrendingUp} label="Registrations" value={`${overview.kpis.total_registrations} (${overview.kpis.conversion_rate}%)`} color="text-emerald-600 bg-emerald-50" />
            <Stat icon={IndianRupee} label="Revenue Collected" value={`₹${overview.kpis.total_revenue.toLocaleString()}`} color="text-amber-600 bg-amber-50" />
            <Stat icon={BookOpen} label="Pending Fees" value={`₹${overview.kpis.pending_fees.toLocaleString()}`} color="text-rose-600 bg-rose-50" />
          </div>

          {/* Course Breakdown */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900">Registrations by Course</h3>
              <button
                type="button"
                onClick={() => setSelectedCourse('All')}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                  selectedCourse === 'All' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                All Courses
              </button>
            </div>
            <div className="space-y-2">
              {overview.course_breakdown.map((c) => {
                const isSelected = selectedCourse === c.course;
                return (
                  <button
                    key={c.course}
                    type="button"
                    onClick={() => setSelectedCourse(isSelected ? 'All' : c.course)}
                    className={`w-full flex items-center justify-between text-sm px-3 py-2 rounded-lg border transition ${
                      isSelected ? 'bg-indigo-50 border-indigo-300' : 'bg-white border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-slate-800 font-medium">{c.course}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs">
                      {c.registrations} students
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Enrolled Students List */}
            <div className="pt-3 border-t border-slate-200">
              <div className="text-xs font-bold text-slate-500 uppercase mb-2">
                {selectedCourse === 'All' ? 'All Enrolled Students' : `${selectedCourse} — Students`}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                {overview.course_breakdown
                  .filter((c) => selectedCourse === 'All' || c.course === selectedCourse)
                  .flatMap((c) => (c.students || []).map((st) => ({ ...st, course: c.course })))
                  .map((st, idx) => (
                    <div key={`${st.student_code}-${idx}`} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex justify-between items-center">
                      <div>
                        <div className="font-bold text-indigo-700">{st.student_code}</div>
                        <div className="font-semibold text-slate-900">{st.student_name}</div>
                        <div className="text-slate-500">{st.course} • {st.batch_code}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">
                        {st.status}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'users' && (
        <div className="space-y-5">
          <form onSubmit={handleAddUser} className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input required placeholder="Full Name" value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            <input required type="email" placeholder="Email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            <input required type="password" placeholder="Password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            <select value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg text-sm">
              <option value="telecaller">Telecaller</option>
              <option value="counsellor">Counsellor</option>
              <option value="coordinator">Coordinator</option>
              <option value="admin">Admin</option>
            </select>
            <button type="submit" className="inline-flex items-center justify-center gap-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg">
              <Plus className="w-4 h-4" /> Add User
            </button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3 uppercase text-xs font-bold text-indigo-700">{u.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'courses' && (
        <div className="space-y-5">
          <form onSubmit={handleAddCourse} className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input required placeholder="Code (e.g. JAVA)" value={courseForm.code} onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            <input required placeholder="Course Name" value={courseForm.name} onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })} className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            <input required type="number" placeholder="Fee ₹" value={courseForm.default_fee} onChange={(e) => setCourseForm({ ...courseForm, default_fee: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            <button type="submit" className="inline-flex items-center justify-center gap-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg">
              <Plus className="w-4 h-4" /> Add Course
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {courses.map((c) => (
              <div key={c.id} className="bg-white p-4 rounded-xl border border-slate-200 flex justify-between items-center">
                <div>
                  <div className="text-xs font-bold text-indigo-600">{c.code}</div>
                  <div className="font-bold text-slate-900">{c.name}</div>
                  <div className="text-xs text-slate-500">{c.duration_months} months</div>
                </div>
                <div className="text-base font-bold text-emerald-700">₹{c.default_fee.toLocaleString()}</div>
              </div>
            ))}
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
            <h4 className="font-bold text-slate-900 text-sm">Active Batches — Assign / Change Faculty ({batches.length})</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
              {batches.map((b) => (
                <div key={b.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-800">{b.batch_code}</div>
                    <div className="text-slate-500">{b.timing}</div>
                  </div>
                  <select
                    value={b.faculty_id}
                    onChange={(e) => handleReassignFaculty(b.id, e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs font-semibold text-indigo-700"
                  >
                    {facultyList.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
            <h4 className="font-bold text-slate-900 text-sm">Faculty Directory ({facultyList.length})</h4>
            <form onSubmit={handleAddFaculty} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input required placeholder="Faculty Name" value={facultyForm.name} onChange={(e) => setFacultyForm({ ...facultyForm, name: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              <input required placeholder="Specialization" value={facultyForm.specialization} onChange={(e) => setFacultyForm({ ...facultyForm, specialization: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              <input required placeholder="Phone" value={facultyForm.phone} onChange={(e) => setFacultyForm({ ...facultyForm, phone: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              <button type="submit" className="inline-flex items-center justify-center gap-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg">
                <Plus className="w-4 h-4" /> Add Faculty
              </button>
            </form>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              {facultyList.map((f) => (
                <div key={f.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-800">{f.name}</div>
                    <div className="text-slate-500">{f.specialization} • {f.phone}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteFaculty(f.id)}
                    className="px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 rounded"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value, color }) {
  return (
    <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <div className="text-xs text-slate-500">{label}</div>
        <div className="text-lg font-bold text-slate-900">{value}</div>
      </div>
    </div>
  );
}
