'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Lock, Mail, MapPin, Phone, Shield, Store, User as UserIcon } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { PRESET_LOCATIONS } from '@/services/location';

export default function AuthPage() {
  const { user, refreshUser, toast } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [role, setRole] = useState<'customer' | 'vendor'>('customer');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace(user.role === 'admin' ? '/admin' : user.role === 'vendor' ? '/vendor' : '/');
    }
  }, [user, router]);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [selectedLoc, setSelectedLoc] = useState(PRESET_LOCATIONS[0]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast(data.error || 'Login failed', 'error');
          return;
        }
        await refreshUser();
        toast(`Welcome back, ${data.user.name}!`, 'success');
        router.push(data.user.role === 'vendor' ? '/vendor' : data.user.role === 'admin' ? '/admin' : '/');
      } else {
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            email,
            phone,
            password,
            role,
            address,
            city: selectedLoc.city,
            area: selectedLoc.area,
            pincode: selectedLoc.pincode,
            lat: selectedLoc.lat,
            lng: selectedLoc.lng,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast(data.error || 'Signup failed', 'error');
          return;
        }
        await refreshUser();
        toast(`Account created! Welcome to Karya Nirvahak, ${data.user.name}.`, 'success');
        router.push(role === 'vendor' ? '/vendor' : '/');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 sm:py-12 grid md:grid-cols-12 gap-8 items-start">
      <div className="md:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="flex gap-2 bg-slate-100 p-1 rounded-xl mb-6">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2 rounded-lg text-sm font-bold transition cursor-pointer ${
              mode === 'login' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`flex-1 py-2 rounded-lg text-sm font-bold transition cursor-pointer ${
              mode === 'signup' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'login' ? (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email or Phone Number
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or 10-digit phone"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">I want to join as</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRole('customer')}
                    className={`p-3 rounded-xl border text-left text-xs transition cursor-pointer ${
                      role === 'customer'
                        ? 'border-blue-600 bg-blue-50 text-blue-800 font-bold'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <UserIcon className="w-4 h-4 mb-1" />
                    Customer (Rent Items)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('vendor')}
                    className={`p-3 rounded-xl border text-left text-xs transition cursor-pointer ${
                      role === 'vendor'
                        ? 'border-violet-600 bg-violet-50 text-violet-800 font-bold'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Store className="w-4 h-4 mb-1" />
                    Business Owner (Rentals / Hall / Catering)
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number *</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Password *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Delivery Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House/Plot No, Street, Landmark"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  <MapPin className="w-3.5 h-3.5 inline mr-1 text-blue-600" /> City / Area Location
                </label>
                <select
                  value={selectedLoc.label}
                  onChange={(e) => {
                    const found = PRESET_LOCATIONS.find((l) => l.label === e.target.value);
                    if (found) setSelectedLoc(found);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none bg-white"
                >
                  {PRESET_LOCATIONS.map((loc) => (
                    <option key={loc.label} value={loc.label}>
                      {loc.label}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow transition cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In to Karya Nirvahak' : 'Create Account'}
          </button>
        </form>
      </div>

      {/* Marketplace Benefits Panel */}
      <div className="md:col-span-5 bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-3xl p-6 space-y-4 shadow-xl">
        <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full text-amber-300">
          Karya Nirvahak Marketplace
        </span>
        <h2 className="text-xl font-extrabold">One Account for Every Event Need</h2>
        <p className="text-xs text-slate-300">
          Sign in or register to discover verified rental shops, function halls, catering teams, and
          photo studios near your PIN code.
        </p>

        <div className="space-y-3 text-xs text-slate-200">
          <div className="bg-white/10 rounded-2xl p-3.5 border border-white/10 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-white">Live Availability &amp; Instant Advance Booking</div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                Lock chairs, tents, sound systems, halls, catering plates, and camera crews for exact event dates.
              </div>
            </div>
          </div>
          <div className="bg-white/10 rounded-2xl p-3.5 border border-white/10 flex items-start gap-2.5">
            <Store className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-white">Register Your Rental, Hall, Catering or Studio</div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                Create a Business Owner account to list inventory, receive advance payouts, and manage deliveries.
              </div>
            </div>
          </div>
          <div className="bg-white/10 rounded-2xl p-3.5 border border-white/10 flex items-start gap-2.5">
            <Shield className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-white">Protected Deposits &amp; Order Tracking</div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                Track preparation, dispatch, pickup, and transparent security deposit settlement from one dashboard.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
