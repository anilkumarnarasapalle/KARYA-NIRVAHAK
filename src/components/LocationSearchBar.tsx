'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Compass, MapPin, Navigation, Sparkles } from 'lucide-react';
import { searchLocations, suggestNearestCity } from '@/services/location';
import { UserLocation } from '@/types';
import { useApp } from './AppProvider';

interface LocationSearchBarProps {
  variant?: 'hero' | 'compact';
  navigateToShops?: boolean;
  onLocationApplied?: (loc: UserLocation) => void;
}

export function LocationSearchBar({
  variant = 'hero',
  navigateToShops = false,
  onLocationApplied,
}: LocationSearchBarProps) {
  const { location, setLocation, toast } = useApp();
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [suggestedCity, setSuggestedCity] = useState<(UserLocation & { distanceKm: number }) | null>(null);

  const matches = searchLocations(query);

  const applyLocation = (loc: UserLocation) => {
    setLocation(loc);
    setQuery('');
    setOpen(false);
    toast(
      `Location set to ${loc.city}${loc.district ? `, ${loc.district} Dist` : ''}${loc.state ? `, ${loc.state}` : ''} (${loc.pincode})`,
      'success'
    );
    onLocationApplied?.(loc);
    if (navigateToShops) {
      router.push('/explore?view=shops');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setOpen(true);
      return;
    }
    if (matches.length > 0) {
      applyLocation(matches[0]);
    } else {
      toast('No matching city, district, state, or PIN code found. Try Tirupati, Chittoor, AP, or 517501.', 'error');
    }
  };

  const handleDetectNearMe = () => {
    if (!navigator.geolocation) {
      const fallback = suggestNearestCity(location.lat, location.lng);
      setSuggestedCity(fallback);
      applyLocation(fallback);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nearest = suggestNearestCity(pos.coords.latitude, pos.coords.longitude);
        setSuggestedCity(nearest);
        applyLocation({
          ...nearest,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: `${nearest.city} (${nearest.pincode})`,
        });
      },
      () => {
        const fallback = suggestNearestCity(location.lat, location.lng);
        setSuggestedCity(fallback);
        setOpen(true);
        toast(`Suggested nearest city: ${fallback.city}, ${fallback.district} (${fallback.pincode})`, 'info');
      }
    );
  };

  const isHero = variant === 'hero';

  return (
    <div
      className={`relative ${isHero ? 'max-w-2xl' : 'w-full'}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!query.trim() && document.activeElement?.id !== `loc-search-${variant}`) {
          setOpen(false);
        }
      }}
    >
      <form
        onSubmit={handleSubmit}
        className={`flex items-center gap-2 transition-all duration-300 ${
          isHero
            ? `bg-white rounded-2xl p-1.5 shadow-xl border-2 ${
                open ? 'border-sky-300 ring-4 ring-sky-300/30 -translate-y-0.5' : 'border-transparent hover:border-sky-200'
              }`
            : `bg-slate-50 rounded-xl p-1 border ${
                open ? 'border-blue-500 bg-white ring-2 ring-blue-500/15' : 'border-slate-200 hover:border-blue-400 hover:bg-white'
              }`
        }`}
      >
        <div className="flex-1 flex items-center gap-2 px-2.5 min-w-0">
          <MapPin className={`w-4 h-4 shrink-0 ${open ? 'text-blue-600' : 'text-slate-400'}`} />
          <input
            id={`loc-search-${variant}`}
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 180)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder={
              isHero
                ? 'Search City, District, State or PIN Code (e.g., Tirupati, Chittoor, AP, 517501)...'
                : 'City, District, State or PIN Code...'
            }
            className={`w-full bg-transparent text-slate-900 focus:outline-none ${
              isHero ? 'py-2 text-sm' : 'py-1.5 text-xs'
            }`}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs font-bold text-slate-400 hover:text-slate-700 px-1 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleDetectNearMe}
          title="Detect my location & suggest nearest city"
          className={`inline-flex items-center gap-1 font-bold rounded-xl transition cursor-pointer shrink-0 ${
            isHero
              ? 'px-3 py-2 text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200'
              : 'px-2.5 py-1.5 text-[11px] bg-blue-50 hover:bg-blue-100 text-blue-700'
          }`}
        >
          <Navigation className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Near Me</span>
        </button>

        <button
          type="submit"
          className={`bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition cursor-pointer shrink-0 ${
            isHero ? 'px-4 py-2.5 text-xs sm:text-sm' : 'px-3 py-1.5 text-xs'
          }`}
        >
          Find City Shops
        </button>
      </form>

      {/* Live City -> District -> State -> PIN Dropdown */}
      {open && (
        <div className="absolute left-0 right-0 top-full mt-2 bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 z-50 p-3.5 space-y-2.5 max-h-80 overflow-y-auto">
          {/* Nearest City Suggestion Banner */}
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
              <div className="truncate">
                <span className="text-slate-600">Suggested near you: </span>
                <strong className="text-blue-900">
                  {(suggestedCity || suggestNearestCity(location.lat, location.lng)).city},{' '}
                  {(suggestedCity || suggestNearestCity(location.lat, location.lng)).district} Dist,{' '}
                  {(suggestedCity || suggestNearestCity(location.lat, location.lng)).state} (
                  {(suggestedCity || suggestNearestCity(location.lat, location.lng)).pincode})
                </strong>
              </div>
            </div>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyLocation(suggestedCity || suggestNearestCity(location.lat, location.lng))}
              className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold shrink-0 cursor-pointer"
            >
              Use City
            </button>
          </div>

          <div className="text-[11px] font-bold text-slate-400 uppercase px-1 flex items-center justify-between">
            <span>City • District • State • PIN Code</span>
            <span>{matches.length} match{matches.length === 1 ? '' : 'es'}</span>
          </div>

          {matches.length === 0 ? (
            <div className="text-xs text-slate-500 p-3 text-center">
              No matching city or PIN found. Try typing a 6-digit PIN code (e.g., 517501) or state (Andhra Pradesh, Telangana, Karnataka, Tamil Nadu).
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {matches.map((loc) => (
                <button
                  key={`${loc.city}_${loc.pincode}_${loc.area}`}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyLocation(loc)}
                  className="w-full py-2 px-2.5 hover:bg-slate-50 rounded-xl flex items-center justify-between gap-3 text-left transition cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>{loc.city}</span>
                      <span className="text-slate-400 font-normal">({loc.area})</span>
                    </div>
                    <div className="text-[11px] text-slate-500 pl-5">
                      {loc.district ? `${loc.district} District` : ''}
                      {loc.state ? ` → ${loc.state}` : ''}
                    </div>
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">
                    PIN {loc.pincode}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
