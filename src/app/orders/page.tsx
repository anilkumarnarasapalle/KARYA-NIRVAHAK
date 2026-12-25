'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, Package, Store } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { Order } from '@/types';
import { formatINR, formatShortDate } from '@/utils/format';

export default function OrdersPage() {
  const { user } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    fetch('/api/orders?scope=customer')
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []))
      .finally(() => setLoading(false));
  }, [user]);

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

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-slate-900">My Rental Orders &amp; History</h1>
        <Link href="/explore" className="text-xs font-bold text-blue-600 hover:underline">
          + New Rental Booking
        </Link>
      </div>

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
          {orders.map((ord) => (
            <Link
              key={ord.id}
              href={`/orders/${ord.id}`}
              className="block bg-white rounded-2xl border border-slate-200 hover:border-blue-400 shadow-sm p-5 transition"
            >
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

              <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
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
          ))}
        </div>
      )}
    </div>
  );
}
