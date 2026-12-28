import { useEffect, useState } from 'react';
import { Upload, RefreshCw, Trash2, Plus, Search, BookOpenCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch, getToken } from '../lib/api';

export default function KnowledgeBasePage() {
  const [docs, setDocs] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Courses');
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const [faqForm, setFaqForm] = useState({ question: '', answer: '', category: 'FAQ' });

  async function loadAll() {
    setError('');
    try {
      const q = search ? `?search=${encodeURIComponent(search)}` : '';
      const [dRes, fRes] = await Promise.all([
        apiFetch(`/ai/knowledge/documents${q}`),
        apiFetch('/ai/knowledge/faqs'),
      ]);
      setDocs(dRes.documents || []);
      setFaqs(fRes.faqs || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    const t = setTimeout(loadAll, 200);
    return () => clearTimeout(t);
  }, [search]);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  }

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', category);
      const res = await fetch('/api/ai/knowledge/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Upload failed');
      notify(`Indexed "${data.document_name}" (${data.chunk_count} chunks)`);
      loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleReindex(id) {
    setError('');
    try {
      await apiFetch(`/ai/knowledge/documents/${id}/reindex`, { method: 'POST' });
      notify('Document re-indexed');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteDoc(id) {
    setError('');
    try {
      await apiFetch(`/ai/knowledge/documents/${id}`, { method: 'DELETE' });
      notify('Document & vectors deleted');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddFaq(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/ai/knowledge/faqs', {
        method: 'POST',
        body: JSON.stringify(faqForm),
      });
      setFaqForm({ question: '', answer: '', category: 'FAQ' });
      notify('FAQ added & indexed');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteFaq(id) {
    try {
      await apiFetch(`/ai/knowledge/faqs/${id}`, { method: 'DELETE' });
      notify('FAQ deleted');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <BookOpenCheck className="w-6 h-6 text-emerald-600" /> AI Knowledge Base (Admin)
        </h2>
        <p className="text-sm text-slate-500">Upload approved Velink brochures (PDF, TXT, DOCX) & manage FAQs for the RAG Chatbot</p>
      </div>

      {toast && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      {/* Upload & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search documents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="Courses">Courses</option>
            <option value="Admissions">Admissions</option>
            <option value="Schedules">Schedules</option>
            <option value="General">General</option>
          </select>
          <label className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Indexing...' : 'Upload PDF/TXT/DOCX'}</span>
            <input type="file" accept=".pdf,.txt,.docx" onChange={handleUpload} disabled={uploading} className="hidden" />
          </label>
        </div>
      </div>

      {/* Documents Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Document Name</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">Chunks</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {docs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">No documents uploaded yet.</td>
              </tr>
            ) : (
              docs.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{d.document_name}</td>
                  <td className="px-4 py-3 text-slate-600">{d.category}</td>
                  <td className="px-4 py-3 text-slate-600">{d.chunk_count}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      d.status === 'Indexed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {d.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button onClick={() => handleReindex(d.id)} className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-semibold">
                      <RefreshCw className="w-3 h-3" /> Re-index
                    </button>
                    <button onClick={() => handleDeleteDoc(d.id)} className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-700 rounded-lg text-xs font-semibold">
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Manual FAQs */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h3 className="font-bold text-slate-900">Manual FAQ Entries</h3>
        <form onSubmit={handleAddFaq} className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input
            required
            placeholder="Question..."
            value={faqForm.question}
            onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            required
            placeholder="Verified answer..."
            value={faqForm.answer}
            onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}
            className="md:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <button type="submit" className="inline-flex items-center justify-center gap-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg">
            <Plus className="w-4 h-4" /> Add FAQ
          </button>
        </form>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {faqs.map((f) => (
            <div key={f.id} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex justify-between items-start gap-3">
              <div className="text-xs space-y-1">
                <div className="font-bold text-slate-900">{f.question}</div>
                <div className="text-slate-600">{f.answer}</div>
              </div>
              <button onClick={() => handleDeleteFaq(f.id)} className="text-slate-400 hover:text-red-600 shrink-0">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
