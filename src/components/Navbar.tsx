'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Armchair,
  Bell,
  Bot,
  Building2,
  Calculator,
  Camera,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Globe,
  Grid,
  Heart,
  Home,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  MessageSquareHeart,
  Moon,
  Navigation,
  Package,
  Play,
  Scale,
  Search,
  Settings,
  Shield,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Store,
  Sun,
  Table,
  Tent,
  User as UserIcon,
  Utensils,
  UtensilsCrossed,
  Volume2,
  X,
} from 'lucide-react';
import { LANGUAGES } from '@/i18n/translations';
import { PRESET_LOCATIONS, resolveLocationQuery, searchLocations, suggestNearestCity } from '@/services/location';
import { LanguageCode, UserLocation } from '@/types';
import { formatINR } from '@/utils/format';
import { useApp } from './AppProvider';

export function Navbar() {
  const {
    user,
    logout,
    location,
    setLocation,
    language,
    setLanguage,
    theme,
    setTheme,
    platformSettings,
    cartCount,
    wishlistIds,
    compareList,
    toggleCompare,
    clearCompare,
    notifications,
    unreadCount,
    markNotificationRead,
    assistantHidden,
    setAssistantHidden,
    toast,
  } = useApp();

  const router = useRouter();
  const pathname = usePathname();
  const [searchQ, setSearchQ] = useState('');
  const [showLocModal, setShowLocModal] = useState(false);
  const [locInput, setLocInput] = useState('');
  const [remoteLocMatches, setRemoteLocMatches] = useState<UserLocation[] | null>(null);
  const [searchingLoc, setSearchingLoc] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showLeftMenu, setShowLeftMenu] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const lastScrollYRef = useRef(0);

  // Move top bars up smoothly when scrolling down, bring back cleanly when scrolling up
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - lastScrollYRef.current;
        if (showLeftMenu || showNotifs || showUserMenu || showLocModal || showCompare) {
          setHeaderHidden(false);
        } else if (y > 88 && delta > 6) {
          setHeaderHidden(true);
        } else if (delta < -6 || y < 48) {
          setHeaderHidden(false);
        }
        lastScrollYRef.current = y;
        ticking = false;
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [showLeftMenu, showNotifs, showUserMenu, showLocModal, showCompare]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/explore?q=${encodeURIComponent(searchQ.trim())}`);
  };

  useEffect(() => {
    const q = locInput.trim();
    if (!showLocModal || q.length < 3) {
      setRemoteLocMatches(null);
      setSearchingLoc(false);
      return;
    }
    let cancelled = false;
    setSearchingLoc(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/locations?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
        if (!res.ok) return;
        const d = await res.json();
        if (!cancelled && Array.isArray(d.locations)) {
          setRemoteLocMatches(d.locations);
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setSearchingLoc(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [locInput, showLocModal]);

  const handleLocationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = locInput.trim();
    if (remoteLocMatches && remoteLocMatches.length > 0) {
      const picked = remoteLocMatches[0];
      setLocation(picked);
      setShowLocModal(false);
      setLocInput('');
      toast(`Location updated to ${picked.label}`, 'success');
      return;
    }
    if (q.length >= 3) {
      try {
        const res = await fetch(`/api/locations?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
        if (res.ok) {
          const d = await res.json();
          if (Array.isArray(d.locations) && d.locations.length > 0) {
            const picked = d.locations[0] as UserLocation;
            setLocation(picked);
            setShowLocModal(false);
            setLocInput('');
            toast(`Location updated to ${picked.label}`, 'success');
            return;
          }
        }
      } catch {
        // fallback below
      }
    }
    const resolved = resolveLocationQuery(locInput);
    if (!resolved) {
      toast('Please enter a valid 6-digit Indian PIN code or village, mandal, city, district, or state.', 'error');
      return;
    }
    setLocation(resolved);
    setShowLocModal(false);
    setLocInput('');
    toast(`Location updated to ${resolved.label}`, 'success');
  };

  const detectGps = () => {
    if (!navigator.geolocation) {
      setLocation(PRESET_LOCATIONS[0]);
      setShowLocModal(false);
      toast('Location set to Tirupati (517501)', 'info');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/locations?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`,
            { cache: 'no-store' }
          );
          if (res.ok) {
            const d = await res.json();
            if (d.location) {
              setLocation(d.location);
              setShowLocModal(false);
              toast(`Detected: ${d.location.city}, ${d.location.mandal || ''} (${d.location.pincode})`, 'success');
              return;
            }
          }
        } catch {
          // ignore
        }
        const nearest = suggestNearestCity(pos.coords.latitude, pos.coords.longitude);
        setLocation({
          ...nearest,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: `${nearest.city} (${nearest.pincode})`,
        });
        setShowLocModal(false);
        toast(`Nearest city suggested: ${nearest.city}, ${nearest.district || ''} (${nearest.pincode})`, 'success');
      },
      () => {
        const fallback = suggestNearestCity(location.lat, location.lng);
        setLocation(fallback);
        setShowLocModal(false);
        toast(`Suggested nearest city: ${fallback.city} (${fallback.pincode})`, 'info');
      }
    );
  };

  const isStrictAdmin = Boolean(user && (user.role === 'admin' || user.isSubAdmin));

  // Admin Portal uses its own dedicated enterprise navigation shell
  if (pathname?.startsWith('/admin')) {
    return null;
  }

  return (
    <>
      <header
        className={`sticky top-0 z-50 border-b border-indigo-200/70 shadow-md transition-transform duration-300 will-change-transform ${
          headerHidden ? '-translate-y-full' : 'translate-y-0'
        }`}
      >
        {/* Top Utility Strip with Rich Gradient & Icons */}
        <div className="bg-gradient-to-r from-indigo-950 via-violet-900 to-fuchsia-900 text-slate-100 text-xs py-1.5 px-3 sm:px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="text-amber-200/95 hidden md:inline-flex items-center gap-1.5 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              {platformSettings.platformName} • Verified Event Rentals, Function Halls, Catering &amp; Photo Studios
            </span>
            <div className="flex items-center gap-1.5 sm:gap-2 ml-auto flex-wrap">
              <div
                className="flex items-center gap-1 bg-white/15 hover:bg-white/20 px-2 py-0.5 rounded-lg border border-white/15 transition"
                data-no-translate="true"
              >
                <Globe className="w-3 h-3 text-cyan-300" />
                <select
                  aria-label="Language"
                  value={language}
                  onChange={(e) => {
                    const code = e.target.value as LanguageCode;
                    setLanguage(code);
                    const found = LANGUAGES.find((l) => l.code === code);
                    if (found) toast(`Language switched to ${found.nativeName}`, 'success');
                  }}
                  className="bg-transparent text-white text-[11px] font-semibold focus:outline-none cursor-pointer [&>option]:text-slate-900"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName} ({l.englishName})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('kn-replay-welcome'))}
                className="text-amber-300 hover:text-amber-200 px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 flex items-center gap-1 cursor-pointer transition"
                title="Replay Welcome Animation"
              >
                <Play className="w-3 h-3" /> Intro
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = theme === 'dark' ? 'light' : 'dark';
                  setTheme(next);
                  toast(`Switched to ${next === 'dark' ? 'Dark' : 'Light'} Mode`, 'info');
                }}
                className="text-sky-200 hover:text-white px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 flex items-center gap-1 cursor-pointer transition"
                title="Toggle Light / Dark Mode"
              >
                {theme === 'dark' ? (
                  <Sun className="w-3 h-3 text-amber-300" />
                ) : (
                  <Moon className="w-3 h-3 text-sky-300" />
                )}
                <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>
              <Link
                href="/settings"
                className="text-white hover:text-amber-200 px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 flex items-center gap-1 transition"
              >
                <Settings className="w-3 h-3 text-pink-300" /> Settings
              </Link>
              {isStrictAdmin && (
                <Link
                  href="/admin"
                  className="px-2 py-0.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-bold flex items-center gap-1 shadow-sm"
                >
                  <Shield className="w-3 h-3" /> Admin
                </Link>
              )}
              {user?.role === 'vendor' && (
                <Link
                  href="/vendor"
                  className="px-2 py-0.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-bold flex items-center gap-1 shadow-sm"
                >
                  <Store className="w-3 h-3" /> Vendor
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Main Header Bar with Top-Left Menu Drawer Trigger & Alternate Color Grading */}
        <div className="bg-gradient-to-r from-white via-sky-50/75 to-violet-50/75 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center gap-2.5 sm:gap-3">
            {/* Top-Left App Menu Button */}
            <button
              type="button"
              onClick={() => setShowLeftMenu(true)}
              aria-label="Open Navigation Menu"
              title="Open App Menu"
              className="p-2 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 hover:brightness-110 text-white shadow-sm cursor-pointer shrink-0 transition active:scale-95"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Logo */}
            <Link href="/" className="flex items-center gap-2 shrink-0">
              <img
                src="/logo.png"
                alt="Karya Nirvahak Logo"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-contain border border-amber-300 keep-white-bg shadow-sm shrink-0 p-0.5"
              />
              <div className="leading-tight hidden sm:block">
                <div className="font-black text-base sm:text-lg tracking-tight text-slate-900 uppercase">
                  {platformSettings.platformName || 'Karya Nirvahak'}
                </div>
                <div className="text-[10px] font-bold text-fuchsia-600 -mt-0.5 tracking-wider">
                  EVENT MARKETPLACE
                </div>
              </div>
            </Link>

            {/* Location Selector */}
            <button
              type="button"
              onClick={() => setShowLocModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-50 to-cyan-50 hover:from-blue-100 hover:to-cyan-100 text-left border border-blue-200/80 transition max-w-[165px] shrink-0 cursor-pointer shadow-xs"
            >
              <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-blue-700 font-semibold leading-none">Deliver to</div>
                <div className="text-xs font-bold text-slate-900 truncate">{location.label}</div>
              </div>
            </button>

            {/* Search Bar */}
            <form onSubmit={handleSearch} className="flex-1 hidden md:flex items-center">
              <div className="relative w-full group">
                <Search className="w-4 h-4 text-indigo-500 group-focus-within:text-violet-600 group-hover:scale-110 transition-all absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search tents, chairs, function halls, catering, photo studios..."
                  className="w-full pl-10 pr-24 py-2 rounded-xl bg-white/95 border border-indigo-200/80 hover:border-blue-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 focus:outline-none text-sm transition-all duration-200 shadow-xs"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-gradient-to-r from-blue-600 to-violet-600 hover:brightness-110 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg transition cursor-pointer active:scale-95"
                >
                  Search
                </button>
              </div>
            </form>

            {/* Right Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
              <Link
                href="/build-event"
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-100 to-orange-100 hover:from-amber-200 hover:to-orange-200 text-amber-950 text-xs font-bold border border-amber-300/80 transition shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5 text-orange-600" /> Build Event
              </Link>

              <Link
                href="/calculator"
                className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition"
              >
                <Calculator className="w-4 h-4 text-emerald-600" /> Calculator
              </Link>

              {compareList.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCompare(true)}
                  className="relative p-2 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                  title="Compare Items"
                >
                  <Scale className="w-4 h-4" />
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-blue-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                    {compareList.length}
                  </span>
                </button>
              )}

              {user && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowNotifs(!showNotifs)}
                    className="relative p-2 rounded-xl hover:bg-indigo-100/70 text-indigo-700 transition cursor-pointer"
                    title="Notifications"
                  >
                    <Bell className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-rose-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                  {showNotifs && (
                    <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 z-50 overflow-hidden">
                      <div className="p-3 border-b border-slate-100 flex items-center justify-between">
                        <span className="font-bold text-sm text-slate-900">Notifications</span>
                        <button
                          type="button"
                          onClick={() => markNotificationRead()}
                          className="text-xs text-blue-600 font-semibold hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      </div>
                      <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                        {notifications.length === 0 ? (
                          <div className="p-6 text-center text-xs text-slate-500">No notifications yet.</div>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n.id}
                              onClick={() => {
                                markNotificationRead(n.id);
                                setShowNotifs(false);
                                if (n.link) router.push(n.link);
                              }}
                              className={`p-3 hover:bg-slate-50 cursor-pointer ${
                                !n.read ? 'bg-blue-50/50' : ''
                              }`}
                            >
                              <div className="text-xs font-bold text-slate-900">{n.title}</div>
                              <div className="text-xs text-slate-600 mt-0.5">{n.message}</div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <Link
                href="/messages"
                className="hidden sm:inline-flex p-2 rounded-xl hover:bg-violet-100/70 text-violet-700 transition"
                title="Messages with Shops"
              >
                <MessageSquare className="w-5 h-5" />
              </Link>

              <Link
                href="/cart"
                className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:brightness-105 text-slate-950 text-xs font-extrabold transition shadow-xs"
              >
                <ShoppingCart className="w-4 h-4" />
                <span className="hidden sm:inline">Cart</span>
                {cartCount > 0 && (
                  <span className="px-1.5 py-0.2 bg-slate-950 text-white rounded-full text-[10px]">
                    {cartCount}
                  </span>
                )}
              </Link>

              {user ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowUserMenu(!showUserMenu)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:brightness-110 text-white text-xs font-bold transition cursor-pointer shadow-xs"
                  >
                    <UserIcon className="w-4 h-4" />
                    <span className="hidden sm:inline max-w-[90px] truncate">{user.name.split(' ')[0]}</span>
                  </button>
                  {showUserMenu && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 z-50 py-1.5">
                      <div className="px-3.5 py-2 border-b border-slate-100">
                        <div className="font-bold text-xs text-slate-900 truncate">{user.name}</div>
                        <div className="text-[11px] text-slate-500 capitalize">{user.role} Account</div>
                      </div>
                      <Link href="/orders" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50">
                        <Package className="w-4 h-4 text-blue-600" /> My Rental Orders
                      </Link>
                      <Link href="/wishlist" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50">
                        <Heart className="w-4 h-4 text-rose-500" /> Saved Wishlist ({wishlistIds.length})
                      </Link>
                      <Link href="/messages" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50">
                        <MessageSquare className="w-4 h-4 text-violet-600" /> Shop Chats
                      </Link>
                      <Link href="/settings#complaint" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50">
                        <AlertTriangle className="w-4 h-4 text-amber-600" /> Raise a Complaint
                      </Link>
                      <Link href="/settings" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 font-semibold">
                        <Settings className="w-4 h-4 text-blue-600" /> Settings &amp; APK
                      </Link>
                      {user.role === 'vendor' && (
                        <Link href="/vendor" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 font-semibold">
                          <Store className="w-4 h-4 text-violet-600" /> Vendor Dashboard
                        </Link>
                      )}
                      {user.role === 'customer' && (
                        <Link href="/vendor" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50">
                          <Store className="w-4 h-4 text-slate-500" /> Register Your Shop
                        </Link>
                      )}
                      {isStrictAdmin && (
                        <Link href="/admin" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2 px-3.5 py-2 text-xs text-emerald-700 hover:bg-emerald-50 font-semibold">
                          <Shield className="w-4 h-4" /> Admin Console
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 border-t border-slate-100 mt-1 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  href="/auth"
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:brightness-110 text-white text-xs font-bold transition shadow-xs"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Alternate Color-Graded Quick Category Strip with Icons */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-3 sm:px-6 border-t border-indigo-800/60">
          <div className="max-w-7xl mx-auto flex items-center gap-2 overflow-x-auto no-scrollbar py-2 text-xs font-bold">
            <Link
              href="/explore"
              className="whitespace-nowrap flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-sky-500 to-blue-600 text-white hover:brightness-110 shadow-xs"
            >
              <Compass className="w-3.5 h-3.5" /> Browse All
            </Link>
            <Link
              href="/explore?listingType=hall"
              className="whitespace-nowrap flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-indigo-500 to-violet-600 text-white hover:brightness-110 shadow-xs"
            >
              <Building2 className="w-3.5 h-3.5" /> Function Halls
            </Link>
            <Link
              href="/explore?listingType=catering"
              className="whitespace-nowrap flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:brightness-110 shadow-xs"
            >
              <Utensils className="w-3.5 h-3.5" /> Catering
            </Link>
            <Link
              href="/explore?listingType=studio&sort=rating"
              className="whitespace-nowrap flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-fuchsia-500 to-pink-600 text-white hover:brightness-110 shadow-xs"
            >
              <Camera className="w-3.5 h-3.5" /> Photo Studios
            </Link>
            <Link
              href="/explore?category=tents-shamiana"
              className="whitespace-nowrap flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-amber-200 transition"
            >
              <Tent className="w-3.5 h-3.5 text-amber-300" /> Tents
            </Link>
            <Link
              href="/explore?category=chairs"
              className="whitespace-nowrap flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-sky-200 transition"
            >
              <Armchair className="w-3.5 h-3.5 text-sky-300" /> Chairs
            </Link>
            <Link
              href="/explore?category=tables"
              className="whitespace-nowrap flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-emerald-200 transition"
            >
              <Table className="w-3.5 h-3.5 text-emerald-300" /> Tables
            </Link>
            <Link
              href="/explore?category=utensils"
              className="whitespace-nowrap flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-orange-200 transition"
            >
              <UtensilsCrossed className="w-3.5 h-3.5 text-orange-300" /> Utensils
            </Link>
            <Link
              href="/explore?category=lighting"
              className="whitespace-nowrap flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-yellow-200 transition"
            >
              <Lightbulb className="w-3.5 h-3.5 text-yellow-300" /> Lighting
            </Link>
            <Link
              href="/explore?category=sound-systems"
              className="whitespace-nowrap flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-violet-200 transition"
            >
              <Volume2 className="w-3.5 h-3.5 text-violet-300" /> Sound &amp; DJ
            </Link>
            <Link
              href="/explore?category=decorations"
              className="whitespace-nowrap flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-pink-200 transition"
            >
              <Flame className="w-3.5 h-3.5 text-pink-300" /> Decor
            </Link>
            <Link
              href="/build-event"
              className="whitespace-nowrap flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-extrabold shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5" /> Build My Event
            </Link>
            <Link
              href="/orders"
              className="whitespace-nowrap flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
            >
              <Package className="w-3.5 h-3.5 text-cyan-300" /> Orders
            </Link>
            <Link
              href="/wishlist"
              className="whitespace-nowrap flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-rose-200 transition"
            >
              <Heart className="w-3.5 h-3.5 text-rose-400" /> Wishlist
            </Link>
            <Link
              href="/feedback"
              className="whitespace-nowrap flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-purple-200 transition"
            >
              <MessageSquareHeart className="w-3.5 h-3.5 text-purple-300" /> Feedbacks
            </Link>
          </div>
        </div>
      </header>

      {/* Live Maintenance / Global Platform Announcement Banner from Admin Settings */}
      {platformSettings.maintenanceMode && (
        <div className="bg-rose-600 text-white text-xs font-bold py-2 px-4 text-center flex items-center justify-center gap-2 shadow-sm">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{platformSettings.maintenanceMessage || 'Scheduled maintenance in progress.'}</span>
        </div>
      )}
      {!platformSettings.maintenanceMode && platformSettings.announcementText?.trim() && (
        <div className="bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 text-xs font-extrabold py-1.5 px-4 text-center flex items-center justify-center gap-2 shadow-xs">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{platformSettings.announcementText}</span>
        </div>
      )}

      {/* Top-Left Full-Functioning Navigation Menu Drawer */}
      {showLeftMenu && (
        <div className="fixed inset-0 z-[150] flex">
          <div
            onClick={() => setShowLeftMenu(false)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <aside className="relative w-80 max-w-[86vw] h-full bg-white shadow-2xl z-10 flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="bg-gradient-to-br from-indigo-900 via-violet-800 to-fuchsia-800 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/logo.png"
                  alt="Karya Nirvahak"
                  className="w-11 h-11 rounded-xl object-contain keep-white-bg p-0.5 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-black text-base truncate">
                    {user ? user.name : 'Karya Nirvahak'}
                  </div>
                  <div className="text-[11px] text-amber-200 truncate">
                    {user ? `${user.role.toUpperCase()} • ${location.city}` : `Guest • ${location.label}`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLeftMenu(false)}
                aria-label="Close Menu"
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Links */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
              {!user && (
                <Link
                  href="/auth"
                  onClick={() => setShowLeftMenu(false)}
                  className="block w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white font-extrabold text-center shadow"
                >
                  Sign In / Create Account
                </Link>
              )}

              <div className="space-y-1">
                <div className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Discover &amp; Book
                </div>
                {[
                  { href: '/', label: 'Home Marketplace', icon: Home, color: 'text-blue-600' },
                  { href: '/explore', label: 'All Rental Categories', icon: Grid, color: 'text-indigo-600' },
                  { href: '/explore?view=shops', label: 'Nearby Shops & GPS Map', icon: MapPin, color: 'text-emerald-600' },
                  { href: '/explore?listingType=hall', label: 'Function Halls & Venues', icon: Building2, color: 'text-violet-600' },
                  { href: '/explore?listingType=catering', label: 'Catering (Veg / Non-Veg)', icon: Utensils, color: 'text-teal-600' },
                  { href: '/explore?listingType=studio&sort=rating', label: 'Photo Studios Nearby', icon: Camera, color: 'text-pink-600' },
                  { href: '/build-event', label: 'Build My Event Package', icon: Sparkles, color: 'text-amber-600' },
                  { href: '/calculator', label: 'Rental Cost Calculator', icon: Calculator, color: 'text-cyan-600' },
                ].map((item) => (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    onClick={() => setShowLeftMenu(false)}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-100 text-slate-800 font-semibold transition"
                  >
                    <span className="flex items-center gap-2.5">
                      <item.icon className={`w-4 h-4 ${item.color}`} />
                      {item.label}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </Link>
                ))}
              </div>

              <div className="space-y-1 pt-2 border-t border-slate-100">
                <div className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  My Activity &amp; Support
                </div>
                {[
                  { href: '/orders', label: 'My Orders & Tracking', icon: Package, color: 'text-blue-600' },
                  { href: '/wishlist', label: `My Wishlist (${wishlistIds.length})`, icon: Heart, color: 'text-rose-500' },
                  { href: '/cart', label: `My Cart (${cartCount})`, icon: ShoppingCart, color: 'text-amber-600' },
                  { href: '/messages', label: 'Messages with Shops', icon: MessageSquare, color: 'text-violet-600' },
                  { href: '/settings#complaint', label: 'Raise a Complaint', icon: AlertTriangle, color: 'text-rose-600' },
                  { href: '/feedback', label: 'Platform Feedbacks', icon: MessageSquareHeart, color: 'text-fuchsia-600' },
                  { href: '/settings#apk', label: 'Download Android APK', icon: Smartphone, color: 'text-emerald-600' },
                  { href: '/settings', label: 'Settings & Preferences', icon: Settings, color: 'text-slate-600' },
                ].map((item) => (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    onClick={() => setShowLeftMenu(false)}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-100 text-slate-800 font-semibold transition"
                  >
                    <span className="flex items-center gap-2.5">
                      <item.icon className={`w-4 h-4 ${item.color}`} />
                      {item.label}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </Link>
                ))}
              </div>

              <div className="space-y-1 pt-2 border-t border-slate-100">
                <div className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Portals &amp; Controls
                </div>
                <Link
                  href="/vendor"
                  onClick={() => setShowLeftMenu(false)}
                  className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-900 font-bold"
                >
                  <span className="flex items-center gap-2.5">
                    <Store className="w-4 h-4 text-violet-600" />
                    {user?.role === 'vendor' ? 'Shop Owner Portal' : 'Register / Open Shop Portal'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
                {isStrictAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setShowLeftMenu(false)}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold"
                  >
                    <span className="flex items-center gap-2.5">
                      <Shield className="w-4 h-4 text-emerald-600" /> Admin Control Center
                    </span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const nextHidden = !assistantHidden;
                    setAssistantHidden(nextHidden);
                    toast(
                      nextHidden
                        ? 'Help Assistant hidden.'
                        : 'Help Assistant restored on screen!',
                      'info'
                    );
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-100 text-slate-800 font-semibold cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    {assistantHidden ? (
                      <Eye className="w-4 h-4 text-blue-600" />
                    ) : (
                      <EyeOff className="w-4 h-4 text-slate-500" />
                    )}
                    {assistantHidden ? 'Show Help AI Assistant' : 'Hide Help AI Assistant'}
                  </span>
                  <Bot className="w-4 h-4 text-violet-600" />
                </button>

                {user && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowLeftMenu(false);
                      void logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer mt-2"
                  >
                    <LogOut className="w-4 h-4" /> Sign Out
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur border-t border-slate-200 flex items-center justify-around py-1.5 px-2 shadow-[0_-4px_14px_rgba(15,23,42,0.08)]">
        <Link href="/" className={`flex flex-col items-center text-[10px] font-bold ${pathname === '/' ? 'text-blue-600' : 'text-slate-500'}`}>
          <Home className="w-5 h-5 mb-0.5" /> Home
        </Link>
        <Link href="/explore" className={`flex flex-col items-center text-[10px] font-bold ${pathname.startsWith('/explore') ? 'text-violet-600' : 'text-slate-500'}`}>
          <Grid className="w-5 h-5 mb-0.5" /> Categories
        </Link>
        <Link href="/orders" className={`flex flex-col items-center text-[10px] font-bold ${pathname.startsWith('/orders') ? 'text-indigo-600' : 'text-slate-500'}`}>
          <Package className="w-5 h-5 mb-0.5" /> Orders
        </Link>
        <Link href="/cart" className={`relative flex flex-col items-center text-[10px] font-bold ${pathname === '/cart' ? 'text-amber-600' : 'text-slate-500'}`}>
          <ShoppingCart className="w-5 h-5 mb-0.5" /> Cart
          {cartCount > 0 && (
            <span className="absolute -top-1 right-0 bg-blue-600 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center">
              {cartCount}
            </span>
          )}
        </Link>
        <Link
          href="/settings"
          className={`flex flex-col items-center text-[10px] font-bold ${pathname === '/settings' ? 'text-emerald-600' : 'text-slate-500'}`}
        >
          <Settings className="w-5 h-5 mb-0.5" /> Settings
        </Link>
      </nav>

      {/* Location Picker Modal */}
      {showLocModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-lg text-slate-900">Choose Your Event Location</h3>
              <button type="button" onClick={() => setShowLocModal(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              Discover nearby event rental shops and real delivery availability without sharing private street details.
            </p>
            <button
              type="button"
              onClick={detectGps}
              className="w-full mb-3 py-2.5 px-4 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-sm flex items-center justify-center gap-2 border border-blue-200 cursor-pointer"
            >
              <Navigation className="w-4 h-4" /> Detect My Current Location (GPS)
            </button>

            <form onSubmit={(e) => void handleLocationSubmit(e)} className="flex gap-2 mb-4">
              <input
                type="text"
                value={locInput}
                onChange={(e) => setLocInput(e.target.value)}
                placeholder="Search any PIN, Village, Mandal, City, District, State..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold cursor-pointer">
                Apply
              </button>
            </form>

            <div className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center justify-between">
              <span>
                {locInput.trim()
                  ? 'All-India Villages • Mandals • Districts • States • PINs'
                  : 'Indian Cities, Mandals & Hubs'}
              </span>
              {searchingLoc && <span className="text-blue-600 lowercase font-semibold">searching...</span>}
            </div>
            <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto">
              {(locInput.trim()
                ? remoteLocMatches !== null && locInput.trim().length >= 3
                  ? remoteLocMatches
                  : searchLocations(locInput)
                : PRESET_LOCATIONS
              ).map((loc) => (
                <button
                  key={`${loc.label}_${loc.mandal || ''}_${loc.area}_${loc.pincode}`}
                  type="button"
                  onClick={() => {
                    setLocation(loc);
                    setShowLocModal(false);
                    setLocInput('');
                    toast(
                      `Location set to ${loc.city}${loc.mandal ? `, ${loc.mandal} Mandal` : ''}${loc.district ? `, ${loc.district} Dist` : ''} (${loc.pincode})`,
                      'success'
                    );
                  }}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs border transition cursor-pointer ${
                    location.label === loc.label
                      ? 'bg-blue-50 border-blue-300 text-blue-800 font-bold'
                      : 'hover:bg-slate-50 border-slate-100 text-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">
                      <MapPin className="w-3.5 h-3.5 inline mr-1.5 text-blue-600" />
                      {loc.city} <span className="text-slate-400 font-normal">({loc.area})</span>
                    </div>
                    <div className="text-[10px] text-slate-500 pl-5 truncate">
                      {loc.mandal ? `${loc.mandal} Mandal` : ''}
                      {loc.district ? `${loc.mandal ? ' • ' : ''}${loc.district} District` : ''}
                      {loc.state ? `, ${loc.state}` : ''}
                    </div>
                  </div>
                  <span className="text-slate-400 font-semibold shrink-0">{loc.pincode}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Compare Modal */}
      {showCompare && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-5 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-slate-900">Compare Rental Items ({compareList.length})</h3>
              <div className="flex items-center gap-3">
                <button type="button" onClick={clearCompare} className="text-xs text-rose-600 font-semibold cursor-pointer">
                  Clear All
                </button>
                <button type="button" onClick={() => setShowCompare(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {compareList.map((p) => (
                <div key={p.id} className="border border-slate-200 rounded-xl p-3 flex flex-col text-xs space-y-2">
                  <img src={p.images[0]} alt={p.name} className="w-full h-28 object-cover rounded-lg" />
                  <div className="font-bold text-slate-900 line-clamp-2">{p.name}</div>
                  <div className="text-blue-700 font-semibold">{p.shopName}</div>
                  <div className="border-t border-slate-100 pt-2 space-y-1 text-slate-600">
                    <div>Price: <strong className="text-slate-900">{formatINR(p.rentalPrice)}/{p.pricingUnit}</strong></div>
                    <div>Deposit: <strong>{formatINR(p.securityDeposit)}/unit</strong></div>
                    <div>Stock: <strong>{p.availableQuantity} units</strong></div>
                    <div>Rating: <strong>★ {p.rating}</strong></div>
                    <div>Size: <strong>{p.dimensions}</strong></div>
                    <div>Material: <strong>{p.material}</strong></div>
                    <div>Delivery: <strong>{formatINR(p.deliveryCharge)}</strong></div>
                  </div>
                  <div className="mt-auto pt-2 flex gap-2">
                    <Link
                      href={`/products/${p.id}`}
                      onClick={() => setShowCompare(false)}
                      className="flex-1 text-center py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                    >
                      View
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleCompare(p)}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
