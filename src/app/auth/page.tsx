'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  Shield,
  Sparkles,
  Store,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { PRESET_LOCATIONS } from '@/services/location';

export default function AuthPage() {
  const { user, refreshUser, toast } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [role, setRole] = useState<'customer' | 'vendor'>('customer');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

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

  const safeReadJson = async (res: Response): Promise<Record<string, unknown>> => {
    try {
      return (await res.json()) as Record<string, unknown>;
    } catch {
      return {};
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        if (!identifier.trim() || !password) {
          toast('Please enter your email or mobile number and password.', 'error');
          return;
        }
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: identifier.trim(), password }),
        });
        const data = await safeReadJson(res);
        if (!res.ok || !data.user) {
          toast(String(data.error || 'Sign in failed. Please check your credentials.'), 'error');
          return;
        }
        const signedUser = data.user as { name: string; role: string };
        await refreshUser();
        toast(`Welcome back, ${signedUser.name}!`, 'success');
        router.refresh();
        router.push(
          signedUser.role === 'vendor' ? '/vendor' : signedUser.role === 'admin' ? '/admin' : '/'
        );
        return;
      }

      if (!name.trim() || name.trim().length < 2) {
        toast('Please enter your full name.', 'error');
        return;
      }
      if (phone.replace(/\D/g, '').length < 10) {
        toast('Please enter a valid 10-digit mobile number.', 'error');
        return;
      }
      if (password.length < 6) {
        toast('Password must be at least 6 characters.', 'error');
        return;
      }

      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          role,
          address: address.trim(),
          city: selectedLoc.city,
          area: selectedLoc.area,
          pincode: selectedLoc.pincode,
          lat: selectedLoc.lat,
          lng: selectedLoc.lng,
        }),
      });
      const data = await safeReadJson(res);
      if (!res.ok || !data.user) {
        toast(String(data.error || 'Could not create account. Please try again.'), 'error');
        return;
      }
      const createdUser = data.user as { name: string };
      await refreshUser();
      toast(`Successfully created account! Welcome, ${createdUser.name}.`, 'success');
      router.refresh();
      router.push(role === 'vendor' ? '/vendor' : '/');
    } catch {
      toast('Connection error while authenticating. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 sm:py-12 grid md:grid-cols-12 gap-8 items-start">
      <div className="md:col-span-7 bg-white rounded-3xl border border-slate-200/90 shadow-lg p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-blue-600 via-violet-600 to-amber-500" />
        <div className="mb-5 flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {mode === 'login'
                ? 'Sign in with your registered email or mobile number'
                : 'Quick registration — start renting or listing immediately'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold border border-blue-200 shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Instant Access
          </span>
        </div>

        <div className="flex gap-2 bg-slate-100 p-1.5 rounded-2xl mb-6 border border-slate-200/60">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
              mode === 'login'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
              mode === 'signup'
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md'
                : 'text-slate-600 hover:text-slate-900'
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
                  Email or Mobile Number
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-blue-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or 10-digit mobile"
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-violet-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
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
                    className={`p-3.5 rounded-2xl border-2 text-left text-xs transition cursor-pointer ${
                      role === 'customer'
                        ? 'border-blue-600 bg-blue-50 text-blue-900 font-bold shadow-sm'
                        : 'border-slate-200 text-slate-600 hover:border-blue-200'
                    }`}
                  >
                    <UserIcon className="w-4 h-4 mb-1.5 text-blue-600" />
                    Customer (Rent &amp; Book Events)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('vendor')}
                    className={`p-3.5 rounded-2xl border-2 text-left text-xs transition cursor-pointer ${
                      role === 'vendor'
                        ? 'border-violet-600 bg-violet-50 text-violet-900 font-bold shadow-sm'
                        : 'border-slate-200 text-slate-600 hover:border-violet-200'
                    }`}
                  >
                    <Store className="w-4 h-4 mb-1.5 text-violet-600" />
                    Business Owner (Rentals / Hall / Catering / Studio)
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mobile Number *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Email Address <span className="text-[11px] font-medium text-slate-400">(Optional)</span>
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com (optional)"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Password *</label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full px-3 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label="Toggle password visibility"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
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
            className={`w-full py-3.5 rounded-2xl text-white font-extrabold text-sm shadow-lg transition cursor-pointer disabled:opacity-60 ${
              mode === 'login'
                ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:brightness-110'
                : 'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-pink-600 hover:brightness-110'
            }`}
          >
            {loading
              ? 'Processing...'
              : mode === 'login'
              ? 'Sign In to Karya Nirvahak'
              : 'Create Account & Continue'}
          </button>
        </form>
      </div>

      {/* Marketplace Benefits Panel */}
      <div className="md:col-span-5 bg-gradient-to-br from-indigo-950 via-violet-950 to-slate-900 text-white rounded-3xl p-6 sm:p-7 space-y-4 shadow-2xl border border-indigo-800/40">
        <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-amber-400/20 px-3 py-1 rounded-full text-amber-300 border border-amber-400/30">
          Karya Nirvahak Marketplace
        </span>
        <h2 className="text-xl font-extrabold">One Account for Every Event Need</h2>
        <p className="text-xs text-slate-300">
          Sign in or create your account in seconds (email optional) to book verified rental shops,
          function halls, catering teams, and photo studios near your PIN code.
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
                Create a Business Owner account to list inventory, manage shop availability, and receive advance payouts.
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
