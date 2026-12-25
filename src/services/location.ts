import { UserLocation } from '@/types';

export const PRESET_LOCATIONS: UserLocation[] = [
  { city: 'Tirupati', area: 'Korlagunta & Town Club', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517501', lat: 13.6288, lng: 79.4192, label: 'Tirupati (517501)' },
  { city: 'Tirupati', area: 'Tiruchanoor Road', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517503', lat: 13.6105, lng: 79.4480, label: 'Tiruchanoor, Tirupati (517503)' },
  { city: 'Tirupati', area: 'SVU Campus & Alipiri', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517502', lat: 13.6355, lng: 79.4030, label: 'Alipiri, Tirupati (517502)' },
  { city: 'Tirupati', area: 'Karakambadi & Kapila Theertham', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517507', lat: 13.6490, lng: 79.4520, label: 'Karakambadi, Tirupati (517507)' },
  { city: 'Renigunta', area: 'Renigunta Junction', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517520', lat: 13.6502, lng: 79.5125, label: 'Renigunta (517520)' },
  { city: 'Chandragiri', area: 'Chandragiri Bypass', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517101', lat: 13.5880, lng: 79.3180, label: 'Chandragiri (517101)' },
  { city: 'Srikalahasti', area: 'Temple Town', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517644', lat: 13.7498, lng: 79.6984, label: 'Srikalahasti (517644)' },
  { city: 'Chittoor', area: 'Gandhi Road', district: 'Chittoor', state: 'Andhra Pradesh', pincode: '517001', lat: 13.2172, lng: 79.1003, label: 'Chittoor (517001)' },
  { city: 'Madanapalle', area: 'CTM Road', district: 'Annamayya', state: 'Andhra Pradesh', pincode: '517325', lat: 13.5503, lng: 78.5029, label: 'Madanapalle (517325)' },
  { city: 'Nellore', area: 'Magunta Layout', district: 'SPSR Nellore', state: 'Andhra Pradesh', pincode: '524003', lat: 14.4426, lng: 79.9865, label: 'Nellore (524003)' },
  { city: 'Kadapa', area: 'Seven Roads Circle', district: 'YSR Kadapa', state: 'Andhra Pradesh', pincode: '516001', lat: 14.4673, lng: 78.8242, label: 'Kadapa (516001)' },
  { city: 'Vijayawada', area: 'Benz Circle', district: 'NTR', state: 'Andhra Pradesh', pincode: '520010', lat: 16.5062, lng: 80.6480, label: 'Vijayawada (520010)' },
  { city: 'Guntur', area: 'Brodipet', district: 'Guntur', state: 'Andhra Pradesh', pincode: '522002', lat: 16.3067, lng: 80.4365, label: 'Guntur (522002)' },
  { city: 'Visakhapatnam', area: 'MVP Colony', district: 'Visakhapatnam', state: 'Andhra Pradesh', pincode: '530017', lat: 17.7386, lng: 83.3372, label: 'Visakhapatnam (530017)' },
  { city: 'Kurnool', area: 'Raj Vihar Circle', district: 'Kurnool', state: 'Andhra Pradesh', pincode: '518001', lat: 15.8281, lng: 78.0373, label: 'Kurnool (518001)' },
  { city: 'Anantapur', area: 'Clock Tower', district: 'Anantapuramu', state: 'Andhra Pradesh', pincode: '515001', lat: 14.6819, lng: 77.6006, label: 'Anantapur (515001)' },
  { city: 'Hyderabad', area: 'Madhapur & HITEC City', district: 'Rangareddy', state: 'Telangana', pincode: '500081', lat: 17.4486, lng: 78.3908, label: 'Hyderabad (500081)' },
  { city: 'Warangal', area: 'Hanamkonda', district: 'Hanumakonda', state: 'Telangana', pincode: '506001', lat: 17.9689, lng: 79.5941, label: 'Warangal (506001)' },
  { city: 'Bengaluru', area: 'Indiranagar', district: 'Bengaluru Urban', state: 'Karnataka', pincode: '560038', lat: 12.9784, lng: 77.6408, label: 'Bengaluru (560038)' },
  { city: 'Mysuru', area: 'Vijayanagar', district: 'Mysuru', state: 'Karnataka', pincode: '570017', lat: 12.3375, lng: 76.6150, label: 'Mysuru (570017)' },
  { city: 'Chennai', area: 'T. Nagar', district: 'Chennai', state: 'Tamil Nadu', pincode: '600017', lat: 13.0418, lng: 80.2341, label: 'Chennai (600017)' },
  { city: 'Vellore', area: 'Katpadi', district: 'Vellore', state: 'Tamil Nadu', pincode: '632007', lat: 12.9698, lng: 79.1559, label: 'Vellore (632007)' },
  { city: 'Coimbatore', area: 'RS Puram', district: 'Coimbatore', state: 'Tamil Nadu', pincode: '641002', lat: 11.0085, lng: 76.9510, label: 'Coimbatore (641002)' },
  { city: 'Pune', area: 'Kothrud', district: 'Pune', state: 'Maharashtra', pincode: '411038', lat: 18.5074, lng: 73.8077, label: 'Pune (411038)' },
  { city: 'Mumbai', area: 'Andheri West', district: 'Mumbai Suburban', state: 'Maharashtra', pincode: '400053', lat: 19.1363, lng: 72.8277, label: 'Mumbai (400053)' },
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function suggestNearestCity(lat: number, lng: number): UserLocation & { distanceKm: number } {
  let best = PRESET_LOCATIONS[0];
  let bestDist = Infinity;
  for (const loc of PRESET_LOCATIONS) {
    const d = haversineKm(lat, lng, loc.lat, loc.lng);
    if (d < bestDist) {
      bestDist = d;
      best = loc;
    }
  }
  return { ...best, distanceKm: bestDist };
}

export function searchLocations(query: string): UserLocation[] {
  const q = query.trim().toLowerCase();
  if (!q) return PRESET_LOCATIONS.slice(0, 8);

  const tokens = q.split(/[\s,]+/).filter(Boolean);
  const matches = PRESET_LOCATIONS.filter((loc) => {
    const haystack = `${loc.city} ${loc.area} ${loc.district || ''} ${loc.state || ''} ${loc.pincode}`.toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });

  if (matches.length > 0) return matches.slice(0, 10);

  // If 3-6 digit PIN prefix matches
  if (/^\d{3,6}$/.test(q)) {
    const pinPrefix = PRESET_LOCATIONS.filter((l) => l.pincode.startsWith(q.slice(0, 3)));
    if (/^\d{6}$/.test(q)) {
      const base = pinPrefix[0] || PRESET_LOCATIONS[0];
      const offset = (parseInt(q.slice(-2), 10) - 50) * 0.002;
      return [
        {
          city: base.city,
          area: `PIN ${q}`,
          district: base.district || 'Tirupati',
          state: base.state || 'Andhra Pradesh',
          pincode: q,
          lat: base.lat + offset,
          lng: base.lng + offset,
          label: `${base.city} (${q})`,
        },
        ...pinPrefix.slice(0, 4),
      ];
    }
    return pinPrefix.slice(0, 8);
  }

  return [];
}

export function resolveLocationQuery(query: string): UserLocation | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const exact = PRESET_LOCATIONS.find(
    (loc) =>
      loc.pincode.toLowerCase() === q ||
      loc.city.toLowerCase() === q ||
      loc.label.toLowerCase() === q
  );
  if (exact) return exact;

  const searched = searchLocations(query);
  if (searched.length > 0) return searched[0];

  if (/^\d{6}$/.test(q)) {
    const offset = (parseInt(q.slice(-2), 10) - 50) * 0.002;
    return {
      city: 'Tirupati',
      area: `PIN ${q}`,
      district: 'Tirupati',
      state: 'Andhra Pradesh',
      pincode: q,
      lat: 13.6288 + offset,
      lng: 79.4192 + offset,
      label: `PIN ${q} (Tirupati Region)`,
    };
  }
  return null;
}

export function getGoogleMapsPinUrl(lat: number, lng: number, label?: string): string {
  const q = label ? `${lat},${lng} (${label})` : `${lat},${lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function getGoogleMapsDirectionsUrl(
  destLat: number,
  destLng: number,
  originLat?: number,
  originLng?: number
): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${destLat},${destLng}`,
    travelmode: 'driving',
  });
  if (originLat !== undefined && originLng !== undefined) {
    params.set('origin', `${originLat},${originLng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function getGoogleMapsEmbedUrl(lat: number, lng: number, zoom = 15): string {
  return `https://maps.google.com/maps?q=${lat},${lng}&z=${zoom}&output=embed`;
}

export function getMapplsPinUrl(lat: number, lng: number, label?: string): string {
  const q = label ? encodeURIComponent(label) : `${lat},${lng}`;
  return `https://maps.mappls.com/?lat=${lat}&lng=${lng}&q=${q}`;
}

export function getMapplsDirectionsUrl(
  destLat: number,
  destLng: number,
  originLat?: number,
  originLng?: number
): string {
  if (originLat !== undefined && originLng !== undefined) {
    return `https://maps.mappls.com/direction/${originLat},${originLng}/${destLat},${destLng}`;
  }
  return `https://maps.mappls.com/?lat=${destLat}&lng=${destLng}`;
}
