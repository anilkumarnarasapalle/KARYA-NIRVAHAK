'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Check,
  Cloud,
  CreditCard,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Lock,
  LogOut,
  Menu,
  MessageSquareHeart,
  Moon,
  Package,
  Power,
  RefreshCw,
  Save,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Store,
  Sun,
  Tag,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { LocationPickerInput } from '@/components/LocationPickerInput';
import { LANGUAGES } from '@/i18n/translations';
import {
  ALL_ADMIN_PERMISSIONS,
  DEFAULT_PLATFORM_SETTINGS,
  hasAdminPermission,
  isAnyAdminUser,
  isMainAdminUser,
  PERMISSION_PRESETS,
} from '@/services/adminPermissions';
import {
  AdminPermission,
  Category,
  LanguageCode,
  Order,
  ORDER_STATUS_PIPELINE,
  PlatformSettings,
  Product,
  Shop,
  UserLocation,
} from '@/types';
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
  | 'sub_admins'
  | 'settings'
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

interface RawUserRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  address?: string;
  city: string;
  area?: string;
  pincode?: string;
  status: string;
  is_sub_admin?: boolean;
  admin_title?: string;
  admin_permissions?: AdminPermission[];
  created_at: string;
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number | boolean>>) {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export default function AdminDashboardPage() {
  const {
    user,
    authLoading,
    logout,
    theme,
    setTheme,
    language,
    setLanguage,
    location,
    setLocation,
    refreshUser,
    refreshPlatformSettings,
    broadcastLiveSync,
    toast,
  } = useApp();

  const isAuthorizedAdmin = isAnyAdminUser(user);
  const isMainAdmin = isMainAdminUser(user);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Operational Search, Sort & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [roleFilter, setRoleFilter] = useState<'all' | 'customer' | 'vendor' | 'admin'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [kpis, setKpis] = useState<Record<string, number>>({});
  const [users, setUsers] = useState<RawUserRecord[]>([]);
  const [subAdmins, setSubAdmins] = useState<RawUserRecord[]>([]);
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
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [charts, setCharts] = useState<{
    popularCategories: Array<{ name: string; icon: string; total_bookings: number }>;
    locationDemand: Array<{ city: string; order_count: number; volume: number }>;
    topShops?: Array<{ id: string; name: string; city: string; rating: number; reviews: number; temporaryClosed?: boolean }>;
    growthSeries: Array<{ month: string; users: number; shops: number; revenue: number }>;
  }>({ popularCategories: [], locationDemand: [], topShops: [], growthSeries: [] });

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

  // User Edit Modal State (in Users Directory)
  const [editingUser, setEditingUser] = useState<RawUserRecord | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserCity, setEditUserCity] = useState('');
  const [editUserPincode, setEditUserPincode] = useState('');
  const [editUserAddress, setEditUserAddress] = useState('');
  const [editUserRole, setEditUserRole] = useState<'customer' | 'vendor'>('customer');
  const [editUserStatus, setEditUserStatus] = useState<'active' | 'flagged' | 'suspended'>('active');

  // Personal Admin Details Changing State
  const [myAdminName, setMyAdminName] = useState('');
  const [myAdminPhone, setMyAdminPhone] = useState('');
  const [myAdminEmail, setMyAdminEmail] = useState('');
  const [myAdminAddress, setMyAdminAddress] = useState('');
  const [myAdminLoc, setMyAdminLoc] = useState<UserLocation>(location);
  const [myCurrPass, setMyCurrPass] = useState('');
  const [myNewPass, setMyNewPass] = useState('');
  const [myConfirmPass, setMyConfirmPass] = useState('');
  const [savingMyProfile, setSavingMyProfile] = useState(false);
  const [savingPlatformSettings, setSavingPlatformSettings] = useState(false);

  // Sub-Admin Creation / Promotion Form State (Main Admin Only)
  const [subMode, setSubMode] = useState<'create' | 'promote'>('create');
  const [subName, setSubName] = useState('');
  const [subEmail, setSubEmail] = useState('');
  const [subPhone, setSubPhone] = useState('');
  const [subPassword, setSubPassword] = useState('');
  const [subTitle, setSubTitle] = useState('Operations Sub-Admin');
  const [promoteUserId, setPromoteUserId] = useState('');
  const [subPerms, setSubPerms] = useState<AdminPermission[]>([
    'view_overview',
    'manage_orders',
    'manage_shops',
    'manage_disputes',
  ]);
  const [savingSubAdmin, setSavingSubAdmin] = useState(false);

  useEffect(() => {
    if (user) {
      setMyAdminName(user.name);
      setMyAdminPhone(user.phone);
      setMyAdminEmail(user.email);
      setMyAdminAddress(user.address || '');
      setMyAdminLoc({
        city: user.city || 'Tirupati',
        area: user.area || 'Korlagunta',
        pincode: user.pincode || '517501',
        lat: user.lat || 13.6288,
        lng: user.lng || 79.4192,
        label: `${user.city || 'Tirupati'} (${user.pincode || '517501'})`,
      });
    }
  }, [user]);

  const loadFirebaseStatus = useCallback(async () => {
    try {
      const r = await fetch('/api/firebase', { cache: 'no-store' });
      if (r.ok) setFbStatus(await r.json());
    } catch {
      // ignore
    }
  }, []);

  const loadAdmin = useCallback(
    async (silent = false, forceFresh = false) => {
      if (!isAuthorizedAdmin) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/admin/dashboard${forceFresh ? '?fresh=1' : ''}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const d = await res.json();
          setKpis(d.kpis || {});
          setUsers(d.users || []);
          setSubAdmins(d.subAdmins || []);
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
          const activeTag = typeof document !== 'undefined' ? document.activeElement?.tagName : '';
          const editingInput = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
          if (d.platformSettings && (!silent || !editingInput)) {
            setPlatformSettings(d.platformSettings);
          }
          setCharts(d.charts || { popularCategories: [], locationDemand: [], topShops: [], growthSeries: [] });
        }
      } finally {
        setLoading(false);
      }
    },
    [isAuthorizedAdmin]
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
    if (hasAdminPermission(user, 'manage_audit')) {
      void loadFirebaseStatus();
    }
    const onLiveRefresh = () => {
      void loadAdmin(true);
    };
    window.addEventListener('kn-live-refresh', onLiveRefresh);
    return () => window.removeEventListener('kn-live-refresh', onLiveRefresh);
  }, [loadAdmin, loadFirebaseStatus, user]);

  const adminPatch = async (payload: Record<string, unknown>, successMsg: string) => {
    const res = await fetch('/api/admin/dashboard', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      if (d.platformSettings) {
        setPlatformSettings(d.platformSettings);
      }
      toast(successMsg, 'success');
      await Promise.all([loadAdmin(true, true), refreshUser(), refreshPlatformSettings()]);
      broadcastLiveSync();
      return true;
    } else {
      toast(String(d.error || 'Admin action failed'), 'error');
      return false;
    }
  };

  // Permitted Navigation Groups dynamically scoped to Main Admin vs Sub-Admin permissions
  const navGroups = useMemo(() => {
    const can = (p: AdminPermission) => hasAdminPermission(user, p);
    const groups: Array<{
      group: string;
      items: Array<{ id: AdminTab; label: string; badge?: number; icon: React.ComponentType<{ className?: string }> }>;
    }> = [
      {
        group: 'Operations',
        items: [
          ...(can('view_overview')
            ? [{ id: 'overview' as AdminTab, label: 'Analytics & KPIs', icon: BarChart3 }]
            : []),
          ...(can('manage_orders')
            ? [{ id: 'orders' as AdminTab, label: 'Orders Monitor', badge: orders.length, icon: Package }]
            : []),
          ...(can('manage_payments')
            ? [{ id: 'payments' as AdminTab, label: 'Payments & Ledger', badge: payments.length, icon: CreditCard }]
            : []),
        ],
      },
      {
        group: 'Marketplace Control',
        items: [
          ...(can('manage_shops')
            ? [{ id: 'shops' as AdminTab, label: 'Shops Management', badge: shops.length, icon: Store }]
            : []),
          ...(can('manage_users')
            ? [{ id: 'users' as AdminTab, label: 'Users & Moderation', badge: users.length, icon: Users }]
            : []),
          ...(can('manage_catalog')
            ? [{ id: 'catalog' as AdminTab, label: 'Catalog, Coupons & Banners', icon: Layers }]
            : []),
        ],
      },
      {
        group: 'Trust, Support & Governance',
        items: [
          ...(can('manage_disputes')
            ? [{ id: 'disputes' as AdminTab, label: 'Disputes & Complaints', badge: kpis.openDisputes || undefined, icon: ShieldAlert }]
            : []),
          ...(can('manage_feedbacks')
            ? [{ id: 'feedbacks' as AdminTab, label: 'Platform Feedbacks', badge: feedbacks.length, icon: MessageSquareHeart }]
            : []),
          ...(isMainAdmin
            ? [{ id: 'sub_admins' as AdminTab, label: 'Sub-Admins & Access', badge: subAdmins.length, icon: UserPlus }]
            : []),
          { id: 'settings' as AdminTab, label: 'Admin Settings', icon: Settings },
          ...(can('manage_audit')
            ? [{ id: 'audit' as AdminTab, label: 'Audit Logs & Cloud DB', icon: Activity }]
            : []),
        ],
      },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, [user, orders.length, payments.length, shops.length, users.length, kpis.openDisputes, feedbacks.length, isMainAdmin, subAdmins.length]);

  const permittedTabIds = useMemo(
    () => navGroups.flatMap((g) => g.items.map((i) => i.id)),
    [navGroups]
  );

  // Ensure active tab is always permitted for Sub-Admins
  useEffect(() => {
    if (permittedTabIds.length > 0 && !permittedTabIds.includes(tab)) {
      setTab(permittedTabIds[0]);
    }
  }, [permittedTabIds, tab]);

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

  const saveMyAdminProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (myNewPass) {
      if (myNewPass.length < 6) {
        toast('New password must be at least 6 characters.', 'error');
        return;
      }
      if (myNewPass !== myConfirmPass) {
        toast('Passwords do not match.', 'error');
        return;
      }
      if (!myCurrPass) {
        toast('Enter your current password to set a new password.', 'error');
        return;
      }
    }
    const matchedLoc = myAdminLoc || location;
    setSavingMyProfile(true);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: myAdminName,
          phone: myAdminPhone,
          ...(isMainAdmin ? {} : { email: myAdminEmail }),
          address: myAdminAddress,
          city: matchedLoc.city,
          area: matchedLoc.area,
          pincode: matchedLoc.pincode,
          lat: matchedLoc.lat,
          lng: matchedLoc.lng,
          language,
          theme,
          ...(myNewPass ? { currentPassword: myCurrPass, newPassword: myNewPass } : {}),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(String(d.error || 'Could not update admin profile.'), 'error');
        return;
      }
      if (d.user) {
        setMyAdminName(d.user.name);
        setMyAdminPhone(d.user.phone);
        setMyAdminAddress(d.user.address || '');
        setUsers((prev) =>
          prev.map((u) =>
            u.id === d.user.id
              ? { ...u, name: d.user.name, phone: d.user.phone, email: d.user.email, city: d.user.city }
              : u
          )
        );
      }
      setLocation(matchedLoc);
      await Promise.all([refreshUser(), loadAdmin(true, true)]);
      broadcastLiveSync();
      setMyCurrPass('');
      setMyNewPass('');
      setMyConfirmPass('');
      toast(`Admin profile & mobile (${d.user?.phone || myAdminPhone}) saved!`, 'success');
    } finally {
      setSavingMyProfile(false);
    }
  };

  const handleCreateOrPromoteSubAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSubAdmin(true);
    try {
      if (subMode === 'create') {
        const ok = await adminPatch(
          {
            action: 'create_sub_admin',
            name: subName,
            email: subEmail,
            phone: subPhone,
            password: subPassword,
            adminTitle: subTitle,
            permissions: subPerms,
          },
          `Sub-Admin "${subName}" enabled with ${subPerms.length} permission(s)!`
        );
        if (ok) {
          setSubName('');
          setSubEmail('');
          setSubPhone('');
          setSubPassword('');
        }
      } else {
        if (!promoteUserId) {
          toast('Select an existing user to promote as Sub-Admin.', 'error');
          return;
        }
        const ok = await adminPatch(
          {
            action: 'promote_sub_admin',
            userId: promoteUserId,
            adminTitle: subTitle,
            permissions: subPerms,
          },
          'User promoted & enabled as Sub-Admin!'
        );
        if (ok) setPromoteUserId('');
      }
    } finally {
      setSavingSubAdmin(false);
    }
  };

  const toggleSubAdminPermission = async (sa: RawUserRecord, perm: AdminPermission) => {
    const curr = new Set<AdminPermission>(
      Array.isArray(sa.admin_permissions) ? sa.admin_permissions : []
    );
    if (curr.has(perm)) curr.delete(perm);
    else curr.add(perm);
    await adminPatch(
      {
        action: 'update_sub_admin_permissions',
        userId: sa.id,
        adminTitle: sa.admin_title || 'Sub-Admin',
        permissions: Array.from(curr),
        status: sa.status,
      },
      `Updated permissions for ${sa.name}`
    );
  };

  const activeTabLabel =
    navGroups.flatMap((g) => g.items).find((i) => i.id === tab)?.label || 'Admin Portal';

  // Strict Admin Auth Gate
  if (!authLoading && !isAuthorizedAdmin) {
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
              Restricted portal for the Main Admin and authorized Sub-Admins. Sign in with your administrator credentials.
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
  const promotableUsers = users.filter((u) => !u.is_sub_admin && u.role !== 'admin');

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100">
      <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-slate-950 flex items-center justify-center shrink-0 shadow">
            <Shield className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-black text-sm tracking-tight text-white truncate">
              {platformSettings.platformName || 'Karya Nirvahak'}
            </div>
            <div className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
              {isMainAdmin ? 'Main Admin Portal' : 'Sub-Admin Portal'}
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

      <div className="px-4 py-3 border-b border-slate-800/80 bg-slate-900/60">
        <div className="text-xs font-bold text-white truncate">{user?.name}</div>
        <div className="text-[11px] text-emerald-400 truncate">{user?.email}</div>
        {user?.phone && (
          <div className="text-[11px] text-slate-300 font-mono mt-0.5 truncate">📱 {user.phone}</div>
        )}
        <div className="mt-1 inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
          {isMainAdmin ? 'Full Access' : user?.adminTitle || 'Sub-Admin'}
        </div>
      </div>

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
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 sticky top-0 h-screen">
        {renderSidebarContent(false)}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div onClick={() => setMobileNavOpen(false)} className="fixed inset-0 bg-slate-950/70" />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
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
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-2">
                <span>Admin Operations Center</span>
                {platformSettings.maintenanceMode && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black">
                    MAINTENANCE MODE ON
                  </span>
                )}
              </div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900 truncate">
                {activeTabLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {kpis.openDisputes > 0 && hasAdminPermission(user, 'manage_disputes') && (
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
          {/* Operational Search, Sort & Export Toolbar */}
          {!['overview', 'settings', 'sub_admins'].includes(tab) && (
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
                  <option value="admin">Admins &amp; Sub-Admins</option>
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

              {['orders', 'payments', 'shops', 'users'].includes(tab) && (
                <button
                  type="button"
                  onClick={() => {
                    if (tab === 'orders') {
                      downloadCsv(
                        'karya-nirvahak-orders.csv',
                        ['Order ID', 'Customer', 'Shop', 'Delivery Date', 'Pickup Date', 'Total', 'Advance', 'Status'],
                        filteredOrders.map((o) => [
                          o.orderNumber,
                          o.customerName,
                          o.shopName || '',
                          o.deliveryDate,
                          o.pickupDate,
                          o.totalAmount,
                          o.advancePaid,
                          o.status,
                        ])
                      );
                    } else if (tab === 'payments') {
                      downloadCsv(
                        'karya-nirvahak-payments.csv',
                        ['Txn Ref', 'Order #', 'Customer', 'Shop', 'Type', 'Method', 'Amount', 'Status', 'Timestamp'],
                        filteredPayments.map((p) => [
                          p.transaction_ref,
                          p.order_number || p.order_id,
                          p.user_name || '',
                          p.shop_name || '',
                          p.payment_type,
                          p.method,
                          p.amount,
                          p.status,
                          p.created_at,
                        ])
                      );
                    } else if (tab === 'shops') {
                      downloadCsv(
                        'karya-nirvahak-shops.csv',
                        ['Shop Name', 'City', 'Area', 'Phone', 'Rating', 'Items', 'Status', 'Accepting Orders'],
                        filteredShops.map((s) => [
                          s.name,
                          s.city,
                          s.area,
                          s.phone,
                          s.rating,
                          s.availableItemsCount || 0,
                          s.status,
                          !s.temporaryClosed,
                        ])
                      );
                    } else if (tab === 'users') {
                      downloadCsv(
                        'karya-nirvahak-users.csv',
                        ['Name', 'Email', 'Phone', 'Role', 'Sub-Admin', 'City', 'Status'],
                        filteredUsers.map((u) => [
                          u.name,
                          u.email,
                          u.phone,
                          u.role,
                          Boolean(u.is_sub_admin),
                          u.city,
                          u.status,
                        ])
                      );
                    }
                    toast(`Exported ${tab} CSV report!`, 'success');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              )}
            </div>
          )}

          {/* 1. ANALYTICS & KPIs OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
                {[
                  { label: 'Total Users', val: kpis.totalUsers ?? 0, accent: 'border-l-blue-500' },
                  { label: 'Active Sub-Admins', val: kpis.subAdminsCount ?? 0, accent: 'border-l-indigo-500' },
                  { label: 'Active Shops', val: `${kpis.activeShops ?? 0}/${kpis.totalShops ?? 0}`, accent: 'border-l-emerald-500' },
                  { label: 'Total Products', val: kpis.totalProducts ?? 0, accent: 'border-l-violet-500' },
                  { label: 'Inventory Units', val: kpis.totalInventoryUnits ?? 0, accent: 'border-l-cyan-500' },
                  { label: 'Total Orders', val: kpis.totalOrders ?? 0, accent: 'border-l-amber-500' },
                  { label: 'Active Rentals', val: kpis.activeRentals ?? 0, accent: 'border-l-sky-500' },
                  { label: 'Completed', val: kpis.completedRentals ?? 0, accent: 'border-l-emerald-600' },
                  { label: 'Cancelled', val: kpis.cancelledOrders ?? 0, accent: 'border-l-rose-500' },
                  { label: 'Platform Volume', val: formatINR(kpis.totalRevenue ?? 0), accent: 'border-l-emerald-700' },
                  { label: 'Monthly Revenue', val: formatINR(kpis.monthlyRevenue ?? 0), accent: 'border-l-teal-600' },
                  { label: 'Avg Order Value', val: formatINR(kpis.avgOrderValue ?? 0), accent: 'border-l-fuchsia-500' },
                  { label: 'Deposits Held', val: formatINR(kpis.totalDepositsHeld ?? 0), accent: 'border-l-purple-600' },
                  { label: 'Open Disputes', val: kpis.openDisputes ?? 0, accent: 'border-l-rose-600' },
                ].map((k) => (
                  <div
                    key={k.label}
                    className={`bg-white rounded-2xl border border-slate-200 border-l-4 ${k.accent} p-3.5 shadow-sm`}
                  >
                    <div className="text-[11px] font-semibold text-slate-500 truncate">{k.label}</div>
                    <div className="text-lg font-black text-slate-900 mt-1 truncate">{k.val}</div>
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
                  {charts.locationDemand.length === 0 ? (
                    <div className="text-xs text-slate-400">No orders placed yet.</div>
                  ) : (
                    charts.locationDemand.map((l) => (
                      <div key={l.city} className="p-3 rounded-xl bg-slate-50 text-xs flex justify-between items-center">
                        <div>
                          <div className="font-bold text-slate-900">{l.city}</div>
                          <div className="text-slate-500">{l.order_count} orders</div>
                        </div>
                        <div className="font-bold text-emerald-700">{formatINR(l.volume)}</div>
                      </div>
                    ))
                  )}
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

          {/* 4. SHOPS MANAGEMENT */}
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

          {/* 5. USERS & EDIT DETAILS / MODERATION */}
          {tab === 'users' && (
            <div className="space-y-4">
              {editingUser && (
                <div className="bg-white rounded-3xl border border-emerald-300 p-5 shadow-md space-y-4 text-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                      <Edit3 className="w-4 h-4 text-emerald-600" />
                      Edit User Details: {editingUser.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingUser(null)}
                      className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold mb-1">Full Name</label>
                      <input
                        value={editUserName}
                        onChange={(e) => setEditUserName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Phone Number</label>
                      <input
                        value={editUserPhone}
                        onChange={(e) => setEditUserPhone(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Email Address</label>
                      <input
                        value={editUserEmail}
                        onChange={(e) => setEditUserEmail(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">City / Village</label>
                      <input
                        value={editUserCity}
                        onChange={(e) => setEditUserCity(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">PIN Code</label>
                      <input
                        value={editUserPincode}
                        onChange={(e) => setEditUserPincode(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Address</label>
                      <input
                        value={editUserAddress}
                        onChange={(e) => setEditUserAddress(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    {editingUser.role !== 'admin' && (
                      <div>
                        <label className="block font-bold mb-1">Account Role</label>
                        <select
                          value={editUserRole}
                          onChange={(e) => setEditUserRole(e.target.value as 'customer' | 'vendor')}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                        >
                          <option value="customer">Customer</option>
                          <option value="vendor">Shop Owner / Vendor</option>
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="block font-bold mb-1">Status</label>
                      <select
                        value={editUserStatus}
                        onChange={(e) =>
                          setEditUserStatus(e.target.value as 'active' | 'flagged' | 'suspended')
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        <option value="active">Active</option>
                        <option value="flagged">Flagged</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await adminPatch(
                          {
                            action: 'admin_edit_user',
                            userId: editingUser.id,
                            name: editUserName,
                            phone: editUserPhone,
                            email: editUserEmail,
                            city: editUserCity,
                            pincode: editUserPincode,
                            address: editUserAddress,
                            role: editUserRole,
                            status: editUserStatus,
                          },
                          `Updated details for ${editUserName}`
                        );
                        if (ok) setEditingUser(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                    >
                      Save User Details
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingUser(null)}
                      className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                    <tr>
                      <th className="p-4">Name</th>
                      <th className="p-4">Email / Phone</th>
                      <th className="p-4">Role</th>
                      <th className="p-4">City</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => (
                      <tr key={String(u.id)}>
                        <td className="p-4 font-bold">{String(u.name)}</td>
                        <td className="p-4">
                          {String(u.email)} • {String(u.phone)}
                        </td>
                        <td className="p-4 capitalize font-semibold">
                          {u.is_sub_admin ? `Sub-Admin (${u.admin_title || 'Ops'})` : String(u.role)}
                        </td>
                        <td className="p-4">
                          <div className="font-semibold text-slate-800">
                            {String(u.city)}{u.pincode ? ` (${String(u.pincode)})` : ''}
                          </div>
                          {u.address && (
                            <div className="text-[11px] text-slate-500 max-w-[200px] truncate">{String(u.address)}</div>
                          )}
                        </td>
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
                        <td className="p-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(u);
                              setEditUserName(u.name);
                              setEditUserPhone(u.phone);
                              setEditUserEmail(u.email);
                              setEditUserCity(u.city);
                              setEditUserPincode(u.pincode || '517501');
                              setEditUserAddress(u.address || '');
                              setEditUserRole(u.role === 'vendor' ? 'vendor' : 'customer');
                              setEditUserStatus(
                                (u.status as 'active' | 'flagged' | 'suspended') || 'active'
                              );
                            }}
                            className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 font-bold cursor-pointer flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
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
                          {isMainAdmin && u.email.toLowerCase() !== 'anilkumarnarasapalle@gmail.com' && (
                            <button
                              type="button"
                              onClick={() =>
                                adminPatch(
                                  { action: 'delete_user', userId: u.id },
                                  `Removed account ${u.email}`
                                )
                              }
                              className="px-2.5 py-1 rounded bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 font-bold cursor-pointer"
                            >
                              Delete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
                              await loadAdmin(true, true);
                              broadcastLiveSync();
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

          {/* 9. SUB-ADMINS & PERMISSION DELEGATION (MAIN ADMIN ONLY) */}
          {tab === 'sub_admins' && isMainAdmin && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateOrPromoteSubAdmin}
                className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-black text-base text-slate-900 flex items-center gap-2">
                      <UserPlus className="w-5 h-5 text-emerald-600" /> Enable Sub-Admin &amp; Assign Specific Functions
                    </h2>
                    <p className="text-slate-500 mt-0.5">
                      Create a new Sub-Admin account or promote an existing user, and select exactly which admin features they are allowed to access.
                    </p>
                  </div>
                  <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSubMode('create')}
                      className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                        subMode === 'create' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      New Sub-Admin Account
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubMode('promote')}
                      className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                        subMode === 'promote' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      Promote Existing User
                    </button>
                  </div>
                </div>

                {subMode === 'create' ? (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div>
                      <label className="block font-bold mb-1">Full Name *</label>
                      <input
                        required
                        value={subName}
                        onChange={(e) => setSubName(e.target.value)}
                        placeholder="e.g. Karthik Reddy"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Email *</label>
                      <input
                        type="email"
                        required
                        value={subEmail}
                        onChange={(e) => setSubEmail(e.target.value)}
                        placeholder="subadmin@example.com"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Mobile Number *</label>
                      <input
                        type="tel"
                        required
                        value={subPhone}
                        onChange={(e) => setSubPhone(e.target.value)}
                        placeholder="10-digit mobile"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Password *</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={subPassword}
                        onChange={(e) => setSubPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Role / Title</label>
                      <input
                        value={subTitle}
                        onChange={(e) => setSubTitle(e.target.value)}
                        placeholder="Operations Sub-Admin"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">Select Existing User *</label>
                      <select
                        value={promoteUserId}
                        onChange={(e) => setPromoteUserId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        <option value="">-- Choose user by name / email --</option>
                        {promotableUsers.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} ({u.email} • {u.phone} • {u.role})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Sub-Admin Role Title</label>
                      <input
                        value={subTitle}
                        onChange={(e) => setSubTitle(e.target.value)}
                        placeholder="e.g., Support Lead"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                  </div>
                )}

                {/* Quick Role Presets */}
                <div className="space-y-2">
                  <div className="font-bold text-slate-700">Quick Permission Presets:</div>
                  <div className="flex flex-wrap gap-2">
                    {PERMISSION_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          setSubTitle(preset.title);
                          setSubPerms(preset.permissions);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 font-bold text-slate-800 cursor-pointer"
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Granular Function Checkboxes */}
                <div className="space-y-2">
                  <div className="font-bold text-slate-700">
                    Select Specific Functions Enabled for this Sub-Admin ({subPerms.length}/{ALL_ADMIN_PERMISSIONS.length}):
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {ALL_ADMIN_PERMISSIONS.map((perm) => {
                      const active = subPerms.includes(perm.key);
                      return (
                        <button
                          key={perm.key}
                          type="button"
                          onClick={() =>
                            setSubPerms((prev) =>
                              active ? prev.filter((p) => p !== perm.key) : [...prev, perm.key]
                            )
                          }
                          className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-start gap-2.5 ${
                            active
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                              active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5" />}
                          </div>
                          <div>
                            <div className="font-bold">{perm.label}</div>
                            <div className="text-[11px] opacity-80">{perm.description}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingSubAdmin}
                  className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs cursor-pointer disabled:opacity-60"
                >
                  {savingSubAdmin
                    ? 'Saving...'
                    : subMode === 'create'
                    ? 'Create & Enable Sub-Admin'
                    : 'Promote User to Sub-Admin'}
                </button>
              </form>

              {/* Active Sub-Admins Directory */}
              <div className="space-y-3">
                <h3 className="font-extrabold text-sm text-slate-900">
                  Authorized Sub-Admins ({subAdmins.length})
                </h3>
                {subAdmins.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                    No Sub-Admins configured yet. Use the form above to enable Sub-Admins with custom functions.
                  </div>
                ) : (
                  subAdmins.map((sa) => {
                    const perms = Array.isArray(sa.admin_permissions) ? sa.admin_permissions : [];
                    return (
                      <div
                        key={sa.id}
                        className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-black text-sm text-slate-900">{sa.name}</span>
                              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold">
                                {sa.admin_title || 'Sub-Admin'}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                                  sa.status === 'active'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-rose-50 text-rose-700'
                                }`}
                              >
                                {sa.status}
                              </span>
                            </div>
                            <div className="text-slate-500 mt-0.5">
                              {sa.email} • {sa.phone}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                adminPatch(
                                  {
                                    action: 'update_sub_admin_permissions',
                                    userId: sa.id,
                                    adminTitle: sa.admin_title,
                                    permissions: perms,
                                    status: sa.status === 'active' ? 'suspended' : 'active',
                                  },
                                  sa.status === 'active' ? 'Sub-Admin suspended' : 'Sub-Admin re-enabled'
                                )
                              }
                              className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                                sa.status === 'active'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-emerald-600 text-white'
                              }`}
                            >
                              {sa.status === 'active' ? 'Pause Access' : 'Re-Enable'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                adminPatch(
                                  { action: 'revoke_sub_admin', userId: sa.id },
                                  `Revoked Sub-Admin access for ${sa.name}`
                                )
                              }
                              className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 font-bold cursor-pointer"
                            >
                              Revoke Sub-Admin
                            </button>
                          </div>
                        </div>

                        <div>
                          <div className="text-[11px] font-bold text-slate-600 mb-2">
                            Click any function pill below to toggle Sub-Admin permission live:
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {ALL_ADMIN_PERMISSIONS.map((perm) => {
                              const enabled = perms.includes(perm.key);
                              return (
                                <button
                                  key={perm.key}
                                  type="button"
                                  onClick={() => void toggleSubAdminPermission(sa, perm.key)}
                                  className={`px-2.5 py-1.5 rounded-xl font-bold border transition cursor-pointer ${
                                    enabled
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {enabled ? '✓ ' : '+ '}
                                  {perm.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 10. ADMIN SETTINGS (PERSONAL PROFILE & PLATFORM CONFIGURATION) */}
          {tab === 'settings' && (
            <div className="space-y-6">
              {/* Personal Admin Account & Contact Details Changing */}
              <form
                onSubmit={saveMyAdminProfile}
                className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-black text-base text-slate-900 flex items-center gap-2">
                      <KeyRound className="w-5 h-5 text-emerald-600" /> My Admin Account Details &amp; Security
                    </h2>
                    <p className="text-slate-500 mt-0.5">
                      Update your phone number, email, name, address, display preferences, or password directly.
                    </p>
                  </div>
                  <div className="flex items-center gap-2" data-no-translate="true">
                    <Globe className="w-4 h-4 text-blue-600" />
                    <select
                      value={language}
                      onChange={(e) => void setLanguage(e.target.value as LanguageCode)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      {LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.nativeName} ({l.englishName})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                    <input
                      required
                      value={myAdminName}
                      onChange={(e) => setMyAdminName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Phone Number *</label>
                    <input
                      required
                      value={myAdminPhone}
                      onChange={(e) => setMyAdminPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Email {isMainAdmin ? '(Main Admin Locked)' : ''}
                    </label>
                    <input
                      type="email"
                      value={myAdminEmail}
                      disabled={isMainAdmin}
                      onChange={(e) => setMyAdminEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 disabled:bg-slate-100"
                    />
                  </div>
                  <LocationPickerInput
                    compact
                    value={myAdminLoc}
                    onChange={setMyAdminLoc}
                    label="Base Place (Village/City • Mandal • District • State • PIN)"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Office / Contact Address</label>
                  <input
                    value={myAdminAddress}
                    onChange={(e) => setMyAdminAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <div className="font-bold text-slate-800">Change Password (Optional)</div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <input
                      type="password"
                      value={myCurrPass}
                      onChange={(e) => setMyCurrPass(e.target.value)}
                      placeholder="Current password"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    />
                    <input
                      type="password"
                      value={myNewPass}
                      onChange={(e) => setMyNewPass(e.target.value)}
                      placeholder="New password (min 6 chars)"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    />
                    <input
                      type="password"
                      value={myConfirmPass}
                      onChange={(e) => setMyConfirmPass(e.target.value)}
                      placeholder="Confirm new password"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingMyProfile}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  {savingMyProfile ? 'Saving Details...' : 'Save Admin Profile & Security'}
                </button>
              </form>

              {/* Platform Configuration & Fee Controls (requires manage_settings) */}
              {hasAdminPermission(user, 'manage_settings') && (
                <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5 text-xs">
                  <div>
                    <h2 className="font-black text-base text-slate-900 flex items-center gap-2">
                      <Sliders className="w-5 h-5 text-blue-600" /> Platform Configuration, Fees &amp; Controls
                    </h2>
                    <p className="text-slate-500 mt-0.5">
                      Control marketplace fees, registration rules, support contacts, and maintenance status.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Platform Name</label>
                      <input
                        value={platformSettings.platformName}
                        onChange={(e) =>
                          setPlatformSettings((p) => ({ ...p, platformName: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Support Email</label>
                      <input
                        value={platformSettings.supportEmail}
                        onChange={(e) =>
                          setPlatformSettings((p) => ({ ...p, supportEmail: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Support Phone</label>
                      <input
                        value={platformSettings.supportPhone}
                        onChange={(e) =>
                          setPlatformSettings((p) => ({ ...p, supportPhone: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Service Fee (%)</label>
                      <input
                        type="number"
                        value={platformSettings.serviceFeePercent}
                        onChange={(e) =>
                          setPlatformSettings((p) => ({
                            ...p,
                            serviceFeePercent: Number(e.target.value || 0),
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">GST / Tax (%)</label>
                      <input
                        type="number"
                        value={platformSettings.taxPercent}
                        onChange={(e) =>
                          setPlatformSettings((p) => ({
                            ...p,
                            taxPercent: Number(e.target.value || 0),
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Advance Booking (%)</label>
                      <input
                        type="number"
                        value={platformSettings.advancePercent}
                        onChange={(e) =>
                          setPlatformSettings((p) => ({
                            ...p,
                            advancePercent: Number(e.target.value || 40),
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">COD Fee (₹)</label>
                      <input
                        type="number"
                        value={platformSettings.codHandlingFee}
                        onChange={(e) =>
                          setPlatformSettings((p) => ({
                            ...p,
                            codHandlingFee: Number(e.target.value || 0),
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Global Platform Announcement (optional)
                    </label>
                    <input
                      value={platformSettings.announcementText}
                      onChange={(e) =>
                        setPlatformSettings((p) => ({ ...p, announcementText: e.target.value }))
                      }
                      placeholder="e.g., Muhurtham season extra delivery fleet active across Tirupati..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                    {[
                      {
                        key: 'maintenanceMode' as const,
                        label: 'Maintenance Mode',
                        desc: 'Show maintenance notice',
                      },
                      {
                        key: 'allowCustomerRegistration' as const,
                        label: 'Customer Signups',
                        desc: 'Allow new customers',
                      },
                      {
                        key: 'allowVendorRegistration' as const,
                        label: 'Shop Owner Signups',
                        desc: 'Allow new business partners',
                      },
                      {
                        key: 'autoVerifyNewShops' as const,
                        label: 'Auto-Verify Shops',
                        desc: 'Grant verified badge automatically',
                      },
                    ].map((tog) => {
                      const val = Boolean(platformSettings[tog.key]);
                      return (
                        <button
                          key={tog.key}
                          type="button"
                          onClick={() =>
                            setPlatformSettings((p) => ({ ...p, [tog.key]: !p[tog.key] }))
                          }
                          className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                            val
                              ? tog.key === 'maintenanceMode'
                                ? 'bg-rose-50 border-rose-300 text-rose-900'
                                : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                              : 'bg-slate-50 border-slate-200 text-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span>{tog.label}</span>
                            <span>{val ? 'ON' : 'OFF'}</span>
                          </div>
                          <div className="text-[11px] opacity-75 mt-0.5">{tog.desc}</div>
                        </button>
                      );
                    })}
                  </div>

                  {platformSettings.maintenanceMode && (
                    <div>
                      <label className="block font-bold text-rose-800 mb-1">Maintenance Notice Message</label>
                      <input
                        value={platformSettings.maintenanceMessage}
                        onChange={(e) =>
                          setPlatformSettings((p) => ({ ...p, maintenanceMessage: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-rose-50"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={savingPlatformSettings}
                    onClick={async () => {
                      setSavingPlatformSettings(true);
                      try {
                        await adminPatch(
                          { action: 'save_platform_settings', ...platformSettings },
                          'Platform configuration saved!'
                        );
                      } finally {
                        setSavingPlatformSettings(false);
                      }
                    }}
                    className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {savingPlatformSettings ? 'Saving Settings...' : 'Save Platform Settings'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 11. AUDIT LOGS & CLOUD DATABASE HEALTH */}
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

        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-3 flex items-center justify-between text-xs text-slate-500">
          <span>
            {platformSettings.platformName} {isMainAdmin ? 'Main Admin' : 'Sub-Admin'} Control Portal
          </span>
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
