import { Layers, ShieldCheck, BarChart3, Users, ArrowRight, PhoneCall, GraduationCap, Building2 } from 'lucide-react';

export default function HomePage({ onGetStarted }) {
  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* Navbar */}
      <header className="border-b border-white/10 bg-slate-950/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center font-bold text-slate-950">
              V
            </div>
            <span className="font-bold text-lg tracking-tight">Velink Student CRM</span>
          </div>
          <div className="flex items-center gap-6 text-sm text-slate-300">
            <a href="#features" className="hover:text-white hidden sm:inline">Features</a>
            <a href="#workflow" className="hover:text-white hidden sm:inline">Workflow</a>
            <button
              onClick={onGetStarted}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold transition"
            >
              Login
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="flex-1 flex items-center justify-center px-6 py-20 bg-gradient-to-br from-emerald-950/70 via-slate-950 to-indigo-950/70">
        <div className="max-w-4xl text-center space-y-6">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
            <Layers className="w-3.5 h-3.5" /> Connected Academic Operations
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-tight">
            Smart. Connected.{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-indigo-400">
              Growth Driven.
            </span>
          </h1>
          <p className="text-slate-300 text-base sm:text-lg max-w-2xl mx-auto">
            Manage your complete student lifecycle — from Telecaller enquiries and Counsellor admissions to Centre Coordination, Fee Ledgers, Attendance, and RAG AI Assistance.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              onClick={onGetStarted}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition shadow-lg shadow-emerald-500/20"
            >
              Get Started <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#workflow"
              className="px-6 py-3 rounded-xl border border-white/20 hover:bg-white/5 text-sm font-semibold transition"
            >
              Explore Workflow
            </a>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          { icon: Layers, title: 'Smart Assistant', desc: 'Grounded answers from approved Velink course brochures & FAQs.' },
          { icon: BarChart3, title: 'Smart Analytics', desc: 'Live conversion rates, revenue tracking & natural-language Q&A.' },
          { icon: ShieldCheck, title: 'Role-Based Access', desc: 'Dedicated portals for Admin, Telecaller, Counsellor & Coordinator.' },
          { icon: Users, title: 'Complete CRM', desc: 'Duplicate-safe Student IDs, fee ledger, daily attendance & complaints.' },
        ].map((f) => {
          const Icon = f.icon;
          return (
            <div key={f.title} className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
              <Icon className="w-6 h-6 text-emerald-400" />
              <h3 className="font-bold text-base">{f.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{f.desc}</p>
            </div>
          );
        })}
      </section>

      {/* Workflow */}
      <section id="workflow" className="border-t border-white/10 bg-slate-900/50 py-14 px-6">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-2">
            <PhoneCall className="w-7 h-7 text-emerald-400 mx-auto" />
            <div className="font-bold">1. Telecaller</div>
            <p className="text-xs text-slate-400">Enquiries, call logs, AI lead scoring & follow-ups</p>
          </div>
          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-2">
            <GraduationCap className="w-7 h-7 text-indigo-400 mx-auto" />
            <div className="font-bold">2. Counsellor</div>
            <p className="text-xs text-slate-400">Counselling notes, fee setup & unique VLK Student ID</p>
          </div>
          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-2">
            <Building2 className="w-7 h-7 text-amber-400 mx-auto" />
            <div className="font-bold">3. Centre Coordinator</div>
            <p className="text-xs text-slate-400">Payments, daily attendance, progress, ID cards & complaints</p>
          </div>
        </div>
      </section>
    </div>
  );
}
