'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Calendar, Compass, Filter, LocateFixed, MapPin, Search, SlidersHorizontal, Store, Package } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { LocationSearchBar } from '@/components/LocationSearchBar';
import { ProductCard } from '@/components/ProductCard';
import { ShopCard } from '@/components/ShopCard';
import { ShopMapExplorer } from '@/components/ShopMapExplorer';
import { suggestNearestCity } from '@/services/location';
import { Category, Product, Shop } from '@/types';

function ExploreContent() {
  const { location, setLocation, toast } = useApp();
  const searchParams = useSearchParams();

  const [view, setView] = useState<'items' | 'shops'>(
    searchParams.get('view') === 'shops' ? 'shops' : 'items'
  );
  const [showMap, setShowMap] = useState(true);
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'relevance');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');
  const [maxDistance, setMaxDistance] = useState('');
  const [minQty, setMinQty] = useState('');
  const [pricingUnit, setPricingUnit] = useState('');
  const [listingType, setListingType] = useState(searchParams.get('listingType') || '');
  const [diet, setDiet] = useState('');
  const [minCapacity, setMinCapacity] = useState('');
  const [acOnly, setAcOnly] = useState(false);
  const [coverageType, setCoverageType] = useState('');
  const [deliveryOnly, setDeliveryOnly] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [mobileFilters, setMobileFilters] = useState(false);

  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setCategory(searchParams.get('category') || '');
    setListingType(searchParams.get('listingType') || '');
    if (searchParams.get('sort')) setSort(searchParams.get('sort')!);
    if (searchParams.get('view') === 'shops') setView('shops');
  }, [searchParams]);

  useEffect(() => {
    fetch('/api/marketplace')
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []));
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({
      lat: String(location.lat),
      lng: String(location.lng),
      q,
      category,
      sort: view === 'shops' ? (sort === 'relevance' ? 'nearest' : sort) : sort,
      ...(minPrice ? { minPrice } : {}),
      ...(maxPrice ? { maxPrice } : {}),
      ...(minRating ? { minRating } : {}),
      ...(maxDistance ? { maxDistance } : {}),
      ...(minQty ? { minQty } : {}),
      ...(pricingUnit ? { pricingUnit } : {}),
      ...(listingType ? { listingType, serviceType: listingType === 'rental' ? 'rentals' : listingType } : {}),
      ...(diet ? { diet } : {}),
      ...(minCapacity ? { minCapacity } : {}),
      ...(acOnly ? { acOnly: '1' } : {}),
      ...(coverageType ? { coverageType } : {}),
      ...(deliveryOnly ? { delivery: '1' } : {}),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    });

    const fetchData = (silent = false) => {
      if (!silent) setLoading(true);
      if (view === 'items') {
        fetch(`/api/products?${params.toString()}`, { cache: 'no-store' })
          .then((r) => r.json())
          .then((d) => setProducts(d.products || []))
          .finally(() => setLoading(false));
      } else {
        fetch(`/api/shops?${params.toString()}`, { cache: 'no-store' })
          .then((r) => r.json())
          .then((d) => setShops(d.shops || []))
          .finally(() => setLoading(false));
      }
    };

    fetchData(false);
    const onLiveRefresh = () => fetchData(true);
    window.addEventListener('kn-live-refresh', onLiveRefresh);
    return () => window.removeEventListener('kn-live-refresh', onLiveRefresh);
  }, [
    view,
    location.lat,
    location.lng,
    q,
    category,
    sort,
    minPrice,
    maxPrice,
    minRating,
    maxDistance,
    minQty,
    pricingUnit,
    listingType,
    diet,
    minCapacity,
    acOnly,
    coverageType,
    deliveryOnly,
    startDate,
    endDate,
  ]);

  const resetFilters = () => {
    setQ('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setMinRating('');
    setMaxDistance('');
    setMinQty('');
    setPricingUnit('');
    setListingType('');
    setDiet('');
    setMinCapacity('');
    setAcOnly(false);
    setCoverageType('');
    setDeliveryOnly(false);
    setStartDate('');
    setEndDate('');
    setSort(view === 'shops' ? 'nearest' : 'relevance');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      {/* Top Search & Mode Toggle Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex bg-slate-100 p-1 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setView('items')}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                view === 'items' ? 'bg-blue-600 text-white shadow' : 'text-slate-600'
              }`}
            >
              <Package className="w-4 h-4" /> Rental Items
            </button>
            <button
              type="button"
              onClick={() => setView('shops')}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                view === 'shops' ? 'bg-blue-600 text-white shadow' : 'text-slate-600'
              }`}
            >
              <Store className="w-4 h-4" /> Nearby Shops
            </button>
          </div>

          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search tents, chairs, utensils, decorations, shops..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="w-full md:w-80">
            <LocationSearchBar variant="compact" />
          </div>

          <button
            type="button"
            onClick={() => {
              if (!navigator.geolocation) {
                toast('GPS not available in this browser.', 'info');
                return;
              }
              navigator.geolocation.getCurrentPosition(
                (pos) => {
                  const nearest = suggestNearestCity(pos.coords.latitude, pos.coords.longitude);
                  setLocation({
                    ...nearest,
                    lat: Number(pos.coords.latitude.toFixed(6)),
                    lng: Number(pos.coords.longitude.toFixed(6)),
                    label: `GPS: ${nearest.city} (${nearest.pincode})`,
                  });
                  setView('shops');
                  setSort('nearest');
                  setShowMap(true);
                  toast(`GPS locked near ${nearest.city}!`, 'success');
                },
                () => toast('Allow location permission to use live GPS.', 'info')
              );
            }}
            className="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5" /> GPS Nearby
          </button>

          <div className="flex items-center gap-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white focus:outline-none"
            >
              {view === 'items' ? (
                <>
                  <option value="relevance">Sort: Relevance</option>
                  <option value="price_low">Price: Low → High</option>
                  <option value="price_high">Price: High → Low</option>
                  <option value="rating">Highest Rated</option>
                  <option value="distance">Nearest Distance</option>
                  <option value="popularity">Most Popular</option>
                </>
              ) : (
                <>
                  <option value="nearest">Nearest First</option>
                  <option value="rating">Highest Rated</option>
                  <option value="popularity">Most Popular</option>
                  <option value="availability">Best Availability</option>
                  <option value="price_low">Lowest Starting Price</option>
                </>
              )}
            </select>

            <button
              type="button"
              onClick={() => setMobileFilters(!mobileFilters)}
              className="lg:hidden px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" /> Filters
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {[
            { id: '', label: 'All Services' },
            { id: 'hall', label: '🏛️ Function Halls' },
            { id: 'catering', label: '🍛 Catering (Veg / Non-Veg)' },
            { id: 'studio', label: '📸 Photo Studios (By Rating)' },
            { id: 'rental', label: '🪑 Event Rentals' },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                setListingType(st.id);
                if (st.id === 'studio') setSort('rating');
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                listingType === st.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-blue-600" />
            <span>Showing results around <strong>{location.label}</strong></span>
            {startDate && (
              <span className="bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full font-semibold">
                Live availability checked for {startDate} {endDate ? `→ ${endDate}` : ''}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (view !== 'shops') {
                setView('shops');
                setShowMap(true);
              } else {
                setShowMap(!showMap);
              }
            }}
            className="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5" />
            {view === 'shops' ? (showMap ? 'Hide GPS Map' : 'Show Google/Mappls GPS Map') : 'Locate Shops on GPS Map'}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Sidebar Filters */}
        <aside
          className={`lg:col-span-3 space-y-4 ${
            mobileFilters ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Filter className="w-4 h-4 text-blue-600" /> Filters
              </h3>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs text-blue-600 font-semibold hover:underline cursor-pointer"
              >
                Reset All
              </button>
            </div>

            {view === 'items' && (
              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100 space-y-2">
                <div className="text-xs font-bold text-blue-900 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Check Availability for Dates
                </div>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 text-xs bg-white"
                />
                <input
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 text-xs bg-white"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>

            {view === 'items' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Price Range (₹)</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      placeholder="Min ₹"
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Max ₹"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Minimum Available Qty
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 200 chairs"
                    value={minQty}
                    onChange={(e) => setMinQty(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Catering Diet Type</label>
                  <select
                    value={diet}
                    onChange={(e) => {
                      setDiet(e.target.value);
                      if (e.target.value && !listingType) setListingType('catering');
                    }}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    <option value="">All (Veg &amp; Non-Veg)</option>
                    <option value="veg">🥬 Pure Veg Only</option>
                    <option value="non_veg">🍗 Non-Veg</option>
                    <option value="both">🍛 Veg &amp; Non-Veg Both</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Hall Seating Capacity</label>
                  <select
                    value={minCapacity}
                    onChange={(e) => {
                      setMinCapacity(e.target.value);
                      if (e.target.value && !listingType) setListingType('hall');
                    }}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    <option value="">Any Capacity</option>
                    <option value="300">300+ Guests</option>
                    <option value="500">500+ Guests</option>
                    <option value="800">800+ Guests</option>
                    <option value="1000">1000+ Guests</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acOnly}
                    onChange={(e) => {
                      setAcOnly(e.target.checked);
                      if (e.target.checked) setListingType('hall');
                    }}
                    className="rounded border-slate-300"
                  />
                  ❄️ AC Function Halls Only
                </label>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Photo Studio Coverage</label>
                  <select
                    value={coverageType}
                    onChange={(e) => {
                      setCoverageType(e.target.value);
                      if (e.target.value) {
                        setListingType('studio');
                        setSort('rating');
                      }
                    }}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    <option value="">All Coverage Types</option>
                    <option value="Candid">📸 Candid Photography</option>
                    <option value="Traditional">📷 Traditional Photography</option>
                    <option value="4K">🎥 4K Cinema Videography</option>
                    <option value="Drone">🚁 Drone Aerial Coverage</option>
                    <option value="LED Live">📺 LED Live Mixing</option>
                    <option value="Reels">📱 Instagram Event Reels</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Pricing Basis</label>
                  <select
                    value={pricingUnit}
                    onChange={(e) => setPricingUnit(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    <option value="">Any (Per Day or Event)</option>
                    <option value="day">Per Day</option>
                    <option value="event">Per Event</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Max Distance</label>
              <select
                value={maxDistance}
                onChange={(e) => setMaxDistance(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="">Any Distance</option>
                <option value="3">Within 3 km</option>
                <option value="5">Within 5 km</option>
                <option value="10">Within 10 km</option>
                <option value="25">Within 25 km</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Minimum Rating</label>
              <select
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="">Any Rating</option>
                <option value="4.5">★ 4.5 &amp; above</option>
                <option value="4">★ 4.0 &amp; above</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={deliveryOnly}
                onChange={(e) => setDeliveryOnly(e.target.checked)}
                className="rounded border-slate-300"
              />
              Doorstep Delivery Available Only
            </label>
          </div>
        </aside>

        {/* Results Grid */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-72 rounded-2xl bg-slate-200 animate-pulse" />
              ))}
            </div>
          ) : view === 'items' ? (
            products.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
                <div className="text-4xl mb-2">🔍</div>
                <h3 className="font-bold text-lg text-slate-900">No matching rental items</h3>
                <p className="text-sm text-slate-500 mt-1 mb-4">
                  Try widening your distance, removing a filter, or switching dates.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <>
                <div className="text-xs font-semibold text-slate-500 mb-3">
                  Showing {products.length} rental item{products.length === 1 ? '' : 's'}
                </div>
                <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {products.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </>
            )
          ) : shops.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <div className="text-4xl mb-2">🏪</div>
              <h3 className="font-bold text-lg text-slate-900">No shops matched your filters</h3>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              {showMap && (
                <ShopMapExplorer
                  shops={shops}
                  sort={sort === 'relevance' ? 'nearest' : sort}
                  onSortChange={(nextSort) => setSort(nextSort)}
                  minRating={minRating}
                  onMinRatingChange={(nextMin) => setMinRating(nextMin)}
                />
              )}
              <div className="text-xs font-semibold text-slate-500 mb-3">
                Showing {shops.length} nearby rental shop{shops.length === 1 ? '' : 's'}
              </div>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {shops.map((s) => (
                  <ShopCard key={s.id} shop={s} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto p-8 text-sm text-slate-500">Loading marketplace...</div>}>
      <ExploreContent />
    </Suspense>
  );
}
