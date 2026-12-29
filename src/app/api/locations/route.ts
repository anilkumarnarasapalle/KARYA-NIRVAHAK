import { NextRequest, NextResponse } from 'next/server';
import {
  approximateCoordsForIndiaPlace,
  searchLocations,
  suggestNearestCity,
} from '@/services/location';
import { UserLocation } from '@/types';

interface IndiaPostOffice {
  Name: string;
  BranchType?: string;
  DeliveryStatus?: string;
  Circle?: string;
  District?: string;
  Division?: string;
  Region?: string;
  Block?: string;
  State?: string;
  Country?: string;
  Pincode?: string;
}

interface NominatimResult {
  lat: string;
  lon: string;
  display_name?: string;
  address?: {
    village?: string;
    hamlet?: string;
    suburb?: string;
    town?: string;
    city?: string;
    municipality?: string;
    county?: string;
    state_district?: string;
    state?: string;
    postcode?: string;
  };
}

// Fast in-memory LRU cache to keep All-India PIN/Village/Mandal searches snappy
const locationQueryCache = new Map<string, { ts: number; data: UserLocation[] }>();
const CACHE_TTL_MS = 1000 * 60 * 60; // 1 hour

function cleanBlockName(raw?: string): string {
  const b = String(raw || '').trim();
  if (!b || b.toUpperCase() === 'NA' || b.toLowerCase() === 'not available') return '';
  return b;
}

function dedupeLocations(items: UserLocation[]): UserLocation[] {
  const seen = new Set<string>();
  const out: UserLocation[] = [];
  for (const loc of items) {
    const key = `${loc.city.toLowerCase()}|${(loc.mandal || '').toLowerCase()}|${(loc.district || '').toLowerCase()}|${loc.pincode}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(loc);
  }
  return out;
}

async function fetchJsonTimeout<T>(url: string, timeoutMs = 3500): Promise<T | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'KaryaNirvahak/1.0 (https://karya-nirvahak.vercel.app)',
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function queryIndiaPost(q: string): Promise<UserLocation[]> {
  const trimmed = q.trim();
  const isSixDigitPin = /^[1-8]\d{5}$/.test(trimmed);

  // For multi-word queries like "Chandragiri Tirupati", query India Post by the primary place token
  const tokens = trimmed.split(/[\s,]+/).filter((t) => t.length >= 2);
  const primaryTerm = tokens[0] || trimmed;
  if (!isSixDigitPin && primaryTerm.length < 3) return [];

  const endpoint = isSixDigitPin
    ? `https://api.postalpincode.in/pincode/${encodeURIComponent(trimmed)}`
    : `https://api.postalpincode.in/postoffice/${encodeURIComponent(primaryTerm)}`;

  const json = await fetchJsonTimeout<
    Array<{ Status?: string; PostOffice?: IndiaPostOffice[] | null }>
  >(endpoint, 3800);

  const offices = Array.isArray(json) && json[0]?.Status === 'Success' ? json[0].PostOffice || [] : [];
  if (offices.length === 0) return [];

  const lowerTokens = trimmed
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);

  const filtered = isSixDigitPin
    ? offices
    : offices.filter((po) => {
        const hay = `${po.Name || ''} ${po.Block || ''} ${po.Division || ''} ${po.District || ''} ${po.State || ''} ${po.Pincode || ''}`.toLowerCase();
        return lowerTokens.every((t) => hay.includes(t));
      });

  const targetList = filtered.length > 0 ? filtered : offices;

  return targetList.slice(0, 25).map((po) => {
    const cityName = String(po.Name || po.Block || po.District || 'India').trim();
    const mandal = cleanBlockName(po.Block) || cleanBlockName(po.Division) || cityName;
    const district = String(po.District || '').trim();
    const state = String(po.State || '').trim();
    const pincode = String(po.Pincode || (isSixDigitPin ? trimmed : '')).trim();
    const coords = approximateCoordsForIndiaPlace(pincode, state, district);

    return {
      city: cityName,
      area: `${mandal}${po.BranchType ? ` (${po.BranchType})` : ''}`,
      mandal,
      district,
      state,
      pincode,
      lat: coords.lat,
      lng: coords.lng,
      label: `${cityName} (${pincode})`,
    };
  });
}

async function queryNominatimIndia(q: string): Promise<UserLocation[]> {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
    q
  )}&countrycodes=in&format=json&addressdetails=1&limit=10`;
  const rows = await fetchJsonTimeout<NominatimResult[]>(url, 3200);
  if (!Array.isArray(rows) || rows.length === 0) return [];

  return rows
    .map((r) => {
      const addr = r.address || {};
      const place =
        addr.village ||
        addr.hamlet ||
        addr.town ||
        addr.city ||
        addr.suburb ||
        addr.municipality ||
        addr.county ||
        (r.display_name ? r.display_name.split(',')[0].trim() : '');
      const mandal = (addr.county || addr.municipality || place || '').trim();
      const district = (addr.state_district || addr.city || mandal).replace(/\s+District$/i, '').trim();
      const state = (addr.state || '').trim();
      const pincode = (addr.postcode || '').replace(/\D/g, '').slice(0, 6);
      const lat = parseFloat(r.lat);
      const lng = parseFloat(r.lon);
      if (!place || Number.isNaN(lat) || Number.isNaN(lng)) return null;

      return {
        city: place,
        area: mandal || district || state,
        mandal,
        district,
        state,
        pincode: pincode || '000000',
        lat: Number(lat.toFixed(5)),
        lng: Number(lng.toFixed(5)),
        label: pincode ? `${place} (${pincode})` : `${place}${district ? `, ${district}` : ''}`,
      } as UserLocation;
    })
    .filter((x): x is UserLocation => Boolean(x));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const latParam = searchParams.get('lat');
  const lngParam = searchParams.get('lng');

  // Reverse GPS lookup for any Village / Mandal / District / State / PIN in India
  if (latParam && lngParam && !q) {
    const lat = parseFloat(latParam);
    const lng = parseFloat(lngParam);
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      const revUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`;
      const rev = await fetchJsonTimeout<NominatimResult>(revUrl, 2800);
      if (rev?.address) {
        const a = rev.address;
        const place = a.village || a.hamlet || a.town || a.city || a.suburb || 'Current Location';
        const mandal = (a.county || a.municipality || place).trim();
        const district = (a.state_district || a.city || mandal).replace(/\s+District$/i, '').trim();
        const state = (a.state || 'India').trim();
        const pincode = (a.postcode || '').replace(/\D/g, '').slice(0, 6);
        const loc: UserLocation = {
          city: place,
          area: mandal || district,
          mandal,
          district,
          state,
          pincode: pincode || suggestNearestCity(lat, lng).pincode,
          lat: Number(lat.toFixed(5)),
          lng: Number(lng.toFixed(5)),
          label: pincode ? `${place} (${pincode})` : `${place}, ${district}`,
        };
        return NextResponse.json({ location: loc, locations: [loc], source: 'gps-reverse' });
      }
      const nearest = suggestNearestCity(lat, lng);
      return NextResponse.json({ location: nearest, locations: [nearest], source: 'preset-nearest' });
    }
  }

  if (!q) {
    return NextResponse.json({ locations: searchLocations(''), source: 'presets' });
  }

  const cacheKey = q.toLowerCase();
  const cached = locationQueryCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return NextResponse.json({ locations: cached.data, source: 'cache' });
  }

  const presetMatches = searchLocations(q);
  const isSixDigitPin = /^[1-8]\d{5}$/.test(q);

  // Query India Post first; if sparse or multi-part village/mandal name, query Nominatim in parallel
  const [indiaPostResults, nominatimResults] = await Promise.all([
    queryIndiaPost(q),
    !isSixDigitPin && q.length >= 3 ? queryNominatimIndia(q) : Promise.resolve([]),
  ]);

  const combined = dedupeLocations([
    ...indiaPostResults,
    ...nominatimResults,
    // Keep synthetic PIN fallback last if India Post already returned real villages/post offices
    ...(indiaPostResults.length > 0 && isSixDigitPin
      ? presetMatches.filter((p) => !p.city.startsWith('PIN '))
      : presetMatches),
  ]).slice(0, 20);

  if (locationQueryCache.size > 500) {
    const firstKey = locationQueryCache.keys().next().value;
    if (firstKey) locationQueryCache.delete(firstKey);
  }
  locationQueryCache.set(cacheKey, { ts: Date.now(), data: combined });

  return NextResponse.json({
    locations: combined,
    source: indiaPostResults.length > 0 ? 'india-post' : nominatimResults.length > 0 ? 'osm-india' : 'presets',
  });
}
