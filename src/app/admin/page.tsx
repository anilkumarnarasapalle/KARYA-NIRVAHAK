'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Check,
  Cloud,
  Image as ImageIcon,
  Layers,
  MessageSquareHeart,
  Package,
  RefreshCw,
  Shield,
  ShieldAlert,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { Category, Order, PlatformFeedback, Product, Shop } from '@/types';
import { formatINR } from '@/utils/format';

type AdminTab = 'overview' | 'shops' | 'users' | 'disputes' | 'feedbacks' | 'catalog' | 'orders' | 'audit';

export default function AdminDashboardPage() {
  const { user, toast } = useApp();
  const isStrictAdmin = Boolean(
    user && user.role === 'admin' && user.email.toLowerCase() === 'anilkumarnarasapalle@gmail.com'
  );
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);

  const [kpis, setKpis] = useState<Record<string, number>>({});
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [complaints, setComplaints] = useState<Array<Record<string, unknown>>>([]);
  const [feedbacks, setFeedbacks] = useState<PlatformFeedback[]>([]);
  const [feedbackReplies, setFeedbackReplies] = useState<Record<string, string>>({});
  const [banners, setBanners] = useState<Array<Record<string, unknown>>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [charts, setCharts] = useState<{
    popularCategories: Array<{ name: string; icon: string; total_bookings: number }>;
    locationDemand: Array<{ city: string; order_count: number; volume: number }>;
    growthSeries: Array<{ month: string; users: number; shops: number; revenue: number }>;
  }>({ popularCategories: [], locationDemand: [], growthSeries: [] });

  // Forms
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('🎪');
  const [banTitle, setBanTitle] = useState('');
  const [banSub, setBanSub] = useState('');
  const [resolveNote, setResolveNote] = useState<Record<string, string>>({});
  const [resolveRefund, setResolveRefund] = useState<Record<string, string>>({});
  const [fbStatus, setFbStatus] = useState<{
    connected: boolean;
    projectId: string;
    bootstrapped: boolean;
    pendingOutboxCount: number;
    lastSyncAt: string | null;
    sqliteCounts?: Record<string, number>;
  } | null>(null);
  const [syncingFb, setSyncingFb] = useState(false);

  const loadFirebaseStatus = useCallback(async () => {
    try {
      const r = await fetch('/api/firebase');
      if (r.ok) setFbStatus(await r.json());
    } catch {
      // ignore
    }
  }, []);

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
        toast(d.message || 'Synced with Cloud Firestore', 'success');
        if (action === 'pull_all') loadAdmin();
      } else {
        toast(d.error || 'Firebase sync failed', 'error');
      }
    } finally {
      setSyncingFb(false);
    }
  };

  const loadAdmin = useCallback(async () => {
    if (!isStrictAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/admin/dashboard');
      if (res.ok) {
        const d = await res.json();
        setKpis(d.kpis || {});
        setUsers(d.users || []);
        setShops(d.shops || []);
        setCategories(d.categories || []);
        setProducts(d.products || []);
        setOrders(d.orders || []);
        setComplaints(d.complaints || []);
        setFeedbacks(d.feedbacks || []);
        setBanners(d.banners || []);
        setAuditLogs(d.auditLogs || []);
        setCharts(d.charts || { popularCategories: [], locationDemand: [], growthSeries: [] });
      }
    } finally {
      setLoading(false);
    }
  }, [isStrictAdmin]);

  useEffect(() => {
    loadAdmin();
    loadFirebaseStatus();
  }, [loadAdmin, loadFirebaseStatus]);

  const adminPatch = async (payload: Record<string, unknown>, successMsg: string) => {
    const res = await fetch('/api/admin/dashboard', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      toast(successMsg, 'success');
      loadAdmin();
    } else {
      const d = await res.json();
      toast(d.error || 'Action failed', 'error');
    }
  };

  if (!isStrictAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <Shield className="w-12 h-12 text-emerald-600 mx-auto" />
        <h1 className="text-2xl font-extrabold">Admin Control Center</h1>
        <p className="text-sm text-slate-500">
          This area is strictly restricted to the authorized platform administrator account.
        </p>
        <Link
          href="/auth"
          className="inline-block px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
        >
          Sign In with Admin Account
        </Link>
      </div>
    );
  }

  if (loading) return <div className="max-w-7xl mx-auto p-8 text-sm text-slate-500">Loading Admin Console...</div>;

  const maxRev = Math.max(1, ...charts.growthSeries.map((g) => g.revenue));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="bg-gradient-to-r from-slate-900 to-emerald-950 text-white rounded-3xl p-6 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full">
            Karya Nirvahak Operations &amp; Risk Center
          </span>
          <h1 className="text-2xl font-extrabold mt-2">Platform Admin Dashboard</h1>
          <p className="text-xs text-slate-300">
            Monitor marketplace health, approve shops, block fake accounts, settle disputes &amp; manage promotions.
          </p>
        </div>
        <div className="flex gap-3 text-xs">
          {kpis.pendingShops > 0 && (
            <button
              type="button"
              onClick={() => setTab('shops')}
              className="px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold cursor-pointer"
            >
              {kpis.pendingShops} Shop Approval Pending
            </button>
          )}
          {kpis.openDisputes > 0 && (
            <button
              type="button"
              onClick={() => setTab('disputes')}
              className="px-3.5 py-2 rounded-xl bg-rose-500 text-white font-bold cursor-pointer"
            >
              {kpis.openDisputes} Open Dispute
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
        {[
          { id: 'overview', label: 'Analytics & KPIs', icon: BarChart3 },
          { id: 'shops', label: `Shops (${shops.length})`, icon: Store },
          { id: 'users', label: `Users (${users.length})`, icon: Users },
          { id: 'disputes', label: `Disputes (${complaints.length})`, icon: ShieldAlert },
          { id: 'feedbacks', label: `Feedbacks (${feedbacks.length})`, icon: MessageSquareHeart },
          { id: 'catalog', label: 'Categories, Featured & Banners', icon: Layers },
          { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
          { id: 'audit', label: 'Audit Logs', icon: Activity },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as AdminTab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              tab === t.id ? 'bg-emerald-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {/* 1. ANALYTICS & OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Users', val: kpis.totalUsers },
              { label: 'Active Shops', val: `${kpis.activeShops}/${kpis.totalShops}` },
              { label: 'Total Products', val: kpis.totalProducts },
              { label: 'Inventory Units', val: kpis.totalInventoryUnits },
              { label: 'Total Orders', val: kpis.totalOrders },
              { label: 'Active Rentals', val: kpis.activeRentals },
              { label: 'Completed', val: kpis.completedRentals },
              { label: 'Cancelled', val: kpis.cancelledOrders },
              { label: 'Platform Volume', val: formatINR(kpis.totalRevenue) },
              { label: 'Monthly Revenue', val: formatINR(kpis.monthlyRevenue) },
              { label: 'Flagged Accounts', val: kpis.flaggedUsers },
              { label: 'Open Disputes', val: kpis.openDisputes },
            ].map((k) => (
              <div key={k.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                <div className="text-xl font-black text-slate-900 mt-1">{k.val}</div>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
              <h3 className="font-bold text-sm text-slate-900 mb-4">Platform Revenue &amp; User Growth</h3>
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
                    <div className="text-[10px] text-slate-400">{g.users}u • {g.shops}s</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-3 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="font-bold text-sm text-slate-900">Popular Categories</h3>
              {charts.popularCategories.map((c) => (
                <div key={c.name} className="flex items-center justify-between text-xs">
                  <span>{c.icon} {c.name}</span>
                  <span className="font-bold text-blue-700">{c.total_bookings} rentals</span>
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

          {/* Firebase Cloud Firestore Sync Panel */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-sm text-slate-900">
                    Firebase Cloud Firestore ({fbStatus?.projectId || 'karya-nirvahak'})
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
                  Pending outbox: <span className="font-bold text-slate-700">{fbStatus?.pendingOutboxCount ?? 0}</span>
                  {fbStatus?.lastSyncAt ? ` • Last synced: ${new Date(fbStatus.lastSyncAt).toLocaleString()}` : ''}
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
                Push All to Firestore
              </button>
              <button
                type="button"
                disabled={syncingFb}
                onClick={() => triggerFirebaseAction('pull_all')}
                className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                Pull from Firestore
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. SHOPS & APPROVALS */}
      {tab === 'shops' && (
        <div className="space-y-3">
          {shops.map((s) => (
            <div key={s.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-3">
                <img src={s.logoUrl} alt={s.name} className="w-12 h-12 rounded-xl object-cover border" />
                <div className="text-xs">
                  <div className="font-bold text-sm text-slate-900">{s.name}</div>
                  <div className="text-slate-500">{s.area}, {s.city} • {s.phone} • {s.availableItemsCount} items</div>
                  <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    s.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : s.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'
                  }`}>
                    {s.status}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                {s.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      onClick={() => adminPatch({ action: 'update_shop', shopId: s.id, status: 'approved', verified: true }, `${s.name} approved!`)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve &amp; Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => adminPatch({ action: 'update_shop', shopId: s.id, status: 'rejected' }, `${s.name} rejected`)}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </>
                )}
                {s.status === 'approved' && (
                  <>
                    <button
                      type="button"
                      onClick={() => adminPatch({ action: 'update_shop', shopId: s.id, featured: !s.featured }, 'Updated featured shop')}
                      className={`px-3 py-1.5 rounded-lg font-bold border cursor-pointer ${s.featured ? 'bg-amber-50 border-amber-300 text-amber-800' : 'border-slate-200 text-slate-600'}`}
                    >
                      {s.featured ? '★ Featured' : 'Feature Shop'}
                    </button>
                    <button
                      type="button"
                      onClick={() => adminPatch({ action: 'update_shop', shopId: s.id, status: 'suspended' }, `${s.name} suspended`)}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold cursor-pointer"
                    >
                      Suspend
                    </button>
                  </>
                )}
                {s.status === 'suspended' && (
                  <button
                    type="button"
                    onClick={() => adminPatch({ action: 'update_shop', shopId: s.id, status: 'approved' }, `${s.name} reactivated`)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    Reactivate
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3. USERS & FAKE ACCOUNT CONTROL */}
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
              {users.map((u) => (
                <tr key={String(u.id)}>
                  <td className="p-4 font-bold">{String(u.name)}</td>
                  <td className="p-4">{String(u.email)} • {String(u.phone)}</td>
                  <td className="p-4 capitalize font-semibold">{String(u.role)}</td>
                  <td className="p-4">{String(u.city)}</td>
                  <td className="p-4">
                    <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                      u.status === 'active' ? 'bg-emerald-50 text-emerald-700' : u.status === 'flagged' ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700'
                    }`}>
                      {String(u.status)}
                    </span>
                  </td>
                  <td className="p-4 flex gap-2">
                    {u.status !== 'suspended' && u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={() => adminPatch({ action: 'update_user', userId: u.id, status: 'suspended' }, 'User blocked/suspended')}
                        className="px-2.5 py-1 rounded bg-rose-50 text-rose-700 font-bold cursor-pointer"
                      >
                        Block / Suspend
                      </button>
                    )}
                    {u.status !== 'active' && (
                      <button
                        type="button"
                        onClick={() => adminPatch({ action: 'update_user', userId: u.id, status: 'active' }, 'User reactivated')}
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

      {/* 4. COMPLAINTS & RETURN DISPUTES */}
      {tab === 'disputes' && (
        <div className="space-y-4">
          {complaints.map((c) => (
            <div key={String(c.id)} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span className="font-bold text-sm text-slate-900">{String(c.subject)}</span>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full font-bold uppercase ${
                  c.status === 'open' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                }`}>
                  {String(c.status)}
                </span>
              </div>
              <div className="text-slate-500">
                Customer: <strong>{String(c.user_name)}</strong> • Shop: <strong>{String(c.shop_name || 'N/A')}</strong> • Order: <strong>{String(c.order_number || 'N/A')}</strong>
              </div>
              <p className="text-sm text-slate-700">{String(c.description)}</p>
              {Array.isArray(c.evidenceImages) && c.evidenceImages.length > 0 && (
                <div className="flex gap-2">
                  {(c.evidenceImages as string[]).map((img, i) => (
                    <img key={i} src={img} alt="Evidence" className="w-16 h-16 rounded-lg object-cover border" />
                  ))}
                </div>
              )}
              {c.status === 'open' ? (
                <div className="flex flex-wrap gap-2 pt-2 border-t">
                  <input
                    placeholder="Resolution note..."
                    value={resolveNote[String(c.id)] || ''}
                    onChange={(e) => setResolveNote((p) => ({ ...p, [String(c.id)]: e.target.value }))}
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border"
                  />
                  <input
                    type="number"
                    placeholder="Deposit refund ₹"
                    value={resolveRefund[String(c.id)] || '0'}
                    onChange={(e) => setResolveRefund((p) => ({ ...p, [String(c.id)]: e.target.value }))}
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
                          resolutionNote: resolveNote[String(c.id)] || 'Resolved in customer favor.',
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
          ))}
        </div>
      )}

      {/* 5. CATEGORIES, FEATURED ITEMS & BANNERS */}
      {tab === 'catalog' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-base">Manage Categories ({categories.length})</h3>
            <div className="flex gap-2">
              <input value={newCatIcon} onChange={(e) => setNewCatIcon(e.target.value)} className="w-14 px-2 py-2 rounded-xl border text-center" />
              <input value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="New category name..." className="flex-1 px-3 py-2 rounded-xl border text-xs" />
              <button
                type="button"
                onClick={() => {
                  adminPatch({ action: 'add_category', name: newCatName, icon: newCatIcon }, 'Category added!');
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

            <h3 className="font-bold text-base pt-4 border-t">Featured Products Control</h3>
            <div className="max-h-64 overflow-y-auto divide-y text-xs">
              {products.slice(0, 15).map((p) => (
                <div key={p.id} className="py-2 flex items-center justify-between">
                  <div>
                    <div className="font-bold">{p.name}</div>
                    <div className="text-slate-500">{p.shopName} • {formatINR(p.rentalPrice)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => adminPatch({ action: 'toggle_featured_product', productId: p.id, featured: !p.featured }, 'Updated featured status')}
                    className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${p.featured ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}
                  >
                    {p.featured ? '★ Featured' : 'Feature'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-base flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-blue-600" /> Homepage Banners &amp; Promotions
            </h3>
            <div className="space-y-2 text-xs">
              <input value={banTitle} onChange={(e) => setBanTitle(e.target.value)} placeholder="New promo banner title..." className="w-full px-3 py-2 rounded-xl border" />
              <input value={banSub} onChange={(e) => setBanSub(e.target.value)} placeholder="Subtitle..." className="w-full px-3 py-2 rounded-xl border" />
              <button
                type="button"
                onClick={() => {
                  adminPatch({ action: 'add_banner', title: banTitle, subtitle: banSub }, 'Banner published!');
                  setBanTitle('');
                  setBanSub('');
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold cursor-pointer"
              >
                Publish Promo Banner
              </button>
            </div>
            <div className="space-y-2">
              {banners.map((b) => (
                <div key={String(b.id)} className="p-3 rounded-xl border flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold">{String(b.title)}</div>
                    <div className="text-slate-500">{String(b.badge)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => adminPatch({ action: 'toggle_banner', bannerId: b.id, active: !b.active }, 'Banner toggled')}
                    className={`px-3 py-1 rounded-full font-bold cursor-pointer ${b.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                  >
                    {b.active ? 'Active' : 'Hidden'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. ORDERS MONITOR */}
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
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="p-4 font-bold text-blue-700">{o.orderNumber}</td>
                  <td className="p-4">{o.customerName}</td>
                  <td className="p-4">{o.shopName}</td>
                  <td className="p-4">{o.deliveryDate} → {o.pickupDate}</td>
                  <td className="p-4 font-bold">{formatINR(o.totalAmount)} ({formatINR(o.advancePaid)} adv)</td>
                  <td className="p-4 font-semibold">{o.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 6B. USER FEEDBACKS */}
      {tab === 'feedbacks' && (
        <div className="space-y-4">
          {feedbacks.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No user feedbacks submitted yet.
            </div>
          ) : (
            feedbacks.map((fb) => (
              <div key={fb.id} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-extrabold text-sm text-slate-900">{fb.userName}</span>{' '}
                    <span className="text-xs text-slate-500">
                      • {fb.category} • {fb.rating} ★ {fb.userContact ? `• ${fb.userContact}` : ''}
                    </span>
                    {fb.subject && <div className="text-xs font-bold text-slate-800 mt-0.5">{fb.subject}</div>}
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
                {fb.adminReply && (
                  <div className="text-xs bg-emerald-50 text-emerald-900 rounded-xl p-2.5 border border-emerald-200">
                    <strong>Saved Reply:</strong> {fb.adminReply}
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Write admin response to user..."
                    value={feedbackReplies[fb.id] ?? fb.adminReply ?? ''}
                    onChange={(e) => setFeedbackReplies((p) => ({ ...p, [fb.id]: e.target.value }))}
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
                          adminReply: feedbackReplies[fb.id] ?? fb.adminReply ?? '',
                        }),
                      });
                      if (res.ok) {
                        toast('Feedback response saved!', 'success');
                        loadAdmin();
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
            ))
          )}
        </div>
      )}

      {/* 7. AUDIT LOGS */}
      {tab === 'audit' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2 text-xs">
          <h3 className="font-bold text-base mb-2">System Security &amp; Activity Audit Logs</h3>
          {auditLogs.map((l) => (
            <div key={String(l.id)} className="p-2.5 rounded-xl bg-slate-50 flex flex-wrap justify-between gap-2">
              <div>
                <span className="font-bold text-slate-900">{String(l.action)}</span> •{' '}
                <span className="text-blue-700">{String(l.entity_type)}:{String(l.entity_id || '')}</span> —{' '}
                <span className="text-slate-600">{String(l.details)}</span>
              </div>
              <span className="text-slate-400">{String(l.created_at)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
