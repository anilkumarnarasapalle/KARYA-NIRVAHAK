'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, MapPin, Navigation } from 'lucide-react';
import { formatLocationHierarchy, searchLocations, suggestNearestCity } from '@/services/location';
import { UserLocation } from '@/types';

interface LocationPickerInputProps {
  value: UserLocation;
  onChange: (loc: UserLocation) => void;
  label?: string;
  compact?: boolean;
}

export function LocationPickerInput({
  value,
  onChange,
  label = 'Village / City • Mandal • District • State • PIN Code',
  compact = false,
}: LocationPickerInputProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [remoteMatches, setRemoteMatches] = useState<UserLocation[] | null>(null);

  const localMatches = searchLocations(query);
  const matches = query.trim().length >= 3 && remoteMatches !== null ? remoteMatches : localMatches;

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setRemoteMatches(null);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/locations?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
        if (!res.ok) return;
        const d = await res.json();
        if (!cancelled && Array.isArray(d.locations)) {
          setRemoteMatches(d.locations);
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const detectGps = () => {
    if (!navigator.geolocation) {
      onChange(suggestNearestCity(value.lat, value.lng));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/locations?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`,
            { cache: 'no-store' }
          );
          if (res.ok) {
            const d = await res.json();
            if (d.location) {
              onChange(d.location);
              setQuery('');
              setOpen(false);
              return;
            }
          }
        } catch {
          // ignore
        }
        onChange({
          ...suggestNearestCity(pos.coords.latitude, pos.coords.longitude),
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        onChange(suggestNearestCity(value.lat, value.lng));
      }
    );
  };

  return (
    <div className="relative">
      {label && (
        <label className="block text-xs font-bold text-slate-700 mb-1">
          <MapPin className="w-3.5 h-3.5 inline mr-1 text-blue-600" />
          {label}
        </label>
      )}

      <div className="flex gap-1.5">
        <div className="relative flex-1">
          <input
            type="text"
            value={open ? query : formatLocationHierarchy(value)}
            onFocus={() => {
              setQuery('');
              setOpen(true);
            }}
            onBlur={() => setTimeout(() => setOpen(false), 200)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder="Search any Indian PIN code, Village, Mandal, City, District or State..."
            className={`w-full px-3 ${compact ? 'py-2 text-xs' : 'py-2.5 text-sm'} pr-8 rounded-xl border border-slate-200 bg-white focus:border-blue-500 focus:outline-none`}
          />
          {searching && (
            <Loader2 className="w-4 h-4 animate-spin text-blue-600 absolute right-2.5 top-1/2 -translate-y-1/2" />
          )}
        </div>
        <button
          type="button"
          onClick={detectGps}
          title="Use GPS location"
          className="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <Navigation className="w-3.5 h-3.5" /> GPS
        </button>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 max-h-64 overflow-y-auto divide-y divide-slate-100">
          {matches.length === 0 ? (
            <div className="p-3 text-xs text-slate-500 text-center">
              {searching
                ? 'Searching All-India villages & PIN codes...'
                : 'Type 3+ characters or a 6-digit PIN code (e.g. 517501, 500001, Chandragiri)...'}
            </div>
          ) : (
            matches.map((loc) => (
              <button
                key={`${loc.city}_${loc.mandal || ''}_${loc.pincode}_${loc.area}`}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(loc);
                  setQuery('');
                  setOpen(false);
                }}
                className="w-full px-3 py-2 text-left hover:bg-blue-50/70 flex items-center justify-between gap-2 text-xs cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">
                    {loc.city}{' '}
                    {loc.area && loc.area !== loc.city && (
                      <span className="text-slate-400 font-normal">({loc.area})</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {loc.mandal ? `${loc.mandal} Mandal` : ''}
                    {loc.district ? `${loc.mandal ? ' • ' : ''}${loc.district} Dist` : ''}
                    {loc.state ? ` • ${loc.state}` : ''}
                  </div>
                </div>
                <span className="font-mono font-bold text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full shrink-0">
                  {loc.pincode}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
