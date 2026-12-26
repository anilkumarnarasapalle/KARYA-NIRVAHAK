'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Cloud,
  CreditCard,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Lock,
  LogOut,
  Menu,
  MessageSquareHeart,
  Moon,
  Package,
  Power,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Store,
  Sun,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { Category, Order, ORDER_STATUS_PIPELINE, Product, Shop } from '@/types';
import { formatINR } from '@/utils/format';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'payments'
  | 'shops'
  | 'users'
  | 'catalog'
  | 'disputes'
  | 'feedbacks'
  | 'audit';

type SortOption =
  | 'newest'
  | 'oldest'
  | 'name_asc'
  | 'rating_desc'
  | 'amount_desc'
  | 'amount_asc';

interface RawPayment {
  id: string;
  order_id: string;
  order_number?: string;
  user_id: string;
  user_name?: string;
  shop_id: string;
  shop_name?: string;
  amount: number;
  payment_type: string;
  method: string;
  gateway: string;
  transaction_ref: string;
  status: string;
  created_at: string;
}

interface RawFeedback {
  id: string;
  userName?: string;
  user_name?: string;
  userContact?: string;
  user_contact?: string;
  category: string;
  rating: number;
  subject?: string;
  message: string;
  status: string;
  adminReply?: string | null;
  admin_reply?: string | null;
  createdAt?: string;
  created_at?: string;
}

export default function AdminDashboardPage() {
  const { user, authLoading, logout, theme, setTheme, toast } = useApp();
  const isStrictAdmin = Boolean(
    user && user.role === 'admin' && user.email.toLowerCase() === 'anilkumarnarasapalle@gmail.com'
  );

  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Operational Search, Sort & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [roleFilter, setRoleFilter] = useState<'all' | 'customer' | 'vendor' | 'admin'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [kpis, setKpis] = useState<Record<string, number>>({});
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<RawPayment[]>([]);
  const [complaints, setComplaints] = useState<Array<Record<string, unknown>>>([]);
  const [feedbacks, setFeedbacks] = useState<RawFeedback[]>([]);
  const [feedbackReplies, setFeedbackReplies] = useState<Record<string, string>>({});
  const [banners, setBanners] = useState<Array<Record<string, unknown>>>([]);
  const [coupons, setCoupons] = useState<Array<Record<string, unknown>>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [charts, setCharts] = useState<{
    popularCategories: Array<{ name: string; icon: string; total_bookings: number }>;
    locationDemand: Array<{ city: string; order_count: number; volume: number }>;
    growthSeries: Array<{ month: string; users: number; shops: number; revenue: number }>;
  }>({ popularCategories: [], locationDemand: [], growthSeries: [] });

  // Admin Management Forms
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('🎪');
  const [banTitle, setBanTitle] = useState('');
  const [banSub, setBanSub] = useState('');
  const [cpnCode, setCpnCode] = useState('');
  const [cpnTitle, setCpnTitle] = useState('');
  const [cpnPercent, setCpnPercent] = useState('15');
  const [cpnMax, setCpnMax] = useState('2000');
  const [resolveNote, setResolveNote] = useState<Record<string, string>>({});
  const [resolveRefund, setResolveRefund] = useState<Record<string, string>>({});
  const [fbStatus, setFbStatus] = useState<{
    connected: boolean;
    projectId: string;
    bootstrapped: boolean;
    pendingOutboxCount: number;
    lastSyncAt: string | null;
  } | null>(null);
  const [syncingFb, setSyncingFb] = useState(false);

  const loadFirebaseStatus = useCallback(async () => {
    try {
      const r = await fetch('/api/firebase', { cache: 'no-store' });
      if (r.ok) setFbStatus(await r.json());
    } catch {
      // ignore
    }
  }, []);

  const loadAdmin = useCallback(
    async (silent = false) => {
      if (!isStrictAdmin) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const res = await fetch('/api/admin/dashboard', { cache: 'no-store' });
        if (res.ok) {
          const d = await res.json();
          setKpis(d.kpis || {});
          setUsers(d.users || []);
          setShops(d.shops || []);
          setCategories(d.categories || []);
          setProducts(d.products || []);
          setOrders(d.orders || []);
          setPayments(d.payments || []);
          setComplaints(d.complaints || []);
          setFeedbacks(d.feedbacks || []);
          setBanners(d.banners || []);
          setCoupons(d.coupons || []);
          setAuditLogs(d.auditLogs || []);
          setCharts(d.charts || { popularCategories: [], locationDemand: [], growthSeries: [] });
        }
      } finally {
        setLoading(false);
      }
    },
    [isStrictAdmin]
  );

  const triggerFirebaseAction = async (action: 'push_all' | 'pull_all' | 'flush') => {
    setSyncingFb(true);
    try {
      const res = await fetch('/api/firebase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const d = await res.json();
      if (res.ok) {
        if (d.status) setFbStatus(d.status);
        toast(d.message || 'Cloud Firestore synchronized', 'success');
        if (action === 'pull_all') void loadAdmin(true);
      } else {
        toast(d.error || 'Firebase sync failed', 'error');
      }
    } finally {
      setSyncingFb(false);
    }
  };

  useEffect(() => {
    void loadAdmin();
    void loadFirebaseStatus();
    const onLiveRefresh = () => {
      void loadAdmin(true);
    };
    window.addEventListener('kn-live-refresh', onLiveRefresh);
    return () => window.removeEventListener('kn-live-refresh', onLiveRefresh);
  }, [loadAdmin, loadFirebaseStatus]);

  const adminPatch = async (payload: Record<string, unknown>, successMsg: string) => {
    const res = await fetch('/api/admin/dashboard', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      toast(successMsg, 'success');
      void loadAdmin(true);
    } else {
      const d = await res.json();
      toast(d.error || 'Admin action failed', 'error');
    }
  };

  const q = searchQuery.trim().toLowerCase();

  const filteredShops = useMemo(() => {
    const list = shops.filter((s) => {
      if (statusFilter === 'available' && s.temporaryClosed) return false;
      if (statusFilter === 'paused' && !s.temporaryClosed) return false;
      if (statusFilter === 'suspended' && s.status !== 'suspended') return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.area.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'rating_desc') return b.rating - a.rating;
      if (sortBy === 'amount_desc') return (b.availableItemsCount || 0) - (a.availableItemsCount || 0);
      if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [shops, q, sortBy, statusFilter]);

  const filteredUsers = useMemo(() => {
    const list = users.filter((u) => {
      if (roleFilter !== 'all' && String(u.role) !== roleFilter) return false;
      if (!q) return true;
      return (
        String(u.name).toLowerCase().includes(q) ||
        String(u.email).toLowerCase().includes(q) ||
        String(u.phone).toLowerCase().includes(q) ||
        String(u.city).toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name_asc') return String(a.name).localeCompare(String(b.name));
      if (sortBy === 'oldest') return String(a.created_at).localeCompare(String(b.created_at));
      return String(b.created_at).localeCompare(String(a.created_at));
    });
  }, [users, q, sortBy, roleFilter]);

  const filteredOrders = useMemo(() => {
    const list = orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.shopName || '').toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'amount_desc') return b.totalAmount - a.totalAmount;
      if (sortBy === 'amount_asc') return a.totalAmount - b.totalAmount;
      if (sortBy === 'name_asc') return a.customerName.localeCompare(b.customerName);
      if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [orders, q, sortBy, statusFilter]);

  const filteredPayments = useMemo(() => {
    const list = payments.filter((p) => {
      if (statusFilter !== 'all' && p.payment_type !== statusFilter) return false;
      if (!q) return true;
      return (
        String(p.order_number || '').toLowerCase().includes(q) ||
        String(p.user_name || '').toLowerCase().includes(q) ||
        String(p.shop_name || '').toLowerCase().includes(q) ||
        String(p.transaction_ref || '').toLowerCase().includes(q) ||
        String(p.method || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'amount_desc') return Number(b.amount) - Number(a.amount);
      if (sortBy === 'amount_asc') return Number(a.amount) - Number(b.amount);
      if (sortBy === 'oldest') return String(a.created_at).localeCompare(String(b.created_at));
      return String(b.created_at).localeCompare(String(a.created_at));
    });
  }, [payments, q, sortBy, statusFilter]);

  const filteredProducts = useMemo(() => {
    const list = products.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.shopName || '').toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'rating_desc') return b.rating - a.rating;
      if (sortBy === 'amount_desc') return b.rentalPrice - a.rentalPrice;
      if (sortBy === 'amount_asc') return a.rentalPrice - b.rentalPrice;
      return b.bookingCount - a.bookingCount;
    });
  }, [products, q, sortBy]);

  const filteredComplaints = useMemo(() => {
    const list = complaints.filter((c) => {
      if (statusFilter === 'open' && c.status !== 'open') return false;
      if (statusFilter === 'resolved' && c.status === 'open') return false;
      if (!q) return true;
      return (
        String(c.subject).toLowerCase().includes(q) ||
        String(c.description).toLowerCase().includes(q) ||
        String(c.user_name).toLowerCase().includes(q) ||
        String(c.order_number || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') return String(a.created_at).localeCompare(String(b.created_at));
      return String(b.created_at).localeCompare(String(a.created_at));
    });
  }, [complaints, q, sortBy, statusFilter]);

  const filteredFeedbacks = useMemo(() => {
    const list = feedbacks.filter((fb) => {
      const name = String(fb.userName || fb.user_name || '').toLowerCase();
      if (!q) return true;
      return (
        name.includes(q) ||
        String(fb.message || '').toLowerCase().includes(q) ||
        String(fb.subject || '').toLowerCase().includes(q) ||
        String(fb.category || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const ca = String(a.createdAt || a.created_at || '');
      const cb = String(b.createdAt || b.created_at || '');
      if (sortBy === 'rating_desc') return Number(b.rating) - Number(a.rating);
      if (sortBy === 'oldest') return ca.localeCompare(cb);
      return cb.localeCompare(ca);
    });
  }, [feedbacks, q, sortBy]);

  const filteredAuditLogs = useMemo(() => {
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        String(l.action).toLowerCase().includes(q) ||
        String(l.entity_type).toLowerCase().includes(q) ||
        String(l.details).toLowerCase().includes(q)
    );
  }, [auditLogs, q]);

  const navGroups: Array<{
    group: string;
    items: Array<{ id: AdminTab; label: string; badge?: number; icon: React.ComponentType<{ className?: string }> }>;
  }> = [
    {
      group: 'Operations',
      items: [
        { id: 'overview', label: 'Analytics & KPIs', icon: BarChart3 },
        { id: 'orders', label: 'Orders Monitor', badge: orders.length, icon: Package },
        { id: 'payments', label: 'Payments & Ledger', badge: payments.length, icon: CreditCard },
      ],
    },
    {
      group: 'Marketplace Control',
      items: [
        { id: 'shops', label: 'Shops Management', badge: shops.length, icon: Store },
        { id: 'users', label: 'Users & Moderation', badge: users.length, icon: Users },
        { id: 'catalog', label: 'Catalog, Coupons & Banners', icon: Layers },
      ],
    },
    {
      group: 'Trust, Support & System',
      items: [
        { id: 'disputes', label: 'Disputes & Complaints', badge: kpis.openDisputes || undefined, icon: ShieldAlert },
        { id: 'feedbacks', label: 'Platform Feedbacks', badge: feedbacks.length, icon: MessageSquareHeart },
        { id: 'audit', label: 'Audit Logs & Cloud DB', icon: Activity },
      ],
    },
  ];

  const activeTabLabel =
    navGroups.flatMap((g) => g.items).find((i) => i.id === tab)?.label || 'Analytics & KPIs';

  // Strict Admin Auth Gate (no customer chrome shown)
  if (!authLoading && !isStrictAdmin) {
    return (
      <div className="min-h-screen -mb-16 md:mb-0 bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900/90 border border-emerald-500/30 rounded-3xl p-8 text-center shadow-2xl space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8 text-emerald-400" />
          </div>
          <div>
            <div className="text-[11px] font-black uppercase tracking-widest text-emerald-400">
              Karya Nirvahak Operations
            </div>
            <h1 className="text-2xl font-black mt-1">Admin Control Center</h1>
            <p className="text-xs text-slate-300 mt-2 leading-relaxed">
              Restricted portal for the authorized platform administrator. Standard customer features are disabled here.
            </p>
          </div>
          {user && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
              Currently signed in as <strong>{user.email}</strong> ({user.role}). Admin privileges required.
            </div>
          )}
          <div className="flex flex-col gap-2.5">
            <Link
              href="/auth"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-sm shadow-lg transition"
            >
              Sign In as Administrator
            </Link>
            {user && (
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                Sign Out Current Account
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (loading || authLoading) {
    return (
      <div className="min-h-screen -mb-16 md:mb-0 bg-slate-950 text-slate-200 flex items-center justify-center p-8 text-sm font-semibold">
        Loading Karya Nirvahak Admin Console...
      </div>
    );
  }

  const maxRev = Math.max(1, ...charts.growthSeries.map((g) => g.revenue));

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100">
      {/* Admin Brand */}
      <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-slate-950 flex items-center justify-center shrink-0 shadow">
            <Shield className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-black text-sm tracking-tight text-white truncate">
              Karya Nirvahak
            </div>
            <div className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
              Admin Portal
            </div>
          </div>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Admin Identity */}
      <div className="px-4 py-3 border-b border-slate-800/80 bg-slate-900/60">
        <div className="text-xs font-bold text-white truncate">{user?.name}</div>
        <div className="text-[11px] text-emerald-400 truncate">{user?.email}</div>
      </div>

      {/* Nav Groups */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-5">
        {navGroups.map((grp) => (
          <div key={grp.group} className="space-y-1">
            <div className="px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-500">
              {grp.group}
            </div>
            {grp.items.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setStatusFilter('all');
                    if (isMobile) setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <item.icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                        item.id === 'disputes' && item.badge > 0
                          ? 'bg-rose-500 text-white'
                          : active
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Admin Utility Footer */}
      <div className="p-3 border-t border-slate-800 space-y-1.5 text-xs">
        <button
          type="button"
          onClick={() => {
            const next = theme === 'dark' ? 'light' : 'dark';
            void setTheme(next);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 font-semibold cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-sky-400" />
          )}
          {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        </button>
        <button
          type="button"
          onClick={() => void logout()}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-bold cursor-pointer"
        >
          <LogOut className="w-4 h-4" /> Sign Out Admin
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen -mb-16 md:mb-0 flex bg-slate-100 text-slate-900">
      {/* Desktop Persistent Admin Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 sticky top-0 h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Out Admin Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div onClick={() => setMobileNavOpen(false)} className="fixed inset-0 bg-slate-950/70" />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Admin Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Enterprise Admin Top Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open Admin Menu"
              className="lg:hidden p-2 rounded-xl bg-slate-900 text-white cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Admin Operations Center
              </div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900 truncate">
                {activeTabLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {kpis.openDisputes > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTab('disputes');
                  setStatusFilter('open');
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer shadow-xs"
              >
                {kpis.openDisputes} Open Dispute(s)
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadAdmin(true)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reload Metrics
            </button>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 space-y-6 max-w-7xl w-full mx-auto">
          {/* Operational Search, Sort & Filter Toolbar */}
          {tab !== 'overview' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${activeTabLabel.toLowerCase()}...`}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 text-xs">
                <ArrowUpDown className="w-4 h-4 text-emerald-600 shrink-0" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold cursor-pointer"
                >
                  <option value="newest">Sort: Newest First</option>
                  <option value="oldest">Sort: Oldest First</option>
                  <option value="name_asc">Sort: Name (A → Z)</option>
                  <option value="rating_desc">Sort: Highest Rating</option>
                  <option value="amount_desc">Sort: Amount / Count (High → Low)</option>
                  <option value="amount_asc">Sort: Amount (Low → High)</option>
                </select>
              </div>

              {tab === 'users' && (
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
                >
                  <option value="all">All Roles</option>
                  <option value="customer">Customers Only</option>
                  <option value="vendor">Shop Owners Only</option>
                  <option value="admin">Admins Only</option>
                </select>
              )}

              {tab === 'shops' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
                >
                  <option value="all">All Shops</option>
                  <option value="available">Accepting Orders</option>
                  <option value="paused">Orders Paused</option>
                  <option value="suspended">Suspended</option>
                </select>
              )}

              {tab === 'orders' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
                >
                  <option value="all">All Order Statuses</option>
                  {ORDER_STATUS_PIPELINE.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                  <option value="Cancelled">Cancelled</option>
                </select>
              )}

              {tab === 'payments' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
                >
                  <option value="all">All Payment Types</option>
                  <option value="advance">Advance</option>
                  <option value="remaining">Remaining</option>
                  <option value="refund">Refund</option>
                  <option value="deposit_settlement">Deposit Settlement</option>
                </select>
              )}

              {tab === 'disputes' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
                >
                  <option value="all">All Disputes</option>
                  <option value="open">Open Only</option>
                  <option value="resolved">Resolved</option>
                </select>
              )}
            </div>
          )}

          {/* 1. ANALYTICS & KPIs OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
                {[
                  { label: 'Total Users', val: kpis.totalUsers ?? 0 },
                  { label: 'Active Shops', val: `${kpis.activeShops ?? 0}/${kpis.totalShops ?? 0}` },
                  { label: 'Total Products', val: kpis.totalProducts ?? 0 },
                  { label: 'Inventory Units', val: kpis.totalInventoryUnits ?? 0 },
                  { label: 'Total Orders', val: kpis.totalOrders ?? 0 },
                  { label: 'Active Rentals', val: kpis.activeRentals ?? 0 },
                  { label: 'Completed', val: kpis.completedRentals ?? 0 },
                  { label: 'Cancelled', val: kpis.cancelledOrders ?? 0 },
                  { label: 'Platform Volume', val: formatINR(kpis.totalRevenue ?? 0) },
                  { label: 'Monthly Revenue', val: formatINR(kpis.monthlyRevenue ?? 0) },
                  { label: 'Flagged Accounts', val: kpis.flaggedUsers ?? 0 },
                  { label: 'Open Disputes', val: kpis.openDisputes ?? 0 },
                ].map((k) => (
                  <div key={k.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                    <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                    <div className="text-xl font-black text-slate-900 mt-1">{k.val}</div>
                  </div>
                ))}
              </div>

              <div className="grid lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
                  <h3 className="font-bold text-sm text-slate-900 mb-4">Platform Revenue &amp; Growth</h3>
                  <div className="flex items-end gap-3 h-44 pt-4">
                    {charts.growthSeries.map((g) => (
                      <div key={g.month} className="flex-1 flex flex-col items-center gap-1">
                        <div className="text-[10px] font-bold text-slate-600">{formatINR(g.revenue)}</div>
                        <div className="w-full bg-slate-100 rounded-t-xl h-28 flex items-end overflow-hidden">
                          <div
                            className="w-full bg-gradient-to-t from-emerald-600 to-teal-400 rounded-t-xl"
                            style={{ height: `${Math.max(15, Math.round((g.revenue / maxRev) * 100))}%` }}
                          />
                        </div>
                        <div className="text-xs font-bold">{g.month}</div>
                        <div className="text-[10px] text-slate-400">
                          {g.users}u • {g.shops}s
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-3 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
                  <h3 className="font-bold text-sm text-slate-900">Popular Categories</h3>
                  {charts.popularCategories.map((c) => (
                    <div key={c.name} className="flex items-center justify-between text-xs">
                      <span>
                        {c.icon} {c.name}
                      </span>
                      <span className="font-bold text-emerald-700">{c.total_bookings} rentals</span>
                    </div>
                  ))}
                </div>

                <div className="lg:col-span-3 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
                  <h3 className="font-bold text-sm text-slate-900">Location-Wise Demand</h3>
                  {charts.locationDemand.map((l) => (
                    <div key={l.city} className="p-3 rounded-xl bg-slate-50 text-xs flex justify-between items-center">
                      <div>
                        <div className="font-bold text-slate-900">{l.city}</div>
                        <div className="text-slate-500">{l.order_count} orders</div>
                      </div>
                      <div className="font-bold text-emerald-700">{formatINR(l.volume)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. ORDERS MONITOR */}
          {tab === 'orders' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="p-4">Order ID</th>
                    <th className="p-4">Customer</th>
                    <th className="p-4">Shop</th>
                    <th className="p-4">Dates</th>
                    <th className="p-4">Total / Advance</th>
                    <th className="p-4">Update Status</th>
                    <th className="p-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-500">
                        No orders match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="p-4 font-bold text-emerald-700">{o.orderNumber}</td>
                        <td className="p-4">{o.customerName}</td>
                        <td className="p-4">{o.shopName}</td>
                        <td className="p-4">
                          {o.deliveryDate} → {o.pickupDate}
                        </td>
                        <td className="p-4 font-bold">
                          {formatINR(o.totalAmount)} ({formatINR(o.advancePaid)} adv)
                        </td>
                        <td className="p-4">
                          <select
                            value={o.status}
                            onChange={(e) =>
                              adminPatch(
                                { action: 'admin_update_order_status', orderId: o.id, status: e.target.value },
                                `${o.orderNumber} updated to ${e.target.value}`
                              )
                            }
                            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold cursor-pointer"
                          >
                            {ORDER_STATUS_PIPELINE.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                            <option value="Cancelled">Cancelled</option>
                          </select>
                        </td>
                        <td className="p-4">
                          <Link href={`/orders/${o.id}`} className="text-blue-600 font-bold hover:underline">
                            Inspect →
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 3. PAYMENTS & SETTLEMENTS LEDGER */}
          {tab === 'payments' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="p-4">Txn Ref</th>
                    <th className="p-4">Order #</th>
                    <th className="p-4">Customer</th>
                    <th className="p-4">Shop</th>
                    <th className="p-4">Type / Method</th>
                    <th className="p-4">Amount</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-500">
                        No payment records match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p) => (
                      <tr key={p.id}>
                        <td className="p-4 font-mono font-bold text-slate-800">{p.transaction_ref}</td>
                        <td className="p-4 font-bold text-emerald-700">{p.order_number || p.order_id}</td>
                        <td className="p-4">{p.user_name || p.user_id}</td>
                        <td className="p-4">{p.shop_name || p.shop_id}</td>
                        <td className="p-4 capitalize">
                          {p.payment_type.replace('_', ' ')} • {p.method}
                        </td>
                        <td className="p-4 font-black text-slate-900">{formatINR(Number(p.amount))}</td>
                        <td className="p-4">
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold uppercase text-[10px]">
                            {p.status}
                          </span>
                        </td>
                        <td className="p-4 text-slate-500">{p.created_at}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 4. SHOPS MANAGEMENT (No Approve/Reject; Availability Toggle, Verified, Featured, Suspend) */}
          {tab === 'shops' && (
            <div className="space-y-3">
              {filteredShops.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                  No shops match your current search/filter.
                </div>
              ) : (
                filteredShops.map((s) => (
                  <div
                    key={s.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <img src={s.logoUrl} alt={s.name} className="w-12 h-12 rounded-xl object-cover border" />
                      <div className="text-xs">
                        <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                          <span>{s.name}</span>
                          {s.verified && <ShieldCheck className="w-4 h-4 text-blue-600" />}
                          <span className="text-amber-600 font-bold">★ {s.rating.toFixed(1)}</span>
                        </div>
                        <div className="text-slate-500">
                          {s.area}, {s.city} • {s.phone} • {s.availableItemsCount} items
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              s.status === 'suspended'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {s.status === 'suspended' ? 'Suspended' : 'Active'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              s.temporaryClosed
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            {s.temporaryClosed ? 'Orders Paused' : 'Accepting Orders'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          adminPatch(
                            { action: 'toggle_shop_availability', shopId: s.id, temporaryClosed: !s.temporaryClosed },
                            `${s.name} is now ${!s.temporaryClosed ? 'Paused (Unavailable)' : 'Available for orders'}`
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg font-bold border flex items-center gap-1 cursor-pointer ${
                          s.temporaryClosed
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        {s.temporaryClosed ? 'Mark Available' : 'Pause Orders'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          adminPatch(
                            { action: 'update_shop', shopId: s.id, verified: !s.verified },
                            `${s.name} verified badge ${!s.verified ? 'enabled' : 'removed'}`
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg font-bold border cursor-pointer ${
                          s.verified
                            ? 'bg-blue-50 border-blue-200 text-blue-700'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        {s.verified ? '✓ Verified' : 'Verify Badge'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          adminPatch(
                            { action: 'update_shop', shopId: s.id, featured: !s.featured },
                            'Updated featured shop'
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg font-bold border cursor-pointer ${
                          s.featured
                            ? 'bg-amber-50 border-amber-300 text-amber-800'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        {s.featured ? '★ Featured' : 'Feature'}
                      </button>

                      {s.status !== 'suspended' ? (
                        <button
                          type="button"
                          onClick={() =>
                            adminPatch(
                              { action: 'update_shop', shopId: s.id, status: 'suspended' },
                              `${s.name} suspended`
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold cursor-pointer"
                        >
                          Suspend
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            adminPatch(
                              { action: 'update_shop', shopId: s.id, status: 'approved' },
                              `${s.name} reactivated`
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                        >
                          Reactivate
                        </button>
                      )}

                      <Link
                        href={`/shops/${s.id}`}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold flex items-center gap-1"
                      >
                        Store <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 5. USERS & ACCOUNT MODERATION */}
          {tab === 'users' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="p-4">Name</th>
                    <th className="p-4">Email / Phone</th>
                    <th className="p-4">Role</th>
                    <th className="p-4">City</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <tr key={String(u.id)}>
                      <td className="p-4 font-bold">{String(u.name)}</td>
                      <td className="p-4">
                        {String(u.email)} • {String(u.phone)}
                      </td>
                      <td className="p-4 capitalize font-semibold">{String(u.role)}</td>
                      <td className="p-4">{String(u.city)}</td>
                      <td className="p-4">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                            u.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : u.status === 'flagged'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {String(u.status)}
                        </span>
                      </td>
                      <td className="p-4 flex gap-2">
                        {u.status !== 'suspended' && u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() =>
                              adminPatch(
                                { action: 'update_user', userId: u.id, status: 'suspended' },
                                'User blocked/suspended'
                              )
                            }
                            className="px-2.5 py-1 rounded bg-rose-50 text-rose-700 font-bold cursor-pointer"
                          >
                            Block / Suspend
                          </button>
                        )}
                        {u.status !== 'active' && (
                          <button
                            type="button"
                            onClick={() =>
                              adminPatch(
                                { action: 'update_user', userId: u.id, status: 'active' },
                                'User reactivated'
                              )
                            }
                            className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 font-bold cursor-pointer"
                          >
                            Activate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 6. CATALOG, COUPONS & BANNERS */}
          {tab === 'catalog' && (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
                <h3 className="font-bold text-base">Manage Categories ({categories.length})</h3>
                <div className="flex gap-2">
                  <input
                    value={newCatIcon}
                    onChange={(e) => setNewCatIcon(e.target.value)}
                    className="w-14 px-2 py-2 rounded-xl border text-center"
                  />
                  <input
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="New category name..."
                    className="flex-1 px-3 py-2 rounded-xl border text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      adminPatch(
                        { action: 'add_category', name: newCatName, icon: newCatIcon },
                        'Category added!'
                      );
                      setNewCatName('');
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <span key={c.id} className="text-xs px-3 py-1.5 rounded-full bg-slate-100 font-semibold">
                      {c.icon} {c.name}
                    </span>
                  ))}
                </div>

                <h3 className="font-bold text-base pt-4 border-t">
                  Products Moderation &amp; Featured ({filteredProducts.length})
                </h3>
                <div className="max-h-72 overflow-y-auto divide-y text-xs">
                  {filteredProducts.slice(0, 30).map((p) => (
                    <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold truncate">{p.name}</div>
                        <div className="text-slate-500 truncate">
                          {p.shopName} • {formatINR(p.rentalPrice)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            adminPatch(
                              {
                                action: 'toggle_product_available',
                                productId: p.id,
                                isAvailable: !p.isAvailable,
                              },
                              `Product marked ${!p.isAvailable ? 'available' : 'unavailable'}`
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                            p.isAvailable
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {p.isAvailable ? 'Active' : 'Hidden'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            adminPatch(
                              { action: 'toggle_featured_product', productId: p.id, featured: !p.featured },
                              'Updated featured status'
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                            p.featured
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {p.featured ? '★ Featured' : 'Feature'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
                  <h3 className="font-bold text-base flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-blue-600" /> Promotional Banners
                  </h3>
                  <div className="space-y-2 text-xs">
                    <input
                      value={banTitle}
                      onChange={(e) => setBanTitle(e.target.value)}
                      placeholder="New promo banner title..."
                      className="w-full px-3 py-2 rounded-xl border"
                    />
                    <input
                      value={banSub}
                      onChange={(e) => setBanSub(e.target.value)}
                      placeholder="Subtitle..."
                      className="w-full px-3 py-2 rounded-xl border"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        adminPatch(
                          { action: 'add_banner', title: banTitle, subtitle: banSub },
                          'Banner published!'
                        );
                        setBanTitle('');
                        setBanSub('');
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold cursor-pointer"
                    >
                      Publish Promo Banner
                    </button>
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {banners.map((b) => (
                      <div key={String(b.id)} className="p-3 rounded-xl border flex items-center justify-between text-xs">
                        <div>
                          <div className="font-bold">{String(b.title)}</div>
                          <div className="text-slate-500">{String(b.badge)}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            adminPatch(
                              { action: 'toggle_banner', bannerId: b.id, active: !b.active },
                              'Banner toggled'
                            )
                          }
                          className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                            b.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {b.active ? 'Active' : 'Hidden'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
                  <h3 className="font-bold text-base flex items-center gap-1.5">
                    <Tag className="w-4 h-4 text-violet-600" /> Discount Coupons Manager ({coupons.length})
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <input
                      value={cpnCode}
                      onChange={(e) => setCpnCode(e.target.value.toUpperCase())}
                      placeholder="CODE (UTSAV20)"
                      className="px-3 py-2 rounded-xl border font-mono"
                    />
                    <input
                      value={cpnTitle}
                      onChange={(e) => setCpnTitle(e.target.value)}
                      placeholder="Title / Offer"
                      className="px-3 py-2 rounded-xl border"
                    />
                    <input
                      type="number"
                      value={cpnPercent}
                      onChange={(e) => setCpnPercent(e.target.value)}
                      placeholder="% Off"
                      className="px-3 py-2 rounded-xl border"
                    />
                    <input
                      type="number"
                      value={cpnMax}
                      onChange={(e) => setCpnMax(e.target.value)}
                      placeholder="Max ₹"
                      className="px-3 py-2 rounded-xl border"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      adminPatch(
                        {
                          action: 'add_coupon',
                          code: cpnCode,
                          title: cpnTitle,
                          discountPercent: Number(cpnPercent),
                          maxDiscount: Number(cpnMax),
                        },
                        'Coupon created!'
                      );
                      setCpnCode('');
                      setCpnTitle('');
                    }}
                    className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Create Promo Coupon
                  </button>
                  <div className="space-y-2">
                    {coupons.map((cp) => (
                      <div key={String(cp.id)} className="p-2.5 rounded-xl border flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono font-black text-violet-700 mr-2">
                            {String(cp.code)}
                          </span>
                          <span className="text-slate-700">
                            {String(cp.title)} ({Number(cp.discount_percent)}% up to{' '}
                            {formatINR(Number(cp.max_discount))})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            adminPatch(
                              { action: 'toggle_coupon', couponId: cp.id, active: !cp.active },
                              'Coupon toggled'
                            )
                          }
                          className={`px-2.5 py-1 rounded-full font-bold cursor-pointer ${
                            cp.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {cp.active ? 'Active' : 'Paused'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 7. COMPLAINTS & RETURN DISPUTES */}
          {tab === 'disputes' && (
            <div className="space-y-4">
              {filteredComplaints.length === 0 ? (
                <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                  No complaints or disputes found.
                </div>
              ) : (
                filteredComplaints.map((c) => (
                  <div
                    key={String(c.id)}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span className="font-bold text-sm text-slate-900">{String(c.subject)}</span>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold uppercase ${
                          c.status === 'open'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {String(c.status)}
                      </span>
                    </div>
                    <div className="text-slate-500">
                      Customer: <strong>{String(c.user_name)}</strong> • Shop:{' '}
                      <strong>{String(c.shop_name || 'Platform')}</strong> • Order:{' '}
                      <strong>{String(c.order_number || 'N/A')}</strong>
                    </div>
                    <p className="text-sm text-slate-700">{String(c.description)}</p>
                    {Array.isArray(c.evidenceImages) && c.evidenceImages.length > 0 && (
                      <div className="flex gap-2">
                        {(c.evidenceImages as string[]).map((img, i) => (
                          <img
                            key={i}
                            src={img}
                            alt="Evidence"
                            className="w-16 h-16 rounded-lg object-cover border"
                          />
                        ))}
                      </div>
                    )}
                    {c.status === 'open' ? (
                      <div className="flex flex-wrap gap-2 pt-2 border-t">
                        <input
                          placeholder="Resolution note..."
                          value={resolveNote[String(c.id)] || ''}
                          onChange={(e) =>
                            setResolveNote((p) => ({ ...p, [String(c.id)]: e.target.value }))
                          }
                          className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border"
                        />
                        <input
                          type="number"
                          placeholder="Deposit refund ₹"
                          value={resolveRefund[String(c.id)] || '0'}
                          onChange={(e) =>
                            setResolveRefund((p) => ({ ...p, [String(c.id)]: e.target.value }))
                          }
                          className="w-32 px-3 py-1.5 rounded-xl border"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            adminPatch(
                              {
                                action: 'resolve_complaint',
                                complaintId: c.id,
                                status: 'resolved',
                                resolutionNote:
                                  resolveNote[String(c.id)] || 'Resolved in customer favor.',
                                refundAdjustment: Number(resolveRefund[String(c.id)] || 0),
                              },
                              'Dispute resolved!'
                            )
                          }
                          className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
                        >
                          Resolve &amp; Settle
                        </button>
                      </div>
                    ) : (
                      <div className="p-2.5 bg-emerald-50 rounded-xl text-emerald-800">
                        <strong>Resolution:</strong> {String(c.resolution_note)}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* 8. USER FEEDBACKS */}
          {tab === 'feedbacks' && (
            <div className="space-y-4">
              {filteredFeedbacks.length === 0 ? (
                <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  No user feedbacks match your filter.
                </div>
              ) : (
                filteredFeedbacks.map((fb) => {
                  const userName = fb.userName || fb.user_name || 'User';
                  const userContact = fb.userContact || fb.user_contact || '';
                  const savedReply = fb.adminReply ?? fb.admin_reply ?? '';
                  return (
                    <div
                      key={fb.id}
                      className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3 shadow-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-extrabold text-sm text-slate-900">{userName}</span>{' '}
                          <span className="text-xs text-slate-500">
                            • {fb.category} • {fb.rating} ★ {userContact ? `• ${userContact}` : ''}
                          </span>
                          {fb.subject && (
                            <div className="text-xs font-bold text-slate-800 mt-0.5">{fb.subject}</div>
                          )}
                        </div>
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            fb.status === 'resolved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : fb.status === 'reviewed'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {fb.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{fb.message}</p>
                      {savedReply && (
                        <div className="text-xs bg-emerald-50 text-emerald-900 rounded-xl p-2.5 border border-emerald-200">
                          <strong>Saved Reply:</strong> {savedReply}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2 pt-1">
                        <input
                          type="text"
                          placeholder="Write admin response to user..."
                          value={feedbackReplies[fb.id] ?? savedReply}
                          onChange={(e) =>
                            setFeedbackReplies((p) => ({ ...p, [fb.id]: e.target.value }))
                          }
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await fetch('/api/feedback', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                feedbackId: fb.id,
                                status: 'resolved',
                                adminReply: feedbackReplies[fb.id] ?? savedReply,
                              }),
                            });
                            if (res.ok) {
                              toast('Feedback response saved!', 'success');
                              void loadAdmin(true);
                            } else {
                              toast('Failed to save feedback response', 'error');
                            }
                          }}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Save &amp; Mark Resolved
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 9. AUDIT LOGS & CLOUD DATABASE HEALTH */}
          {tab === 'audit' && (
            <div className="space-y-5">
              <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Cloud className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-sm text-slate-900">
                        Cloud Database Engine ({fbStatus?.projectId || 'karya-nirvahak'})
                      </h3>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          fbStatus?.connected
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {fbStatus?.connected ? 'Connected' : 'Checking...'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Pending outbox:{' '}
                      <span className="font-bold text-slate-700">
                        {fbStatus?.pendingOutboxCount ?? 0}
                      </span>
                      {fbStatus?.lastSyncAt
                        ? ` • Last synced: ${new Date(fbStatus.lastSyncAt).toLocaleString()}`
                        : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={syncingFb}
                    onClick={() => triggerFirebaseAction('push_all')}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingFb ? 'animate-spin' : ''}`} />
                    Push All to Cloud
                  </button>
                  <button
                    type="button"
                    disabled={syncingFb}
                    onClick={() => triggerFirebaseAction('pull_all')}
                    className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    Pull from Cloud
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2 text-xs">
                <h3 className="font-bold text-base mb-2">
                  System Security &amp; Activity Audit Logs ({filteredAuditLogs.length})
                </h3>
                {filteredAuditLogs.map((l) => (
                  <div
                    key={String(l.id)}
                    className="p-2.5 rounded-xl bg-slate-50 flex flex-wrap justify-between gap-2"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{String(l.action)}</span> •{' '}
                      <span className="text-blue-700">
                        {String(l.entity_type)}:{String(l.entity_id || '')}
                      </span>{' '}
                      — <span className="text-slate-600">{String(l.details)}</span>
                    </div>
                    <span className="text-slate-400">{String(l.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Clean Admin-Only Footer with Go to Top */}
        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-3 flex items-center justify-between text-xs text-slate-500">
          <span>Karya Nirvahak Admin Control Portal</span>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" /> Go to Top
          </button>
        </footer>
      </div>
    </div>
  );
}
