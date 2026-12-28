import { useEffect, useRef, useState } from 'react';
import { Bot, Send, X, Trash2, MessageSquare, FileText, Loader2, AlertCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';

const WELCOME_MSG =
  "Hello! I'm Velink AI Assistant. I can help you with courses, fees, admissions, batch schedules and other training-related questions. How can I help you today?";

const SUGGESTED_QUESTIONS = [
  'Explore available courses',
  'Check course fees',
  'Understand admission process',
  'Find batch schedules',
  'Get course recommendations',
];

export default function AiAssistant() {
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: WELCOME_MSG, sources: [] },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, loading]);

  async function sendMessage(text) {
    const q = (text ?? input).trim();
    if (!q || loading) return;

    setError('');
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: q, sources: [] }]);
    setLoading(true);

    try {
      const res = await apiFetch('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: q, conversation_id: conversationId }),
      });
      setConversationId(res.conversation_id);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.answer, sources: res.sources || [] },
      ]);
    } catch (err) {
      setError(err.message || 'Failed to get AI response.');
    } finally {
      setLoading(false);
    }
  }

  async function handleClear() {
    if (conversationId) {
      await apiFetch(`/ai/conversations/${conversationId}`, { method: 'DELETE' }).catch(() => {});
    }
    setConversationId(null);
    setError('');
    setMessages([{ role: 'assistant', content: WELCOME_MSG, sources: [] }]);
  }

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open Velink AI Assistant"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-emerald-600 to-indigo-700 text-white font-semibold text-sm shadow-xl hover:scale-105 transition print:hidden"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Velink Assistant</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] sm:w-[400px] h-[560px] max-h-[85vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden print:hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-emerald-800 to-indigo-900 text-white px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
                <Bot className="w-4 h-4 text-emerald-300" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">Velink AI Assistant</div>
                <div className="text-[11px] text-emerald-200 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" /> RAG Grounded
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={handleClear} title="Clear chat" className="p-1.5 hover:bg-white/15 rounded-lg">
                <Trash2 className="w-4 h-4" />
              </button>
              <button onClick={() => setOpen(false)} title="Close" className="p-1.5 hover:bg-white/15 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-emerald-600 text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-sm'
                  }`}
                >
                  {m.content}
                </div>
                {m.sources && m.sources.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5 max-w-[85%]">
                    {m.sources.map((s, sIdx) => (
                      <span
                        key={sIdx}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-medium"
                      >
                        <FileText className="w-2.5 h-2.5" />
                        {s.document_name} (p.{s.page})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {!loading && messages[messages.length - 1]?.role === 'assistant' && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    onClick={() => sendMessage(q)}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 font-medium transition"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500 bg-white border border-slate-200 rounded-xl px-3 py-2 w-fit">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                Searching Velink knowledge base...
              </div>
            )}

            {error && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              placeholder="Ask about courses, fees, batches..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              className="flex-1 px-3 py-2 border border-slate-300 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl transition"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
