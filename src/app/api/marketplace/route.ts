import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { syncLatestFromFirestoreIfNeeded } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { haversineKm } from '@/services/location';
import { mapCategoryRow, mapProductRow, mapShopRow } from '@/services/mappers';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  ensureSeeded();
  await syncLatestFromFirestoreIfNeeded(5000);
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get('lat') || '13.6288');
  const lng = parseFloat(searchParams.get('lng') || '79.4192');

  const db = getDb();

  const categories = (
    db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all() as Array<Record<string, unknown>>
  ).map(mapCategoryRow);

  const banners = db
    .prepare('SELECT * FROM banners WHERE active = 1 ORDER BY sort_order ASC')
    .all() as Array<Record<string, unknown>>;

  const coupons = db
    .prepare('SELECT * FROM coupons WHERE active = 1 ORDER BY discount_percent DESC')
    .all() as Array<Record<string, unknown>>;

  const shopRows = db
    .prepare(
      `SELECT s.*,
              (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.is_available = 1) AS available_items_count
       FROM shops s
       WHERE s.status = 'approved'`
    )
    .all() as Array<Record<string, unknown>>;

  const shopsWithDist = shopRows.map((row) => {
    const shop = mapShopRow(row);
    shop.distanceKm = haversineKm(lat, lng, shop.lat, shop.lng);
    const cats = db
      .prepare(
        `SELECT DISTINCT c.name FROM categories c
         JOIN products p ON p.category_id = c.id
         WHERE p.shop_id = ? LIMIT 4`
      )
      .all(shop.id) as Array<{ name: string }>;
    shop.categories = cats.map((c) => c.name);
    return shop;
  });

  const nearbyShops = [...shopsWithDist].sort((a, b) => (a.distanceKm || 0) - (b.distanceKm || 0));
  const bestRatedShops = [...shopsWithDist].sort((a, b) => b.rating - a.rating);

  const productRows = db
    .prepare(
      `SELECT p.*, s.name AS shop_name, s.rating AS shop_rating, s.city AS shop_city, s.area AS shop_area,
              s.verified AS shop_verified, s.lat AS shop_lat, s.lng AS shop_lng,
              c.name AS category_name, c.icon AS category_icon
       FROM products p
       JOIN shops s ON s.id = p.shop_id
       JOIN categories c ON c.id = p.category_id
       WHERE s.status = 'approved' AND p.is_available = 1`
    )
    .all() as Array<Record<string, unknown>>;

  const allProducts = productRows.map((r) => {
    const p = mapProductRow(r);
    p.distanceKm = haversineKm(lat, lng, Number(r.shop_lat), Number(r.shop_lng));
    return p;
  });

  const featuredHalls = allProducts.filter((p) => p.listingType === 'hall').slice(0, 4);
  const featuredCatering = allProducts.filter((p) => p.listingType === 'catering').slice(0, 4);
  const featuredStudios = allProducts
    .filter((p) => p.listingType === 'studio')
    .sort((a, b) => b.rating - a.rating || (a.distanceKm || 0) - (b.distanceKm || 0))
    .slice(0, 4);
  const topRatedStudios = shopsWithDist
    .filter((s) => (s.serviceTypes || []).includes('studio'))
    .sort((a, b) => b.rating - a.rating || (a.distanceKm || 0) - (b.distanceKm || 0));

  const trendingRentals = allProducts
    .filter((p) => (p.listingType || 'rental') === 'rental')
    .sort((a, b) => b.bookingCount - a.bookingCount)
    .slice(0, 10);

  const recentlyAdded = [...allProducts]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8);

  return NextResponse.json({
    categories,
    banners,
    coupons,
    nearbyShops,
    bestRatedShops,
    featuredHalls,
    featuredCatering,
    featuredStudios,
    topRatedStudios,
    trendingRentals,
    recentlyAdded,
  });
}
