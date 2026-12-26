'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Calendar as CalIcon,
  CheckCircle2,
  Heart,
  MessageSquare,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { ProductCard } from '@/components/ProductCard';
import { calculateRentalBreakdown, calculateStudioPackagePrice, getCateringRateForGuests, STUDIO_DURATION_MULTIPLIERS } from '@/services/pricing';
import { Product, Shop } from '@/types';
import { addDays, daysBetween, formatINR } from '@/utils/format';

interface CalendarDay {
  date: string;
  availableQuantity: number;
  bookedQuantity: number;
  status: 'available' | 'partial' | 'unavailable';
}

export default function ProductDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { location, user, refreshCart, wishlistIds, toggleWishlist, toast } = useApp();

  const today = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(addDays(today, 3));
  const [endDate, setEndDate] = useState(addDays(today, 4));
  const [eventDate, setEventDate] = useState(addDays(today, 3));
  const [deliveryTime, setDeliveryTime] = useState('08:00 AM');
  const [pickupTime, setPickupTime] = useState('10:00 AM');

  const [product, setProduct] = useState<Product | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [availability, setAvailability] = useState<{
    availableQuantity: number;
    bookedMaxQuantity: number;
    operableQuantity: number;
    isBookable: boolean;
    reason?: string;
  } | null>(null);
  const [calendar, setCalendar] = useState<CalendarDay[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Array<{ id: string; userName: string; overallRating: number; comment: string; verifiedRental: boolean }>>([]);
  const [activeImg, setActiveImg] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Customization
  const [quantity, setQuantity] = useState(1);
  const [specLength, setSpecLength] = useState('');
  const [specWidth, setSpecWidth] = useState('');
  const [specHeight, setSpecHeight] = useState('');
  const [specColor, setSpecColor] = useState('');
  const [specNotes, setSpecNotes] = useState('');
  const [includeSetup, setIncludeSetup] = useState(false);
  const [selectedDishes, setSelectedDishes] = useState<string[]>([]);
  const [mealSession, setMealSession] = useState('Lunch');
  const [hallSlot, setHallSlot] = useState('Full Day (24h)');
  const [studioDuration, setStudioDuration] = useState('Standard (8 hrs)');
  const [studioFunctionType, setStudioFunctionType] = useState('Wedding');
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);

  const loadProduct = useCallback(async () => {
    const dt = new Date(startDate || today);
    const res = await fetch(
      `/api/products/${params.id}?startDate=${startDate}&endDate=${endDate}&year=${dt.getFullYear()}&month=${dt.getMonth() + 1}&lat=${location.lat}&lng=${location.lng}`
    );
    if (!res.ok) {
      setLoading(false);
      return;
    }
    const d = await res.json();
    setProduct(d.product);
    setShop(d.shop);
    setAvailability(d.availability);
    setCalendar(d.calendar || []);
    setRelated(d.related || []);
    setReviews(d.reviews || []);
    if (d.product) {
      setQuantity((q) => (q === 1 ? d.product.minQuantity : q));
      setSpecColor((c) => c || d.product.color);
      if (d.product.listingType === 'catering' && Array.isArray(d.product.cateringMenuItems)) {
        setSelectedDishes((prev) =>
          prev.length > 0 ? prev : d.product.cateringMenuItems.map((m: { name: string }) => m.name)
        );
      }
    }
    setLoading(false);
  }, [params.id, startDate, endDate, location.lat, location.lng, today]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  if (loading) {
    return <div className="max-w-7xl mx-auto p-8 text-sm text-slate-500">Loading product details...</div>;
  }
  if (!product || !shop) {
    return <div className="max-w-7xl mx-auto p-12 text-center font-bold">Product not found.</div>;
  }

  const isHall = product.listingType === 'hall';
  const isCatering = product.listingType === 'catering';
  const isStudio = product.listingType === 'studio';
  const rentalDays = daysBetween(startDate, endDate);
  const availQty = availability?.availableQuantity ?? product.availableQuantity;
  const overbooked = quantity > availQty;
  const belowMin = quantity < product.minQuantity;

  let effectiveUnitPrice = product.rentalPrice;
  if (isCatering) {
    effectiveUnitPrice = getCateringRateForGuests(product.cateringTiers, quantity, product.rentalPrice);
    for (const dish of product.cateringMenuItems || []) {
      if (dish.extraPerPlate && selectedDishes.includes(dish.name)) {
        effectiveUnitPrice += dish.extraPerPlate;
      }
    }
  } else if (isStudio) {
    effectiveUnitPrice = calculateStudioPackagePrice(
      product.rentalPrice,
      studioDuration,
      product.studioAddons,
      selectedAddons
    );
  }

  const breakdown = calculateRentalBreakdown({
    rentalPrice: effectiveUnitPrice,
    pricingUnit: product.pricingUnit,
    quantity,
    rentalDays,
    deliveryCharge: isHall || isStudio ? 0 : product.deliveryCharge || shop.deliveryBaseCharge,
    setupCharge: includeSetup ? product.setupCharge : 0,
    securityDepositPerUnit:
      isCatering || isStudio ? product.securityDeposit / Math.max(1, quantity) : product.securityDeposit,
  });

  const handleAddToCart = async (goCheckout = false) => {
    if (!user) {
      toast('Please sign in first to book items.', 'info');
      router.push('/auth');
      return;
    }
    if (belowMin) {
      toast(`Minimum rental quantity is ${product.minQuantity}.`, 'error');
      return;
    }
    if (overbooked) {
      toast(`Only ${availQty} units are available for these dates.`, 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          quantity,
          eventDate,
          startDate,
          endDate,
          deliveryTime,
          pickupTime,
          specs: {
            length: specLength,
            width: specWidth,
            height: specHeight,
            size: product.size,
            capacity: product.capacity,
            color: specColor,
            notes: specNotes,
            includeSetup,
            ...(isCatering ? { selectedDishes, mealSession } : {}),
            ...(isHall ? { hallSlot } : {}),
            ...(isStudio ? { studioDuration, studioFunctionType, selectedAddons } : {}),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Could not add to cart', 'error');
        return;
      }
      await refreshCart();
      toast(
        goCheckout
          ? 'Proceeding directly to Checkout!'
          : 'Added to Cart with date-locked inventory!',
        'success'
      );
      if (goCheckout) router.push('/checkout');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8">
      {/* Breadcrumb */}
      <div className="text-xs text-slate-500 flex items-center gap-2">
        <Link href="/" className="hover:text-blue-600">Home</Link> /
        <Link href={`/shops/${shop.id}`} className="hover:text-blue-600">{shop.name}</Link> /
        <span className="text-slate-900 font-semibold truncate">{product.name}</span>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Image Gallery + Availability Calendar */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 mb-3 relative">
              <img
                src={product.images[activeImg] || product.images[0]}
                alt={product.name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className={`absolute top-3 right-3 p-2.5 rounded-full shadow cursor-pointer ${
                  wishlistIds.includes(product.id)
                    ? 'bg-rose-500 text-white'
                    : 'bg-white text-slate-700'
                }`}
              >
                <Heart className={`w-4 h-4 ${wishlistIds.includes(product.id) ? 'fill-current' : ''}`} />
              </button>
            </div>
            <div className="flex gap-2 overflow-x-auto">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImg(i)}
                  className={`w-20 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                    activeImg === i ? 'border-blue-600' : 'border-slate-200'
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Availability Calendar */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <CalIcon className="w-4 h-4 text-blue-600" /> Monthly Stock Calendar
              </h3>
              <div className="flex items-center gap-2 text-[10px] font-semibold">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-emerald-500" /> Full</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-amber-400" /> Partial</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-rose-500" /> Booked</span>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px]">
              {calendar.map((day) => {
                const dayNum = day.date.slice(-2);
                const selected = day.date >= startDate && day.date <= endDate;
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => {
                      setStartDate(day.date);
                      setEventDate(day.date);
                      if (endDate < day.date) setEndDate(day.date);
                    }}
                    title={`${day.date}: ${day.availableQuantity} available (${day.bookedQuantity} booked)`}
                    className={`p-1.5 rounded-lg border text-center transition cursor-pointer ${
                      selected ? 'ring-2 ring-blue-600 font-bold' : ''
                    } ${
                      day.status === 'unavailable'
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : day.status === 'partial'
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    <div>{dayNum}</div>
                    <div className="text-[9px] opacity-80">{day.availableQuantity}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Product Info, Customization, Dates & Price Breakdown */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1 rounded-full">
                {product.categoryIcon} {product.categoryName}
              </span>
              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 bg-emerald-600 text-white font-bold px-2 py-0.5 rounded">
                  {product.rating.toFixed(1)} ★
                </span>
                <span className="text-slate-500">{product.reviewCount} ratings • {product.bookingCount} rentals</span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{product.name}</h1>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pb-3 border-b border-slate-100">
              <Link href={`/shops/${shop.id}`} className="font-bold text-slate-900 hover:text-blue-600 flex items-center gap-1">
                {shop.verified && <ShieldCheck className="w-4 h-4 text-blue-600" />}
                {shop.name}
              </Link>
              <span>• {shop.distanceKm} km away ({shop.area})</span>
              <Link href={`/messages?shopId=${shop.id}`} className="text-blue-600 font-semibold hover:underline flex items-center gap-1">
                <MessageSquare className="w-3.5 h-3.5" /> Ask Shop
              </Link>
            </div>

            {/* Pricing Banner */}
            <div className="grid sm:grid-cols-3 gap-3 bg-slate-50 rounded-2xl p-4 border border-slate-100">
              <div>
                <div className="text-xs text-slate-500">
                  {isCatering ? 'Rate for Selected Members' : isHall ? 'Hall Booking Rate' : isStudio ? 'Studio Coverage Package' : 'Rental Rate'}
                </div>
                <div className="text-2xl font-black text-slate-900">
                  {formatINR(effectiveUnitPrice)}
                  <span className="text-xs font-medium text-slate-500">
                    {isCatering ? '/member' : `/${product.pricingUnit}`}
                  </span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Refundable Deposit</div>
                <div className="text-lg font-bold text-violet-700">
                  {formatINR(product.securityDeposit)}
                  <span className="text-xs font-normal text-slate-500">{isCatering || isHall || isStudio ? '/booking' : '/unit'}</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">
                  {isCatering ? 'Diet & Min Guests' : isHall ? 'Capacity & Rooms' : isStudio ? 'Crew & Base Hours' : 'Delivery & Min Qty'}
                </div>
                <div className="text-sm font-bold text-slate-800">
                  {isCatering
                    ? `${product.cateringDiet === 'veg' ? '🥬 Pure Veg' : product.cateringDiet === 'non_veg' ? '🍗 Non-Veg' : '🍛 Veg & Non-Veg'} • Min ${product.minQuantity}`
                    : isHall
                    ? `${product.hallCapacity} Seats • ${product.hallRooms || 0} Rooms`
                    : isStudio
                    ? `${product.studioHours || '8 Hours'} • ${product.size}`
                    : `${formatINR(product.deliveryCharge || shop.deliveryBaseCharge)} • Min ${product.minQuantity}`}
                </div>
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>

            {/* Hall Amenities OR Catering Member Tiers */}
            {isHall && (product.hallAmenities || []).length > 0 && (
              <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4 space-y-2">
                <div className="text-xs font-bold text-indigo-900">🏛️ Function Hall Specifications &amp; Amenities</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-white p-2 rounded-xl border border-indigo-100">Seating: <strong>{product.hallCapacity}</strong></div>
                  <div className="bg-white p-2 rounded-xl border border-indigo-100">Dining: <strong>{product.hallDiningCapacity}</strong></div>
                  <div className="bg-white p-2 rounded-xl border border-indigo-100">Climate: <strong>{product.hallAc ? 'Central AC' : 'Non-AC'}</strong></div>
                  <div className="bg-white p-2 rounded-xl border border-indigo-100">Parking: <strong>{product.hallParking ? 'Available' : 'Street'}</strong></div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(product.hallAmenities || []).map((am) => (
                    <span key={am} className="text-[11px] font-semibold bg-white text-indigo-700 px-2.5 py-1 rounded-full border border-indigo-200">
                      ✓ {am}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {isCatering && (product.cateringTiers || []).length > 0 && (
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-2">
                <div className="text-xs font-bold text-emerald-900">🍛 Preparing Rate by Attending Members</div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  {(product.cateringTiers || []).map((tier) => {
                    const active = getCateringRateForGuests(product.cateringTiers, quantity, product.rentalPrice) === tier.pricePerMember;
                    return (
                      <button
                        key={tier.minGuests}
                        type="button"
                        onClick={() => setQuantity(tier.minGuests)}
                        className={`p-2 rounded-xl border text-center cursor-pointer transition ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600 font-bold shadow-sm'
                            : 'bg-white text-slate-800 border-emerald-200 hover:border-emerald-400'
                        }`}
                      >
                        <div>{tier.minGuests}+ Members</div>
                        <div className="text-sm font-extrabold">{formatINR(tier.pricePerMember)}/plate</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {isStudio && (
              <div className="bg-purple-50/70 border border-purple-200 rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-bold text-purple-900">📸 Photo Studio Team &amp; Included Deliverables</div>
                <div className="text-xs text-purple-950 font-semibold">{product.studioTeamSize}</div>
                <div className="flex flex-wrap gap-1.5">
                  {(product.studioCoverageTypes || []).map((ct) => (
                    <span key={ct} className="text-[11px] font-semibold bg-white text-purple-700 px-2.5 py-0.5 rounded-full border border-purple-200">
                      {ct}
                    </span>
                  ))}
                </div>
                {(product.studioDeliverables || []).length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-1.5 pt-1 text-xs text-slate-700">
                    {(product.studioDeliverables || []).map((del) => (
                      <div key={del} className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{del}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Specs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="bg-slate-50 p-2.5 rounded-xl">
                <div className="text-slate-400">Dimensions</div>
                <div className="font-bold text-slate-800">{product.dimensions}</div>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl">
                <div className="text-slate-400">Capacity</div>
                <div className="font-bold text-slate-800">{product.capacity}</div>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl">
                <div className="text-slate-400">Material</div>
                <div className="font-bold text-slate-800">{product.material}</div>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl">
                <div className="text-slate-400">Default Color</div>
                <div className="font-bold text-slate-800">{product.color}</div>
              </div>
            </div>

            {/* Step 1: Select Dates & Time */}
            <div className="border-t border-slate-100 pt-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">1. Select Event, Delivery &amp; Pickup Dates</h3>
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Event Date</label>
                  <input
                    type="date"
                    value={eventDate}
                    min={today}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Delivery Date</label>
                  <input
                    type="date"
                    value={startDate}
                    min={today}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (endDate < e.target.value) setEndDate(e.target.value);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Pickup / Return Date</label>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Preferred Delivery Time</label>
                  <select
                    value={deliveryTime}
                    onChange={(e) => setDeliveryTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {['06:00 AM', '08:00 AM', '09:00 AM', '11:00 AM', '02:00 PM', '04:00 PM', '06:00 PM'].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Preferred Pickup Time</label>
                  <select
                    value={pickupTime}
                    onChange={(e) => setPickupTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {['08:00 AM', '10:00 AM', '12:00 PM', '03:00 PM', '06:00 PM', '09:00 PM'].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Live Availability Engine Banner */}
              <div
                className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 ${
                  overbooked || availQty === 0
                    ? 'bg-rose-50 text-rose-800 border border-rose-200'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  {overbooked || availQty === 0 ? (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {overbooked
                      ? `Only ${availQty} units are available for these dates (${availability?.bookedMaxQuantity || 0} already reserved).`
                      : availQty === 0
                      ? availability?.reason || 'Unavailable for selected dates.'
                      : `${availQty} units available for ${startDate} to ${endDate} (${rentalDays} day${rentalDays > 1 ? 's' : ''})`}
                  </span>
                </div>
                <span className="text-[11px] opacity-80">Total stock: {availability?.operableQuantity}</span>
              </div>
            </div>

            {/* Step 2: Quantity / Attending Members / Menu Selection */}
            <div className="border-t border-slate-100 pt-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">
                {isCatering
                  ? '2. Select Attending Members & Menu Dishes'
                  : isHall
                  ? '2. Select Hall Slot & Event Requirements'
                  : isStudio
                  ? '2. Customize Function Type, Duration & Add-ons'
                  : '2. Quantity & Measurements'}
              </h3>

              {isCatering ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {[100, 200, 300, 500, 1000].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setQuantity(m)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                          quantity === m ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {m} Members
                      </button>
                    ))}
                    <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden bg-white ml-auto">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(product.minQuantity, q - 25))}
                        className="p-2 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={product.minQuantity}
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value || '100', 10)))}
                        className="w-20 text-center font-bold text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => q + 25)}
                        className="p-2 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Meal Session</label>
                      <select
                        value={mealSession}
                        onChange={(e) => setMealSession(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        <option>Breakfast</option>
                        <option>Lunch</option>
                        <option>Dinner</option>
                        <option>Lunch &amp; Dinner</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Serving Notes</label>
                      <input
                        type="text"
                        placeholder="e.g., Jain counter, banana leaf service..."
                        value={specNotes}
                        onChange={(e) => setSpecNotes(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                  </div>

                  {(product.cateringMenuItems || []).length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-slate-700">
                        Select Menu Items ({selectedDishes.length} selected)
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {(product.cateringMenuItems || []).map((dish) => {
                          const checked = selectedDishes.includes(dish.name);
                          return (
                            <label
                              key={dish.name}
                              className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer ${
                                checked ? 'bg-blue-50/70 border-blue-300' : 'bg-white border-slate-200'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedDishes((prev) =>
                                      checked ? prev.filter((x) => x !== dish.name) : [...prev, dish.name]
                                    )
                                  }
                                />
                                <div className="truncate">
                                  <div className="font-bold text-slate-900 truncate">
                                    {dish.diet === 'veg' ? '🥬' : '🍗'} {dish.name}
                                  </div>
                                  <div className="text-[10px] text-slate-500">{dish.course}</div>
                                </div>
                              </div>
                              {dish.extraPerPlate ? (
                                <span className="text-[10px] font-bold text-amber-700 shrink-0">+{formatINR(dish.extraPerPlate)}/pl</span>
                              ) : (
                                <span className="text-[10px] text-emerald-700 font-semibold shrink-0">Included</span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : isHall ? (
                <div className="space-y-3 text-xs">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Booking Slot</label>
                      <select
                        value={hallSlot}
                        onChange={(e) => setHallSlot(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        <option>Full Day (24h)</option>
                        <option>Morning Muhurtham (6 AM - 3 PM)</option>
                        <option>Evening Reception (4 PM - 11:30 PM)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Expected Guests</label>
                      <input
                        type="text"
                        placeholder={`Up to ${product.hallCapacity || 500} guests`}
                        value={specColor}
                        onChange={(e) => setSpecColor(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    placeholder="Special hall requests (e.g., extra guest rooms, Nadaswaram, valet arrangement)..."
                    value={specNotes}
                    onChange={(e) => setSpecNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              ) : isStudio ? (
                <div className="space-y-3 text-xs">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Function Type</label>
                      <select
                        value={studioFunctionType}
                        onChange={(e) => setStudioFunctionType(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        {['Wedding', 'Engagement / Reception', 'Birthday Party', 'Housewarming', 'Naming Ceremony', 'Corporate Conference', 'College Fest', 'Other Function'].map((ft) => (
                          <option key={ft}>{ft}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Coverage Duration</label>
                      <select
                        value={studioDuration}
                        onChange={(e) => setStudioDuration(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        {Object.keys(STUDIO_DURATION_MULTIPLIERS).map((dur) => (
                          <option key={dur} value={dur}>
                            {dur} ({Math.round(STUDIO_DURATION_MULTIPLIERS[dur] * 100)}% base)
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {(product.studioAddons || []).length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-bold text-slate-700">Optional Studio Upgrades &amp; Add-ons</div>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {(product.studioAddons || []).map((addon) => {
                          const checked = selectedAddons.includes(addon.name);
                          return (
                            <label
                              key={addon.name}
                              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer ${
                                checked ? 'bg-purple-50 border-purple-400 font-bold' : 'bg-white border-slate-200'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedAddons((prev) =>
                                      checked ? prev.filter((x) => x !== addon.name) : [...prev, addon.name]
                                    )
                                  }
                                />
                                <span className="truncate">{addon.name}</span>
                              </div>
                              <span className="text-purple-700 font-extrabold shrink-0">+{formatINR(addon.price)}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <input
                    type="text"
                    placeholder="Venue name, Muhurtham / start time & shot preferences (e.g., bride entry at 7 PM)..."
                    value={specNotes}
                    onChange={(e) => setSpecNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden bg-white">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(product.minQuantity, q - (product.minQuantity >= 10 ? 10 : 1)))}
                        className="p-2.5 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value || '1', 10)))}
                        className="w-20 text-center font-bold text-sm focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => q + (product.minQuantity >= 10 ? 10 : 1))}
                        className="p-2.5 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <span className="text-xs text-slate-500">
                      Min order: {product.minQuantity} • Max for dates: {availQty}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <input
                      type="text"
                      placeholder="Custom Length (ft)"
                      value={specLength}
                      onChange={(e) => setSpecLength(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200"
                    />
                    <input
                      type="text"
                      placeholder="Custom Width (ft)"
                      value={specWidth}
                      onChange={(e) => setSpecWidth(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200"
                    />
                    <input
                      type="text"
                      placeholder="Height / Clearance"
                      value={specHeight}
                      onChange={(e) => setSpecHeight(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200"
                    />
                    <input
                      type="text"
                      placeholder="Color Preference"
                      value={specColor}
                      onChange={(e) => setSpecColor(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Additional event requirements (e.g., arrange in 10 rows, ground floor setup)..."
                    value={specNotes}
                    onChange={(e) => setSpecNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />

                  {product.setupAvailable && (
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeSetup}
                        onChange={(e) => setIncludeSetup(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      Include On-Site Installation &amp; Setup ({product.setupCharge > 0 ? formatINR(product.setupCharge) : 'Free'})
                    </label>
                  )}
                </>
              )}
            </div>

            {/* Dynamic Total Breakdown */}
            <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 space-y-2 text-xs">
              <div className="font-bold text-sm text-slate-900 mb-1">
                {isCatering ? 'Dynamic Catering Estimate' : isHall ? 'Function Hall Booking Estimate' : isStudio ? 'Photo Studio Coverage Estimate' : 'Dynamic Rental Estimate'}
              </div>
              <div className="flex justify-between text-slate-700">
                <span>
                  {isCatering
                    ? `Catering (${formatINR(effectiveUnitPrice)}/member × ${quantity} members)`
                    : isStudio
                    ? `Studio Coverage (${studioDuration}${selectedAddons.length > 0 ? ` + ${selectedAddons.length} add-on(s)` : ''})`
                    : `${isHall ? 'Venue Fee' : 'Rental'} (${formatINR(effectiveUnitPrice)} × ${quantity} ${product.pricingUnit === 'day' ? `× ${rentalDays} day(s)` : 'per event'})`}
                </span>
                <span className="font-semibold">{formatINR(breakdown.rentalCharges)}</span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>{isHall || isStudio ? 'Crew Travel / Logistics' : 'Estimated Delivery Charge'}</span>
                <span className="font-semibold">{formatINR(breakdown.deliveryCharges)}</span>
              </div>
              {breakdown.setupCharges > 0 && (
                <div className="flex justify-between text-slate-700">
                  <span>On-site Setup Charge</span>
                  <span className="font-semibold">{formatINR(breakdown.setupCharges)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-700">
                <span>Platform Service &amp; GST (5%)</span>
                <span className="font-semibold">{formatINR(breakdown.serviceCharges + breakdown.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-violet-700 font-semibold">
                <span>Refundable Security Deposit</span>
                <span>{formatINR(breakdown.securityDeposit)}</span>
              </div>
              <div className="border-t border-blue-200 pt-2 flex justify-between text-base font-extrabold text-slate-900">
                <span>Total Booking Value</span>
                <span>{formatINR(breakdown.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>Advance to Book Now</span>
                <span>{formatINR(breakdown.advanceRequired)} (Remaining {formatINR(breakdown.remainingAmount)} on event/delivery)</span>
              </div>
            </div>

            {shop.temporaryClosed && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{shop.name} is currently marked Unavailable and has temporarily paused incoming orders.</span>
              </div>
            )}

            {/* CTA Buttons */}
            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={submitting || overbooked || availQty === 0 || belowMin || Boolean(shop.temporaryClosed)}
                onClick={() => handleAddToCart(false)}
                className="py-3.5 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50"
              >
                <ShoppingCart className="w-4 h-4" /> Add to Cart
              </button>
              <button
                type="button"
                disabled={submitting || overbooked || availQty === 0 || belowMin || Boolean(shop.temporaryClosed)}
                onClick={() => handleAddToCart(true)}
                className="py-3.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow transition cursor-pointer disabled:opacity-50"
              >
                <Zap className="w-4 h-4" />{' '}
                {isHall ? 'Book Hall & Pay Advance' : isCatering ? 'Book Catering & Pay Advance' : isStudio ? 'Book Coverage & Pay Advance' : 'Rent Now & Pay Advance'}
              </button>
            </div>

            {/* Conditions & Policies */}
            <div className="grid sm:grid-cols-2 gap-3 pt-2 text-xs text-slate-600">
              <div className="bg-slate-50 rounded-xl p-3">
                <div className="font-bold text-slate-800 mb-1 flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-blue-600" /> Delivery &amp; Return Info
                </div>
                {product.rentalConditions}
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <div className="font-bold text-slate-800 mb-1">Cancellation Policy</div>
                {product.cancellationRules}
              </div>
            </div>
          </div>

          {/* Reviews */}
          {reviews.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
              <h3 className="font-bold text-base text-slate-900">Customer Reviews</h3>
              {reviews.map((r) => (
                <div key={r.id} className="border-t border-slate-100 pt-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{r.userName} {r.verifiedRental && <span className="text-emerald-600">• Verified Rental</span>}</span>
                    <span className="font-bold text-amber-600 flex items-center gap-1">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {r.overallRating}
                    </span>
                  </div>
                  <p className="text-slate-700 text-sm">{r.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Related Rentals */}
      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-slate-900">Similar Rentals Nearby</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
