import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { flushFirestoreOutbox } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { getCurrentUser, logAudit } from '@/services/auth';
import { haversineKm } from '@/services/location';
import { mapCategoryRow, mapProductRow, mapShopRow } from '@/services/mappers';
import { safeJsonParse } from '@/utils/format';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  ensureSeeded();
  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get('lat') || '13.6288');
  const lng = parseFloat(searchParams.get('lng') || '79.4192');

  const db = getDb();
  const row = db
    .prepare(
      `SELECT s.*,
              (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.is_available = 1) AS available_items_count
       FROM shops s WHERE s.id = ? OR s.slug = ?`
    )
    .get(id, id) as Record<string, unknown> | undefined;

  if (!row) {
    return NextResponse.json({ error: 'Shop not found' }, { status: 404 });
  }

  const shop = mapShopRow(row);
  shop.distanceKm = haversineKm(lat, lng, shop.lat, shop.lng);
  const publicShop = {
    ...shop,
    bankAccountNumber: undefined,
    bankIfsc: undefined,
    bankAccountName: undefined,
    bankName: undefined,
    upiId: undefined,
  };

  const products = (
    db
      .prepare(
        `SELECT p.*, c.name AS category_name, c.icon AS category_icon,
                s.name AS shop_name, s.rating AS shop_rating, s.city AS shop_city, s.area AS shop_area, s.verified AS shop_verified
         FROM products p
         JOIN categories c ON c.id = p.category_id
         JOIN shops s ON s.id = p.shop_id
         WHERE p.shop_id = ?
         ORDER BY p.featured DESC, p.booking_count DESC`
      )
      .all(shop.id) as Array<Record<string, unknown>>
  ).map(mapProductRow);

  const categories = (
    db
      .prepare(
        `SELECT DISTINCT c.* FROM categories c
         JOIN products p ON p.category_id = c.id
         WHERE p.shop_id = ?
         ORDER BY c.sort_order ASC`
      )
      .all(shop.id) as Array<Record<string, unknown>>
  ).map(mapCategoryRow);

  const reviewRows = db
    .prepare(
      `SELECT r.*, u.name AS user_name, p.name AS product_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       LEFT JOIN products p ON p.id = r.product_id
       WHERE r.shop_id = ?
       ORDER BY r.created_at DESC`
    )
    .all(shop.id) as Array<Record<string, unknown>>;

  const reviews = reviewRows.map((r) => ({
    id: String(r.id),
    orderId: String(r.order_id),
    userId: String(r.user_id),
    shopId: String(r.shop_id),
    productId: r.product_id ? String(r.product_id) : null,
    shopRating: Number(r.shop_rating),
    productRating: Number(r.product_rating),
    deliveryRating: Number(r.delivery_rating),
    overallRating: Number(r.overall_rating),
    comment: String(r.comment),
    images: safeJsonParse<string[]>(String(r.images || '[]'), []),
    verifiedRental: Boolean(r.verified_rental),
    vendorReply: r.vendor_reply ? String(r.vendor_reply) : null,
    vendorRepliedAt: r.vendor_replied_at ? String(r.vendor_replied_at) : null,
    userName: String(r.user_name),
    productName: r.product_name ? String(r.product_name) : undefined,
    createdAt: String(r.created_at),
  }));

  return NextResponse.json({ shop: publicShop, products, categories, reviews });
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
  const existing = db.prepare('SELECT * FROM shops WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return NextResponse.json({ error: 'Shop not found' }, { status: 404 });

  if (existing.owner_id !== user.id && user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  db.prepare(
    `UPDATE shops SET
      name = ?, description = ?, logo_url = ?, banner_url = ?, gallery_images = ?,
      address = ?, city = ?, area = ?, pincode = ?, lat = ?, lng = ?, phone = ?, email = ?, open_hours = ?,
      delivery_available = ?, delivery_base_charge = ?, delivery_per_km = ?, free_delivery_above = ?,
      temporary_closed = ?, cancellation_policy = ?,
      service_types = ?, catering_diet_type = ?,
      bank_account_name = ?, bank_name = ?, bank_account_number = ?, bank_ifsc = ?, upi_id = ?
     WHERE id = ?`
  ).run(
    String(body.name ?? existing.name),
    String(body.description ?? existing.description),
    String(body.logoUrl ?? existing.logo_url),
    String(body.bannerUrl ?? existing.banner_url),
    body.galleryImages ? JSON.stringify(body.galleryImages) : String(existing.gallery_images),
    String(body.address ?? existing.address),
    String(body.city ?? existing.city),
    String(body.area ?? existing.area),
    String(body.pincode ?? existing.pincode),
    body.lat !== undefined && body.lat !== '' ? Number(body.lat) : Number(existing.lat),
    body.lng !== undefined && body.lng !== '' ? Number(body.lng) : Number(existing.lng),
    String(body.phone ?? existing.phone),
    String(body.email ?? existing.email),
    String(body.openHours ?? existing.open_hours),
    body.deliveryAvailable !== undefined ? (body.deliveryAvailable ? 1 : 0) : Number(existing.delivery_available),
    body.deliveryBaseCharge !== undefined ? Number(body.deliveryBaseCharge) : Number(existing.delivery_base_charge),
    body.deliveryPerKm !== undefined ? Number(body.deliveryPerKm) : Number(existing.delivery_per_km),
    body.freeDeliveryAbove !== undefined ? Number(body.freeDeliveryAbove) : Number(existing.free_delivery_above),
    body.temporaryClosed !== undefined ? (body.temporaryClosed ? 1 : 0) : Number(existing.temporary_closed),
    String(body.cancellationPolicy ?? existing.cancellation_policy),
    body.serviceTypes ? JSON.stringify(body.serviceTypes) : String(existing.service_types || '["rentals"]'),
    String(body.cateringDietType ?? existing.catering_diet_type ?? 'both'),
    String(body.bankAccountName ?? existing.bank_account_name ?? ''),
    String(body.bankName ?? existing.bank_name ?? ''),
    String(body.bankAccountNumber ?? existing.bank_account_number ?? ''),
    String(body.bankIfsc ?? existing.bank_ifsc ?? ''),
    String(body.upiId ?? existing.upi_id ?? ''),
    id
  );

  logAudit(user.id, user.role, 'SHOP_UPDATED', 'shop', id, 'Updated shop profile/settings');
  await flushFirestoreOutbox();
  const updated = db.prepare('SELECT * FROM shops WHERE id = ?').get(id) as Record<string, unknown>;
  return NextResponse.json({ shop: mapShopRow(updated) });
}
