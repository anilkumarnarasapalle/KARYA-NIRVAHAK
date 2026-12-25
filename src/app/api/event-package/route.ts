import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { ensureSeeded } from '@/database/seed';
import { haversineKm } from '@/services/location';
import { mapProductRow } from '@/services/mappers';
import { buildEventPackageSuggestions } from '@/services/pricing';

export async function GET(req: NextRequest) {
  ensureSeeded();
  const { searchParams } = new URL(req.url);
  const eventType = searchParams.get('eventType') || 'Wedding';
  const guests = parseInt(searchParams.get('guests') || '250', 10);
  const days = Math.max(1, parseInt(searchParams.get('days') || '1', 10));
  const lat = parseFloat(searchParams.get('lat') || '13.6288');
  const lng = parseFloat(searchParams.get('lng') || '79.4192');

  const suggestions = buildEventPackageSuggestions(eventType, guests);
  const db = getDb();

  const packageItems = suggestions
    .map((sug) => {
      const rows = db
        .prepare(
          `SELECT p.*, s.name AS shop_name, s.rating AS shop_rating, s.city AS shop_city, s.area AS shop_area,
                  s.verified AS shop_verified, s.lat AS shop_lat, s.lng AS shop_lng,
                  c.name AS category_name, c.icon AS category_icon
           FROM products p
           JOIN categories c ON c.id = p.category_id
           JOIN shops s ON s.id = p.shop_id
           WHERE c.slug = ? AND s.status = 'approved' AND p.is_available = 1
           ORDER BY p.featured DESC, p.rating DESC
           LIMIT 3`
        )
        .all(sug.categorySlug) as Array<Record<string, unknown>>;

      const matches = rows.map((r) => {
        const p = mapProductRow(r);
        p.distanceKm = haversineKm(lat, lng, Number(r.shop_lat), Number(r.shop_lng));
        return p;
      });
      const best = matches[0] || null;
      const qty = best ? Math.max(best.minQuantity, Math.min(best.availableQuantity, sug.recommendedQty)) : sug.recommendedQty;

      return {
        ...sug,
        recommendedQty: qty,
        selectedProduct: best,
        alternatives: matches,
        estimatedLineRental: best
          ? best.rentalPrice * qty * (best.pricingUnit === 'event' ? 1 : days)
          : 0,
        estimatedDeposit: best ? best.securityDeposit * qty : 0,
      };
    })
    .filter((item) => item.selectedProduct !== null);

  return NextResponse.json({ eventType, guests, days, packageItems });
}
