'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Calculator, Sparkles } from 'lucide-react';
import { formatINR } from '@/utils/format';

export default function CalculatorPage() {
  const [guests, setGuests] = useState(300);
  const [days, setDays] = useState(2);
  const [chairs, setChairs] = useState(300);
  const [tables, setTables] = useState(30);
  const [tentSqFt, setTentSqFt] = useState(2400);
  const [utensilSets, setUtensilSets] = useState(300);
  const [decorLevel, setDecorLevel] = useState<'basic' | 'standard' | 'grand'>('standard');
  const [distanceKm, setDistanceKm] = useState(5);

  const chairCost = chairs * 15 * days;
  const tableCost = tables * 150 * days;
  const tentCost = Math.round((tentSqFt / 1200) * 2800 * days);
  const utensilCost = utensilSets * 12 * days;
  const decorCost = decorLevel === 'grand' ? 18000 : decorLevel === 'standard' ? 6500 : 2500;

  const estimatedRental = chairCost + tableCost + tentCost + utensilCost + decorCost;
  const deliveryCost = 350 + Math.round(distanceKm * 45);
  const additionalServices = Math.round(estimatedRental * 0.06); // setup & service
  const securityDeposit = Math.round(estimatedRental * 0.35);
  const totalEstimate = estimatedRental + deliveryCost + additionalServices + securityDeposit;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2">
            <Calculator className="w-7 h-7 text-blue-600" /> Event Rental Cost Calculator
          </h1>
          <p className="text-sm text-slate-500">
            Adjust guest count, tent area, seating, utensils &amp; distance for an instant budget estimate.
          </p>
        </div>
        <Link
          href={`/build-event?guests=${guests}`}
          className="px-4 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Sparkles className="w-4 h-4" /> Match Live Shops
        </Link>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 shadow-sm grid sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Number of Guests</label>
            <input
              type="number"
              min={20}
              value={guests}
              onChange={(e) => {
                const g = Math.max(20, Number(e.target.value || 20));
                setGuests(g);
                setChairs(g);
                setTables(Math.ceil(g / 10));
                setUtensilSets(g);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Rental Duration (Days)</label>
            <input
              type="number"
              min={1}
              value={days}
              onChange={(e) => setDays(Math.max(1, Number(e.target.value || 1)))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Chairs Required</label>
            <input
              type="number"
              min={0}
              value={chairs}
              onChange={(e) => setChairs(Math.max(0, Number(e.target.value || 0)))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Tables Required</label>
            <input
              type="number"
              min={0}
              value={tables}
              onChange={(e) => setTables(Math.max(0, Number(e.target.value || 0)))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Tent Size (sq.ft)</label>
            <input
              type="number"
              step={300}
              min={0}
              value={tentSqFt}
              onChange={(e) => setTentSqFt(Math.max(0, Number(e.target.value || 0)))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Utensil / Plate Sets</label>
            <input
              type="number"
              min={0}
              value={utensilSets}
              onChange={(e) => setUtensilSets(Math.max(0, Number(e.target.value || 0)))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Decoration Package</label>
            <select
              value={decorLevel}
              onChange={(e) => setDecorLevel(e.target.value as 'basic' | 'standard' | 'grand')}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
            >
              <option value="basic">Basic Backdrop (₹2,500)</option>
              <option value="standard">Floral Stage &amp; Arch (₹6,500)</option>
              <option value="grand">Grand Wedding Mandap (₹18,000)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Delivery Distance (km)</label>
            <input
              type="number"
              min={1}
              value={distanceKm}
              onChange={(e) => setDistanceKm(Math.max(1, Number(e.target.value || 1)))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 to-blue-950 text-white rounded-3xl p-6 shadow-xl space-y-3">
          <h2 className="font-extrabold text-lg">Estimated Rental Cost</h2>
          <div className="space-y-2 text-xs text-slate-200 border-b border-white/15 pb-3">
            <div className="flex justify-between"><span>Chairs ({chairs} × {days}d)</span><span>{formatINR(chairCost)}</span></div>
            <div className="flex justify-between"><span>Tables ({tables} × {days}d)</span><span>{formatINR(tableCost)}</span></div>
            <div className="flex justify-between"><span>Tent ({tentSqFt} sq.ft)</span><span>{formatINR(tentCost)}</span></div>
            <div className="flex justify-between"><span>Dining &amp; Utensils</span><span>{formatINR(utensilCost)}</span></div>
            <div className="flex justify-between"><span>Decorations</span><span>{formatINR(decorCost)}</span></div>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span>Estimated Rental</span><strong>{formatINR(estimatedRental)}</strong></div>
            <div className="flex justify-between"><span>Delivery ({distanceKm} km)</span><strong>{formatINR(deliveryCost)}</strong></div>
            <div className="flex justify-between"><span>Additional Setup &amp; Service</span><strong>{formatINR(additionalServices)}</strong></div>
            <div className="flex justify-between text-amber-300"><span>Refundable Security Deposit</span><strong>{formatINR(securityDeposit)}</strong></div>
            <div className="border-t border-white/20 pt-3 flex justify-between text-xl font-black">
              <span>Total Estimate</span>
              <span>{formatINR(totalEstimate)}</span>
            </div>
          </div>

          <Link
            href="/explore"
            className="block text-center mt-4 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm"
          >
            Find Nearby Shops for This Budget
          </Link>
        </div>
      </div>
    </div>
  );
}
