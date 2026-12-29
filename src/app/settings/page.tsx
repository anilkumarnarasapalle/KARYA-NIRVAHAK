'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  Bot,
  Calculator,
  Check,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Globe,
  Heart,
  Mail,
  MapPin,
  MessageSquare,
  Moon,
  Package,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Settings,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { ImageUploader } from '@/components/ImageUploader';
import { LANGUAGES } from '@/i18n/translations';
import { PRESET_LOCATIONS } from '@/services/location';
import { LanguageCode, Order, ThemeMode } from '@/types';

interface ComplaintItem {
  id: string;
  orderNumber?: string;
  type: string;
  subject: string;
  description: string;
  status: string;
  resolutionNote?: string | null;
  createdAt: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function SettingsPage() {
  const {
    user,
    language,
    setLanguage,
    theme,
    setTheme,
    location,
    setLocation,
    cartCount,
    wishlistIds,
    assistantHidden,
    setAssistantHidden,
    refreshUser,
    toast,
  } = useApp();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedLocLabel, setSelectedLocLabel] = useState(location.label);
  const [notifOrders, setNotifOrders] = useState(true);
  const [notifChat, setNotifChat] = useState(true);
  const [notifEmail, setNotifEmail] = useState(true);
  const [notifSms, setNotifSms] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [deliveries, setDeliveries] = useState<
    Array<{
      id: string;
      channel: string;
      recipient: string;
      subject: string | null;
      body: string;
      provider: string;
      status: string;
      createdAt: string;
    }>
  >([]);

  // Activity & Raise Complaint state
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [cmpType, setCmpType] = useState('quality_issue');
  const [cmpOrderId, setCmpOrderId] = useState('');
  const [cmpSubject, setCmpSubject] = useState('');
  const [cmpDesc, setCmpDesc] = useState('');
  const [cmpImages, setCmpImages] = useState<string[]>([]);
  const [cmpSubmitting, setCmpSubmitting] = useState(false);

  // Android APK download & PWA prompt state
  const [apkDownloading, setApkDownloading] = useState(false);
  const [apkReadyTick, setApkReadyTick] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const loadComplaintsAndOrders = useCallback(async () => {
    if (!user) return;
    try {
      const [cmpRes, ordRes, notifRes] = await Promise.all([
        fetch('/api/complaints', { cache: 'no-store' }),
        fetch('/api/orders?scope=customer', { cache: 'no-store' }),
        fetch('/api/notifications', { cache: 'no-store' }),
      ]);
      if (cmpRes.ok) {
        const cd = await cmpRes.json();
        setComplaints(cd.complaints || []);
      }
      if (ordRes.ok) {
        const od = await ordRes.json();
        setMyOrders(od.orders || []);
      }
      if (notifRes.ok) {
        const nd = await notifRes.json();
        if (nd?.deliveries) setDeliveries(nd.deliveries);
      }
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone);
      setEmail(
        user.email.endsWith('@phone.karyanirvahak.in') || user.email.endsWith('@phone.eventkart.in')
          ? ''
          : user.email
      );
      setAddress(user.address);
      setNotifEmail(user.emailNotifications !== false);
      setNotifSms(user.smsNotifications !== false);
      void loadComplaintsAndOrders();
    }
    setSelectedLocLabel(location.label);
  }, [user, location.label, loadComplaintsAndOrders]);

  const sendTestAlert = async () => {
    setSendingTest(true);
    try {
      const res = await fetch('/api/notifications', { method: 'POST' });
      const d = await res.json();
      if (res.ok) {
        toast('Test Email & SMS alerts dispatched to your registered contact details!', 'success');
        void loadComplaintsAndOrders();
      } else {
        toast(d.error || 'Could not dispatch test alert', 'error');
      }
    } finally {
      setSendingTest(false);
    }
  };

  const handleLanguageSelect = async (code: LanguageCode) => {
    await setLanguage(code);
    const langObj = LANGUAGES.find((l) => l.code === code);
    toast(`App language switched to ${langObj?.nativeName || code}`, 'success');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const matchedLoc = PRESET_LOCATIONS.find((l) => l.label === selectedLocLabel) || location;
    setLocation(matchedLoc);

    if (!user) {
      toast('Location & language preferences saved!', 'success');
      return;
    }

    if (newPassword) {
      if (newPassword.length < 6) {
        toast('New password must be at least 6 characters.', 'error');
        return;
      }
      if (newPassword !== confirmPassword) {
        toast('New password and confirm password do not match.', 'error');
        return;
      }
      if (!currentPassword) {
        toast('Please enter your current password to change password.', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          email,
          address,
          city: matchedLoc.city,
          area: matchedLoc.area,
          pincode: matchedLoc.pincode,
          lat: matchedLoc.lat,
          lng: matchedLoc.lng,
          language,
          theme,
          emailNotifications: notifEmail,
          smsNotifications: notifSms,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        await refreshUser();
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        toast('Account details, location & preferences saved!', 'success');
      } else {
        toast(String(d.error || 'Could not save profile changes.'), 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleComplaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast('Please sign in first to submit a complaint.', 'error');
      return;
    }
    if (!cmpSubject.trim() || !cmpDesc.trim()) {
      toast('Please enter both a complaint subject and description.', 'error');
      return;
    }
    setCmpSubmitting(true);
    try {
      const matchedOrd = myOrders.find((o) => o.id === cmpOrderId);
      const res = await fetch('/api/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: cmpType,
          orderId: matchedOrd ? matchedOrd.id : null,
          shopId: matchedOrd ? matchedOrd.shopId : null,
          subject: cmpSubject.trim(),
          description: cmpDesc.trim(),
          evidenceImages: cmpImages,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || 'Could not submit complaint.', 'error');
        return;
      }
      toast('Complaint raised successfully! Admin team has been notified.', 'success');
      setCmpSubject('');
      setCmpDesc('');
      setCmpOrderId('');
      setCmpImages([]);
      await loadComplaintsAndOrders();
    } catch {
      toast('Connection error submitting complaint. Please try again.', 'error');
    } finally {
      setCmpSubmitting(false);
    }
  };

  const handleDownloadApk = async () => {
    setApkDownloading(true);
    setApkReadyTick(false);
    try {
      const checkRes = await fetch('/api/download-apk', { method: 'GET' });
      if (!checkRes.ok) {
        toast('APK download unavailable right now. Please try installing via PWA.', 'error');
        return;
      }
      const blob = await checkRes.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = 'KaryaNirvahak.apk';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
      setApkReadyTick(true);
      toast('Downloading KaryaNirvahak.apk (Android App)!', 'success');
    } catch {
      // Fallback direct navigation
      window.location.href = '/downloads/KaryaNirvahak.apk';
      toast('Starting KaryaNirvahak.apk download...', 'info');
    } finally {
      setApkDownloading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="bg-gradient-to-r from-indigo-900 via-blue-800 to-violet-800 text-white rounded-3xl p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shadow shrink-0">
            <Settings className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <h1 className="text-2xl font-black">Settings, Orders &amp; Support Hub</h1>
            <p className="text-xs sm:text-sm text-blue-100">
              Manage your orders, wishlist, complaints, language, theme, Help AI &amp; Android APK.
            </p>
          </div>
        </div>
        {user && (
          <div className="text-xs bg-white/15 px-3.5 py-2 rounded-2xl border border-white/15">
            <div className="font-bold">{user.name}</div>
            <div className="text-[11px] text-amber-200 capitalize">{user.role} • {location.city}</div>
          </div>
        )}
      </div>

      {/* Quick Customer Activity Shortcuts (My Orders, My Wishlist, Cart, Messages, etc.) */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="font-extrabold text-lg text-slate-900 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-violet-600" /> My Account &amp; Quick Shortcuts
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          {[
            {
              href: '/orders',
              label: 'My Orders',
              sub: user ? `${myOrders.length} bookings` : 'Track orders',
              icon: Package,
              grad: 'from-blue-600 to-indigo-600',
            },
            {
              href: '/wishlist',
              label: 'My Wishlist',
              sub: `${wishlistIds.length} saved`,
              icon: Heart,
              grad: 'from-rose-500 to-pink-600',
            },
            {
              href: '/cart',
              label: 'My Cart',
              sub: `${cartCount} items`,
              icon: ShoppingCart,
              grad: 'from-amber-500 to-orange-600',
            },
            {
              href: '/messages',
              label: 'Shop Chats',
              sub: 'Messages',
              icon: MessageSquare,
              grad: 'from-violet-600 to-purple-600',
            },
            {
              href: '/build-event',
              label: 'Build Event',
              sub: 'Smart pack',
              icon: Sparkles,
              grad: 'from-emerald-500 to-teal-600',
            },
            {
              href: '/calculator',
              label: 'Calculator',
              sub: 'Cost estimate',
              icon: Calculator,
              grad: 'from-cyan-500 to-blue-600',
            },
          ].map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="rounded-2xl border border-slate-200 hover:border-blue-400 p-3.5 flex flex-col justify-between gap-2 bg-slate-50/70 hover:bg-white hover:shadow-md transition group"
            >
              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${card.grad} text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition`}>
                <card.icon className="w-4 h-4" />
              </div>
              <div>
                <div className="font-extrabold text-slate-900">{card.label}</div>
                <div className="text-[11px] text-slate-500">{card.sub}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Appearance / Theme Mode Section */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-extrabold text-lg text-slate-900 flex items-center gap-2">
              {theme === 'dark' ? (
                <Moon className="w-5 h-5 text-violet-500" />
              ) : (
                <Sun className="w-5 h-5 text-amber-500" />
              )}
              Appearance &amp; Theme
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Switch between crisp Light Mode and comfortable Dark Mode across the entire app.
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
            {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => {
              void setTheme('light' as ThemeMode);
              toast('Switched to Light Mode', 'success');
            }}
            className={`p-4 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-4 ${
              theme === 'light'
                ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-100'
                : 'border-slate-200 hover:border-blue-300'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                <Sun className="w-6 h-6" />
              </div>
              <div>
                <div className="font-extrabold text-sm text-slate-900">Light Mode</div>
                <div className="text-xs text-slate-500">Clean bright marketplace canvas</div>
              </div>
            </div>
            <div className={`w-6 h-6 rounded-full flex items-center justify-center ${theme === 'light' ? 'bg-blue-600 text-white' : 'bg-slate-100'}`}>
              {theme === 'light' && <Check className="w-3.5 h-3.5" />}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              void setTheme('dark' as ThemeMode);
              toast('Switched to Dark Mode', 'success');
            }}
            className={`p-4 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-4 ${
              theme === 'dark'
                ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-100'
                : 'border-slate-200 hover:border-blue-300'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-slate-800 text-violet-300 flex items-center justify-center shrink-0">
                <Moon className="w-6 h-6" />
              </div>
              <div>
                <div className="font-extrabold text-sm text-slate-900">Dark Mode</div>
                <div className="text-xs text-slate-500">Low-glare deep slate theme</div>
              </div>
            </div>
            <div className={`w-6 h-6 rounded-full flex items-center justify-center ${theme === 'dark' ? 'bg-blue-600 text-white' : 'bg-slate-100'}`}>
              {theme === 'dark' && <Check className="w-3.5 h-3.5" />}
            </div>
          </button>
        </div>
      </section>

      {/* Language Preference Section */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-extrabold text-lg text-slate-900 flex items-center gap-2">
              <Globe className="w-5 h-5 text-blue-600" /> Language Preference
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose your preferred display language. The entire Karya Nirvahak app switches immediately.
            </p>
          </div>
          <span
            data-no-translate="true"
            className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 shrink-0"
          >
            {LANGUAGES.find((l) => l.code === language)?.nativeName}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3" data-no-translate="true">
          {LANGUAGES.map((lang) => {
            const active = language === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleLanguageSelect(lang.code)}
                className={`p-4 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between gap-2 ${
                  active
                    ? 'border-blue-600 bg-blue-50/80 ring-2 ring-blue-100'
                    : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div>
                    <div className="text-base font-extrabold text-slate-900">{lang.nativeName}</div>
                    <div className="text-[11px] font-semibold text-slate-500">{lang.englishName}</div>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                  </div>
                </div>
                <div className="text-[11px] text-slate-600 line-clamp-2 pt-1 border-t border-slate-200/70">
                  {lang.sample}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Help AI Assistant Display Controls */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center shrink-0 shadow">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-slate-900">
                Help AI Assistant Controls
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Drag the Help AI button anywhere on your screen, hide it when browsing, or reset its default corner position.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !assistantHidden;
                setAssistantHidden(next);
                toast(next ? 'Help Assistant hidden.' : 'Help Assistant visible!', 'info');
              }}
              className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer ${
                assistantHidden
                  ? 'bg-blue-600 text-white'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {assistantHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {assistantHidden ? 'Show Help AI' : 'Hide Help AI'}
            </button>
            <button
              type="button"
              onClick={() => {
                setAssistantHidden(false);
                window.dispatchEvent(new Event('kn-reset-assistant-pos'));
                toast('Help Assistant position reset to corner!', 'success');
              }}
              title="Reset dragged position"
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Position
            </button>
          </div>
        </div>
      </section>

      {/* Account & Default Location Settings */}
      <form onSubmit={handleSaveProfile} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="font-extrabold text-lg text-slate-900 flex items-center gap-2">
          <UserIcon className="w-5 h-5 text-violet-600" /> Profile, Contact Details &amp; Location
        </h2>

        <div className="grid sm:grid-cols-3 gap-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              disabled={!user}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile number"
              disabled={!user}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com (optional)"
              disabled={!user || Boolean(user.isMainAdmin)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 disabled:bg-slate-50"
            />
          </div>
        </div>

        {user && (
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="text-xs font-extrabold text-slate-800">Change Password (Optional)</div>
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 chars)"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              <MapPin className="w-3.5 h-3.5 inline mr-1 text-blue-600" /> Default City / Area
            </label>
            <select
              value={selectedLocLabel}
              onChange={(e) => setSelectedLocLabel(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
            >
              {PRESET_LOCATIONS.map((loc) => (
                <option key={loc.label} value={loc.label}>
                  {loc.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Default Street Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House/Plot No, Street"
              disabled={!user}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 disabled:bg-slate-50"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-emerald-600" /> Email &amp; SMS Alert Channels
            </h3>
            {user && (
              <button
                type="button"
                disabled={sendingTest}
                onClick={sendTestAlert}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {sendingTest ? 'Sending...' : 'Send Test Email & SMS'}
              </button>
            )}
          </div>
          {user && (
            <div className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 flex flex-wrap gap-4 border border-slate-200">
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-blue-600" /> Registered Email:{' '}
                <strong>
                  {user.email.endsWith('@phone.karyanirvahak.in') ? 'Not provided (Optional)' : user.email}
                </strong>
                {user.emailVerified && !user.email.endsWith('@phone.karyanirvahak.in') && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                    Active
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" /> Registered SMS Phone:{' '}
                <strong>{user.phone}</strong>
                {user.phoneVerified && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                    Active
                  </span>
                )}
              </span>
            </div>
          )}
          <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={notifEmail} onChange={(e) => setNotifEmail(e.target.checked)} />
              Email Alerts (Bookings, Payments &amp; Receipts)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={notifSms} onChange={(e) => setNotifSms(e.target.checked)} />
              SMS Alerts to Registered Mobile
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={notifOrders} onChange={(e) => setNotifOrders(e.target.checked)} />
              Order &amp; Delivery Updates
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={notifChat} onChange={(e) => setNotifChat(e.target.checked)} />
              Shop Chat Alerts
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 text-white font-bold text-sm flex items-center gap-2 shadow cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>

      {/* Raise a Complaint & Dispute Tracking */}
      <section id="complaint" className="bg-white rounded-3xl border border-rose-200/80 p-6 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-extrabold text-lg text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600" /> Raise a Complaint / Support Issue
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Facing a delivery delay, damaged item, deposit issue, or vendor concern? File a complaint directly to the Admin Resolution team.
            </p>
          </div>
          {complaints.length > 0 && (
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
              {complaints.length} Filed
            </span>
          )}
        </div>

        {!user ? (
          <div className="bg-slate-50 rounded-2xl p-4 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-3 border border-slate-200">
            <span>Sign in to submit an official complaint linked to your account or orders.</span>
            <Link href="/auth" className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold">
              Sign In to Raise Complaint
            </Link>
          </div>
        ) : (
          <form onSubmit={handleComplaintSubmit} className="space-y-3 text-xs">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Issue Category</label>
                <select
                  value={cmpType}
                  onChange={(e) => setCmpType(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="quality_issue">Item Quality / Condition Issue</option>
                  <option value="late_delivery">Late Delivery / Setup Delay</option>
                  <option value="damage_dispute">Deposit / Damage Dispute</option>
                  <option value="payment_refund">Advance / Refund Issue</option>
                  <option value="shop_behavior">Shop Service Concern</option>
                  <option value="app_issue">Website / APK Technical Bug</option>
                  <option value="other">Other Complaint</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Related Order (Optional)</label>
                <select
                  value={cmpOrderId}
                  onChange={(e) => setCmpOrderId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="">General / Not linked to a specific order</option>
                  {myOrders.map((ord) => (
                    <option key={ord.id} value={ord.id}>
                      {ord.orderNumber} — {ord.shopName} ({ord.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Complaint Subject *</label>
              <input
                type="text"
                required
                value={cmpSubject}
                onChange={(e) => setCmpSubject(e.target.value)}
                placeholder="Brief summary of the issue"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Detailed Description *</label>
              <textarea
                rows={3}
                required
                value={cmpDesc}
                onChange={(e) => setCmpDesc(e.target.value)}
                placeholder="Explain what happened, dates, items affected, and what resolution you expect..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Attach Photos (Optional)</label>
              <ImageUploader images={cmpImages} onChange={setCmpImages} label="Upload Evidence" />
            </div>

            <button
              type="submit"
              disabled={cmpSubmitting}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:brightness-110 text-white font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {cmpSubmitting ? 'Submitting Complaint...' : 'Submit Complaint to Admin'}
            </button>
          </form>
        )}

        {user && complaints.length > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="text-xs font-extrabold text-slate-700 uppercase">Your Submitted Complaints</div>
            {complaints.map((c) => (
              <div key={c.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{c.subject}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                      c.status === 'open'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <div className="text-slate-600">{c.description}</div>
                {c.resolutionNote && (
                  <div className="p-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <strong>Admin Resolution:</strong> {c.resolutionNote}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Email & SMS Notification Dispatches */}
      {user && deliveries.length > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3">
          <h2 className="font-extrabold text-base text-slate-900">Recent Email &amp; SMS Dispatches</h2>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {deliveries.slice(0, 10).map((d) => (
              <div key={d.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-bold uppercase text-blue-700 mr-2">{d.channel}</span>
                  <span className="font-semibold text-slate-900">{d.recipient}</span>
                  <div className="text-slate-600 mt-0.5 line-clamp-2">{d.subject ? `${d.subject}: ` : ''}{d.body}</div>
                </div>
                <div className="text-right shrink-0">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                    {d.status} ({d.provider})
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Enhanced Android APK & Mobile Install Section */}
      <section
        id="apk"
        className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-950 text-white p-6 shadow-xl border border-indigo-700/50 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 flex items-center justify-center shrink-0 shadow-lg">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-black text-lg">Karya Nirvahak Android App (APK)</h2>
                <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/30">
                  v1.0 • 5.0 MB • Verified Build
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">
                Package <span className="font-mono text-amber-300">com.karyanirvahak.app</span> • Android mobile app + PWA support.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={apkDownloading}
              onClick={() => void handleDownloadApk()}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-110 text-slate-950 text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg cursor-pointer disabled:opacity-60 transition active:scale-95"
            >
              {apkDownloading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Preparing APK...
                </>
              ) : apkReadyTick ? (
                <>
                  <CheckCircle2 className="w-4 h-4" /> Download Started!
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" /> Download Android APK
                </>
              )}
            </button>

            <a
              href="/downloads/KaryaNirvahak.apk"
              download="KaryaNirvahak.apk"
              className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 transition"
            >
              Direct Mirror Link
            </a>

            {installPrompt && (
              <button
                type="button"
                onClick={async () => {
                  await installPrompt.prompt();
                  await installPrompt.userChoice;
                  setInstallPrompt(null);
                }}
                className="px-4 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                Install Web App (PWA)
              </button>
            )}
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-2.5 text-[11px] text-slate-200 pt-2 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-2.5 border border-white/10">
            <strong>1. Tap Download Android APK</strong> — saves <span className="font-mono">KaryaNirvahak.apk</span> directly to your phone.
          </div>
          <div className="bg-white/5 rounded-xl p-2.5 border border-white/10">
            <strong>2. Open APK &amp; Allow Browser Install</strong> — grant “Install unknown apps” permission if prompted by Android.
          </div>
          <div className="bg-white/5 rounded-xl p-2.5 border border-white/10">
            <strong>3. Launch Karya Nirvahak</strong> — discover nearby shops, GPS maps, quick login &amp; live order tracking.
          </div>
        </div>
      </section>
    </div>
  );
}
