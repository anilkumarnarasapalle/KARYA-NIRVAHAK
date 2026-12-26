'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bot,
  ExternalLink,
  EyeOff,
  GripVertical,
  MessageSquareHeart,
  Send,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { useApp } from './AppProvider';

interface ChatCard {
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
}

interface ChatLink {
  label: string;
  href: string;
}

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  cards?: ChatCard[];
  links?: ChatLink[];
  suggestions?: string[];
}

const DEFAULT_SUGGESTIONS = [
  'Track & rate my orders',
  'Function halls near me',
  'Best photo studios nearby',
  'How does 6-digit OTP signup work?',
  'Show active coupon codes',
];

export function HelpAssistant() {
  const { user, location, toast, assistantHidden, setAssistantHidden } = useApp();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'assistant' | 'feedback'>('assistant');

  // Draggable viewport position (top-left coordinates in px when dragged)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const dragStateRef = useRef<{
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    dragging: boolean;
    moved: boolean;
  }>({
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
    dragging: false,
    moved: false,
  });
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Chat state
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome_bot',
      sender: 'bot',
      text: 'Namaste! I am the Karya Nirvahak AI Help Assistant. Ask me about rental items, function halls, catering, photo studios, your orders & ratings, OTP verification, or UPI/COD payments.',
      suggestions: DEFAULT_SUGGESTIONS,
    },
  ]);

  // Quick Feedback state
  const [fbRating, setFbRating] = useState(5);
  const [fbCategory, setFbCategory] = useState('general');
  const [fbSubject, setFbSubject] = useState('');
  const [fbMessage, setFbMessage] = useState('');
  const [fbSubmitting, setFbSubmitting] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('kn_assistant_pos');
      if (raw) {
        const parsed = JSON.parse(raw) as { x?: number; y?: number };
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          setPos({
            x: Math.min(Math.max(8, parsed.x), Math.max(8, window.innerWidth - 180)),
            y: Math.min(Math.max(8, parsed.y), Math.max(8, window.innerHeight - 90)),
          });
        }
      }
    } catch {
      // ignore
    }

    const handleResetPos = () => {
      setPos(null);
      try {
        localStorage.removeItem('kn_assistant_pos');
      } catch {
        // ignore
      }
    };
    const handleOpenEvent = () => {
      setAssistantHidden(false);
      setOpen(true);
    };

    window.addEventListener('kn-reset-assistant-pos', handleResetPos);
    window.addEventListener('kn-open-assistant', handleOpenEvent);
    return () => {
      window.removeEventListener('kn-reset-assistant-pos', handleResetPos);
      window.removeEventListener('kn-open-assistant', handleOpenEvent);
    };
  }, [setAssistantHidden]);

  useEffect(() => {
    if (open && tab === 'assistant') {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, tab]);

  const startDrag = (e: React.PointerEvent<HTMLElement>) => {
    // Allow interactive buttons inside header/pill to work cleanly when not dragging
    const target = e.target as HTMLElement;
    if (target.closest('[data-no-drag="true"]')) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    dragStateRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      dragging: true,
      moved: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const onDragMove = (e: React.PointerEvent<HTMLElement>) => {
    const st = dragStateRef.current;
    if (!st.dragging) return;
    const dx = e.clientX - st.startClientX;
    const dy = e.clientY - st.startClientY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      st.moved = true;
    }
    if (!st.moved) return;

    const elW = containerRef.current?.offsetWidth || 210;
    const elH = containerRef.current?.offsetHeight || 52;
    const nextX = Math.min(Math.max(8, st.originX + dx), Math.max(8, window.innerWidth - elW - 8));
    const nextY = Math.min(Math.max(8, st.originY + dy), Math.max(8, window.innerHeight - elH - 8));
    setPos({ x: nextX, y: nextY });
  };

  const endDrag = (e: React.PointerEvent<HTMLElement>) => {
    const st = dragStateRef.current;
    if (!st.dragging) return;
    st.dragging = false;
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    if (st.moved && pos) {
      try {
        localStorage.setItem('kn_assistant_pos', JSON.stringify(pos));
      } catch {
        // ignore
      }
    }
  };

  const askBot = async (question: string) => {
    const clean = question.trim();
    if (!clean || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      sender: 'user',
      text: clean,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          city: location.city,
          pincode: location.pincode,
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `b_${Date.now()}`,
          sender: 'bot',
          text:
            data.reply ||
            data.error ||
            'Sorry, I could not understand that. Try asking about shops, orders, or payments.',
          cards: data.cards || [],
          links: data.links || [],
          suggestions: data.suggestions || [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b_err_${Date.now()}`,
          sender: 'bot',
          text: 'Network error reaching the assistant. Please try again in a moment.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const submitQuickFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbMessage.trim() || fbSubmitting) return;
    setFbSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: fbRating,
          category: fbCategory,
          subject: fbSubject,
          message: fbMessage,
          pageUrl: pathname || '/',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Could not submit feedback', 'error');
        return;
      }
      toast('Thank you! Your feedback has been submitted.', 'success');
      setFbSubject('');
      setFbMessage('');
      setFbRating(5);
      setOpen(false);
    } finally {
      setFbSubmitting(false);
    }
  };

  if (assistantHidden || pathname?.startsWith('/admin')) return null;

  const positionStyle: React.CSSProperties = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px`, right: 'auto', bottom: 'auto' }
    : {};

  return (
    <div
      ref={containerRef}
      data-no-translate="true"
      style={positionStyle}
      className={`fixed z-[110] ${pos ? '' : 'bottom-20 md:bottom-6 right-4 md:right-6'}`}
    >
      {open ? (
        <div className="w-[calc(100vw-2rem)] sm:w-96 max-h-[78vh] bg-white rounded-3xl border border-indigo-200 shadow-2xl flex flex-col overflow-hidden">
          {/* Draggable Header */}
          <div
            onPointerDown={startDrag}
            onPointerMove={onDragMove}
            onPointerUp={endDrag}
            className="bg-gradient-to-r from-indigo-700 via-violet-700 to-fuchsia-600 text-white p-3.5 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing touch-none select-none"
            title="Drag to move Help Assistant"
          >
            <div className="flex items-center gap-2 min-w-0">
              <GripVertical className="w-4 h-4 text-white/70 shrink-0" />
              <div className="w-8 h-8 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 text-amber-300" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-sm leading-tight truncate">Karya Nirvahak Help AI</div>
                <div className="text-[11px] text-blue-100 truncate">
                  {user ? `Hi ${user.name.split(' ')[0]} • Drag me` : '24×7 Assistant • Drag to move'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1" data-no-drag="true">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setAssistantHidden(true);
                  toast('Help Assistant hidden. Restore anytime from Top-Left Menu or Settings.', 'info');
                }}
                aria-label="Hide help assistant"
                title="Hide Help Assistant"
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer flex items-center gap-1 text-[11px] font-bold"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hide</span>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Minimize help assistant"
                title="Minimize"
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1.5 bg-slate-100 border-b border-slate-200">
            <button
              type="button"
              onClick={() => setTab('assistant')}
              className={`py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                tab === 'assistant' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> AI Chat Bot
            </button>
            <button
              type="button"
              onClick={() => setTab('feedback')}
              className={`py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                tab === 'feedback' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              <MessageSquareHeart className="w-3.5 h-3.5" /> Feedback
            </button>
          </div>

          {tab === 'assistant' ? (
            <>
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50/70 min-h-[260px] max-h-[46vh]">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                        m.sender === 'user'
                          ? 'bg-blue-600 text-white rounded-br-sm'
                          : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                      }`}
                    >
                      {m.text}
                    </div>

                    {m.cards && m.cards.length > 0 && (
                      <div className="mt-2 space-y-1.5 w-[92%]">
                        {m.cards.map((c, idx) => (
                          <Link
                            key={`${m.id}_c_${idx}`}
                            href={c.href}
                            onClick={() => setOpen(false)}
                            className="block bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-xl p-2.5 transition shadow-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-xs text-slate-900 truncate">{c.title}</span>
                              {c.badge && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 shrink-0">
                                  {c.badge}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 truncate">{c.subtitle}</div>
                          </Link>
                        ))}
                      </div>
                    )}

                    {m.links && m.links.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.links.map((l) => (
                          <Link
                            key={l.href + l.label}
                            href={l.href}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold"
                          >
                            {l.label} <ExternalLink className="w-3 h-3" />
                          </Link>
                        ))}
                      </div>
                    )}

                    {m.suggestions && m.suggestions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.suggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => void askBot(s)}
                            className="px-2.5 py-1 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold cursor-pointer transition"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {sending && (
                  <div className="text-xs text-slate-400 italic px-1">Assistant is checking live listings...</div>
                )}
                <div ref={listEndRef} />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void askBot(input);
                }}
                className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about chairs, halls, orders, OTP..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <form onSubmit={submitQuickFeedback} className="p-4 space-y-3 overflow-y-auto">
              <div>
                <div className="text-xs font-bold text-slate-700 mb-1">Rate Karya Nirvahak</div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setFbRating(n)}
                      className="cursor-pointer p-0.5"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          n <= fbRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-slate-600 ml-1">{fbRating}/5</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={fbCategory}
                  onChange={(e) => setFbCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="general">General Marketplace Experience</option>
                  <option value="rentals">Rental Items &amp; Pricing</option>
                  <option value="halls_catering_studio">Function Halls / Catering / Photo Studios</option>
                  <option value="payments_otp">Payments, Advance &amp; OTP Verification</option>
                  <option value="bug">Report a Problem / Bug</option>
                  <option value="feature">Suggest a New Feature</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  value={fbSubject}
                  onChange={(e) => setFbSubject(e.target.value)}
                  placeholder="Short title (optional)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Your Feedback *</label>
                <textarea
                  required
                  rows={3}
                  value={fbMessage}
                  onChange={(e) => setFbMessage(e.target.value)}
                  placeholder="Tell us what you loved or how we can improve..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <Link
                  href="/feedback"
                  onClick={() => setOpen(false)}
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  Feedback Page →
                </Link>
                <button
                  type="submit"
                  disabled={fbSubmitting}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {fbSubmitting ? 'Sending...' : 'Submit Feedback'}
                </button>
              </div>
            </form>
          )}
        </div>
      ) : (
        <div
          onPointerDown={startDrag}
          onPointerMove={onDragMove}
          onPointerUp={endDrag}
          onClick={() => {
            if (dragStateRef.current.moved) return;
            setOpen(true);
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setOpen(true);
          }}
          title="Drag to move • Click to open Help AI & Feedback"
          className="inline-flex items-center gap-1.5 pl-2.5 pr-2 py-2.5 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:brightness-110 text-white shadow-xl hover:shadow-2xl transition-all cursor-grab active:cursor-grabbing touch-none select-none font-extrabold text-xs sm:text-sm border border-white/25"
        >
          <GripVertical className="w-4 h-4 text-white/75 shrink-0" />
          <Bot className="w-5 h-5 text-amber-300 shrink-0" />
          <span className="pr-1">Help AI</span>
          <button
            type="button"
            data-no-drag="true"
            onClick={(e) => {
              e.stopPropagation();
              setAssistantHidden(true);
              toast('Help Assistant hidden. Restore anytime from Top-Left Menu or Settings.', 'info');
            }}
            aria-label="Hide Help Assistant"
            title="Hide Help Assistant"
            className="w-6 h-6 rounded-full bg-black/20 hover:bg-black/40 flex items-center justify-center transition cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
