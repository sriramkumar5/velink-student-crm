import { useState } from 'react';
import { Lock, Mail, ShieldCheck, AlertCircle, PhoneCall, GraduationCap, Building2 } from 'lucide-react';
import { apiFetch, setAuth } from '../lib/api';

const TEST_ACCOUNTS = [
  { role: 'Telecaller', email: 'telecaller@velink.in', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { role: 'Counsellor', email: 'counsellor@velink.in', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { role: 'Coordinator', email: 'coordinator@velink.in', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { role: 'Admin', email: 'admin@velink.in', color: 'bg-slate-100 text-slate-700 border-slate-300' },
];

const WORKFLOW_STEPS = [
  { icon: PhoneCall, title: '1. Telecaller', desc: 'Capture enquiries, log calls & schedule follow-ups' },
  { icon: GraduationCap, title: '2. Counsellor', desc: 'Counselling remarks, fee setup & unique Student ID' },
  { icon: Building2, title: '3. Centre Coordinator', desc: 'Payments, daily attendance, progress & complaints' },
];

export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('telecaller@velink.in');
  const [password, setPassword] = useState('velink123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuth(data.access_token, data.user);
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">
      {/* Left Brand & Workflow Panel */}
      <div className="lg:w-1/2 bg-gradient-to-br from-emerald-950 via-emerald-900 to-indigo-950 text-white p-8 lg:p-14 flex flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center font-bold text-lg text-emerald-300">
            V
          </div>
          <span className="font-bold text-lg tracking-tight">Velink</span>
        </div>

        <div className="my-10 space-y-6">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold mb-3">
              Connected Academic Operations
            </span>
            <h1 className="text-3xl lg:text-4xl font-bold leading-tight">
              Student Lifecycle CRM
            </h1>
            <p className="text-emerald-100/80 text-sm mt-2 max-w-md">
              Seamless end-to-end student management from first enquiry to registration, fee ledger, and daily centre coordination.
            </p>
          </div>

          <div className="space-y-3 max-w-md">
            {WORKFLOW_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="p-3.5 rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 flex items-start gap-3"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/25 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-emerald-300" />
                  </div>
                  <div>
                    <div className="font-semibold text-sm">{step.title}</div>
                    <div className="text-xs text-emerald-100/75">{step.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="text-xs text-emerald-200/60">
          Velink Technical Assessment • Role-Based Access Control
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 lg:p-12 bg-slate-50">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 p-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900">Welcome back</h2>
            <p className="text-xs text-slate-500 mt-1">Sign in to access your role-specific CRM workspace</p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold rounded-lg text-sm transition shadow-sm"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Quick Role-Wise Test Logins (Password: velink123)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {TEST_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('velink123');
                  }}
                  className={`text-left px-3 py-2 rounded-lg border text-xs font-medium transition hover:opacity-85 ${acc.color}`}
                >
                  <div className="font-bold">{acc.role}</div>
                  <div className="truncate opacity-80">{acc.email}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
