'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Compass, Loader2, MapPin, Navigation, Sparkles } from 'lucide-react';
import { formatLocationHierarchy, searchLocations, suggestNearestCity } from '@/services/location';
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
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [remoteMatches, setRemoteMatches] = useState<UserLocation[] | null>(null);
  const [suggestedCity, setSuggestedCity] = useState<(UserLocation & { distanceKm: number }) | null>(null);

  const localMatches = searchLocations(query);
  const matches = query.trim().length >= 3 && remoteMatches !== null ? remoteMatches : localMatches;

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setRemoteMatches(null);
      setSearchingRemote(false);
      return;
    }

    let cancelled = false;
    setSearchingRemote(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/locations?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
        if (!res.ok) return;
        const d = await res.json();
        if (!cancelled && Array.isArray(d.locations)) {
          setRemoteMatches(d.locations);
        }
      } catch {
        // Fallback smoothly to local matches
      } finally {
        if (!cancelled) setSearchingRemote(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const applyLocation = (loc: UserLocation) => {
    setLocation(loc);
    setQuery('');
    setOpen(false);
    toast(`Location set to ${formatLocationHierarchy(loc)}`, 'success');
    onLocationApplied?.(loc);
    if (navigateToShops) {
      router.push('/explore?view=shops');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) {
      setOpen(true);
      return;
    }
    if (matches.length > 0) {
      applyLocation(matches[0]);
      return;
    }
    setSearchingRemote(true);
    try {
      const res = await fetch(`/api/locations?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
      const d = await res.json();
      if (Array.isArray(d.locations) && d.locations.length > 0) {
        applyLocation(d.locations[0]);
        return;
      }
    } catch {
      // ignore
    } finally {
      setSearchingRemote(false);
    }
    toast(
      'No matching place found. Try any Indian 6-digit PIN code or village, mandal, city, district, or state name.',
      'error'
    );
  };

  const handleDetectNearMe = () => {
    if (!navigator.geolocation) {
      const fallback = suggestNearestCity(location.lat, location.lng);
      setSuggestedCity(fallback);
      applyLocation(fallback);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        try {
          const res = await fetch(`/api/locations?lat=${lat}&lng=${lng}`, { cache: 'no-store' });
          if (res.ok) {
            const d = await res.json();
            if (d.location) {
              setSuggestedCity({ ...d.location, distanceKm: 0 });
              applyLocation(d.location);
              return;
            }
          }
        } catch {
          // ignore
        }
        const nearest = suggestNearestCity(lat, lng);
        setSuggestedCity(nearest);
        applyLocation({
          ...nearest,
          lat,
          lng,
          label: `${nearest.city} (${nearest.pincode})`,
        });
      },
      () => {
        const fallback = suggestNearestCity(location.lat, location.lng);
        setSuggestedCity(fallback);
        setOpen(true);
        toast(
          `Suggested nearest hub: ${fallback.city}, ${fallback.district} (${fallback.pincode})`,
          'info'
        );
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
        onSubmit={(e) => void handleSubmit(e)}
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
            onBlur={() => setTimeout(() => setOpen(false), 200)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder={
              isHero
                ? 'Search Indian PIN Code or Village, Mandal, City, District, State...'
                : 'Any PIN, Village, Mandal, City, District...'
            }
            className={`w-full bg-transparent text-slate-900 focus:outline-none ${
              isHero ? 'py-2 text-sm' : 'py-1.5 text-xs'
            }`}
          />
          {searchingRemote && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />}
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
          title="Detect my GPS location & resolve Village/Mandal/District/PIN"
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
          Find Shops
        </button>
      </form>

      {/* Live Village -> Mandal -> District -> State -> PIN Dropdown */}
      {open && (
        <div className="absolute left-0 right-0 top-full mt-2 bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 z-50 p-3.5 space-y-2.5 max-h-80 overflow-y-auto">
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
              <div className="truncate">
                <span className="text-slate-600">Suggested: </span>
                <strong className="text-blue-900">
                  {formatLocationHierarchy(suggestedCity || suggestNearestCity(location.lat, location.lng))}
                </strong>
              </div>
            </div>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyLocation(suggestedCity || suggestNearestCity(location.lat, location.lng))}
              className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold shrink-0 cursor-pointer"
            >
              Use Place
            </button>
          </div>

          <div className="text-[11px] font-bold text-slate-400 uppercase px-1 flex items-center justify-between">
            <span>Village / City • Mandal • District • State • PIN</span>
            <span>
              {searchingRemote ? 'Searching All India...' : `${matches.length} match${matches.length === 1 ? '' : 'es'}`}
            </span>
          </div>

          {matches.length === 0 ? (
            <div className="text-xs text-slate-500 p-3 text-center">
              {searchingRemote
                ? 'Looking up Indian Postal & Village directory...'
                : 'Type any 6-digit Indian PIN code (e.g. 517112, 500001, 110001) or any Village, Mandal, Town, District, or State.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {matches.map((loc) => (
                <button
                  key={`${loc.city}_${loc.mandal || ''}_${loc.pincode}_${loc.area}`}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyLocation(loc)}
                  className="w-full py-2 px-2.5 hover:bg-slate-50 rounded-xl flex items-center justify-between gap-3 text-left transition cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span className="truncate">{loc.city}</span>
                      {loc.area && loc.area !== loc.city && (
                        <span className="text-slate-400 font-normal truncate">({loc.area})</span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 pl-5 truncate">
                      {loc.mandal ? `${loc.mandal} Mandal` : ''}
                      {loc.district ? `${loc.mandal ? ' → ' : ''}${loc.district} Dist` : ''}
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
