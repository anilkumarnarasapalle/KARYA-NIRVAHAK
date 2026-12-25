'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { PRESET_LOCATIONS } from '@/services/location';
import { getFirebaseAnalytics } from '@/lib/firebase';
import { LanguageCode, Notification, Product, ThemeMode, User, UserLocation } from '@/types';
import { AutoTranslator } from './AutoTranslator';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: User | null;
  authLoading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  location: UserLocation;
  setLocation: (loc: UserLocation) => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => Promise<void>;
  cartCount: number;
  refreshCart: () => Promise<void>;
  wishlistIds: string[];
  toggleWishlist: (productId: string) => Promise<void>;
  compareList: Product[];
  toggleCompare: (product: Product) => void;
  clearCompare: () => void;
  notifications: Notification[];
  unreadCount: number;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id?: string) => Promise<void>;
  toast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [location, setLocationState] = useState<UserLocation>(PRESET_LOCATIONS[0]);
  const [language, setLanguageState] = useState<LanguageCode>('en');
  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [cartCount, setCartCount] = useState(0);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [compareList, setCompareList] = useState<Product[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch('/api/cart');
      if (res.ok) {
        const data = await res.json();
        setCartCount((data.items || []).length);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    try {
      const res = await fetch('/api/wishlist');
      if (res.ok) {
        const data = await res.json();
        setWishlistIds(data.productIds || []);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('ek_location');
      if (saved) setLocationState(JSON.parse(saved));
      const savedLang = localStorage.getItem('ek_language') as LanguageCode | null;
      if (savedLang) setLanguageState(savedLang);
      const savedTheme = localStorage.getItem('kn_theme') as ThemeMode | null;
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setThemeState(savedTheme);
        document.documentElement.classList.toggle('dark', savedTheme === 'dark');
      }
    } catch {
      // ignore
    }
    refreshUser();
    void getFirebaseAnalytics().then(async (analytics) => {
      if (!analytics) return;
      try {
        const { logEvent } = await import('firebase/analytics');
        logEvent(analytics, 'app_open', { app_name: 'Karya Nirvahak' });
      } catch {
        // ignore analytics block/adblock errors
      }
    });
  }, [refreshUser]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    if (user) {
      if (user.language && user.language !== language) {
        setLanguageState(user.language);
        try {
          localStorage.setItem('ek_language', user.language);
        } catch {
          // ignore
        }
      }
      if (user.theme && (user.theme === 'dark' || user.theme === 'light') && user.theme !== theme) {
        setThemeState(user.theme);
        document.documentElement.classList.toggle('dark', user.theme === 'dark');
        try {
          localStorage.setItem('kn_theme', user.theme);
        } catch {
          // ignore
        }
      }
      refreshCart();
      refreshWishlist();
      refreshNotifications();
    } else {
      setCartCount(0);
      setWishlistIds([]);
      setNotifications([]);
      setUnreadCount(0);
    }
  }, [user, refreshCart, refreshWishlist, refreshNotifications]);

  const setTheme = useCallback(
    async (mode: ThemeMode) => {
      setThemeState(mode);
      document.documentElement.classList.toggle('dark', mode === 'dark');
      try {
        localStorage.setItem('kn_theme', mode);
      } catch {
        // ignore
      }
      if (user) {
        try {
          const res = await fetch('/api/auth/me', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ theme: mode }),
          });
          if (res.ok) {
            const d = await res.json();
            if (d.user) setUser(d.user);
          }
        } catch {
          // ignore
        }
      }
    },
    [user]
  );

  const setLanguage = useCallback(
    async (lang: LanguageCode) => {
      setLanguageState(lang);
      try {
        localStorage.setItem('ek_language', lang);
      } catch {
        // ignore
      }
      if (user) {
        try {
          const res = await fetch('/api/auth/me', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ language: lang }),
          });
          if (res.ok) {
            const d = await res.json();
            if (d.user) setUser(d.user);
          }
        } catch {
          // ignore
        }
      }
    },
    [user]
  );

  const setLocation = useCallback((loc: UserLocation) => {
    setLocationState(loc);
    try {
      localStorage.setItem('ek_location', JSON.stringify(loc));
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/me', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    });
    setUser(null);
    toast('Signed out successfully', 'info');
  }, [toast]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!user) {
        toast('Please sign in to save items to your wishlist.', 'error');
        return;
      }
      const res = await fetch('/api/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId }),
      });
      if (res.ok) {
        const data = await res.json();
        setWishlistIds((prev) =>
          data.saved ? [...prev, productId] : prev.filter((id) => id !== productId)
        );
        toast(data.saved ? 'Saved to Wishlist' : 'Removed from Wishlist', 'success');
      }
    },
    [user, toast]
  );

  const toggleCompare = useCallback(
    (product: Product) => {
      setCompareList((prev) => {
        if (prev.some((p) => p.id === product.id)) {
          return prev.filter((p) => p.id !== product.id);
        }
        if (prev.length >= 4) {
          toast('Compare up to 4 items at once.', 'info');
          return prev;
        }
        toast(`Added ${product.name} to Compare`, 'success');
        return [...prev, product];
      });
    },
    [toast]
  );

  const clearCompare = useCallback(() => setCompareList([]), []);

  const markNotificationRead = useCallback(
    async (id?: string) => {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      await refreshNotifications();
    },
    [refreshNotifications]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        refreshUser,
        logout,
        location,
        setLocation,
        language,
        setLanguage,
        theme,
        setTheme,
        cartCount,
        refreshCart,
        wishlistIds,
        toggleWishlist,
        compareList,
        toggleCompare,
        clearCompare,
        notifications,
        unreadCount,
        refreshNotifications,
        markNotificationRead,
        toast,
      }}
    >
      <AutoTranslator language={language} />
      {children}
      {/* Toast Stack */}
      <div className="fixed bottom-20 md:bottom-6 right-4 z-[100] flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white flex items-center gap-2 transition-all ${
              t.type === 'success'
                ? 'bg-emerald-600'
                : t.type === 'error'
                ? 'bg-rose-600'
                : 'bg-slate-900'
            }`}
          >
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
