'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  Truck,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { LocationSearchBar } from '@/components/LocationSearchBar';
import { ProductCard } from '@/components/ProductCard';
import { ShopCard } from '@/components/ShopCard';
import { Category, Product, Shop } from '@/types';

interface Banner {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  cta_text: string;
  cta_link: string;
  bg_gradient: string;
}

interface Coupon {
  id: string;
  code: string;
  title: string;
}

export default function HomePage() {
  const { location, toast } = useApp();
  const router = useRouter();
  const [heroQuery, setHeroQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [nearbyShops, setNearbyShops] = useState<Shop[]>([]);
  const [bestRatedShops, setBestRatedShops] = useState<Shop[]>([]);
  const [featuredHalls, setFeaturedHalls] = useState<Product[]>([]);
  const [featuredCatering, setFeaturedCatering] = useState<Product[]>([]);
  const [featuredStudios, setFeaturedStudios] = useState<Product[]>([]);
  const [topRatedStudios, setTopRatedStudios] = useState<Shop[]>([]);
  const [trendingRentals, setTrendingRentals] = useState<Product[]>([]);
  const [recentlyAdded, setRecentlyAdded] = useState<Product[]>([]);
  const [activeBanner, setActiveBanner] = useState(0);

  // Dynamic Hero Search state
  const [searchActive, setSearchActive] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [liveResults, setLiveResults] = useState<Product[]>([]);
  const [liveSearching, setLiveSearching] = useState(false);

  const PLACEHOLDER_EXAMPLES = [
    'What do you need for your event? (e.g., 300 chairs, wedding tent)',
    'Try "German wedding tent" or "40x60 pandal"...',
    'Try "JBL sound system" or "stage & lighting"...',
    'Try "buffet chafing dishes" or "dinner plates"...',
    'Try "silent 62kVA generator" or "mist coolers"...',
  ];

  const QUICK_CHIPS = [
    { label: '🪑 Chairs', q: 'chair' },
    { label: '🏕️ Wedding Tent', q: 'tent' },
    { label: '🔊 Sound System', q: 'sound' },
    { label: '🍽️ Utensils', q: 'chafing' },
    { label: '💡 LED Lights', q: 'light' },
    { label: '⚡ Generator', q: 'generator' },
  ];

  useEffect(() => {
    const t = setInterval(() => {
      setPlaceholderIdx((i) => (i + 1) % PLACEHOLDER_EXAMPLES.length);
    }, 2600);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const q = heroQuery.trim();
    if (!q) {
      setLiveResults(trendingRentals.slice(0, 4));
      return;
    }
    const timer = setTimeout(() => {
      setLiveSearching(true);
      fetch(`/api/products?q=${encodeURIComponent(q)}&lat=${location.lat}&lng=${location.lng}`)
        .then((r) => r.json())
        .then((d) => setLiveResults((d.products || []).slice(0, 5)))
        .finally(() => setLiveSearching(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [heroQuery, trendingRentals, location.lat, location.lng]);

  useEffect(() => {
    let cancelled = false;
    const fetchMarketplace = (showSkeleton: boolean) => {
      if (showSkeleton) setLoading(true);
      fetch(`/api/marketplace?lat=${location.lat}&lng=${location.lng}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((data) => {
          if (cancelled) return;
          setCategories(data.categories || []);
          setBanners(data.banners || []);
          setCoupons(data.coupons || []);
          setNearbyShops(data.nearbyShops || []);
          setBestRatedShops(data.bestRatedShops || []);
          setFeaturedHalls(data.featuredHalls || []);
          setFeaturedCatering(data.featuredCatering || []);
          setFeaturedStudios(data.featuredStudios || []);
          setTopRatedStudios(data.topRatedStudios || []);
          setTrendingRentals(data.trendingRentals || []);
          setRecentlyAdded(data.recentlyAdded || []);
        })
        .finally(() => !cancelled && setLoading(false));
    };

    fetchMarketplace(true);
    const onLiveRefresh = () => fetchMarketplace(false);
    window.addEventListener('kn-live-refresh', onLiveRefresh);
    return () => {
      cancelled = true;
      window.removeEventListener('kn-live-refresh', onLiveRefresh);
    };
  }, [location.lat, location.lng]);

  useEffect(() => {
    if (banners.length <= 1) return;
    const t = setInterval(() => {
      setActiveBanner((i) => (i + 1) % banners.length);
    }, 5500);
    return () => clearInterval(t);
  }, [banners.length]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/explore?q=${encodeURIComponent(heroQuery.trim())}`);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-blue-700 via-indigo-700 to-violet-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur px-3 py-1 rounded-full text-xs font-semibold">
              <MapPin className="w-3.5 h-3.5 text-amber-300" />
              <span>
                Discovering verified event rental shops near {location.city}
                {location.district ? `, ${location.district} Dist` : ''}
                {location.state ? `, ${location.state}` : ''} ({location.pincode})
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Everything You Need for Your Event —{' '}
              <span className="text-amber-300">Rent It Nearby</span>
            </h1>

            <p className="text-blue-100 text-sm sm:text-base max-w-2xl">
              Compare nearby shamiana, tent, chair, catering utensil, sound, lighting &amp; stage
              vendors. Check live date availability, customize dimensions, pay 40% advance &amp; track
              delivery to return.
            </p>

            {/* Search Bar 1: Search by Any Indian PIN Code, Village, Mandal, District or State */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
                1. Find Shops by Any Indian PIN Code, Village, Mandal, District or State (or Near Me)
              </div>
              <LocationSearchBar variant="hero" navigateToShops={false} />
            </div>

            {/* Search Bar 2: Dynamic Hero Item Search */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
                2. Search Rental Items in {location.city}
              </div>
            </div>

            {/* Dynamic Hero Search (expands on hover, focus, or typing) */}
            <div
              className="relative max-w-2xl"
              onMouseEnter={() => setSearchActive(true)}
              onMouseLeave={() => {
                if (!heroQuery.trim() && document.activeElement?.id !== 'hero-search-input') {
                  setSearchActive(false);
                }
              }}
            >
              <form
                onSubmit={handleHeroSearch}
                className={`bg-white rounded-2xl p-1.5 shadow-xl flex flex-col sm:flex-row gap-2 transition-all duration-300 border-2 ${
                  searchActive
                    ? 'border-amber-300 ring-4 ring-amber-300/35 -translate-y-0.5 shadow-2xl'
                    : 'border-transparent hover:border-amber-200'
                }`}
              >
                <div className="flex-1 flex items-center gap-2.5 px-3">
                  <Search
                    className={`w-5 h-5 shrink-0 transition-all duration-300 ${
                      searchActive ? 'text-blue-600 scale-110' : 'text-slate-400'
                    }`}
                  />
                  <input
                    id="hero-search-input"
                    type="text"
                    value={heroQuery}
                    onFocus={() => setSearchActive(true)}
                    onBlur={() => setTimeout(() => setSearchActive(false), 180)}
                    onChange={(e) => setHeroQuery(e.target.value)}
                    placeholder={PLACEHOLDER_EXAMPLES[placeholderIdx]}
                    className="w-full py-2.5 text-slate-900 text-sm focus:outline-none bg-transparent"
                  />
                  {heroQuery && (
                    <button
                      type="button"
                      onClick={() => setHeroQuery('')}
                      className="text-xs font-bold text-slate-400 hover:text-slate-700 px-1.5 cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm px-6 py-3 rounded-xl transition-all duration-200 cursor-pointer shrink-0 shadow-sm hover:shadow-md active:scale-95"
                >
                  Find Rental Items
                </button>
              </form>

              {/* Dynamic Hover / Live Suggestions Dropdown */}
              {searchActive && (
                <div className="absolute left-0 right-0 top-full mt-2 bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 z-40 p-4 space-y-3 animate-in fade-in duration-150">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-400 uppercase mr-1">Popular:</span>
                    {QUICK_CHIPS.map((chip) => (
                      <button
                        key={chip.q}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setHeroQuery(chip.q);
                          router.push(`/explore?q=${encodeURIComponent(chip.q)}`);
                        }}
                        className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-700 border border-blue-100 transition cursor-pointer"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  <div className="border-t border-slate-100 pt-2.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase mb-2">
                      <span>{heroQuery.trim() ? `Live Matches for "${heroQuery}"` : 'Trending Rentals Near You'}</span>
                      {liveSearching && <span className="text-blue-600">Searching...</span>}
                    </div>
                    {liveResults.length === 0 ? (
                      <div className="text-xs text-slate-500 py-2">
                        No direct match — press Enter to browse all shops for &ldquo;{heroQuery}&rdquo;.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {liveResults.map((p) => (
                          <Link
                            key={p.id}
                            href={`/products/${p.id}`}
                            onMouseDown={(e) => e.preventDefault()}
                            className="py-2 flex items-center gap-3 hover:bg-slate-50 rounded-xl px-2 transition"
                          >
                            <img src={p.images[0]} alt={p.name} className="w-10 h-10 rounded-lg object-cover border shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-900 truncate">{p.name}</div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {p.shopName} {p.distanceKm !== undefined ? `• ${p.distanceKm} km` : ''} • {p.availableQuantity} avail
                              </div>
                            </div>
                            <div className="text-xs font-extrabold text-blue-700 shrink-0">
                              ₹{p.rentalPrice}/{p.pricingUnit}
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/build-event"
                className="inline-flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm px-5 py-2.5 rounded-xl shadow transition"
              >
                <Sparkles className="w-4 h-4" /> Build My Event Package
              </Link>
              <Link
                href="/explore?view=shops"
                className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm px-4 py-2.5 rounded-xl shadow transition"
              >
                <MapPin className="w-4 h-4" /> GPS Shop Map
              </Link>
              <Link
                href="/calculator"
                className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 text-white font-semibold text-sm px-4 py-2.5 rounded-xl border border-white/25 transition"
              >
                <Calculator className="w-4 h-4" /> Rental Cost Calculator
              </Link>
              <Link
                href="/vendor"
                className="inline-flex items-center gap-2 text-blue-100 hover:text-white text-xs font-semibold px-2 py-2"
              >
                <Store className="w-4 h-4" /> List Your Rental Shop →
              </Link>
            </div>
          </div>

          {/* Right Quick Trust & Promo Card */}
          <div className="lg:col-span-5">
            {banners.length > 0 && (
              <div
                className={`rounded-3xl p-6 bg-gradient-to-br ${banners[activeBanner].bg_gradient} border border-white/20 shadow-2xl space-y-4`}
              >
                <span className="inline-block text-[11px] font-extrabold tracking-wider bg-white/20 px-3 py-1 rounded-full">
                  {banners[activeBanner].badge}
                </span>
                <h2 className="text-2xl font-extrabold leading-snug">
                  {banners[activeBanner].title}
                </h2>
                <p className="text-sm text-white/85">{banners[activeBanner].subtitle}</p>
                <div className="flex items-center justify-between pt-2">
                  <Link
                    href={banners[activeBanner].cta_link}
                    className="inline-flex items-center gap-1.5 bg-white text-slate-900 font-bold text-xs px-4 py-2.5 rounded-xl shadow hover:bg-amber-50 transition"
                  >
                    {banners[activeBanner].cta_text} <ArrowRight className="w-4 h-4" />
                  </Link>
                  <div className="flex gap-1.5">
                    {banners.map((b, i) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setActiveBanner(i)}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          i === activeBanner ? 'w-6 bg-white' : 'w-2 bg-white/40'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5 mt-4 text-xs">
              <div className="bg-white/10 backdrop-blur rounded-xl p-3 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0" />
                <span>Verified Local Shops</span>
              </div>
              <div className="bg-white/10 backdrop-blur rounded-xl p-3 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-amber-300 shrink-0" />
                <span>No Overbooking Lock</span>
              </div>
              <div className="bg-white/10 backdrop-blur rounded-xl p-3 flex items-center gap-2">
                <Truck className="w-5 h-5 text-sky-300 shrink-0" />
                <span>Live Delivery &amp; Return</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Active Promo Coupons Strip */}
      {coupons.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center gap-3 shadow-sm">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1.5 rounded-xl">
              <Tag className="w-3.5 h-3.5" /> Event Offers
            </span>
            <div className="flex flex-wrap gap-2 flex-1">
              {coupons.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(c.code);
                    toast(`Copied promo code ${c.code} — apply at checkout!`, 'success');
                  }}
                  className="text-xs px-3 py-1.5 rounded-xl border border-dashed border-violet-300 bg-violet-50/70 hover:bg-violet-100 text-slate-800 transition cursor-pointer"
                >
                  <strong className="text-violet-700">{c.code}</strong> • {c.title}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Popular Categories Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">Browse by Category</h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Everything from German hangars &amp; chairs to catering vessels &amp; silent generators
            </p>
          </div>
          <Link href="/explore" className="text-xs sm:text-sm font-bold text-blue-600 hover:underline flex items-center gap-1">
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-9 gap-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-9 gap-2.5 sm:gap-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/explore?category=${cat.slug}`}
                className="bg-white rounded-2xl border border-slate-200/80 hover:border-blue-400 hover:shadow-md p-3 flex flex-col items-center text-center transition group"
              >
                <span className="text-2xl sm:text-3xl mb-1.5 group-hover:scale-110 transition-transform">
                  {cat.icon}
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-slate-800 line-clamp-2 leading-tight">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Nearby Rental Shops */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Rental Shops Near You
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Sorted by proximity to {location.label} • Verified inventory &amp; transparent deposits
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/explore?view=shops&sort=nearest"
              className="text-xs font-bold px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
            >
              🗺️ GPS Map (Google / Mappls)
            </Link>
            <Link href="/explore?view=shops&sort=rating" className="text-xs font-bold px-3 py-1.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100">
              ⭐ Top Rated
            </Link>
            <Link href="/explore?view=shops" className="text-xs sm:text-sm font-bold text-blue-600 hover:underline flex items-center gap-1">
              All Shops <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : nearbyShops.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3 shadow-sm">
            <Store className="w-10 h-10 text-blue-600 mx-auto" />
            <h3 className="text-lg font-extrabold text-slate-900">
              No Registered Rental Shops in {location.city} Yet
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto">
              Be the first verified rental shop, function hall, catering service, or photo studio in {location.city} on Karya Nirvahak.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <Link
                href="/vendor"
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow"
              >
                Register Your Business Now →
              </Link>
              <Link
                href="/explore?view=shops"
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-bold"
              >
                Browse All Cities
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {nearbyShops.slice(0, 8).map((shop) => (
              <ShopCard key={shop.id} shop={shop} />
            ))}
          </div>
        )}
      </section>

      {/* Book Function Halls & Venues */}
      {featuredHalls.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                🏛️ Book Function Halls &amp; Convention Venues
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Reserve AC Kalyana Mandapams, banquet halls &amp; wedding lawns from home with live date availability
              </p>
            </div>
            <Link href="/explore?listingType=hall" className="text-xs sm:text-sm font-bold text-blue-600 hover:underline flex items-center gap-1">
              All Halls <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuredHalls.map((hall) => (
              <ProductCard key={hall.id} product={hall} />
            ))}
          </div>
        </section>
      )}

      {/* Book Catering Services (Veg / Non-Veg / Member Tiers) */}
      {featuredCatering.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                🍛 Catering Services — Veg, Non-Veg &amp; Member-Tier Pricing
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Choose menu items &amp; guest count (100, 200, 300, 500+ members) for instant per-plate rates
              </p>
            </div>
            <Link href="/explore?listingType=catering" className="text-xs sm:text-sm font-bold text-blue-600 hover:underline flex items-center gap-1">
              All Caterers <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featuredCatering.map((cat) => (
              <ProductCard key={cat.id} product={cat} />
            ))}
          </div>
        </section>
      )}

      {/* Top-Rated Photo Studios & Event Coverage */}
      {(featuredStudios.length > 0 || topRatedStudios.length > 0) && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                📸 Top-Rated Photo Studios Nearby — Book Function Coverage
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Sorted by customer ratings near {location.city} • Candid, 4K Cinema, Drone, Live LED Mixing &amp; Albums
              </p>
            </div>
            <Link href="/explore?listingType=studio&sort=rating" className="text-xs sm:text-sm font-bold text-blue-600 hover:underline flex items-center gap-1">
              All Photo Studios <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {topRatedStudios.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {topRatedStudios.slice(0, 3).map((studio) => (
                <ShopCard key={studio.id} shop={studio} />
              ))}
            </div>
          )}

          {featuredStudios.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {featuredStudios.map((st) => (
                <ProductCard key={st.id} product={st} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Popular Event Packages Callout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 rounded-3xl p-6 sm:p-8 text-white shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
                Smart Event Packages
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold mt-2">
                Popular Event Packages — Customize &amp; Book in One Click
              </h2>
              <p className="text-sm text-blue-100 mt-1">
                Tell us your event type &amp; guest count — we calculate exact chairs, tables, tents,
                utensils, lighting &amp; power.
              </p>
            </div>
            <Link
              href="/build-event"
              className="inline-flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm px-5 py-3 rounded-xl shrink-0"
            >
              <Sparkles className="w-4 h-4" /> Open Build My Event
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { type: 'Wedding', guests: 500, emoji: '💍', desc: '500 chairs, 50 tables, German tent, mandap, sound & DG' },
              { type: 'Birthday', guests: 100, emoji: '🎂', desc: '100 chairs, 10 tables, balloon backdrop, coolers & fairy lights' },
              { type: 'Corporate Event', guests: 250, emoji: '🏢', desc: 'Executive seating, stage, podium, LED wall & PA sound' },
              { type: 'College Event', guests: 1000, emoji: '🎓', desc: '1000+ chairs, concert stage, DJ rig, barricades & 62kVA DG' },
            ].map((pkg) => (
              <Link
                key={pkg.type}
                href={`/build-event?eventType=${encodeURIComponent(pkg.type)}&guests=${pkg.guests}`}
                className="bg-white/12 hover:bg-white/20 backdrop-blur border border-white/20 rounded-2xl p-4 transition"
              >
                <div className="text-2xl mb-1">{pkg.emoji}</div>
                <div className="font-bold text-base">
                  {pkg.type} ({pkg.guests} Guests)
                </div>
                <p className="text-xs text-blue-100 mt-1">{pkg.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Trending Rentals */}
      {trendingRentals.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">Trending Rentals</h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Most booked equipment for weddings, functions &amp; corporate events
              </p>
            </div>
            <Link href="/explore?sort=popularity" className="text-xs sm:text-sm font-bold text-blue-600 hover:underline flex items-center gap-1">
              Explore More <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {trendingRentals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Best Rated Shops & Recently Added */}
      {bestRatedShops.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">Best Rated Shops</h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Top-reviewed event suppliers with verified rental ratings
              </p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {bestRatedShops.slice(0, 4).map((shop) => (
              <ShopCard key={shop.id} shop={shop} />
            ))}
          </div>
        </section>
      )}

      {recentlyAdded.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">Recently Added Equipment</h2>
              <p className="text-xs sm:text-sm text-slate-500">Freshly stocked items ready for your dates</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentlyAdded.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
