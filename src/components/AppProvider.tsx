'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { DEFAULT_PLATFORM_SETTINGS } from '@/services/adminPermissions';
import { PRESET_LOCATIONS } from '@/services/location';
import { getFirebaseAnalytics } from '@/lib/firebase';
import { LanguageCode, Notification, PlatformSettings, Product, ThemeMode, User, UserLocation } from '@/types';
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
  platformSettings: PlatformSettings;
  refreshPlatformSettings: () => Promise<void>;
  broadcastLiveSync: () => void;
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
  assistantHidden: boolean;
  setAssistantHidden: (hidden: boolean) => void;
  autoRefreshEnabled: boolean;
  setAutoRefreshEnabled: (enabled: boolean) => void;
  lastRefreshedAt: string | null;
  triggerLiveRefresh: (manual?: boolean) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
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
  const [assistantHidden, setAssistantHiddenState] = useState(false);
  const [autoRefreshEnabled, setAutoRefreshEnabledState] = useState(true);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);
  const lastRefreshMsRef = useRef<number>(Date.now());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch('/api/cart', { cache: 'no-store' });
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
      const res = await fetch('/api/wishlist', { cache: 'no-store' });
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
      const res = await fetch('/api/notifications', { cache: 'no-store' });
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
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshPlatformSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/platform-settings', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.platformSettings) setPlatformSettings(data.platformSettings);
      }
    } catch {
      // ignore
    }
  }, []);

  const triggerLiveRefresh = useCallback(
    async (forceEvenIfEditing = false) => {
      if (!forceEvenIfEditing) {
        const activeEl = document.activeElement?.tagName;
        if (activeEl === 'INPUT' || activeEl === 'TEXTAREA' || activeEl === 'SELECT') {
          return;
        }
      }
      lastRefreshMsRef.current = Date.now();
      setLastRefreshedAt(new Date().toISOString());
      window.dispatchEvent(new Event('kn-live-refresh'));
      await Promise.all([refreshUser(), refreshPlatformSettings()]);
      if (user) {
        await Promise.all([refreshCart(), refreshWishlist(), refreshNotifications()]);
      }
      router.refresh();
    },
    [refreshUser, refreshPlatformSettings, refreshCart, refreshWishlist, refreshNotifications, router, user]
  );

  const broadcastLiveSync = useCallback(() => {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('karya-nirvahak-sync');
        ch.postMessage({ type: 'sync', ts: Date.now() });
        ch.close();
      }
      localStorage.setItem('kn_sync_ping', String(Date.now()));
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event('kn-live-refresh'));
    void refreshPlatformSettings();
    void refreshUser();
  }, [refreshPlatformSettings, refreshUser]);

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
      const savedHidden = localStorage.getItem('kn_assistant_hidden');
      if (savedHidden === '1') setAssistantHiddenState(true);
      const savedAutoRefresh = localStorage.getItem('kn_auto_refresh');
      if (savedAutoRefresh === '0') setAutoRefreshEnabledState(false);
    } catch {
      // ignore
    }
    setLastRefreshedAt(new Date().toISOString());
    refreshUser();
    void refreshPlatformSettings();
    void getFirebaseAnalytics().then(async (analytics) => {
      if (!analytics) return;
      try {
        const { logEvent } = await import('firebase/analytics');
        logEvent(analytics, 'app_open', { app_name: 'Karya Nirvahak' });
      } catch {
        // ignore analytics block/adblock errors
      }
    });
  }, [refreshUser, refreshPlatformSettings]);

  // Real-time cross-tab synchronization when admin/vendor updates data
  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        ch = new BroadcastChannel('karya-nirvahak-sync');
        ch.onmessage = () => {
          void triggerLiveRefresh(true);
        };
      }
    } catch {
      // ignore
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'kn_sync_ping') {
        void triggerLiveRefresh(true);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      ch?.close();
      window.removeEventListener('storage', onStorage);
    };
  }, [triggerLiveRefresh]);

  // Automatic silent backend/focus refresh (no visible UI shown to customers)
  useEffect(() => {
    if (!autoRefreshEnabled) return;

    const handleVisibleOrOnline = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastRefreshMsRef.current > 15_000) {
        void triggerLiveRefresh();
      }
    };

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void triggerLiveRefresh();
      }
    }, 45_000);

    window.addEventListener('focus', handleVisibleOrOnline);
    window.addEventListener('online', handleVisibleOrOnline);
    document.addEventListener('visibilitychange', handleVisibleOrOnline);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', handleVisibleOrOnline);
      window.removeEventListener('online', handleVisibleOrOnline);
      document.removeEventListener('visibilitychange', handleVisibleOrOnline);
    };
  }, [autoRefreshEnabled, triggerLiveRefresh]);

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

  const setAssistantHidden = useCallback((hidden: boolean) => {
    setAssistantHiddenState(hidden);
    try {
      localStorage.setItem('kn_assistant_hidden', hidden ? '1' : '0');
    } catch {
      // ignore
    }
  }, []);

  const setAutoRefreshEnabled = useCallback((enabled: boolean) => {
    setAutoRefreshEnabledState(enabled);
    try {
      localStorage.setItem('kn_auto_refresh', enabled ? '1' : '0');
    } catch {
      // ignore
    }
  }, []);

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
        platformSettings,
        refreshPlatformSettings,
        broadcastLiveSync,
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
        assistantHidden,
        setAssistantHidden,
        autoRefreshEnabled,
        setAutoRefreshEnabled,
        lastRefreshedAt,
        triggerLiveRefresh,
      }}
    >
      <AutoTranslator language={language} />
      {children}

      {/* Centered Dynamic In-App Notification Popups */}
      {toasts.length > 0 && (
        <div
          data-no-translate="true"
          className="fixed inset-x-0 top-1/2 -translate-y-1/2 z-[200] flex flex-col items-center justify-center gap-2.5 px-4 pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              role="status"
              aria-live="polite"
              className={`pointer-events-auto w-full max-w-md px-5 py-4 rounded-2xl shadow-2xl border-2 backdrop-blur-md flex items-center gap-3.5 transition-all animate-kn-pop ${
                t.type === 'success'
                  ? 'bg-emerald-600/95 border-emerald-300 text-white'
                  : t.type === 'error'
                  ? 'bg-rose-600/95 border-rose-300 text-white'
                  : 'bg-indigo-950/95 border-indigo-400 text-white'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                {t.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-white" />
                ) : t.type === 'error' ? (
                  <AlertCircle className="w-5 h-5 text-white" />
                ) : (
                  <Info className="w-5 h-5 text-amber-300" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-black uppercase tracking-wider opacity-85">
                  {t.type === 'success' ? 'Success' : t.type === 'error' ? 'Attention Required' : 'Update'}
                </div>
                <div className="text-sm font-bold leading-snug">{t.message}</div>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
