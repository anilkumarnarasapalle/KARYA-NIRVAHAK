'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, Minus, Plus, ShoppingCart, Sparkles, Store } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { Product } from '@/types';
import { addDays, formatINR } from '@/utils/format';

interface PackageItemRow {
  categorySlug: string;
  label: string;
  recommendedQty: number;
  reason: string;
  selectedProduct: Product;
  alternatives: Product[];
  included?: boolean;
}

const EVENT_TYPES = [
  'Wedding',
  'Birthday',
  'Engagement',
  'Function',
  'College Event',
  'Corporate Event',
  'Housewarming',
  'Festival',
  'Other',
];

const GUEST_PRESETS = [50, 100, 250, 500, 1000];

function BuildEventContent() {
  const { location, user, refreshCart, toast } = useApp();
  const router = useRouter();
  const searchParams = useSearchParams();

  const today = new Date().toISOString().slice(0, 10);
  const [eventType, setEventType] = useState(searchParams.get('eventType') || 'Wedding');
  const [guests, setGuests] = useState(Number(searchParams.get('guests') || 500));
  const [days, setDays] = useState(2);
  const [startDate, setStartDate] = useState(addDays(today, 7));
  const [rows, setRows] = useState<PackageItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetch(
      `/api/event-package?eventType=${encodeURIComponent(eventType)}&guests=${guests}&days=${days}&lat=${location.lat}&lng=${location.lng}`
    )
      .then((r) => r.json())
      .then((d) => {
        setRows(
          (d.packageItems || []).map((item: PackageItemRow) => ({
            ...item,
            included: true,
          }))
        );
      })
      .finally(() => setLoading(false));
  }, [eventType, guests, days, location.lat, location.lng]);

  const updateQty = (idx: number, qty: number) => {
    setRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, recommendedQty: Math.max(1, qty) } : r))
    );
  };

  const swapProduct = (idx: number, productId: string) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const found = r.alternatives.find((a) => a.id === productId);
        return found ? { ...r, selectedProduct: found } : r;
      })
    );
  };

  const toggleInclude = (idx: number) => {
    setRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, included: !r.included } : r))
    );
  };

  const activeRows = rows.filter((r) => r.included);
  const estRental = activeRows.reduce(
    (s, r) =>
      s +
      r.selectedProduct.rentalPrice *
        r.recommendedQty *
        (r.selectedProduct.pricingUnit === 'event' ? 1 : days),
    0
  );
  const estDeposit = activeRows.reduce(
    (s, r) => s + r.selectedProduct.securityDeposit * r.recommendedQty,
    0
  );

  const addAllToCart = async () => {
    if (!user) {
      toast('Please sign in first to book this package.', 'info');
      router.push('/auth');
      return;
    }
    setAdding(true);
    const endDate = addDays(startDate, days - 1);
    let added = 0;
    for (const r of activeRows) {
      const qty = Math.min(r.recommendedQty, r.selectedProduct.availableQuantity);
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: r.selectedProduct.id,
          quantity: Math.max(r.selectedProduct.minQuantity, qty),
          eventDate: startDate,
          startDate,
          endDate,
        }),
      });
      if (res.ok) added += 1;
    }
    await refreshCart();
    setAdding(false);
    toast(`Added ${added} package items to your cart!`, 'success');
    router.push('/cart');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 text-white rounded-3xl p-6 sm:p-8 shadow-lg">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-white/20 px-3 py-1 rounded-full">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Smart Event Package Builder
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">Build My Event</h1>
        <p className="text-sm text-blue-100 mt-1">
          Select your event type and guest count — Karya Nirvahak matches real nearby inventory and calculates everything you need.
        </p>

        <div className="grid md:grid-cols-12 gap-4 mt-6 bg-white/10 backdrop-blur rounded-2xl p-4 border border-white/15">
          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-blue-100 mb-1.5">Event Type</label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-white text-slate-900 text-sm font-semibold"
            >
              {EVENT_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs font-bold text-blue-100 mb-1.5">Number of Guests</label>
            <div className="flex flex-wrap gap-1.5">
              {GUEST_PRESETS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGuests(g)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    guests === g ? 'bg-amber-400 text-slate-950' : 'bg-white/20 text-white hover:bg-white/30'
                  }`}
                >
                  {g === 1000 ? '1000+' : g}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-3 grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-blue-100 mb-1.5">Event Date</label>
              <input
                type="date"
                value={startDate}
                min={today}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-white text-slate-900 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-blue-100 mb-1.5">Days</label>
              <input
                type="number"
                min={1}
                max={14}
                value={days}
                onChange={(e) => setDays(Math.max(1, Number(e.target.value || 1)))}
                className="w-full px-2.5 py-2 rounded-xl bg-white text-slate-900 text-xs font-semibold"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-3">
          {loading ? (
            <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
          ) : rows.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3 shadow-sm">
              <Store className="w-10 h-10 text-violet-600 mx-auto" />
              <div className="font-extrabold text-base text-slate-900">
                No Shop Inventory Listed Yet
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Once local rental shops register and publish products, Build My Event will automatically match real stock for your {guests} guests. You can still estimate costs in the Rental Calculator.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <a
                  href="/calculator"
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
                >
                  Open Rental Calculator
                </a>
                <a
                  href="/vendor"
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
                >
                  Register Shop Inventory
                </a>
              </div>
            </div>
          ) : (
            rows.map((r, idx) => (
              <div
                key={r.categorySlug}
                className={`bg-white rounded-2xl border p-4 shadow-sm transition ${
                  r.included ? 'border-slate-200' : 'border-slate-100 opacity-55'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <button
                    type="button"
                    onClick={() => toggleInclude(idx)}
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                      r.included ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300'
                    }`}
                  >
                    {r.included && <Check className="w-4 h-4" />}
                  </button>

                  <img
                    src={r.selectedProduct.images[0]}
                    alt={r.selectedProduct.name}
                    className="w-20 h-16 rounded-xl object-cover border shrink-0"
                  />

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-[11px] font-bold text-violet-700">{r.label} — {r.reason}</div>
                    <div className="font-bold text-sm text-slate-900">{r.selectedProduct.name}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Store className="w-3 h-3" /> {r.selectedProduct.shopName} ({r.selectedProduct.distanceKm} km)
                      </span>
                      <span>• {formatINR(r.selectedProduct.rentalPrice)}/{r.selectedProduct.pricingUnit}</span>
                    </div>

                    {r.alternatives.length > 1 && (
                      <select
                        value={r.selectedProduct.id}
                        onChange={(e) => swapProduct(idx, e.target.value)}
                        className="mt-1 px-2 py-1 rounded-lg border border-slate-200 text-xs bg-slate-50"
                      >
                        {r.alternatives.map((alt) => (
                          <option key={alt.id} value={alt.id}>
                            {alt.name} — {alt.shopName} ({formatINR(alt.rentalPrice)}/{alt.pricingUnit})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center border border-slate-300 rounded-xl bg-white">
                      <button
                        type="button"
                        onClick={() => updateQty(idx, r.recommendedQty - (r.recommendedQty >= 20 ? 10 : 1))}
                        className="p-1.5 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        value={r.recommendedQty}
                        onChange={(e) => updateQty(idx, Number(e.target.value || 1))}
                        className="w-14 text-center text-xs font-bold focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => updateQty(idx, r.recommendedQty + (r.recommendedQty >= 20 ? 10 : 1))}
                        className="p-1.5 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4 sticky top-28">
          <h2 className="font-extrabold text-lg text-slate-900">
            {eventType} Package ({guests} Guests)
          </h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Selected Categories</span>
              <span className="font-bold">{activeRows.length} items</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Estimated Rental ({days}d)</span>
              <span className="font-bold text-slate-900">{formatINR(estRental)}</span>
            </div>
            <div className="flex justify-between text-violet-700 font-semibold">
              <span>Estimated Security Deposit</span>
              <span>{formatINR(estDeposit)}</span>
            </div>
            <div className="border-t border-slate-200 pt-2 flex justify-between text-base font-extrabold text-slate-900">
              <span>Package Estimate</span>
              <span>{formatINR(estRental + estDeposit)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={adding || activeRows.length === 0}
            onClick={addAllToCart}
            className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow cursor-pointer disabled:opacity-50"
          >
            <ShoppingCart className="w-4 h-4" />
            {adding ? 'Adding to Cart...' : 'Add Entire Package to Cart'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function BuildEventPage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto p-8 text-sm">Loading package builder...</div>}>
      <BuildEventContent />
    </Suspense>
  );
}
