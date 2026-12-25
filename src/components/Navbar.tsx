'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Calculator,
  Compass,
  Globe,
  Grid,
  Heart,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquare,
  Moon,
  Navigation,
  Package,
  Play,
  Scale,
  Search,
  Settings,
  Shield,
  ShoppingCart,
  Sparkles,
  Store,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { LANGUAGES } from '@/i18n/translations';
import { PRESET_LOCATIONS, resolveLocationQuery, searchLocations, suggestNearestCity } from '@/services/location';
import { LanguageCode } from '@/types';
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
    cartCount,
    compareList,
    toggleCompare,
    clearCompare,
    notifications,
    unreadCount,
    markNotificationRead,
    toast,
  } = useApp();

  const router = useRouter();
  const pathname = usePathname();
  const [searchQ, setSearchQ] = useState('');
  const [showLocModal, setShowLocModal] = useState(false);
  const [locInput, setLocInput] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/explore?q=${encodeURIComponent(searchQ.trim())}`);
  };

  const handleLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolved = resolveLocationQuery(locInput);
    if (!resolved) {
      toast('Enter a valid 6-digit PIN code or city (e.g., 517501, Tirupati, Bengaluru).', 'error');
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
      (pos) => {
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

  return (
    <>
      <header className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-sm">
        {/* Top Utility Strip */}
        <div className="bg-slate-900 text-slate-200 text-xs py-1.5 px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-300 hidden sm:inline">
              Karya Nirvahak • Verified Event Rentals, Function Halls, Catering &amp; Photo Studios Nearby
            </span>
            <div className="flex items-center gap-2 ml-auto flex-wrap">
              <div className="flex items-center gap-1 bg-slate-800 px-2 py-0.5 rounded" data-no-translate="true">
                <Globe className="w-3 h-3 text-sky-400" />
                <select
                  aria-label="Language"
                  value={language}
                  onChange={(e) => {
                    const code = e.target.value as LanguageCode;
                    setLanguage(code);
                    const found = LANGUAGES.find((l) => l.code === code);
                    if (found) toast(`Language: ${found.nativeName}`, 'success');
                  }}
                  className="bg-slate-800 text-slate-100 text-[11px] font-semibold focus:outline-none cursor-pointer"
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
                className="text-amber-300 hover:text-amber-200 px-2 py-0.5 rounded bg-slate-800 flex items-center gap-1 cursor-pointer"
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
                className="text-slate-300 hover:text-white px-2 py-0.5 rounded bg-slate-800 flex items-center gap-1 cursor-pointer"
                title="Toggle Light / Dark Mode"
              >
                {theme === 'dark' ? <Sun className="w-3 h-3 text-amber-400" /> : <Moon className="w-3 h-3 text-sky-300" />}
                <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>
              <Link href="/settings" className="text-slate-300 hover:text-white px-2 py-0.5 rounded bg-slate-800 flex items-center gap-1">
                <Settings className="w-3 h-3" /> Settings
              </Link>
              {user?.role === 'admin' && user.email.toLowerCase() === 'anilkumarnarasapalle@gmail.com' && (
                <Link href="/admin" className="px-2 py-0.5 rounded bg-emerald-600 text-white font-semibold flex items-center gap-1">
                  <Shield className="w-3 h-3" /> Admin Panel
                </Link>
              )}
              {user?.role === 'vendor' && (
                <Link href="/vendor" className="px-2 py-0.5 rounded bg-violet-600 text-white font-semibold flex items-center gap-1">
                  <Store className="w-3 h-3" /> Vendor Dashboard
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Main Header Bar */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center gap-3">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <img
              src="/logo.png"
              alt="Karya Nirvahak Logo"
              className="w-10 h-10 rounded-xl object-contain border border-amber-200 keep-white-bg shadow-sm shrink-0 p-0.5"
            />
            <div className="leading-tight hidden sm:block">
              <div className="font-extrabold text-base sm:text-lg tracking-tight text-slate-900 uppercase">
                Karya <span className="text-blue-600">Nirvahak</span>
              </div>
              <div className="text-[10px] font-semibold text-violet-600 -mt-0.5">RENTALS NEARBY</div>
            </div>
          </Link>

          {/* Location Selector */}
          <button
            type="button"
            onClick={() => setShowLocModal(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-left border border-blue-100 transition max-w-[175px] shrink-0 cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] text-slate-500 font-medium leading-none">Deliver to</div>
              <div className="text-xs font-bold text-slate-900 truncate">{location.label}</div>
            </div>
          </button>

          {/* Search Bar */}
          <form onSubmit={handleSearch} className="flex-1 hidden md:flex items-center">
            <div className="relative w-full group">
              <Search className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-focus-within:text-blue-600 group-hover:scale-110 transition-all absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search tents, chairs, utensils, decorations, sound systems..."
                className="w-full pl-10 pr-24 py-2 rounded-xl bg-slate-100 border border-slate-200 hover:bg-white hover:border-blue-400 hover:shadow-md focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15 focus:outline-none text-sm transition-all duration-200"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg transition cursor-pointer active:scale-95"
              >
                Search
              </button>
            </div>
          </form>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
            <Link
              href="/build-event"
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-bold border border-violet-200 transition"
            >
              <Sparkles className="w-3.5 h-3.5" /> Build My Event
            </Link>

            <Link
              href="/calculator"
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 text-slate-700 text-xs font-semibold transition"
            >
              <Calculator className="w-4 h-4 text-blue-600" /> Calculator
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
                  className="relative p-2 rounded-xl hover:bg-slate-100 text-slate-700 transition cursor-pointer"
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
              className="hidden sm:inline-flex p-2 rounded-xl hover:bg-slate-100 text-slate-700 transition"
              title="Messages with Shops"
            >
              <MessageSquare className="w-5 h-5" />
            </Link>

            <Link
              href="/cart"
              className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold transition"
            >
              <ShoppingCart className="w-4 h-4 text-blue-600" />
              <span className="hidden sm:inline">Cart</span>
              {cartCount > 0 && (
                <span className="px-1.5 py-0.2 bg-blue-600 text-white rounded-full text-[10px]">
                  {cartCount}
                </span>
              )}
            </Link>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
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
                      <Heart className="w-4 h-4 text-rose-500" /> Saved Wishlist
                    </Link>
                    <Link href="/messages" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50">
                      <MessageSquare className="w-4 h-4 text-violet-600" /> Shop Chats
                    </Link>
                    <Link href="/settings" onClick={() => setShowUserMenu(false)} className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 font-semibold">
                      <Settings className="w-4 h-4 text-blue-600" /> Settings &amp; Language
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
                    {user.role === 'admin' && user.email.toLowerCase() === 'anilkumarnarasapalle@gmail.com' && (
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
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>

        {/* Secondary Navigation Links */}
        <div className="border-t border-slate-100 bg-slate-50/70 px-3 sm:px-6">
          <div className="max-w-7xl mx-auto flex items-center gap-5 overflow-x-auto no-scrollbar py-1.5 text-xs font-medium text-slate-600">
            <Link href="/explore" className="hover:text-blue-600 whitespace-nowrap flex items-center gap-1">
              <Compass className="w-3.5 h-3.5" /> Browse Shops &amp; Items
            </Link>
            <Link href="/explore?listingType=hall" className="hover:text-blue-600 whitespace-nowrap font-bold text-indigo-700">
              🏛️ Function Halls
            </Link>
            <Link href="/explore?listingType=catering" className="hover:text-blue-600 whitespace-nowrap font-bold text-emerald-700">
              🍛 Catering (Veg/Non-Veg)
            </Link>
            <Link href="/explore?listingType=studio&sort=rating" className="hover:text-blue-600 whitespace-nowrap font-bold text-purple-700">
              📸 Photo Studios
            </Link>
            <Link href="/explore?category=tents-shamiana" className="hover:text-blue-600 whitespace-nowrap">
              🏕️ Tents & Shamiana
            </Link>
            <Link href="/explore?category=chairs" className="hover:text-blue-600 whitespace-nowrap">
              🪑 Chairs
            </Link>
            <Link href="/explore?category=tables" className="hover:text-blue-600 whitespace-nowrap">
              🪵 Tables
            </Link>
            <Link href="/explore?category=utensils" className="hover:text-blue-600 whitespace-nowrap">
              🍽️ Utensils
            </Link>
            <Link href="/explore?category=lighting" className="hover:text-blue-600 whitespace-nowrap">
              💡 Lighting
            </Link>
            <Link href="/explore?category=sound-systems" className="hover:text-blue-600 whitespace-nowrap">
              🔊 Sound & DJ
            </Link>
            <Link href="/explore?category=decorations" className="hover:text-blue-600 whitespace-nowrap">
              🎉 Decorations
            </Link>
            <Link href="/build-event" className="hover:text-violet-600 whitespace-nowrap text-violet-700 font-semibold">
              ✨ Build My Event
            </Link>
            <Link href="/calculator" className="hover:text-blue-600 whitespace-nowrap">
              🧮 Cost Calculator
            </Link>
            <Link href="/orders" className="hover:text-blue-600 whitespace-nowrap">
              📦 Track Orders
            </Link>
            <Link href="/feedback" className="hover:text-violet-600 whitespace-nowrap font-semibold text-violet-700">
              💬 Feedbacks
            </Link>
            {user?.role === 'vendor' && (
              <Link href="/vendor" className="text-violet-700 font-semibold whitespace-nowrap flex items-center gap-1">
                <LayoutDashboard className="w-3.5 h-3.5" /> Vendor Hub
              </Link>
            )}
            {user?.role === 'admin' && user.email.toLowerCase() === 'anilkumarnarasapalle@gmail.com' && (
              <Link href="/admin" className="text-emerald-700 font-semibold whitespace-nowrap flex items-center gap-1">
                <Shield className="w-3.5 h-3.5" /> Admin Panel
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-200 flex items-center justify-around py-1.5 px-2 shadow-[0_-2px_10px_rgba(0,0,0,0.05)]">
        <Link href="/" className={`flex flex-col items-center text-[10px] font-semibold ${pathname === '/' ? 'text-blue-600' : 'text-slate-500'}`}>
          <Home className="w-5 h-5 mb-0.5" /> Home
        </Link>
        <Link href="/explore" className={`flex flex-col items-center text-[10px] font-semibold ${pathname.startsWith('/explore') ? 'text-blue-600' : 'text-slate-500'}`}>
          <Grid className="w-5 h-5 mb-0.5" /> Categories
        </Link>
        <Link href="/orders" className={`flex flex-col items-center text-[10px] font-semibold ${pathname.startsWith('/orders') ? 'text-blue-600' : 'text-slate-500'}`}>
          <Package className="w-5 h-5 mb-0.5" /> Orders
        </Link>
        <Link href="/cart" className={`relative flex flex-col items-center text-[10px] font-semibold ${pathname === '/cart' ? 'text-blue-600' : 'text-slate-500'}`}>
          <ShoppingCart className="w-5 h-5 mb-0.5" /> Cart
          {cartCount > 0 && (
            <span className="absolute -top-1 right-0 bg-blue-600 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center">
              {cartCount}
            </span>
          )}
        </Link>
        <Link href={user ? (user.role === 'vendor' ? '/vendor' : user.role === 'admin' ? '/admin' : '/orders') : '/auth'} className="flex flex-col items-center text-[10px] font-semibold text-slate-500">
          <UserIcon className="w-5 h-5 mb-0.5" /> Profile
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

            <form onSubmit={handleLocationSubmit} className="flex gap-2 mb-4">
              <input
                type="text"
                value={locInput}
                onChange={(e) => setLocInput(e.target.value)}
                placeholder="Search City, District, State or PIN (e.g. 517501)..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold cursor-pointer">
                Apply
              </button>
            </form>

            <div className="text-xs font-bold text-slate-500 uppercase mb-2">
              {locInput.trim() ? 'Matching Cities • Districts • States • PINs' : 'Cities & Event Hubs'}
            </div>
            <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto">
              {(locInput.trim() ? searchLocations(locInput) : PRESET_LOCATIONS).map((loc) => (
                <button
                  key={`${loc.label}_${loc.area}`}
                  type="button"
                  onClick={() => {
                    setLocation(loc);
                    setShowLocModal(false);
                    setLocInput('');
                    toast(`Location set to ${loc.city}${loc.district ? `, ${loc.district} Dist` : ''} (${loc.pincode})`, 'success');
                  }}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs border transition cursor-pointer ${
                    location.label === loc.label
                      ? 'bg-blue-50 border-blue-300 text-blue-800 font-bold'
                      : 'hover:bg-slate-50 border-slate-100 text-slate-700'
                  }`}
                >
                  <div>
                    <div className="font-semibold">
                      <MapPin className="w-3.5 h-3.5 inline mr-1.5 text-blue-600" />
                      {loc.city} <span className="text-slate-400 font-normal">({loc.area})</span>
                    </div>
                    <div className="text-[10px] text-slate-500 pl-5">
                      {loc.district ? `${loc.district} District` : ''}{loc.state ? `, ${loc.state}` : ''}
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
