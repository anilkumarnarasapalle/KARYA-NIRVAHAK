'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, CheckCircle2, Package, Star, Store } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { Order } from '@/types';
import { formatINR, formatShortDate } from '@/utils/format';

export default function OrdersPage() {
  const { user, toast } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeRateOrderId, setActiveRateOrderId] = useState<string | null>(null);
  const [quickStars, setQuickStars] = useState<Record<string, number>>({});
  const [quickComments, setQuickComments] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const loadOrders = useCallback(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    fetch('/api/orders?scope=customer')
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []))
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    loadOrders();
    const onLiveRefresh = () => loadOrders();
    window.addEventListener('kn-live-refresh', onLiveRefresh);
    return () => window.removeEventListener('kn-live-refresh', onLiveRefresh);
  }, [loadOrders]);

  const submitQuickRating = async (orderId: string, starsOverride?: number) => {
    const stars = starsOverride ?? quickStars[orderId] ?? 5;
    setSubmittingId(orderId);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          shopRating: stars,
          productRating: stars,
          deliveryRating: stars,
          comment: quickComments[orderId] || '',
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || 'Could not submit rating', 'error');
        return;
      }
      toast(`Thank you for rating ${stars}★!`, 'success');
      setActiveRateOrderId(null);
      loadOrders();
    } finally {
      setSubmittingId(null);
    }
  };

  if (!user && !loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-3">
        <Package className="w-12 h-12 text-blue-600 mx-auto" />
        <h1 className="text-2xl font-extrabold">Sign in to track your rental orders</h1>
        <Link href="/auth" className="inline-block px-6 py-3 rounded-xl bg-blue-600 text-white font-bold text-sm">
          Sign In to Continue
        </Link>
      </div>
    );
  }

  const unratedCount = orders.filter((o) => !o.hasReviewed).length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-slate-900">My Rental Orders &amp; History</h1>
        <Link href="/explore" className="text-xs font-bold text-blue-600 hover:underline">
          + New Rental Booking
        </Link>
      </div>

      {!loading && unratedCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-bold">
            <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
            You have {unratedCount} order(s) waiting for your rating — tap stars on any order below to rate!
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-200 animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <div className="text-4xl">📦</div>
          <h2 className="font-bold text-lg">No rental orders yet</h2>
          <Link href="/explore" className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">
            Explore Nearby Shops
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((ord) => {
            const selectedStar = quickStars[ord.id] ?? 5;
            const isExpanded = activeRateOrderId === ord.id;
            return (
              <div
                key={ord.id}
                className="bg-white rounded-2xl border border-slate-200 hover:border-blue-400 shadow-sm p-5 transition space-y-3"
              >
                <Link href={`/orders/${ord.id}`} className="block space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <span className="font-black text-blue-700 text-sm">{ord.orderNumber}</span>
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <Store className="w-3.5 h-3.5" /> {ord.shopName}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full ${
                        ord.status === 'Order Completed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : ord.status === 'Cancelled' || ord.status === 'Rejected'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900">
                        {(ord.items || []).map((i) => `${i.quantity}x ${i.productName}`).join(', ')}
                      </div>
                      <div className="text-slate-500 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        Delivery: {formatShortDate(ord.deliveryDate)} ({ord.deliveryTime}) → Pickup: {formatShortDate(ord.pickupDate)}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="font-bold text-slate-900 text-sm">{formatINR(ord.totalAmount)}</div>
                        <div className="text-slate-500">
                          Advance: {formatINR(ord.advancePaid)} • Balance: {formatINR(ord.remainingAmount)}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </div>
                </Link>

                {/* Rating prompt asked on EVERY order */}
                <div className="pt-3 border-t border-slate-100">
                  {ord.hasReviewed ? (
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 font-bold">
                        <CheckCircle2 className="w-4 h-4" /> Your Rating: {ord.userRating || 5} ★
                      </span>
                      <Link href={`/orders/${ord.id}`} className="text-blue-600 font-bold hover:underline">
                        View Order Details →
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold text-slate-700">Rate this order:</span>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => {
                                  setQuickStars((p) => ({ ...p, [ord.id]: n }));
                                  setActiveRateOrderId(ord.id);
                                }}
                                className="cursor-pointer p-0.5"
                                title={`Rate ${n} stars`}
                              >
                                <Star
                                  className={`w-4 h-4 ${
                                    n <= selectedStar ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveRateOrderId((cur) => (cur === ord.id ? null : ord.id))
                          }
                          className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                        >
                          {isExpanded ? 'Hide rating box' : 'Write Review / Submit ★'}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="flex flex-col sm:flex-row gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <input
                            type="text"
                            value={quickComments[ord.id] || ''}
                            onChange={(e) =>
                              setQuickComments((p) => ({ ...p, [ord.id]: e.target.value }))
                            }
                            placeholder={`Share quick review for ${ord.shopName} (optional)...`}
                            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                          />
                          <button
                            type="button"
                            disabled={submittingId === ord.id}
                            onClick={() => void submitQuickRating(ord.id, selectedStar)}
                            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0"
                          >
                            {submittingId === ord.id ? 'Saving...' : `Submit ${selectedStar}★ Rating`}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
