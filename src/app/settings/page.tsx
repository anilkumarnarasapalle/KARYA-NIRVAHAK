'use client';

import React, { useEffect, useState } from 'react';
import { Bell, Check, Database, Globe, Mail, MapPin, MessageSquare, Moon, Save, Send, Settings, Smartphone, Sun, User as UserIcon } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { LANGUAGES } from '@/i18n/translations';
import { PRESET_LOCATIONS } from '@/services/location';
import { LanguageCode, ThemeMode } from '@/types';

export default function SettingsPage() {
  const { user, language, setLanguage, theme, setTheme, location, setLocation, refreshUser, toast } = useApp();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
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
  const [fbStatus, setFbStatus] = useState<{
    connected: boolean;
    projectId: string;
    pendingOutboxCount: number;
    lastSyncAt: string | null;
  } | null>(null);

  useEffect(() => {
    fetch('/api/firebase')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setFbStatus(d);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone);
      setAddress(user.address);
      setNotifEmail(user.emailNotifications !== false);
      setNotifSms(user.smsNotifications !== false);
      fetch('/api/notifications')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.deliveries) setDeliveries(d.deliveries);
        })
        .catch(() => {});
    }
    setSelectedLocLabel(location.label);
  }, [user, location.label]);

  const sendTestAlert = async () => {
    setSendingTest(true);
    try {
      const res = await fetch('/api/notifications', { method: 'POST' });
      const d = await res.json();
      if (res.ok) {
        toast('Test Email & SMS alerts dispatched to your registered contact details!', 'success');
        const nr = await fetch('/api/notifications').then((r) => r.json());
        if (nr.deliveries) setDeliveries(nr.deliveries);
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

    setSaving(true);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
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
        }),
      });
      if (res.ok) {
        await refreshUser();
        toast('Account, location & language preferences saved!', 'success');
      } else {
        toast('Could not save profile changes.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow">
          <Settings className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">App Settings &amp; Preferences</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Customize your language, delivery location, account info, and notification preferences.
          </p>
        </div>
      </div>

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
              setTheme('light' as ThemeMode);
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
              setTheme('dark' as ThemeMode);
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

      {/* Account & Default Location Settings */}
      <form onSubmit={handleSaveProfile} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="font-extrabold text-lg text-slate-900 flex items-center gap-2">
          <UserIcon className="w-5 h-5 text-violet-600" /> Profile &amp; Default Event Location
        </h2>

        <div className="grid sm:grid-cols-2 gap-4 text-sm">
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
              placeholder="Mobile number"
              disabled={!user}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 disabled:bg-slate-50"
            />
          </div>
        </div>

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
                    OTP Verified
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" /> Registered SMS Phone:{' '}
                <strong>{user.phone}</strong>
                {user.phoneVerified && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                    OTP Verified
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
          className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center gap-2 shadow cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>

      {/* Connected Firebase Cloud Database Status */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-extrabold text-base text-slate-900">
              Firebase Cloud Firestore Connected
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Project <span className="font-mono font-bold text-slate-700">{fbStatus?.projectId || 'karya-nirvahak'}</span>
              {fbStatus?.lastSyncAt ? ` • Last synced ${new Date(fbStatus.lastSyncAt).toLocaleString()}` : ''}
            </p>
          </div>
        </div>
        <span
          className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
            fbStatus?.connected
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-slate-100 text-slate-600 border-slate-200'
          }`}
        >
          {fbStatus?.connected ? '● Live Cloud Sync Active' : 'Connecting...'}
        </span>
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

      {/* Android APK & Mobile Install */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-extrabold text-base text-slate-900">Karya Nirvahak Android App (APK / PWA)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configured with Capacitor Android (<span className="font-mono">com.karyanirvahak.app</span>) &amp; installable PWA manifest.
            </p>
          </div>
        </div>
        <a
          href="/downloads/KaryaNirvahak.apk"
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
        >
          Download Android APK
        </a>
      </section>
    </div>
  );
}
