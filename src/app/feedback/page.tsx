'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, MessageSquareHeart, Send, Star } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { PlatformFeedback } from '@/types';
import { formatShortDate } from '@/utils/format';

const CATEGORIES = [
  { id: 'general', label: 'General Experience' },
  { id: 'rentals', label: 'Rental Items & Inventory' },
  { id: 'halls_catering_studio', label: 'Function Halls / Catering / Studios' },
  { id: 'payments_otp', label: 'Payments, Advance & Checkout' },
  { id: 'bug', label: 'Bug / Issue Report' },
  { id: 'feature', label: 'New Feature Request' },
];

export default function FeedbackPage() {
  const { user, toast } = useApp();
  const [feedbacks, setFeedbacks] = useState<PlatformFeedback[]>([]);
  const [stats, setStats] = useState<{ totalCount: number; avgRating: number }>({ totalCount: 0, avgRating: 0 });
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [category, setCategory] = useState('general');
  const [rating, setRating] = useState(5);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadFeedbacks = useCallback(async () => {
    try {
      const res = await fetch('/api/feedback');
      if (res.ok) {
        const d = await res.json();
        setFeedbacks(d.feedbacks || []);
        setStats(d.stats || { totalCount: 0, avgRating: 0 });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeedbacks();
  }, [loadFeedbacks]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: user?.name || name,
          contact: user ? user.phone : contact,
          category,
          rating,
          subject,
          message,
          pageUrl: '/feedback',
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || 'Failed to submit feedback', 'error');
        return;
      }
      toast('Thank you! Your feedback has been saved.', 'success');
      setSubject('');
      setMessage('');
      setRating(5);
      loadFeedbacks();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="bg-gradient-to-r from-indigo-700 via-blue-700 to-violet-700 text-white rounded-3xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full text-amber-300">
            <MessageSquareHeart className="w-3.5 h-3.5" /> Community Feedbacks
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Share Your Feedback with Karya Nirvahak</h1>
          <p className="text-xs sm:text-sm text-blue-100">
            Rate the marketplace, suggest improvements, or report issues directly to the admin team.
          </p>
        </div>
        <div className="bg-white/15 backdrop-blur rounded-2xl px-5 py-3 text-center border border-white/20">
          <div className="text-2xl font-black flex items-center justify-center gap-1">
            {stats.avgRating || '5.0'} <Star className="w-5 h-5 fill-amber-300 text-amber-300" />
          </div>
          <div className="text-[11px] text-blue-100">{stats.totalCount} total feedback(s)</div>
        </div>
      </div>

      <div className="grid md:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="md:col-span-6 bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-extrabold text-slate-900">Submit Feedback</h2>

          <div>
            <div className="text-xs font-bold text-slate-700 mb-1.5">Overall Experience Rating *</div>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    className={`w-7 h-7 ${
                      n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
              <span className="text-xs font-bold text-slate-600 ml-1">{rating} / 5 Stars</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {!user && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Your Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Optional name"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone / Email</label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Optional contact"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Faster search by PIN code or new hall filter"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Feedback Details *</label>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share what worked well, suggestions, or any issue you noticed..."
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </form>

        <div className="md:col-span-6 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900">Recent Feedbacks &amp; Admin Replies</h2>
          {loading ? (
            <div className="h-40 rounded-2xl bg-slate-200 animate-pulse" />
          ) : feedbacks.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No feedbacks posted yet — be the first to share your thoughts!
            </div>
          ) : (
            feedbacks.map((fb) => (
              <div key={fb.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{fb.userName}</div>
                    <div className="text-[11px] text-slate-400">
                      {fb.category} • {formatShortDate(fb.createdAt)}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                    {fb.rating} ★
                  </span>
                </div>
                {fb.subject && <div className="text-xs font-bold text-slate-800">{fb.subject}</div>}
                <p className="text-xs text-slate-600 leading-relaxed">{fb.message}</p>
                {fb.adminReply && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-xs text-emerald-900 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>Admin Response:</strong> {fb.adminReply}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
