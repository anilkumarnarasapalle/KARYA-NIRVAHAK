'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MessageSquare, Send } from 'lucide-react';
import { useApp } from '@/components/AppProvider';

interface Thread {
  threadId: string;
  shopId: string;
  shopName: string;
  shopLogo: string;
  peerName: string;
  lastMessage: string;
}

interface ChatMsg {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  content: string;
  created_at: string;
}

function MessagesContent() {
  const { user, toast } = useApp();
  const searchParams = useSearchParams();
  const targetShopId = searchParams.get('shopId') || '';

  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeThread, setActiveThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');

  const loadThreads = useCallback(async () => {
    if (!user) return;
    const res = await fetch(`/api/messages?shopId=${targetShopId}`);
    if (res.ok) {
      const d = await res.json();
      const list: Thread[] = d.threads || [];
      setThreads(list);
      if (targetShopId) {
        const match = list.find((t) => t.shopId === targetShopId);
        if (match) setActiveThread(match);
      } else if (!activeThread && list.length > 0) {
        setActiveThread(list[0]);
      }
    }
  }, [user, targetShopId, activeThread]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  const loadMessages = useCallback(async (threadId: string) => {
    const res = await fetch(`/api/messages?threadId=${encodeURIComponent(threadId)}`);
    if (res.ok) {
      const d = await res.json();
      setMessages(d.messages || []);
    }
  }, []);

  useEffect(() => {
    if (activeThread) {
      loadMessages(activeThread.threadId);
    }
  }, [activeThread, loadMessages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !activeThread) return;
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        threadId: activeThread.threadId,
        shopId: activeThread.shopId,
        content: text.trim(),
      }),
    });
    if (!res.ok) {
      toast('Could not send message', 'error');
      return;
    }
    setText('');
    await loadMessages(activeThread.threadId);
    await loadThreads();
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-3">
        <MessageSquare className="w-12 h-12 text-blue-600 mx-auto" />
        <h1 className="text-xl font-bold">Sign in to chat with rental shops</h1>
        <Link href="/auth" className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
      <h1 className="text-2xl font-extrabold text-slate-900 mb-4">Messages with Rental Shops</h1>
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm grid md:grid-cols-12 overflow-hidden min-h-[520px]">
        <div className="md:col-span-4 border-r border-slate-200 divide-y divide-slate-100">
          {threads.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              No chats yet. Open any shop or product page and click &ldquo;Chat with Shop&rdquo;.
            </div>
          ) : (
            threads.map((t) => (
              <button
                key={t.threadId}
                type="button"
                onClick={() => setActiveThread(t)}
                className={`w-full p-4 flex items-center gap-3 text-left hover:bg-slate-50 cursor-pointer ${
                  activeThread?.threadId === t.threadId ? 'bg-blue-50/80' : ''
                }`}
              >
                <img src={t.shopLogo} alt="" className="w-10 h-10 rounded-xl object-cover border" />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-xs text-slate-900 truncate">{t.shopName}</div>
                  <div className="text-[11px] text-slate-500 truncate">{t.lastMessage}</div>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="md:col-span-8 flex flex-col">
          {activeThread ? (
            <>
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <div className="font-bold text-sm text-slate-900">{activeThread.shopName}</div>
                <Link href={`/shops/${activeThread.shopId}`} className="text-xs font-semibold text-blue-600 hover:underline">
                  Visit Shop →
                </Link>
              </div>
              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[380px] bg-slate-50/50">
                {messages.map((m) => {
                  const mine = m.sender_id === user.id;
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-md px-3.5 py-2.5 rounded-2xl text-xs ${
                          mine ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-800'
                        }`}
                      >
                        {m.content}
                      </div>
                      <span className="text-[10px] text-slate-400 mt-0.5">{m.sender_name}</span>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={sendMessage} className="p-3 border-t border-slate-200 flex gap-2">
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Ask about availability, custom sizes, or setup..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
                />
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs flex items-center gap-1 cursor-pointer">
                  <Send className="w-4 h-4" /> Send
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
              Select a conversation to begin chatting.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto p-8 text-sm">Loading messages...</div>}>
      <MessagesContent />
    </Suspense>
  );
}
