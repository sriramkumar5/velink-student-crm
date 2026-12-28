import { useEffect, useState } from 'react';
import { PhoneCall, GraduationCap, Building2, LogOut, BookOpenCheck, LayoutDashboard } from 'lucide-react';
import { apiFetch, clearAuth, getStoredUser } from './lib/api';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import AdminOverviewPage from './pages/AdminOverviewPage';
import TelecallerPage from './pages/TelecallerPage';
import CounsellorPage from './pages/CounsellorPage';
import CoordinatorPage from './pages/CoordinatorPage';
import KnowledgeBasePage from './pages/KnowledgeBasePage';
import AiAssistant from './components/AiAssistant';

const NAV_ITEMS = [
  { id: 'admin', label: 'Admin Overview', icon: LayoutDashboard, roles: ['admin'] },
  { id: 'telecaller', label: 'Telecaller', icon: PhoneCall, roles: ['admin', 'telecaller'] },
  { id: 'counsellor', label: 'Counsellor', icon: GraduationCap, roles: ['admin', 'counsellor'] },
  { id: 'coordinator', label: 'Centre Coordinator', icon: Building2, roles: ['admin', 'coordinator'] },
  { id: 'knowledge', label: 'Knowledge Base', icon: BookOpenCheck, roles: ['admin'] },
];

export default function App() {
  const [user, setUser] = useState(() => getStoredUser());
  const [showLogin, setShowLogin] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    const u = getStoredUser();
    if (!u) return 'telecaller';
    return u.role === 'admin' ? 'admin' : u.role === 'coordinator' ? 'coordinator' : u.role === 'counsellor' ? 'counsellor' : 'telecaller';
  });
  const [catalog, setCatalog] = useState({ courses: [], batches: [] });

  useEffect(() => {
    if (!user) return;
    apiFetch('/meta/catalog').then(setCatalog).catch(() => {});
  }, [user]);

  function handleLogin(loggedInUser) {
    const defaultTab =
      loggedInUser.role === 'admin'
        ? 'admin'
        : loggedInUser.role === 'coordinator'
          ? 'coordinator'
          : loggedInUser.role === 'counsellor'
            ? 'counsellor'
            : 'telecaller';
    setActiveTab(defaultTab);
    setUser(loggedInUser);
  }

  if (!user) {
    return showLogin ? <LoginPage onLogin={handleLogin} /> : <HomePage onGetStarted={() => setShowLogin(true)} />;
  }

  const allowedTabs = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Sidebar */}
      <aside className="w-full md:w-64 md:sticky md:top-0 md:h-screen bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between">
        <div>
          <div className="p-5 border-b border-slate-200 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center">
              V
            </div>
            <div>
              <div className="font-bold text-slate-900 leading-tight">Velink CRM</div>
              <div className="text-[11px] text-slate-500">Student Lifecycle Portal</div>
            </div>
          </div>
          <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto">
            {allowedTabs.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap transition ${
                    active ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-900">{user.name}</div>
            <div className="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">{user.role}</div>
          </div>
          <button
            onClick={() => {
              clearAuth();
              setUser(null);
            }}
            title="Sign out"
            className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
        {activeTab === 'admin' && <AdminOverviewPage />}
        {activeTab === 'telecaller' && <TelecallerPage catalog={catalog} />}
        {activeTab === 'counsellor' && <CounsellorPage catalog={catalog} />}
        {activeTab === 'coordinator' && <CoordinatorPage />}
        {activeTab === 'knowledge' && <KnowledgeBasePage />}
      </main>
      <AiAssistant />
    </div>
  );
}
