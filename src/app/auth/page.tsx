'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Shield,
  Sparkles,
  Store,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { PRESET_LOCATIONS } from '@/services/location';

interface OtpChannelState {
  challengeId: string;
  target: string;
  deliveryStatus: string;
  provider: string;
  previewOtp?: string;
  otpInput: string;
  verifiedToken: string;
}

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

  // 2-step 6-digit OTP verification state for signup
  const [signupStep, setSignupStep] = useState<'details' | 'otp'>('details');
  const [phoneOtpState, setPhoneOtpState] = useState<OtpChannelState | null>(null);
  const [emailOtpState, setEmailOtpState] = useState<OtpChannelState | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verifyingChannel, setVerifyingChannel] = useState<'phone' | 'email' | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const resetOtpFlow = () => {
    setSignupStep('details');
    setPhoneOtpState(null);
    setEmailOtpState(null);
    setResendCooldown(0);
  };

  const safeReadJson = async (res: Response): Promise<Record<string, unknown>> => {
    try {
      return (await res.json()) as Record<string, unknown>;
    } catch {
      return {};
    }
  };

  const requestSignupOtps = async (channel: 'both' | 'phone' | 'email' = 'both') => {
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, email: email.trim(), channel }),
      });
      const data = await safeReadJson(res);
      if (!res.ok) {
        toast(String(data.error || 'Could not send OTP. Please check your details.'), 'error');
        return false;
      }

      const phoneData = data.phone as Record<string, unknown> | undefined;
      const emailData = data.email as Record<string, unknown> | undefined;

      if (phoneData) {
        setPhoneOtpState({
          challengeId: String(phoneData.challengeId),
          target: String(phoneData.target),
          deliveryStatus: String(phoneData.deliveryStatus),
          provider: String(phoneData.provider),
          previewOtp: phoneData.previewOtp ? String(phoneData.previewOtp) : undefined,
          otpInput: '',
          verifiedToken: '',
        });
      }
      if (emailData) {
        setEmailOtpState({
          challengeId: String(emailData.challengeId),
          target: String(emailData.target),
          deliveryStatus: String(emailData.deliveryStatus),
          provider: String(emailData.provider),
          previewOtp: emailData.previewOtp ? String(emailData.previewOtp) : undefined,
          otpInput: '',
          verifiedToken: '',
        });
      } else if (channel === 'both' && !email.trim()) {
        setEmailOtpState(null);
      }

      setResendCooldown(30);
      return true;
    } catch {
      toast('Network error while sending OTP. Please try again.', 'error');
      return false;
    }
  };

  const verifySingleChannelOtp = async (
    channel: 'phone' | 'email',
    state: OtpChannelState
  ): Promise<string | null> => {
    if (state.verifiedToken) return state.verifiedToken;
    const cleanOtp = state.otpInput.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      toast(`Please enter the 6-digit ${channel === 'phone' ? 'mobile' : 'email'} OTP.`, 'error');
      return null;
    }
    setVerifyingChannel(channel);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel,
          challengeId: state.challengeId,
          target: state.target,
          otp: cleanOtp,
        }),
      });
      const data = await safeReadJson(res);
      if (!res.ok || !data.verificationToken) {
        toast(String(data.error || `Invalid ${channel} OTP`), 'error');
        return null;
      }
      const token = String(data.verificationToken);
      if (channel === 'phone') {
        setPhoneOtpState((prev) => (prev ? { ...prev, verifiedToken: token } : prev));
      } else {
        setEmailOtpState((prev) => (prev ? { ...prev, verifiedToken: token } : prev));
      }
      toast(`${channel === 'phone' ? 'Mobile number' : 'Email'} verified!`, 'success');
      return token;
    } catch {
      toast('Could not verify OTP due to connection error. Try again.', 'error');
      return null;
    } finally {
      setVerifyingChannel(null);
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

      if (signupStep === 'details') {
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
        const ok = await requestSignupOtps('both');
        if (ok) {
          setSignupStep('otp');
          toast(
            email.trim()
              ? '6-digit OTPs sent to your mobile number and email!'
              : '6-digit verification OTP sent to your mobile number!',
            'success'
          );
        }
        return;
      }

      if (!phoneOtpState) {
        toast('Mobile OTP session expired. Please request a new OTP.', 'error');
        setSignupStep('details');
        return;
      }

      const phoneToken = await verifySingleChannelOtp('phone', phoneOtpState);
      if (!phoneToken) return;

      let emailToken = '';
      if (email.trim() && emailOtpState) {
        const verifiedEmailToken = await verifySingleChannelOtp('email', emailOtpState);
        if (!verifiedEmailToken) return;
        emailToken = verifiedEmailToken;
      }

      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          phoneVerificationToken: phoneToken,
          emailVerificationToken: emailToken,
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
              {mode === 'login' ? 'Welcome Back to Karya Nirvahak' : 'Create Your Account'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {mode === 'login'
                ? 'Sign in with your registered email or mobile number'
                : 'Quick 2-step registration with 6-digit OTP verification'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold border border-blue-200 shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Instant Access
          </span>
        </div>

        <div className="flex gap-2 bg-slate-100 p-1.5 rounded-2xl mb-6 border border-slate-200/60">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              resetOtpFlow();
            }}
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
          ) : signupStep === 'details' ? (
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
                    Mobile Number * <span className="text-[11px] font-medium text-blue-600">(6-digit OTP)</span>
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
                  <p className="text-[11px] text-slate-500 mt-1">
                    If provided, a 6-digit OTP will also verify your email.
                  </p>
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
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                <div>
                  <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-blue-600" /> Step 2 of 2: Verify 6-Digit OTP
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Account for <span className="font-semibold text-slate-700">{name}</span> ({role === 'vendor' ? 'Business Owner' : 'Customer'})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetOtpFlow}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Edit Details
                </button>
              </div>

              {phoneOtpState && (
                <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5 bg-white">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                      <Phone className="w-4 h-4 text-blue-600" />
                      Mobile OTP: <span className="font-mono text-slate-900">{phoneOtpState.target}</span>
                    </div>
                    {phoneOtpState.verifiedToken ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                        <BadgeCheck className="w-3.5 h-3.5" /> Verified
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                        Required
                      </span>
                    )}
                  </div>

                  {!phoneOtpState.verifiedToken && (
                    <>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={phoneOtpState.otpInput}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                            setPhoneOtpState((prev) => (prev ? { ...prev, otpInput: val } : prev));
                          }}
                          placeholder="Enter 6-digit SMS OTP"
                          className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono tracking-[0.3em] text-center focus:border-blue-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={verifyingChannel === 'phone' || phoneOtpState.otpInput.length !== 6}
                          onClick={() => void verifySingleChannelOtp('phone', phoneOtpState)}
                          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {verifyingChannel === 'phone' ? 'Checking...' : 'Verify'}
                        </button>
                      </div>

                      {phoneOtpState.previewOtp && (
                        <div className="flex items-center justify-between gap-2 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 text-[11px] text-blue-900">
                          <span>
                            SMS Preview OTP ({phoneOtpState.provider}):{' '}
                            <strong className="font-mono text-sm tracking-widest">{phoneOtpState.previewOtp}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPhoneOtpState((prev) =>
                                prev ? { ...prev, otpInput: prev.previewOtp || '' } : prev
                              )
                            }
                            className="font-bold underline cursor-pointer shrink-0"
                          >
                            Auto-fill
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {emailOtpState ? (
                <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5 bg-white">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800 min-w-0">
                      <Mail className="w-4 h-4 text-violet-600 shrink-0" />
                      <span className="truncate">Email OTP: {emailOtpState.target}</span>
                    </div>
                    {emailOtpState.verifiedToken ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold shrink-0">
                        <BadgeCheck className="w-3.5 h-3.5" /> Verified
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-violet-700 bg-violet-50 px-2 py-0.5 rounded-full border border-violet-200 shrink-0">
                        Email Entered
                      </span>
                    )}
                  </div>

                  {!emailOtpState.verifiedToken && (
                    <>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={emailOtpState.otpInput}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                            setEmailOtpState((prev) => (prev ? { ...prev, otpInput: val } : prev));
                          }}
                          placeholder="Enter 6-digit Email OTP"
                          className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono tracking-[0.3em] text-center focus:border-blue-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={verifyingChannel === 'email' || emailOtpState.otpInput.length !== 6}
                          onClick={() => void verifySingleChannelOtp('email', emailOtpState)}
                          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {verifyingChannel === 'email' ? 'Checking...' : 'Verify'}
                        </button>
                      </div>

                      {emailOtpState.previewOtp && (
                        <div className="flex items-center justify-between gap-2 bg-violet-50 border border-violet-200 rounded-xl px-3 py-2 text-[11px] text-violet-900">
                          <span>
                            Email Preview OTP ({emailOtpState.provider}):{' '}
                            <strong className="font-mono text-sm tracking-widest">{emailOtpState.previewOtp}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setEmailOtpState((prev) =>
                                prev ? { ...prev, otpInput: prev.previewOtp || '' } : prev
                              )
                            }
                            className="font-bold underline cursor-pointer shrink-0"
                          >
                            Auto-fill
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                  Email skipped (optional) — only mobile OTP verification is needed.
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Didn&apos;t receive the 6-digit code?</span>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || loading}
                  onClick={async () => {
                    const ok = await requestSignupOtps('both');
                    if (ok) toast('Fresh 6-digit OTP sent!', 'success');
                  }}
                  className="inline-flex items-center gap-1 font-bold text-blue-600 hover:text-blue-700 disabled:text-slate-400 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                </button>
              </div>
            </div>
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
              : signupStep === 'details'
              ? 'Send 6-Digit OTP & Continue'
              : 'Verify 6-Digit OTP & Create Account'}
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
          Sign in or verify your mobile number via 6-digit OTP (email optional) to book verified rental
          shops, function halls, catering teams, and photo studios near your PIN code.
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
