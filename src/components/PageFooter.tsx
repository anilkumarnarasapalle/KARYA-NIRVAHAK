'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  ArrowUp,
  Calculator,
  Compass,
  Heart,
  Home,
  MessageSquareHeart,
  Package,
  Settings,
  Sparkles,
  Store,
} from 'lucide-react';
import { useApp } from './AppProvider';

export function PageFooter() {
  const pathname = usePathname();
  const { platformSettings } = useApp();
  const [showFloatingTop, setShowFloatingTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowFloatingTop(window.scrollY > 320);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* Go To Top & Quick Footer at bottom of every customer page */}
      <footer className="mt-10 border-t border-slate-200/80 bg-gradient-to-r from-indigo-950 via-slate-900 to-violet-950 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-6 space-y-5">
          {/* Prominent Go To Top Bar */}
          <button
            type="button"
            onClick={scrollToTop}
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:brightness-110 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
          >
            <ArrowUp className="w-4 h-4 text-amber-300" />
            <span>Back / Go to Top</span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <img
                src="/logo.png"
                alt="Karya Nirvahak"
                className="w-9 h-9 rounded-xl object-contain keep-white-bg p-0.5 shrink-0"
              />
              <div>
                <div className="font-extrabold text-sm tracking-tight">{platformSettings.platformName}</div>
                <div className="text-[11px] text-slate-300">
                  Rentals • Function Halls • Catering • Photo Studios • {platformSettings.supportEmail} • {platformSettings.supportPhone}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3 font-semibold text-slate-200">
              <Link href="/" className="hover:text-amber-300 flex items-center gap-1">
                <Home className="w-3.5 h-3.5" /> Home
              </Link>
              <Link href="/explore" className="hover:text-amber-300 flex items-center gap-1">
                <Compass className="w-3.5 h-3.5" /> Explore
              </Link>
              <Link href="/orders" className="hover:text-amber-300 flex items-center gap-1">
                <Package className="w-3.5 h-3.5" /> My Orders
              </Link>
              <Link href="/wishlist" className="hover:text-amber-300 flex items-center gap-1">
                <Heart className="w-3.5 h-3.5" /> Wishlist
              </Link>
              <Link href="/build-event" className="hover:text-amber-300 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Build Event
              </Link>
              <Link href="/calculator" className="hover:text-amber-300 flex items-center gap-1">
                <Calculator className="w-3.5 h-3.5" /> Calculator
              </Link>
              <Link href="/settings#complaint" className="hover:text-rose-300 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Raise Complaint
              </Link>
              <Link href="/feedback" className="hover:text-amber-300 flex items-center gap-1">
                <MessageSquareHeart className="w-3.5 h-3.5" /> Feedback
              </Link>
              <Link href="/vendor" className="hover:text-amber-300 flex items-center gap-1">
                <Store className="w-3.5 h-3.5" /> Shop Owner
              </Link>
              <Link href="/settings" className="hover:text-amber-300 flex items-center gap-1">
                <Settings className="w-3.5 h-3.5" /> Settings
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating quick Go To Top button on long pages */}
      {showFloatingTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Go to top"
          title="Go to top"
          className="fixed bottom-20 md:bottom-6 left-4 z-[95] inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-black text-xs shadow-xl border border-amber-200 transition cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" /> Top
        </button>
      )}
    </>
  );
}
