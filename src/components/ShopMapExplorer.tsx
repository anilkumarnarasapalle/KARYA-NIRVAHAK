'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Compass,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Star,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import {
  getGoogleMapsDirectionsUrl,
  getGoogleMapsEmbedUrl,
  getGoogleMapsPinUrl,
  getMapplsDirectionsUrl,
  getMapplsPinUrl,
  suggestNearestCity,
} from '@/services/location';
import { Shop } from '@/types';

interface ShopMapExplorerProps {
  shops: Shop[];
  sort: string;
  onSortChange: (nextSort: string) => void;
  minRating: string;
  onMinRatingChange: (nextMinRating: string) => void;
}

export function ShopMapExplorer({
  shops,
  sort,
  onSortChange,
  minRating,
  onMinRatingChange,
}: ShopMapExplorerProps) {
  const { location, setLocation, toast } = useApp();
  const [selectedId, setSelectedId] = useState<string>('');
  const [detecting, setDetecting] = useState(false);

  const selectedShop = useMemo(
    () => shops.find((s) => s.id === selectedId) || shops[0] || null,
    [shops, selectedId]
  );

  useEffect(() => {
    if (shops.length > 0 && !shops.some((s) => s.id === selectedId)) {
      setSelectedId(shops[0].id);
    }
  }, [shops, selectedId]);

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      toast('GPS geolocation is not supported on this device/browser.', 'error');
      return;
    }
    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nearest = suggestNearestCity(pos.coords.latitude, pos.coords.longitude);
        setLocation({
          ...nearest,
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          label: `GPS: ${nearest.city} (${nearest.pincode})`,
        });
        toast(`Live GPS locked near ${nearest.city}! Distances recalculated.`, 'success');
        setDetecting(false);
      },
      () => {
        toast('Location permission denied. Using selected city/PIN coordinates.', 'info');
        setDetecting(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Compute relative plot positions for quick visual GPS pin overview around user location
  const plottedShops = useMemo(() => {
    if (shops.length === 0) return [];
    const maxDeltaLat = Math.max(
      0.015,
      ...shops.map((s) => Math.abs(s.lat - location.lat))
    );
    const maxDeltaLng = Math.max(
      0.015,
      ...shops.map((s) => Math.abs(s.lng - location.lng))
    );
    return shops.slice(0, 12).map((s) => {
      const dx = ((s.lng - location.lng) / maxDeltaLng) * 38;
      const dy = -((s.lat - location.lat) / maxDeltaLat) * 36;
      return {
        shop: s,
        leftPct: Math.min(90, Math.max(10, 50 + dx)),
        topPct: Math.min(88, Math.max(12, 50 + dy)),
      };
    });
  }, [shops, location.lat, location.lng]);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-5 mb-6 space-y-4">
      {/* Top GPS Controls + Distance / Rating Chooser */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
            <Compass className="w-5 h-5 text-blue-600" />
            Live GPS Shop Locator (Google Maps &amp; Mappls)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Your GPS: <span className="font-mono font-semibold text-slate-700">{location.lat.toFixed(4)}, {location.lng.toFixed(4)}</span> • Choose shops by nearest distance or top rating.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={detecting}
            onClick={handleDetectGps}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            {detecting ? 'Detecting GPS...' : 'Use My Live GPS'}
          </button>

          <button
            type="button"
            onClick={() => onSortChange('nearest')}
            className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              sort === 'nearest'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            📍 Nearest First
          </button>

          <button
            type="button"
            onClick={() => onSortChange('rating')}
            className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              sort === 'rating'
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            ⭐ Highest Rated
          </button>

          <select
            aria-label="Filter shops by rating"
            value={minRating}
            onChange={(e) => onMinRatingChange(e.target.value)}
            className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
          >
            <option value="">All Ratings</option>
            <option value="4.8">★ 4.8+ Top Tier</option>
            <option value="4.5">★ 4.5+ Verified</option>
            <option value="4">★ 4.0+ Rated</option>
          </select>
        </div>
      </div>

      {shops.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          No shops match the current filters. Try widening max distance or lowering the minimum rating filter.
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-4">
          {/* Left: Interactive GPS Pin Radar + Embedded Google Map */}
          <div className="lg:col-span-7 space-y-3">
            {/* Interactive Relative GPS Radar */}
            <div className="relative h-52 rounded-2xl bg-gradient-to-br from-sky-50 via-blue-50 to-emerald-50 border border-blue-200 overflow-hidden">
              <div
                className="absolute inset-0 opacity-30"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at center, rgba(37,99,235,0.22) 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
              />
              {/* Concentric distance rings */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full border border-blue-300/60 pointer-events-none" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full border border-blue-200/50 pointer-events-none" />

              {/* User Center Pin */}
              <div
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center pointer-events-none"
                title="Your GPS Position"
              >
                <span className="w-4 h-4 rounded-full bg-blue-600 ring-4 ring-blue-300/70 shadow" />
                <span className="mt-1 px-1.5 py-0.5 rounded bg-slate-900 text-white text-[9px] font-bold">
                  YOU
                </span>
              </div>

              {/* Shop GPS Pins */}
              {plottedShops.map(({ shop, leftPct, topPct }) => {
                const active = selectedShop?.id === shop.id;
                return (
                  <button
                    key={shop.id}
                    type="button"
                    onClick={() => setSelectedId(shop.id)}
                    style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 transition cursor-pointer flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shadow ${
                      active
                        ? 'z-30 bg-slate-900 text-white scale-110 ring-2 ring-amber-400'
                        : 'z-20 bg-white text-slate-800 border border-slate-300 hover:bg-blue-600 hover:text-white'
                    }`}
                  >
                    <MapPin className="w-3 h-3 shrink-0 text-rose-500" />
                    <span className="max-w-[95px] truncate">{shop.name.split(' ')[0]}</span>
                    <span className="text-emerald-600">{shop.rating.toFixed(1)}★</span>
                  </button>
                );
              })}
            </div>

            {/* Embedded Live Google Map + Google Maps & Mappls Actions for Selected Shop */}
            {selectedShop && (
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                <iframe
                  title={`Google Map for ${selectedShop.name}`}
                  src={getGoogleMapsEmbedUrl(selectedShop.lat, selectedShop.lng)}
                  className="w-full h-56 border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
                <div className="p-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-900 truncate">
                        {selectedShop.name}
                      </span>
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-bold">
                        {selectedShop.rating.toFixed(1)} <Star className="w-3 h-3 fill-white" />
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {selectedShop.distanceKm ?? 0} km away • {selectedShop.area}, {selectedShop.city} • GPS:{' '}
                      <span className="font-mono">{selectedShop.lat.toFixed(4)}, {selectedShop.lng.toFixed(4)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={getGoogleMapsDirectionsUrl(
                        selectedShop.lat,
                        selectedShop.lng,
                        location.lat,
                        location.lng
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Navigation className="w-3.5 h-3.5" /> Google Maps
                    </a>
                    <a
                      href={getMapplsDirectionsUrl(
                        selectedShop.lat,
                        selectedShop.lng,
                        location.lat,
                        location.lng
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Mappls
                    </a>
                    <Link
                      href={`/shops/${selectedShop.id}`}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold"
                    >
                      View Shop →
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Selectable Shops Ranked by Distance / Rating */}
          <div className="lg:col-span-5 max-h-[465px] overflow-y-auto space-y-2 pr-1">
            {shops.map((s, idx) => {
              const active = selectedShop?.id === s.id;
              return (
                <div
                  key={s.id}
                  onClick={() => setSelectedId(s.id)}
                  className={`p-3 rounded-2xl border transition cursor-pointer ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-200'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black text-slate-400">#{idx + 1}</span>
                        <h3 className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                          {s.name}
                        </h3>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {s.area}, {s.city} • GPS {s.lat.toFixed(4)}, {s.lng.toFixed(4)}
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <div className="inline-flex items-center gap-1 bg-emerald-600 text-white px-1.5 py-0.5 rounded text-[11px] font-bold">
                        {s.rating.toFixed(1)} ★
                      </div>
                      <div className="text-[11px] font-bold text-blue-700">
                        {s.distanceKm ?? 0} km
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-[11px]">
                    <a
                      href={getGoogleMapsPinUrl(s.lat, s.lng, s.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-700 font-semibold hover:underline"
                    >
                      Google Maps Pin ↗
                    </a>
                    <span className="text-slate-300">•</span>
                    <a
                      href={getMapplsPinUrl(s.lat, s.lng, s.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-emerald-700 font-semibold hover:underline"
                    >
                      Mappls Pin ↗
                    </a>
                    <Link
                      href={`/shops/${s.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="ml-auto font-bold text-slate-800 hover:text-blue-600"
                    >
                      Book Items →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
