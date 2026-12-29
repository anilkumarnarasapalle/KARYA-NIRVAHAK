'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  Boxes,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  MessageSquare,
  Package,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Star,
  Store,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { ImageUploader } from '@/components/ImageUploader';
import { LocationPickerInput } from '@/components/LocationPickerInput';
import { LANGUAGES } from '@/i18n/translations';
import {
  Category,
  CateringDish,
  CateringTier,
  DietType,
  LanguageCode,
  ListingType,
  Order,
  Product,
  ServiceType,
  Shop,
  ThemeMode,
} from '@/types';
import { getDeliveryExecProgress } from '@/utils/delivery';
import { formatINR, formatShortDate } from '@/utils/format';

type VendorSection =
  | 'dashboard'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'calendar'
  | 'customers'
  | 'payments'
  | 'reviews'
  | 'messages'
  | 'settings';

type VendorSort = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc' | 'name_asc' | 'stock_asc';

interface InventoryRow {
  productId: string;
  name: string;
  categoryName: string;
  totalQuantity: number;
  availableQuantity: number;
  rentedQuantity: number;
  maintenanceQuantity: number;
  damagedQuantity: number;
  isLowStock: boolean;
}

export default function VendorDashboardPage() {
  const { user, refreshUser, language, setLanguage, theme, setTheme, toast } = useApp();
  const [section, setSection] = useState<VendorSection>('dashboard');
  const [loading, setLoading] = useState(true);
  const [shop, setShop] = useState<Shop | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [reviews, setReviews] = useState<Array<Record<string, unknown>>>([]);
  const [customers, setCustomers] = useState<Array<Record<string, unknown>>>([]);
  const [payments, setPayments] = useState<Array<Record<string, unknown>>>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [kpis, setKpis] = useState<Record<string, number>>({});
  const [charts, setCharts] = useState<{
    topProducts: Array<{ name: string; bookings: number; price: number }>;
    revenueSeries: Array<{ label: string; revenue: number; orders: number }>;
  }>({ topProducts: [], revenueSeries: [] });

  // Search & Sorting in Shop Owner Portal
  const [vendorSearch, setVendorSearch] = useState('');
  const [vendorSort, setVendorSort] = useState<VendorSort>('newest');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [togglingShopAvail, setTogglingShopAvail] = useState(false);

  // Shop Registration form state
  const [regName, setRegName] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regArea, setRegArea] = useState('');
  const [regCity, setRegCity] = useState('Tirupati');
  const [regPin, setRegPin] = useState('517501');
  const [regLat, setRegLat] = useState('13.6288');
  const [regLng, setRegLng] = useState('79.4192');
  const [regPhone, setRegPhone] = useState('');
  const [regDesc, setRegDesc] = useState('');
  const [regHours, setRegHours] = useState('8:00 AM - 9:30 PM');
  const [regLogo, setRegLogo] = useState<string[]>([]);
  const [regBanner, setRegBanner] = useState<string[]>([]);
  const [regGallery, setRegGallery] = useState<string[]>([]);
  const [regServices, setRegServices] = useState<ServiceType[]>(['rentals']);
  const [regDiet, setRegDiet] = useState<DietType>('both');
  const [regBankAccName, setRegBankAccName] = useState('');
  const [regBankName, setRegBankName] = useState('');
  const [regBankAccNum, setRegBankAccNum] = useState('');
  const [regBankIfsc, setRegBankIfsc] = useState('');
  const [regUpi, setRegUpi] = useState('');

  // Editable shop bank/service & location settings
  const [editAddress, setEditAddress] = useState('');
  const [editArea, setEditArea] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editPin, setEditPin] = useState('');
  const [editBankAccName, setEditBankAccName] = useState('');
  const [editBankName, setEditBankName] = useState('');
  const [editBankAccNum, setEditBankAccNum] = useState('');
  const [editBankIfsc, setEditBankIfsc] = useState('');
  const [editUpi, setEditUpi] = useState('');
  const [editLat, setEditLat] = useState('13.6288');
  const [editLng, setEditLng] = useState('79.4192');
  const [editServices, setEditServices] = useState<ServiceType[]>(['rentals']);
  const [editDiet, setEditDiet] = useState<DietType>('both');

  // New Product / Hall / Catering Listing form
  const [showAddProd, setShowAddProd] = useState(false);
  const [pListingType, setPListingType] = useState<ListingType>('rental');
  const [pName, setPName] = useState('');
  const [pCat, setPCat] = useState('cat_chairs');
  const [pPrice, setPPrice] = useState('50');
  const [pUnit, setPUnit] = useState<'day' | 'event'>('day');
  const [pDeposit, setPDeposit] = useState('100');
  const [pQty, setPQty] = useState('100');
  const [pMinQty, setPMinQty] = useState('10');
  const [pDim, setPDim] = useState('Standard');
  const [pDeliv, setPDeliv] = useState('300');
  const [pDesc, setPDesc] = useState('');
  const [pImages, setPImages] = useState<string[]>([]);
  const [hCapacity, setHCapacity] = useState('500');
  const [hDining, setHDining] = useState('250');
  const [hRooms, setHRooms] = useState('4');
  const [hAc, setHAc] = useState(true);
  const [hParking, setHParking] = useState(true);
  const [hAmenities, setHAmenities] = useState('Central AC, Valet Parking, Bridal Suite, Generator Backup');
  const [cDiet, setCDiet] = useState<DietType>('both');
  const [cRate100, setCRate100] = useState('380');
  const [cRate200, setCRate200] = useState('350');
  const [cRate300, setCRate300] = useState('320');
  const [cRate500, setCRate500] = useState('290');
  const [cMenuInput, setCMenuInput] = useState('Paneer Butter Masala (veg), Veg/Chicken Dum Biryani (non_veg), Gulab Jamun (veg)');
  const [sHours, setSHours] = useState('8 Hours');
  const [sTeam, setSTeam] = useState('1 Candid + 1 Traditional Photographer + 1 4K Videographer');
  const [sCoverage, setSCoverage] = useState('Candid Photography, Traditional Photography, 4K Cinematic Videography, Drone Aerial Coverage');
  const [sDeliverables, setSDeliverables] = useState('500+ Edited Photos, 4K Highlight Film, 40-Sheet Karizma Album, 48h Cloud Gallery');
  const [sAddonsInput, setSAddonsInput] = useState('Drone Aerial Coverage:4500, Same-Day Express Reel:3500, Pre-Wedding Shoot:8500');

  // Order fulfillment / Return Inspection modal
  const [inspectOrder, setInspectOrder] = useState<Order | null>(null);
  const [damageDeduct, setDamageDeduct] = useState('0');
  const [returnNotes, setReturnNotes] = useState('All items returned in clean condition.');
  const [returnImgs, setReturnImgs] = useState<string[]>([]);
  const [raiseDispute, setRaiseDispute] = useState(false);

  const [deliveryAssignId, setDeliveryAssignId] = useState<string | null>(null);
  const [driverName, setDriverName] = useState('Suresh Babu');
  const [driverPhone, setDriverPhone] = useState('9440998877');
  const [deliveryPinInputs, setDeliveryPinInputs] = useState<Record<string, string>>({});

  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});

  // Vendor Chat
  const [threads, setThreads] = useState<Array<Record<string, unknown>>>([]);
  const [activeTid, setActiveTid] = useState('');
  const [threadMsgs, setThreadMsgs] = useState<Array<Record<string, unknown>>>([]);
  const [chatInput, setChatInput] = useState('');

  const loadDashboard = useCallback(async (silent = false) => {
    if (!user || (user.role !== 'vendor' && user.role !== 'admin')) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/vendor/dashboard', { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        setShop(d.shop || null);
        if (d.shop) {
          setEditServices(d.shop.serviceTypes || ['rentals']);
          setEditDiet(d.shop.cateringDietType || 'both');
          setEditBankAccName(d.shop.bankAccountName || '');
          setEditBankName(d.shop.bankName || '');
          setEditBankAccNum(d.shop.bankAccountNumber || '');
          setEditBankIfsc(d.shop.bankIfsc || '');
          setEditUpi(d.shop.upiId || '');
          setEditAddress(d.shop.address || '');
          setEditArea(d.shop.area || '');
          setEditCity(d.shop.city || '');
          setEditPin(d.shop.pincode || '');
          setEditLat(String(d.shop.lat || '13.6288'));
          setEditLng(String(d.shop.lng || '79.4192'));
        }
        setProducts(d.products || []);
        setOrders(d.orders || []);
        setInventory(d.inventory || []);
        setReviews(d.reviews || []);
        setCustomers(d.customers || []);
        setPayments(d.payments || []);
        setCategories(d.categories || []);
        setKpis(d.kpis || {});
        setCharts(d.charts || { topProducts: [], revenueSeries: [] });
      }
      const msgRes = await fetch('/api/messages?role=vendor', { cache: 'no-store' });
      if (msgRes.ok) {
        const md = await msgRes.json();
        setThreads(md.threads || []);
        if (!activeTid && md.threads?.length > 0) {
          setActiveTid(String(md.threads[0].threadId));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [user, activeTid]);

  useEffect(() => {
    void loadDashboard();
    const onLiveRefresh = () => void loadDashboard(true);
    window.addEventListener('kn-live-refresh', onLiveRefresh);
    return () => window.removeEventListener('kn-live-refresh', onLiveRefresh);
  }, [loadDashboard]);

  useEffect(() => {
    if (activeTid) {
      fetch(`/api/messages?threadId=${encodeURIComponent(activeTid)}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => setThreadMsgs(d.messages || []));
    }
  }, [activeTid]);

  const toggleShopAcceptingOrders = async () => {
    if (!shop || togglingShopAvail) return;
    setTogglingShopAvail(true);
    try {
      const nextClosed = !shop.temporaryClosed;
      const res = await fetch(`/api/shops/${shop.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ temporaryClosed: nextClosed }),
      });
      if (res.ok) {
        toast(
          nextClosed
            ? 'Shop marked Unavailable — Incoming customer orders are now stopped.'
            : 'Shop marked Available — Customers can now place orders!',
          nextClosed ? 'info' : 'success'
        );
        await loadDashboard(true);
      } else {
        toast('Could not update shop availability status.', 'error');
      }
    } finally {
      setTogglingShopAvail(false);
    }
  };

  const handleRegisterShop = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/shops', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: regName,
        address: regAddress,
        area: regArea,
        city: regCity,
        pincode: regPin,
        lat: Number(regLat) || undefined,
        lng: Number(regLng) || undefined,
        phone: regPhone,
        description: regDesc,
        openHours: regHours,
        logoUrl: regLogo[0],
        bannerUrl: regBanner[0],
        galleryImages: regGallery,
        serviceTypes: regServices,
        cateringDietType: regDiet,
        bankAccountName: regBankAccName,
        bankName: regBankName,
        bankAccountNumber: regBankAccNum,
        bankIfsc: regBankIfsc,
        upiId: regUpi,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast(d.error || 'Registration failed', 'error');
      return;
    }
    await refreshUser();
    toast('Business registered & now live on Karya Nirvahak!', 'success');
    void loadDashboard();
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const cateringTiers: CateringTier[] =
      pListingType === 'catering'
        ? [
            { minGuests: 100, pricePerMember: Number(cRate100 || pPrice) },
            { minGuests: 200, pricePerMember: Number(cRate200 || pPrice) },
            { minGuests: 300, pricePerMember: Number(cRate300 || pPrice) },
            { minGuests: 500, pricePerMember: Number(cRate500 || pPrice) },
          ]
        : [];
    const cateringMenuItems: CateringDish[] =
      pListingType === 'catering'
        ? cMenuInput
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .map((entry) => {
              const isNonVeg =
                entry.toLowerCase().includes('non_veg') ||
                entry.toLowerCase().includes('chicken') ||
                entry.toLowerCase().includes('mutton') ||
                entry.toLowerCase().includes('fish');
              return {
                name: entry.replace(/\((veg|non_veg)\)/gi, '').trim(),
                course: 'Buffet Menu',
                diet: isNonVeg ? ('non_veg' as const) : ('veg' as const),
              };
            })
        : [];

    const effectiveCategory =
      pListingType === 'hall'
        ? 'cat_halls'
        : pListingType === 'catering'
        ? 'cat_catering'
        : pListingType === 'studio'
        ? 'cat_studio'
        : pCat;
    const effectivePrice =
      pListingType === 'catering' ? Number(cRate100 || pPrice) : Number(pPrice);

    const parsedAddons =
      pListingType === 'studio'
        ? sAddonsInput
            .split(',')
            .map((entry) => entry.trim())
            .filter(Boolean)
            .map((entry) => {
              const [aName, aPrice] = entry.split(':');
              return { name: (aName || '').trim(), price: Number(aPrice || 3000) };
            })
        : [];

    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: pName,
        categoryId: effectiveCategory,
        listingType: pListingType,
        rentalPrice: effectivePrice,
        pricingUnit: pListingType === 'catering' || pListingType === 'studio' ? 'event' : pUnit,
        securityDeposit: Number(pDeposit),
        totalQuantity:
          pListingType === 'hall'
            ? 1
            : pListingType === 'catering'
            ? 2000
            : pListingType === 'studio'
            ? 3
            : Number(pQty),
        minQuantity:
          pListingType === 'catering' ? 100 : pListingType === 'studio' ? 1 : Number(pMinQty),
        dimensions:
          pListingType === 'hall'
            ? `${hCapacity} Seating Hall`
            : pListingType === 'catering'
            ? 'Per Member / Plate'
            : pListingType === 'studio'
            ? `${sHours} Coverage`
            : pDim,
        deliveryCharge: pListingType === 'hall' || pListingType === 'studio' ? 0 : Number(pDeliv),
        description: pDesc,
        images: pImages,
        hallCapacity: Number(hCapacity || 0),
        hallDiningCapacity: Number(hDining || 0),
        hallRooms: Number(hRooms || 0),
        hallAc: hAc,
        hallParking: hParking,
        hallAmenities: hAmenities.split(',').map((s) => s.trim()).filter(Boolean),
        cateringDiet: cDiet,
        cateringTiers,
        cateringMenuItems,
        studioHours: sHours,
        studioTeamSize: sTeam,
        studioCoverageTypes: sCoverage.split(',').map((s) => s.trim()).filter(Boolean),
        studioDeliverables: sDeliverables.split(',').map((s) => s.trim()).filter(Boolean),
        studioAddons: parsedAddons,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast(d.error || 'Failed to add listing', 'error');
      return;
    }
    toast(
      pListingType === 'hall'
        ? 'Function Hall published!'
        : pListingType === 'catering'
        ? 'Catering menu & member rates published!'
        : pListingType === 'studio'
        ? 'Photo Studio coverage package published!'
        : 'Rental item added!',
      'success'
    );
    setShowAddProd(false);
    setPName('');
    setPImages([]);
    void loadDashboard(true);
  };

  const toggleProductAvail = async (p: Product) => {
    await fetch(`/api/products/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isAvailable: !p.isAvailable }),
    });
    toast(`${p.name} marked ${!p.isAvailable ? 'available' : 'unavailable'}`, 'info');
    void loadDashboard(true);
  };

  const bulkToggleAllProducts = async (makeAvailable: boolean) => {
    await Promise.all(
      products.map((p) =>
        fetch(`/api/products/${p.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isAvailable: makeAvailable }),
        })
      )
    );
    toast(
      makeAvailable ? 'All items marked Available!' : 'All items temporarily paused!',
      'success'
    );
    void loadDashboard(true);
  };

  const updateMaintenance = async (
    productId: string,
    field: 'maintenanceQuantity' | 'totalQuantity',
    value: number
  ) => {
    await fetch(`/api/products/${productId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: Math.max(0, value) }),
    });
    toast('Inventory updated', 'success');
    void loadDashboard(true);
  };

  const updateOrderStatus = async (
    orderId: string,
    status: string,
    extra: Record<string, unknown> = {}
  ) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_status', status, ...extra }),
    });
    if (res.ok) {
      toast(`Order updated to "${status}"`, 'success');
      setDeliveryAssignId(null);
      void loadDashboard(true);
    }
  };

  const sendDeliveryCheckin = async (
    orderId: string,
    step: 'package_checked' | 'contacted_customer'
  ) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delivery_checkin', step }),
    });
    const d = await res.json();
    if (res.ok) {
      toast(
        step === 'contacted_customer'
          ? 'Customer notified of arrival coordination!'
          : 'Package received & delivery data verified!',
        'success'
      );
      void loadDashboard(true);
    } else {
      toast(d.error || 'Could not update delivery step', 'error');
    }
  };

  const verifyAndDeliverOrder = async (orderId: string) => {
    const pin = (deliveryPinInputs[orderId] || '').trim();
    if (!pin) {
      toast('Enter the customer 4-digit Handover Verification PIN.', 'error');
      return;
    }
    const res = await fetch(`/api/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify_and_deliver', pin }),
    });
    const d = await res.json();
    if (res.ok) {
      toast('Delivery verified & confirmed! Handover complete.', 'success');
      setDeliveryPinInputs((p) => ({ ...p, [orderId]: '' }));
      void loadDashboard(true);
    } else {
      toast(d.error || 'Verification PIN did not match', 'error');
    }
  };

  const submitReturnInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectOrder) return;
    const res = await fetch(`/api/orders/${inspectOrder.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'inspect_return',
        damageDeduction: Number(damageDeduct || 0),
        returnNotes,
        returnImages: returnImgs,
        raiseDispute,
      }),
    });
    if (res.ok) {
      toast('Return inspected & security deposit settled!', 'success');
      setInspectOrder(null);
      setReturnImgs([]);
      void loadDashboard(true);
    }
  };

  const sendVendorReply = async (reviewId: string) => {
    const reply = replyTexts[reviewId];
    if (!reply?.trim()) return;
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reply', reviewId, reply }),
    });
    if (res.ok) {
      toast('Reply posted!', 'success');
      void loadDashboard(true);
    }
  };

  const sendVendorChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !activeTid || !shop) return;
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        threadId: activeTid,
        shopId: shop.id,
        content: chatInput.trim(),
      }),
    });
    if (res.ok) {
      setChatInput('');
      const d = await fetch(`/api/messages?threadId=${encodeURIComponent(activeTid)}`).then((r) => r.json());
      setThreadMsgs(d.messages || []);
    }
  };

  // Filtered & sorted collections for Vendor Portal
  const vq = vendorSearch.trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    const list = orders.filter((ord) => {
      if (orderStatusFilter !== 'all' && ord.status !== orderStatusFilter) return false;
      if (!vq) return true;
      return (
        ord.orderNumber.toLowerCase().includes(vq) ||
        ord.customerName.toLowerCase().includes(vq) ||
        ord.customerPhone.toLowerCase().includes(vq) ||
        ord.deliveryCity.toLowerCase().includes(vq) ||
        (ord.items || []).some((i) => i.productName.toLowerCase().includes(vq))
      );
    });
    return [...list].sort((a, b) => {
      if (vendorSort === 'amount_desc') return b.totalAmount - a.totalAmount;
      if (vendorSort === 'amount_asc') return a.totalAmount - b.totalAmount;
      if (vendorSort === 'name_asc') return a.customerName.localeCompare(b.customerName);
      if (vendorSort === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [orders, vq, vendorSort, orderStatusFilter]);

  const filteredProducts = useMemo(() => {
    const list = products.filter((p) => {
      if (!vq) return true;
      return (
        p.name.toLowerCase().includes(vq) ||
        (p.categoryName || '').toLowerCase().includes(vq) ||
        p.dimensions.toLowerCase().includes(vq)
      );
    });
    return [...list].sort((a, b) => {
      if (vendorSort === 'amount_desc') return b.rentalPrice - a.rentalPrice;
      if (vendorSort === 'amount_asc') return a.rentalPrice - b.rentalPrice;
      if (vendorSort === 'name_asc') return a.name.localeCompare(b.name);
      if (vendorSort === 'stock_asc') return a.totalQuantity - b.totalQuantity;
      return b.bookingCount - a.bookingCount;
    });
  }, [products, vq, vendorSort]);

  const filteredInventory = useMemo(() => {
    const list = inventory.filter((row) => {
      if (!vq) return true;
      return row.name.toLowerCase().includes(vq) || row.categoryName.toLowerCase().includes(vq);
    });
    return [...list].sort((a, b) => {
      if (vendorSort === 'stock_asc') return a.availableQuantity - b.availableQuantity;
      if (vendorSort === 'name_asc') return a.name.localeCompare(b.name);
      return b.rentedQuantity - a.rentedQuantity;
    });
  }, [inventory, vq, vendorSort]);

  const filteredCustomers = useMemo(() => {
    const list = customers.filter((c) => {
      if (!vq) return true;
      return (
        String(c.customer_name).toLowerCase().includes(vq) ||
        String(c.customer_phone).toLowerCase().includes(vq) ||
        String(c.delivery_city).toLowerCase().includes(vq)
      );
    });
    return [...list].sort((a, b) => {
      if (vendorSort === 'amount_desc') return Number(b.total_spent) - Number(a.total_spent);
      if (vendorSort === 'name_asc') return String(a.customer_name).localeCompare(String(b.customer_name));
      return Number(b.order_count) - Number(a.order_count);
    });
  }, [customers, vq, vendorSort]);

  const filteredPayments = useMemo(() => {
    const list = payments.filter((p) => {
      if (!vq) return true;
      return (
        String(p.transaction_ref).toLowerCase().includes(vq) ||
        String(p.method).toLowerCase().includes(vq) ||
        String(p.payment_type).toLowerCase().includes(vq)
      );
    });
    return [...list].sort((a, b) => {
      if (vendorSort === 'amount_desc') return Number(b.amount) - Number(a.amount);
      if (vendorSort === 'amount_asc') return Number(a.amount) - Number(b.amount);
      return 0;
    });
  }, [payments, vq, vendorSort]);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <Store className="w-12 h-12 text-violet-600 mx-auto" />
        <h1 className="text-2xl font-extrabold">Shop Owner / Vendor Hub</h1>
        <p className="text-sm text-slate-500">
          Sign in with your Business Owner account or create an account to register your rental shop, hall, catering, or studio.
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/auth" className="px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold">
            Sign In / Register Business
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="max-w-7xl mx-auto p-8 text-sm text-slate-500">Loading Vendor Dashboard...</div>;
  }

  // Shop Registration Screen if user has no shop yet
  if (!shop) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
          <div>
            <span className="text-xs font-bold bg-violet-50 text-violet-700 px-3 py-1 rounded-full">
              Instant Multi-Service Business Onboarding
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-2">
              Register Your Event Business (Rentals / Function Hall / Catering / Studio)
            </h1>
            <p className="text-sm text-slate-500">
              Select all services you provide, upload photos, and submit bank details so customer advance payments settle directly to you.
            </p>
            {/* Adapted Seller Onboarding Lifecycle */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold">
              {[
                '1. Register on App',
                '2. Seller & Bank Verification',
                '3. Instant Store Activation',
                '4. Add Products & Go Live',
              ].map((st, idx) => (
                <div
                  key={st}
                  className={`px-3 py-2 rounded-xl border ${
                    idx === 0
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {st}
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleRegisterShop} className="space-y-4 text-sm">
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-slate-800 uppercase">Services You Provide *</label>
                <button
                  type="button"
                  onClick={() => setRegServices(['rentals', 'hall', 'catering', 'studio'])}
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Select All (Hall + Catering + Photo Studio + Rentals)
                </button>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                {[
                  { id: 'rentals' as ServiceType, label: '🪑 Event Supplies & Utensils', desc: 'Tents, chairs, utensils, lighting, sound' },
                  { id: 'hall' as ServiceType, label: '🏛️ Function Hall / Mandapam', desc: 'Banquet halls, AC venues, lawns' },
                  { id: 'catering' as ServiceType, label: '🍛 Catering Services', desc: 'Veg / Non-Veg food & member packages' },
                  { id: 'studio' as ServiceType, label: '📸 Photo Studio & Coverage', desc: 'Candid, 4K cinema, drone & albums' },
                ].map((srv) => {
                  const checked = regServices.includes(srv.id);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() =>
                        setRegServices((prev) =>
                          checked ? (prev.length > 1 ? prev.filter((x) => x !== srv.id) : prev) : [...prev, srv.id]
                        )
                      }
                      className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                        checked ? 'bg-violet-50 border-violet-500 text-violet-950 font-bold' : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <div>{srv.label}</div>
                      <div className="text-[10px] font-normal opacity-80 mt-0.5">{srv.desc}</div>
                    </button>
                  );
                })}
              </div>

              {regServices.includes('catering') && (
                <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-slate-700">Catering Menu Type:</span>
                  {[
                    { id: 'veg' as DietType, label: '🥬 Pure Veg Only' },
                    { id: 'non_veg' as DietType, label: '🍗 Non-Veg' },
                    { id: 'both' as DietType, label: '🍛 Veg & Non-Veg Both' },
                  ].map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setRegDiet(d.id)}
                      className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                        regDiet === d.id ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Business / Hall / Shop Name *</label>
                <input required value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="e.g., Sai Ram Convention Hall & Catering" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Contact Phone *</label>
                <input required value={regPhone} onChange={(e) => setRegPhone(e.target.value)} placeholder="98480..." className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Shop Address *</label>
              <input required value={regAddress} onChange={(e) => setRegAddress(e.target.value)} placeholder="Plot/Shop No, Street" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>

            <LocationPickerInput
              compact
              label="Search Any Indian PIN, Village, Mandal, District or State to Auto-Fill"
              value={{
                city: regCity || 'Tirupati',
                area: regArea || '',
                pincode: regPin || '517501',
                lat: Number(regLat) || 13.6288,
                lng: Number(regLng) || 79.4192,
                label: `${regCity || 'Tirupati'} (${regPin || '517501'})`,
              }}
              onChange={(loc) => {
                setRegCity(loc.city);
                setRegArea(
                  [loc.area, loc.mandal ? `${loc.mandal} Mandal` : '', loc.district ? `${loc.district} Dist` : '', loc.state]
                    .filter(Boolean)
                    .join(', ')
                );
                setRegPin(loc.pincode);
                setRegLat(String(loc.lat));
                setRegLng(String(loc.lng));
              }}
            />

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Area / Locality</label>
                <input value={regArea} onChange={(e) => setRegArea(e.target.value)} placeholder="Korlagunta" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">City *</label>
                <input required value={regCity} onChange={(e) => setRegCity(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">PIN Code *</label>
                <input required value={regPin} onChange={(e) => setRegPin(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800">Shop GPS Coordinates (for Google Maps &amp; Mappls)</span>
                <button
                  type="button"
                  onClick={() => {
                    if (!navigator.geolocation) {
                      toast('Browser GPS unavailable.', 'info');
                      return;
                    }
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        setRegLat(pos.coords.latitude.toFixed(6));
                        setRegLng(pos.coords.longitude.toFixed(6));
                        toast('Live shop GPS coordinates captured!', 'success');
                      },
                      () => toast('Location permission denied.', 'info')
                    );
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold cursor-pointer"
                >
                  📍 Capture Live GPS
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input value={regLat} onChange={(e) => setRegLat(e.target.value)} placeholder="Latitude" className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono" />
                <input value={regLng} onChange={(e) => setRegLng(e.target.value)} placeholder="Longitude" className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono" />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Operating Hours</label>
                <input value={regHours} onChange={(e) => setRegHours(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Shop Description</label>
                <input value={regDesc} onChange={(e) => setRegDesc(e.target.value)} placeholder="Tents, chairs, halls, catering..." className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Shop Logo Photo</label>
                <ImageUploader images={regLogo} onChange={setRegLogo} multiple={false} label="Upload Logo" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Shop Banner Photo</label>
                <ImageUploader images={regBanner} onChange={setRegBanner} multiple={false} label="Upload Banner" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">Warehouse / Event Gallery Photos</label>
              <ImageUploader images={regGallery} onChange={setRegGallery} multiple={true} label="Add Gallery Photos" />
            </div>

            <div className="bg-blue-50/70 rounded-2xl p-4 border border-blue-200 space-y-3">
              <div>
                <div className="text-xs font-extrabold text-blue-950 uppercase">
                  Bank &amp; UPI Details for Customer Advance Payouts *
                </div>
                <p className="text-[11px] text-blue-800">
                  Customers pay an advance amount at booking; payouts settle directly to your verified bank account / UPI.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <input required value={regBankAccName} onChange={(e) => setRegBankAccName(e.target.value)} placeholder="Account Holder / Business Name *" className="px-3 py-2 rounded-xl border border-blue-200 bg-white" />
                <input required value={regBankName} onChange={(e) => setRegBankName(e.target.value)} placeholder="Bank Name (e.g., HDFC, SBI) *" className="px-3 py-2 rounded-xl border border-blue-200 bg-white" />
                <input required value={regBankAccNum} onChange={(e) => setRegBankAccNum(e.target.value)} placeholder="Bank Account Number *" className="px-3 py-2 rounded-xl border border-blue-200 bg-white" />
                <input required value={regBankIfsc} onChange={(e) => setRegBankIfsc(e.target.value.toUpperCase())} placeholder="IFSC Code (e.g., HDFC0001042) *" className="px-3 py-2 rounded-xl border border-blue-200 bg-white" />
              </div>
              <input value={regUpi} onChange={(e) => setRegUpi(e.target.value)} placeholder="Business UPI ID (optional)" className="w-full px-3 py-2 rounded-xl border border-blue-200 bg-white text-xs" />
            </div>

            <button type="submit" className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold cursor-pointer">
              Publish Business &amp; Go Live
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: VendorSection; label: string; icon: React.ElementType }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
    { id: 'products', label: `Products (${products.length})`, icon: Store },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'reviews', label: 'Reviews', icon: Star },
    { id: 'messages', label: 'Customer Chat', icon: MessageSquare },
    { id: 'settings', label: 'Shop Profile', icon: Settings },
  ];

  const maxRev = Math.max(1, ...charts.revenueSeries.map((r) => r.revenue));
  const maxBook = Math.max(1, ...charts.topProducts.map((p) => p.bookings));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Shop Header with Prominent Available / Unavailable Toggle */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img src={shop.logoUrl} alt={shop.name} className="w-14 h-14 rounded-2xl object-cover border" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-slate-900">{shop.name}</h1>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                  shop.temporaryClosed
                    ? 'bg-rose-100 text-rose-800 border border-rose-200'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}
              >
                {shop.temporaryClosed ? '● Unavailable (Orders Stopped)' : '● Available (Accepting Orders)'}
              </span>
            </div>
            <div className="text-xs text-slate-500">{shop.area}, {shop.city} • {shop.openHours}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Shop Availability Toggle Button */}
          <button
            type="button"
            disabled={togglingShopAvail}
            onClick={() => void toggleShopAcceptingOrders()}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60 ${
              shop.temporaryClosed
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-rose-600 hover:bg-rose-700 text-white'
            }`}
          >
            <Power className="w-4 h-4" />
            {shop.temporaryClosed ? 'Set Shop Available (Resume Orders)' : 'Set Shop Unavailable (Stop Orders)'}
          </button>

          <Link href={`/shops/${shop.id}`} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold hover:bg-slate-50">
            View Storefront
          </Link>
          <button
            type="button"
            onClick={() => {
              setSection('products');
              setShowAddProd(true);
            }}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Listing
          </button>
        </div>
      </div>

      {/* Paused Shop Alert Banner */}
      {shop.temporaryClosed && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-900">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>
              Your shop is currently marked <strong>Unavailable</strong>. New customer orders and cart additions for your listings are paused until you switch back to Available.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void toggleShopAcceptingOrders()}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
          >
            Resume Accepting Orders
          </button>
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
              section === item.id
                ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <item.icon className="w-3.5 h-3.5" /> {item.label}
          </button>
        ))}
      </div>

      {/* Search Bar & Sorting Controls inside Shop Owner Portal */}
      {['orders', 'products', 'inventory', 'customers', 'payments'].includes(section) && (
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={vendorSearch}
              onChange={(e) => setVendorSearch(e.target.value)}
              placeholder={`Search ${section} by order ID, customer, phone, item name...`}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 text-xs">
            <ArrowUpDown className="w-4 h-4 text-violet-600 shrink-0" />
            <select
              value={vendorSort}
              onChange={(e) => setVendorSort(e.target.value as VendorSort)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold cursor-pointer"
            >
              <option value="newest">Sort: Newest / Top</option>
              <option value="oldest">Sort: Oldest First</option>
              <option value="amount_desc">Sort: Price / Amount (High → Low)</option>
              <option value="amount_asc">Sort: Price / Amount (Low → High)</option>
              <option value="name_asc">Sort: Name (A → Z)</option>
              <option value="stock_asc">Sort: Lowest Stock First</option>
            </select>
          </div>

          {section === 'orders' && (
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="Order Placed">Order Placed</option>
              <option value="Items Being Prepared">Items Being Prepared</option>
              <option value="Out for Delivery">Out for Delivery</option>
              <option value="Delivered">Delivered</option>
              <option value="Pickup Scheduled">Pickup Scheduled</option>
              <option value="Order Completed">Order Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          )}

          <button
            type="button"
            onClick={() => void loadDashboard(true)}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Sync
          </button>
        </div>
      )}

      {/* 1. DASHBOARD OVERVIEW */}
      {section === 'dashboard' && (
        <div className="space-y-6">
          {/* Seller Verification & Listing Quality Readiness Strip */}
          <div className="bg-gradient-to-r from-violet-50 via-indigo-50 to-emerald-50 rounded-2xl border border-indigo-200/80 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-600 text-white font-bold">
                <ShieldCheck className="w-3.5 h-3.5" /> Seller Verified &amp; Active
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-slate-800 font-bold">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                {products.filter((p) => p.isAvailable && p.images.length > 0 && p.rentalPrice > 0).length}/{products.length} Quality-Checked Listings Live
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-slate-700 font-semibold">
                {shop.bankAccountNumber ? 'Bank Payout Verified' : 'Add Bank Details in Shop Profile'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSection('products');
                setShowAddProd(true);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold cursor-pointer"
            >
              + Add &amp; Verify Product
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            {[
              { label: 'Total Orders', val: kpis.totalOrders, color: 'text-blue-700 bg-blue-50' },
              { label: 'New Orders', val: kpis.pendingOrders, color: 'text-amber-700 bg-amber-50' },
              { label: 'Active Rentals', val: kpis.activeRentals, color: 'text-violet-700 bg-violet-50' },
              { label: 'Completed Orders', val: kpis.completedOrders, color: 'text-emerald-700 bg-emerald-50' },
              { label: 'Total Earnings', val: formatINR(kpis.totalEarnings), color: 'text-slate-900 bg-white' },
              { label: "This Month's Earnings", val: formatINR(kpis.monthEarnings), color: 'text-emerald-700 bg-white' },
              { label: 'Available Listings', val: kpis.availableItems, color: 'text-blue-700 bg-white' },
              { label: 'Low Stock Alerts', val: kpis.lowStockItems, color: 'text-rose-700 bg-rose-50' },
            ].map((c) => (
              <div key={c.label} className={`rounded-2xl border border-slate-200 p-4 shadow-sm ${c.color}`}>
                <div className="text-xs font-semibold opacity-75">{c.label}</div>
                <div className="text-2xl font-black mt-1">{c.val}</div>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-violet-600" /> Monthly Revenue &amp; Order Trend
                </h3>
                <span className="text-xs text-slate-500">Cancellation Rate: {kpis.cancellationRate}%</span>
              </div>
              <div className="flex items-end gap-3 h-44 pt-4">
                {charts.revenueSeries.map((pt) => (
                  <div key={pt.label} className="flex-1 flex flex-col items-center gap-1.5">
                    <div className="text-[10px] font-bold text-slate-600">{formatINR(pt.revenue)}</div>
                    <div className="w-full bg-slate-100 rounded-t-xl h-28 flex items-end overflow-hidden">
                      <div
                        className="w-full bg-gradient-to-t from-blue-600 to-violet-500 rounded-t-xl transition-all"
                        style={{ height: `${Math.max(12, Math.round((pt.revenue / maxRev) * 100))}%` }}
                      />
                    </div>
                    <div className="text-xs font-bold text-slate-700">{pt.label}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
              <h3 className="font-bold text-sm text-slate-900 mb-4">Most Rented Products</h3>
              <div className="space-y-3">
                {charts.topProducts.map((tp) => (
                  <div key={tp.name} className="space-y-1 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span className="truncate">{tp.name}</span>
                      <span>{tp.bookings} bookings</span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full"
                        style={{ width: `${Math.round((tp.bookings / maxBook) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. ORDERS, DELIVERY & RETURN MANAGEMENT (Approve/Reject removed -> direct fulfillment actions) */}
      {section === 'orders' && (
        <div className="space-y-4">
          {filteredOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              No orders match your search/filter.
            </div>
          ) : (
            filteredOrders.map((ord) => (
              <div key={ord.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div>
                    <span className="font-black text-blue-700 text-sm mr-2">{ord.orderNumber}</span>
                    <span className="text-xs font-bold text-slate-800">{ord.customerName}</span>
                    <span className="text-xs text-slate-500"> • {ord.customerPhone} • {ord.deliveryCity}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700">
                      {ord.status}
                    </span>
                    <Link
                      href={`/orders/${ord.id}`}
                      className="text-xs font-bold text-blue-600 hover:underline"
                    >
                      Details →
                    </Link>
                  </div>
                </div>

                <div className="text-xs text-slate-600 grid sm:grid-cols-3 gap-2">
                  <div><strong>Items:</strong> {(ord.items || []).map((i) => `${i.quantity}x ${i.productName}`).join(', ')}</div>
                  <div><strong>Schedule:</strong> {ord.deliveryDate} ({ord.deliveryTime}) → {ord.pickupDate}</div>
                  <div><strong>Address:</strong> {ord.deliveryAddress}</div>
                </div>

                {ord.modificationRequest && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    <strong>Customer Modification Request:</strong> {ord.modificationRequest}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="text-xs">
                    Total: <strong>{formatINR(ord.totalAmount)}</strong> • Deposit: <strong>{formatINR(ord.securityDeposit)}</strong> • Balance: <strong>{formatINR(ord.remainingAmount)}</strong>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(ord.status === 'Order Placed' || ord.status === 'Shop Accepted') && (
                      <button
                        type="button"
                        onClick={() => void sendDeliveryCheckin(ord.id, 'package_checked')}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer"
                      >
                        1. Receive Package &amp; Check Data
                      </button>
                    )}
                    {ord.status === 'Items Being Prepared' && (
                      <button
                        type="button"
                        onClick={() => setDeliveryAssignId(ord.id)}
                        className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Truck className="w-3.5 h-3.5" /> 2. Assign Executive &amp; Travel
                      </button>
                    )}
                    {ord.status === 'Out for Delivery' && (
                      <>
                        <a
                          href={`tel:${ord.customerPhone}`}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5 text-blue-600" /> Call Customer
                        </a>
                        <button
                          type="button"
                          onClick={() => void sendDeliveryCheckin(ord.id, 'contacted_customer')}
                          className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer"
                        >
                          3. Log Contacted
                        </button>
                        <div className="flex items-center gap-1 bg-emerald-50 border border-emerald-200 rounded-lg p-1">
                          <KeyRound className="w-3.5 h-3.5 text-emerald-700 ml-1" />
                          <input
                            type="text"
                            maxLength={4}
                            placeholder="4-digit PIN"
                            value={deliveryPinInputs[ord.id] || ''}
                            onChange={(e) =>
                              setDeliveryPinInputs((p) => ({
                                ...p,
                                [ord.id]: e.target.value.replace(/\D/g, ''),
                              }))
                            }
                            className="w-20 px-2 py-1 rounded bg-white border border-emerald-200 text-xs font-mono font-bold focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void verifyAndDeliverOrder(ord.id)}
                            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                          >
                            4. Verify &amp; Hand Over
                          </button>
                        </div>
                      </>
                    )}
                    {ord.status === 'Delivered' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            updateOrderStatus(ord.id, 'Pickup Scheduled', {
                              note: 'Return pickup vehicle scheduled',
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer"
                        >
                          Schedule Return Pickup
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateOrderStatus(ord.id, 'Order Completed', {
                              note: 'Service delivery & completion confirmed',
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                        >
                          Mark Order Completed
                        </button>
                      </>
                    )}
                    {(ord.status === 'Event Completed' || ord.status === 'Pickup Scheduled') && (
                      <button
                        type="button"
                        onClick={() => {
                          setInspectOrder(ord);
                          setDamageDeduct('0');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Inspect Return &amp; Settle Deposit
                      </button>
                    )}
                  </div>
                </div>

                {/* Delivery Executive Workflow Strip */}
                {ord.status !== 'Cancelled' && ord.status !== 'Rejected' && (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-2 border-t border-slate-100 text-[10px] font-bold">
                    {(() => {
                      const pr = getDeliveryExecProgress(ord);
                      return [
                        { label: 'Receive Pkg', done: pr.packageReceived },
                        { label: 'Check Data', done: pr.dataChecked },
                        { label: 'Travel', done: pr.travelingToCustomer },
                        { label: 'Contact Cust.', done: pr.customerContacted },
                        { label: 'Verify & Hand Over', done: pr.handedOver },
                        { label: 'Completed', done: pr.orderCompleted },
                      ].map((s) => (
                        <div
                          key={s.label}
                          className={`px-2 py-1 rounded-lg text-center border ${
                            s.done
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-50 text-slate-400 border-slate-200'
                          }`}
                        >
                          {s.done ? '✓ ' : ''}
                          {s.label}
                        </div>
                      ));
                    })()}
                  </div>
                )}

                {deliveryAssignId === ord.id && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap gap-2 items-center text-xs">
                    <input value={driverName} onChange={(e) => setDriverName(e.target.value)} placeholder="Driver Name" className="px-2.5 py-1.5 rounded-lg border" />
                    <input value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} placeholder="Driver Phone" className="px-2.5 py-1.5 rounded-lg border" />
                    <button
                      type="button"
                      onClick={() =>
                        updateOrderStatus(ord.id, 'Out for Delivery', {
                          deliveryPersonName: driverName,
                          deliveryPersonPhone: driverPhone,
                          note: `Dispatched with ${driverName} (${driverPhone})`,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold cursor-pointer"
                    >
                      Confirm Dispatch
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* 3. PRODUCTS, HALLS & CATERING LISTINGS WITH BULK CONTROLS */}
      {section === 'products' && (
        <div className="space-y-4">
          {products.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-3 rounded-2xl border border-slate-200 text-xs">
              <span className="font-bold text-slate-700">
                Showing {filteredProducts.length} of {products.length} listings
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void bulkToggleAllProducts(true)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold cursor-pointer"
                >
                  Mark All Available
                </button>
                <button
                  type="button"
                  onClick={() => void bulkToggleAllProducts(false)}
                  className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold cursor-pointer"
                >
                  Pause All Listings
                </button>
              </div>
            </div>
          )}

          {showAddProd && (
            <form onSubmit={handleCreateProduct} className="bg-white rounded-3xl border border-violet-200 p-6 shadow-sm space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-lg text-slate-900">Add New Listing</h3>
                <button type="button" onClick={() => setShowAddProd(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'rental' as ListingType, label: '🪑 Rental Item' },
                  { id: 'hall' as ListingType, label: '🏛️ Function Hall / Venue' },
                  { id: 'catering' as ListingType, label: '🍛 Catering Menu & Rates' },
                  { id: 'studio' as ListingType, label: '📸 Photo Studio Coverage' },
                ].map((lt) => (
                  <button
                    key={lt.id}
                    type="button"
                    onClick={() => setPListingType(lt.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      pListingType === lt.id ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {lt.label}
                  </button>
                ))}
              </div>

              {pListingType === 'hall' ? (
                <>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1">Function Hall Name *</label>
                      <input required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="e.g., Sri Lakshmi AC Convention Hall" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Hall Booking Rate per Day (₹) *</label>
                      <input type="number" required value={pPrice} onChange={(e) => setPPrice(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block font-bold mb-1">Seating Capacity</label>
                      <input type="number" value={hCapacity} onChange={(e) => setHCapacity(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Dining Capacity</label>
                      <input type="number" value={hDining} onChange={(e) => setHDining(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Guest Rooms</label>
                      <input type="number" value={hRooms} onChange={(e) => setHRooms(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Security Deposit (₹)</label>
                      <input type="number" value={pDeposit} onChange={(e) => setPDeposit(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs font-semibold">
                    <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={hAc} onChange={(e) => setHAc(e.target.checked)} /> Central AC</label>
                    <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={hParking} onChange={(e) => setHParking(e.target.checked)} /> Valet / Car Parking</label>
                  </div>
                  <input value={hAmenities} onChange={(e) => setHAmenities(e.target.value)} placeholder="Amenities (comma-separated)" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                </>
              ) : pListingType === 'catering' ? (
                <>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1">Catering Package / Menu Title *</label>
                      <input required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="e.g., Grand Wedding Veg & Non-Veg Feast" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Diet Type *</label>
                      <select value={cDiet} onChange={(e) => setCDiet(e.target.value as DietType)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                        <option value="veg">🥬 Pure Veg Only</option>
                        <option value="non_veg">🍗 Non-Veg</option>
                        <option value="both">🍛 Veg &amp; Non-Veg Both</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1.5">Preparing Rate per Member Based on Guest Count (₹/plate)</label>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                      <div><span className="text-slate-500">100+ Members</span><input type="number" value={cRate100} onChange={(e) => setCRate100(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border" /></div>
                      <div><span className="text-slate-500">200+ Members</span><input type="number" value={cRate200} onChange={(e) => setCRate200(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border" /></div>
                      <div><span className="text-slate-500">300+ Members</span><input type="number" value={cRate300} onChange={(e) => setCRate300(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border" /></div>
                      <div><span className="text-slate-500">500+ Members</span><input type="number" value={cRate500} onChange={(e) => setCRate500(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border" /></div>
                      <div><span className="text-slate-500">Booking Deposit</span><input type="number" value={pDeposit} onChange={(e) => setPDeposit(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border" /></div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Menu Items (comma-separated dishes)</label>
                    <textarea rows={2} value={cMenuInput} onChange={(e) => setCMenuInput(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                  </div>
                </>
              ) : pListingType === 'studio' ? (
                <>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1">Studio Package Title *</label>
                      <input required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="e.g., Wedding Candid + 4K Cinema" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Base Package Price (₹) *</label>
                      <input type="number" required value={pPrice} onChange={(e) => setPPrice(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Booking Deposit (₹)</label>
                      <input type="number" value={pDeposit} onChange={(e) => setPDeposit(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-bold mb-1">Base Coverage Hours</label>
                      <input value={sHours} onChange={(e) => setSHours(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Photographer &amp; Video Crew</label>
                      <input value={sTeam} onChange={(e) => setSTeam(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div>
                      <label className="block font-bold mb-1">Coverage Styles (comma-separated)</label>
                      <input value={sCoverage} onChange={(e) => setSCoverage(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Deliverables Included (comma-separated)</label>
                      <input value={sDeliverables} onChange={(e) => setSDeliverables(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Optional Add-ons (format: Name:Price, ...)</label>
                      <input value={sAddonsInput} onChange={(e) => setSAddonsInput(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1">Item Name *</label>
                      <input required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="e.g., Golden Tiffany Chair" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Category *</label>
                      <select value={pCat} onChange={(e) => setPCat(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Dimensions / Size</label>
                      <input value={pDim} onChange={(e) => setPDim(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1">Price (₹) *</label>
                      <input type="number" required value={pPrice} onChange={(e) => setPPrice(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Pricing Unit</label>
                      <select value={pUnit} onChange={(e) => setPUnit(e.target.value as 'day' | 'event')} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                        <option value="day">Per Day</option>
                        <option value="event">Per Event</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Deposit (₹/unit)</label>
                      <input type="number" value={pDeposit} onChange={(e) => setPDeposit(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Total Stock *</label>
                      <input type="number" required value={pQty} onChange={(e) => setPQty(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Min Qty</label>
                      <input type="number" value={pMinQty} onChange={(e) => setPMinQty(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                    </div>
                  </div>
                </>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                {pListingType === 'rental' && (
                  <div>
                    <label className="block text-xs font-bold mb-1">Delivery Charge (₹)</label>
                    <input type="number" value={pDeliv} onChange={(e) => setPDeliv(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                )}
                <div className={pListingType !== 'rental' ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-bold mb-1">Description</label>
                  <input value={pDesc} onChange={(e) => setPDesc(e.target.value)} placeholder="Facilities, condition, serving style, setup notes..." className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Upload Multiple Photos</label>
                <ImageUploader images={pImages} onChange={setPImages} multiple={true} label="Upload Photos" />
              </div>

              {/* Quality / Listing Pre-Publish Checks */}
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3.5 text-xs space-y-1.5">
                <div className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Quality &amp; Listing Checks (Auto-Verified Before Going Live)
                </div>
                <div className="grid sm:grid-cols-2 gap-1.5 text-[11px]">
                  {[
                    { label: 'Listing Name & Category Set', ok: pName.trim().length >= 3 },
                    {
                      label: 'Price & Stock Configured',
                      ok: Number(pListingType === 'catering' ? cRate100 : pPrice) > 0 && Number(pQty) > 0,
                    },
                    { label: 'Product Photos Attached', ok: pImages.length > 0 },
                    { label: 'Specs / Dimensions / Description Provided', ok: pDesc.trim().length >= 4 || pDim.trim().length >= 2 },
                  ].map((chk) => (
                    <div
                      key={chk.label}
                      className={`font-semibold ${chk.ok ? 'text-emerald-700' : 'text-amber-700'}`}
                    >
                      {chk.ok ? '✓' : '○'} {chk.label}
                    </div>
                  ))}
                </div>
              </div>

              <button type="submit" className="px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold cursor-pointer">
                Pass Quality Check &amp; Publish Live on App
              </button>
            </form>
          )}

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProducts.map((p) => (
              <div key={p.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col gap-3">
                <div className="flex gap-3">
                  <img src={p.images[0]} alt={p.name} className="w-20 h-20 rounded-xl object-cover border shrink-0" />
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="font-bold text-sm text-slate-900 truncate">{p.name}</div>
                    <div className="text-slate-500">{p.categoryName} • {p.dimensions}</div>
                    <div className="font-bold text-blue-700 mt-1">{formatINR(p.rentalPrice)}/{p.pricingUnit}</div>
                    <div className="text-slate-500">Deposit: {formatINR(p.securityDeposit)} • Stock: {p.totalQuantity}</div>
                    <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" /> Quality Checked
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <button
                    type="button"
                    onClick={() => void toggleProductAvail(p)}
                    className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                      p.isAvailable ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {p.isAvailable ? '● Available' : '○ Unavailable'}
                  </button>
                  <Link href={`/products/${p.id}`} className="text-blue-600 font-semibold hover:underline">
                    View Listing →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. INVENTORY MANAGEMENT */}
      {section === 'inventory' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="p-4">Product</th>
                <th className="p-4">Total</th>
                <th className="p-4">Available</th>
                <th className="p-4">Rented</th>
                <th className="p-4">Maintenance</th>
                <th className="p-4">Quick Restock</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredInventory.map((row) => (
                <tr key={row.productId} className="hover:bg-slate-50">
                  <td className="p-4 font-bold text-slate-900">
                    {row.name}
                    <div className="text-[11px] font-normal text-slate-500">{row.categoryName}</div>
                  </td>
                  <td className="p-4">
                    <input
                      type="number"
                      defaultValue={row.totalQuantity}
                      onBlur={(e) => void updateMaintenance(row.productId, 'totalQuantity', Number(e.target.value))}
                      className="w-16 px-2 py-1 rounded border border-slate-200 font-bold"
                    />
                  </td>
                  <td className="p-4 font-extrabold text-emerald-700">{row.availableQuantity}</td>
                  <td className="p-4 font-bold text-blue-700">{row.rentedQuantity}</td>
                  <td className="p-4">
                    <input
                      type="number"
                      defaultValue={row.maintenanceQuantity}
                      onBlur={(e) => void updateMaintenance(row.productId, 'maintenanceQuantity', Number(e.target.value))}
                      className="w-16 px-2 py-1 rounded border border-amber-200 font-bold text-amber-800"
                    />
                  </td>
                  <td className="p-4">
                    <button
                      type="button"
                      onClick={() => void updateMaintenance(row.productId, 'totalQuantity', row.totalQuantity + 25)}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold cursor-pointer"
                    >
                      +25 Stock
                    </button>
                  </td>
                  <td className="p-4">
                    {row.isLowStock ? (
                      <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full font-bold">Low Stock</span>
                    ) : (
                      <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-bold">Healthy</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 5. CALENDAR */}
      {section === 'calendar' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
          <h3 className="font-bold text-base text-slate-900">Upcoming Deliveries &amp; Return Pickups</h3>
          {orders.map((o) => (
            <div key={o.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-blue-700">{o.orderNumber}</span> • {o.customerName}
                <div className="text-slate-500">{(o.items || []).map((i) => `${i.quantity}x ${i.productName}`).join(', ')}</div>
              </div>
              <div className="flex items-center gap-4">
                <span><Clock className="w-3.5 h-3.5 inline mr-1 text-emerald-600" /> Out: <strong>{formatShortDate(o.deliveryDate)}</strong> ({o.deliveryTime})</span>
                <span><Clock className="w-3.5 h-3.5 inline mr-1 text-amber-600" /> Return: <strong>{formatShortDate(o.pickupDate)}</strong> ({o.pickupTime})</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 6. CUSTOMERS */}
      {section === 'customers' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600 uppercase">
              <tr>
                <th className="p-4">Customer</th>
                <th className="p-4">Phone</th>
                <th className="p-4">City</th>
                <th className="p-4">Orders</th>
                <th className="p-4">Total Rental Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCustomers.map((c) => (
                <tr key={String(c.user_id)}>
                  <td className="p-4 font-bold">{String(c.customer_name)}</td>
                  <td className="p-4">{String(c.customer_phone)}</td>
                  <td className="p-4">{String(c.delivery_city)}</td>
                  <td className="p-4 font-bold">{Number(c.order_count)}</td>
                  <td className="p-4 font-bold text-emerald-700">{formatINR(Number(c.total_spent))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 7. PAYMENTS & BANK PAYOUTS */}
      {section === 'payments' && (
        <div className="space-y-4">
          <div className="bg-blue-50/70 rounded-2xl border border-blue-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <div className="font-extrabold text-blue-950">Advance Payout Bank Destination</div>
              {shop.bankAccountNumber ? (
                <div className="text-blue-800 mt-0.5">
                  {shop.bankAccountName} • {shop.bankName} (A/C ••••{shop.bankAccountNumber.slice(-4)} • IFSC {shop.bankIfsc})
                  {shop.upiId ? ` • UPI: ${shop.upiId}` : ''}
                </div>
              ) : (
                <div className="text-amber-700 mt-0.5">No bank details configured yet. Add them in Shop Profile settings.</div>
              )}
            </div>
            <button type="button" onClick={() => setSection('settings')} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold cursor-pointer">
              Update Bank Details
            </button>
          </div>
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="p-4">Transaction Ref</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">Method</th>
                  <th className="p-4">Amount</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.map((p) => (
                  <tr key={String(p.id)}>
                    <td className="p-4 font-bold">{String(p.transaction_ref)}</td>
                    <td className="p-4 capitalize">{String(p.payment_type).replace('_', ' ')}</td>
                    <td className="p-4">{String(p.method)}</td>
                    <td className="p-4 font-bold text-emerald-700">{formatINR(Number(p.amount))}</td>
                    <td className="p-4 uppercase font-bold text-emerald-600">{String(p.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. REVIEWS */}
      {section === 'reviews' && (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div key={String(r.id)} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-xs">
              <div className="flex justify-between font-bold">
                <span className="text-sm text-slate-900">{String(r.user_name)}</span>
                <span className="text-amber-600">★ {Number(r.overall_rating)}</span>
              </div>
              <p className="text-slate-700 text-sm">{String(r.comment)}</p>
              {r.vendor_reply ? (
                <div className="p-3 bg-slate-50 rounded-xl"><strong>Your Reply:</strong> {String(r.vendor_reply)}</div>
              ) : (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={replyTexts[String(r.id)] || ''}
                    onChange={(e) => setReplyTexts((prev) => ({ ...prev, [String(r.id)]: e.target.value }))}
                    placeholder="Write a public response..."
                    className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => void sendVendorReply(String(r.id))}
                    className="px-4 py-1.5 rounded-xl bg-blue-600 text-white font-bold cursor-pointer"
                  >
                    Reply
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 9. MESSAGES */}
      {section === 'messages' && (
        <div className="bg-white rounded-3xl border border-slate-200 grid md:grid-cols-12 min-h-[420px] overflow-hidden">
          <div className="md:col-span-4 border-r divide-y">
            {threads.map((t) => (
              <button
                key={String(t.threadId)}
                type="button"
                onClick={() => setActiveTid(String(t.threadId))}
                className={`w-full p-4 text-left text-xs cursor-pointer ${activeTid === String(t.threadId) ? 'bg-violet-50 font-bold' : ''}`}
              >
                <div>{String(t.peerName)}</div>
                <div className="text-slate-500 truncate font-normal">{String(t.lastMessage)}</div>
              </button>
            ))}
          </div>
          <div className="md:col-span-8 flex flex-col">
            <div className="flex-1 p-4 space-y-2 overflow-y-auto max-h-80 bg-slate-50">
              {threadMsgs.map((m) => (
                <div key={String(m.id)} className={`flex flex-col ${m.sender_id === user.id ? 'items-end' : 'items-start'}`}>
                  <div className={`px-3 py-2 rounded-xl text-xs ${m.sender_id === user.id ? 'bg-violet-600 text-white' : 'bg-white border'}`}>
                    {String(m.content)}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={sendVendorChat} className="p-3 border-t flex gap-2">
              <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Reply to customer..." className="flex-1 px-3 py-2 rounded-xl border text-xs" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer">
                <Send className="w-3.5 h-3.5" /> Send
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 10. SETTINGS */}
      {section === 'settings' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3 text-sm">
            <h3 className="font-bold text-lg text-slate-900">Language &amp; Appearance</h3>
            <div className="flex flex-wrap gap-2" data-no-translate="true">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => {
                    void setLanguage(l.code as LanguageCode);
                    toast(`Language switched to ${l.nativeName}`, 'success');
                  }}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
                    language === l.code
                      ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-violet-300'
                  }`}
                >
                  {l.nativeName} ({l.englishName})
                </button>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-700 mr-2">Appearance &amp; Theme:</span>
              {(['light', 'dark'] as ThemeMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    void setTheme(m);
                    toast(`Switched to ${m === 'dark' ? 'Dark' : 'Light'} Mode`, 'success');
                  }}
                  className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer capitalize ${
                    theme === m
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {m === 'dark' ? '🌙 Dark Mode' : '☀️ Light Mode'}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold text-lg text-slate-900">Shop Availability, Services &amp; Bank Payouts</h3>
              <button
                type="button"
                disabled={togglingShopAvail}
                onClick={() => void toggleShopAcceptingOrders()}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  shop.temporaryClosed
                    ? 'bg-emerald-600 text-white'
                    : 'bg-rose-600 text-white'
                }`}
              >
                <Power className="w-4 h-4" />
                {shop.temporaryClosed ? 'Available: OFF (Click to Resume Orders)' : 'Available: ON (Click to Stop Orders)'}
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div><strong>Address:</strong> {shop.address}, {shop.area}, {shop.city} - {shop.pincode}</div>
              <div><strong>Hours:</strong> {shop.openHours}</div>
              <div><strong>Base Delivery:</strong> {formatINR(shop.deliveryBaseCharge)} (Free above {formatINR(shop.freeDeliveryAbove)})</div>
              <div><strong>Cancellation Policy:</strong> {shop.cancellationPolicy}</div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="text-xs font-bold text-slate-800">Services Provided by Your Business</div>
              <div className="flex flex-wrap gap-2 text-xs">
                {[
                  { id: 'rentals' as ServiceType, label: '🪑 Rental Supplies' },
                  { id: 'hall' as ServiceType, label: '🏛️ Function Hall' },
                  { id: 'catering' as ServiceType, label: '🍛 Catering Service' },
                  { id: 'studio' as ServiceType, label: '📸 Photo Studio' },
                ].map((srv) => {
                  const active = editServices.includes(srv.id);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() =>
                        setEditServices((prev) =>
                          active ? (prev.length > 1 ? prev.filter((x) => x !== srv.id) : prev) : [...prev, srv.id]
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
                        active ? 'bg-violet-600 text-white border-violet-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {srv.label}
                    </button>
                  );
                })}
              </div>
              {editServices.includes('catering') && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold">Diet Type:</span>
                  <select value={editDiet} onChange={(e) => setEditDiet(e.target.value as DietType)} className="px-3 py-1.5 rounded-xl border bg-white">
                    <option value="veg">🥬 Pure Veg Only</option>
                    <option value="non_veg">🍗 Non-Veg</option>
                    <option value="both">🍛 Veg &amp; Non-Veg Both</option>
                  </select>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2.5 text-xs">
              <div className="font-bold text-slate-800">Bank Account &amp; UPI Details (for Advance Settlements)</div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <input value={editBankAccName} onChange={(e) => setEditBankAccName(e.target.value)} placeholder="Account Holder Name" className="px-3 py-2 rounded-xl border border-slate-200" />
                <input value={editBankName} onChange={(e) => setEditBankName(e.target.value)} placeholder="Bank Name" className="px-3 py-2 rounded-xl border border-slate-200" />
                <input value={editBankAccNum} onChange={(e) => setEditBankAccNum(e.target.value)} placeholder="Account Number" className="px-3 py-2 rounded-xl border border-slate-200" />
                <input value={editBankIfsc} onChange={(e) => setEditBankIfsc(e.target.value.toUpperCase())} placeholder="IFSC Code" className="px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <input value={editUpi} onChange={(e) => setEditUpi(e.target.value)} placeholder="UPI ID" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              <div className="pt-2 space-y-2.5 border-t border-slate-100">
                <LocationPickerInput
                  compact
                  label="Update Shop Place (Any Indian Village • Mandal • District • State • PIN Code)"
                  value={{
                    city: editCity || shop.city,
                    area: editArea || shop.area,
                    pincode: editPin || shop.pincode,
                    lat: Number(editLat) || shop.lat,
                    lng: Number(editLng) || shop.lng,
                    label: `${editCity || shop.city} (${editPin || shop.pincode})`,
                  }}
                  onChange={(loc) => {
                    setEditCity(loc.city);
                    setEditArea(
                      [loc.area, loc.mandal ? `${loc.mandal} Mandal` : '', loc.district ? `${loc.district} Dist` : '', loc.state]
                        .filter(Boolean)
                        .join(', ')
                    );
                    setEditPin(loc.pincode);
                    setEditLat(String(loc.lat));
                    setEditLng(String(loc.lng));
                  }}
                />
                <div className="grid sm:grid-cols-3 gap-2">
                  <input value={editAddress} onChange={(e) => setEditAddress(e.target.value)} placeholder="Street Address" className="px-3 py-2 rounded-xl border border-slate-200" />
                  <input value={editCity} onChange={(e) => setEditCity(e.target.value)} placeholder="Village / Town / City" className="px-3 py-2 rounded-xl border border-slate-200" />
                  <input value={editPin} onChange={(e) => setEditPin(e.target.value)} placeholder="PIN Code" className="px-3 py-2 rounded-xl border border-slate-200 font-mono" />
                </div>
                <input value={editArea} onChange={(e) => setEditArea(e.target.value)} placeholder="Area • Mandal • District • State" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Shop GPS Coordinates (Google Maps / Mappls)</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!navigator.geolocation) return;
                      navigator.geolocation.getCurrentPosition((pos) => {
                        setEditLat(pos.coords.latitude.toFixed(6));
                        setEditLng(pos.coords.longitude.toFixed(6));
                        toast('GPS captured! Click Save below to update.', 'success');
                      });
                    }}
                    className="text-blue-600 font-bold hover:underline cursor-pointer"
                  >
                    📍 Use Current GPS
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input value={editLat} onChange={(e) => setEditLat(e.target.value)} placeholder="Latitude" className="px-3 py-2 rounded-xl border border-slate-200 font-mono" />
                  <input value={editLng} onChange={(e) => setEditLng(e.target.value)} placeholder="Longitude" className="px-3 py-2 rounded-xl border border-slate-200 font-mono" />
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch(`/api/shops/${shop.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      serviceTypes: editServices,
                      cateringDietType: editDiet,
                      address: editAddress || shop.address,
                      area: editArea || shop.area,
                      city: editCity || shop.city,
                      pincode: editPin || shop.pincode,
                      bankAccountName: editBankAccName,
                      bankName: editBankName,
                      bankAccountNumber: editBankAccNum,
                      bankIfsc: editBankIfsc,
                      upiId: editUpi,
                      lat: Number(editLat) || shop.lat,
                      lng: Number(editLng) || shop.lng,
                    }),
                  });
                  if (res.ok) {
                    toast('Services & bank payout details saved!', 'success');
                    void loadDashboard(true);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold cursor-pointer"
              >
                Save Services &amp; Bank Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Return Inspection Modal */}
      {inspectOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={submitReturnInspection} className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-lg">Return Inspection: {inspectOrder.orderNumber}</h3>
              <button type="button" onClick={() => setInspectOrder(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="text-xs bg-blue-50 p-3 rounded-xl text-blue-900">
              Security Deposit Held: <strong>{formatINR(inspectOrder.securityDeposit)}</strong>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Damage Deduction (₹)</label>
              <input
                type="number"
                min={0}
                max={inspectOrder.securityDeposit}
                value={damageDeduct}
                onChange={(e) => setDamageDeduct(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Inspection Notes</label>
              <textarea rows={2} value={returnNotes} onChange={(e) => setReturnNotes(e.target.value)} className="w-full px-3 py-2 rounded-xl border text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Upload Return Condition Photos</label>
              <ImageUploader images={returnImgs} onChange={setReturnImgs} label="Add Photos" />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-amber-800 cursor-pointer">
              <input type="checkbox" checked={raiseDispute} onChange={(e) => setRaiseDispute(e.target.checked)} />
              Flag damage dispute for Admin verification
            </label>
            <button type="submit" className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm cursor-pointer">
              Settle Deposit ({formatINR(Math.max(0, inspectOrder.securityDeposit - Number(damageDeduct || 0)))} Refund)
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
