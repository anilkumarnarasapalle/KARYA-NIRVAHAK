import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { ensureSeeded } from '@/database/seed';
import {
  getMonthlyCalendarAvailability,
  getProductAvailabilityForRange,
} from '@/services/availability';
import { getCurrentUser, logAudit } from '@/services/auth';
import { haversineKm } from '@/services/location';
import { mapProductRow, mapShopRow } from '@/services/mappers';
import { safeJsonParse } from '@/utils/format';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  ensureSeeded();
  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const startDate = searchParams.get('startDate') || new Date().toISOString().slice(0, 10);
  const endDate = searchParams.get('endDate') || startDate;
  const now = new Date();
  const year = parseInt(searchParams.get('year') || String(now.getFullYear()), 10);
  const month = parseInt(searchParams.get('month') || String(now.getMonth() + 1), 10);
  const lat = parseFloat(searchParams.get('lat') || '13.6288');
  const lng = parseFloat(searchParams.get('lng') || '79.4192');

  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.*, s.name AS shop_name, s.rating AS shop_rating, s.city AS shop_city, s.area AS shop_area,
              s.verified AS shop_verified, c.name AS category_name, c.icon AS category_icon
       FROM products p
       JOIN shops s ON s.id = p.shop_id
       JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;

  if (!row) {
    return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  }

  const product = mapProductRow(row);
  const shopRow = db.prepare('SELECT * FROM shops WHERE id = ?').get(product.shopId) as Record<string, unknown>;
  const shop = mapShopRow(shopRow);
  shop.distanceKm = haversineKm(lat, lng, shop.lat, shop.lng);
  product.distanceKm = shop.distanceKm;

  const availability = getProductAvailabilityForRange(product.id, startDate, endDate);
  const calendar = getMonthlyCalendarAvailability(product.id, year, month);

  const related = (
    db
      .prepare(
        `SELECT p.*, s.name AS shop_name, s.rating AS shop_rating, s.city AS shop_city, s.area AS shop_area,
                s.verified AS shop_verified, c.name AS category_name, c.icon AS category_icon
         FROM products p
         JOIN shops s ON s.id = p.shop_id
         JOIN categories c ON c.id = p.category_id
         WHERE p.category_id = ? AND p.id != ? AND s.status = 'approved'
         LIMIT 4`
      )
      .all(product.categoryId, product.id) as Array<Record<string, unknown>>
  ).map(mapProductRow);

  const reviews = (
    db
      .prepare(
        `SELECT r.*, u.name AS user_name
         FROM reviews r JOIN users u ON u.id = r.user_id
         WHERE r.product_id = ? OR r.shop_id = ?
         ORDER BY r.created_at DESC LIMIT 8`
      )
      .all(product.id, product.shopId) as Array<Record<string, unknown>>
  ).map((r) => ({
    id: String(r.id),
    userName: String(r.user_name),
    overallRating: Number(r.overall_rating),
    comment: String(r.comment),
    images: safeJsonParse<string[]>(String(r.images || '[]'), []),
    verifiedRental: Boolean(r.verified_rental),
    vendorReply: r.vendor_reply ? String(r.vendor_reply) : null,
    createdAt: String(r.created_at),
  }));

  return NextResponse.json({ product, shop, availability, calendar, related, reviews });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const db = getDb();
  const prod = db
    .prepare(
      `SELECT p.*, s.owner_id FROM products p JOIN shops s ON s.id = p.shop_id WHERE p.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;

  if (!prod) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  if (prod.owner_id !== user.id && user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  db.prepare(
    `UPDATE products SET
      name = ?, category_id = ?, description = ?, images = ?,
      rental_price = ?, pricing_unit = ?, security_deposit = ?,
      total_quantity = ?, maintenance_quantity = ?, damaged_quantity = ?, min_quantity = ?,
      dimensions = ?, size = ?, capacity = ?, color = ?, material = ?,
      delivery_charge = ?, setup_available = ?, setup_charge = ?,
      cancellation_rules = ?, is_available = ?, featured = ?
     WHERE id = ?`
  ).run(
    String(body.name ?? prod.name),
    String(body.categoryId ?? prod.category_id),
    String(body.description ?? prod.description),
    body.images ? JSON.stringify(body.images) : String(prod.images),
    body.rentalPrice !== undefined ? Number(body.rentalPrice) : Number(prod.rental_price),
    body.pricingUnit === 'event' || body.pricingUnit === 'day' ? body.pricingUnit : String(prod.pricing_unit),
    body.securityDeposit !== undefined ? Number(body.securityDeposit) : Number(prod.security_deposit),
    body.totalQuantity !== undefined ? Math.max(0, Number(body.totalQuantity)) : Number(prod.total_quantity),
    body.maintenanceQuantity !== undefined ? Math.max(0, Number(body.maintenanceQuantity)) : Number(prod.maintenance_quantity),
    body.damagedQuantity !== undefined ? Math.max(0, Number(body.damagedQuantity)) : Number(prod.damaged_quantity),
    body.minQuantity !== undefined ? Math.max(1, Number(body.minQuantity)) : Number(prod.min_quantity),
    String(body.dimensions ?? prod.dimensions),
    String(body.size ?? prod.size),
    String(body.capacity ?? prod.capacity),
    String(body.color ?? prod.color),
    String(body.material ?? prod.material),
    body.deliveryCharge !== undefined ? Number(body.deliveryCharge) : Number(prod.delivery_charge),
    body.setupAvailable !== undefined ? (body.setupAvailable ? 1 : 0) : Number(prod.setup_available),
    body.setupCharge !== undefined ? Number(body.setupCharge) : Number(prod.setup_charge),
    String(body.cancellationRules ?? prod.cancellation_rules),
    body.isAvailable !== undefined ? (body.isAvailable ? 1 : 0) : Number(prod.is_available),
    body.featured !== undefined && user.role === 'admin' ? (body.featured ? 1 : 0) : Number(prod.featured),
    id
  );

  logAudit(user.id, user.role, 'PRODUCT_UPDATED', 'product', id, 'Updated product inventory/details');
  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>;
  return NextResponse.json({ product: mapProductRow(updated) });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const db = getDb();
  const prod = db
    .prepare(`SELECT p.id, s.owner_id FROM products p JOIN shops s ON s.id = p.shop_id WHERE p.id = ?`)
    .get(id) as { id: string; owner_id: string } | undefined;

  if (!prod) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  if (prod.owner_id !== user.id && user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  db.prepare('UPDATE products SET is_available = 0 WHERE id = ?').run(id);
  logAudit(user.id, user.role, 'PRODUCT_DISABLED', 'product', id, 'Marked product unavailable');
  return NextResponse.json({ ok: true });
}
