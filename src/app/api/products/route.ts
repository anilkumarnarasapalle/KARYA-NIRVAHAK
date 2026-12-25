import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { flushFirestoreOutbox } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { getProductAvailabilityForRange } from '@/services/availability';
import { getCurrentUser, logAudit } from '@/services/auth';
import { haversineKm } from '@/services/location';
import { mapProductRow } from '@/services/mappers';
import { generateId, slugify } from '@/utils/format';

export async function GET(req: NextRequest) {
  ensureSeeded();
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get('lat') || '13.6288');
  const lng = parseFloat(searchParams.get('lng') || '79.4192');
  const q = (searchParams.get('q') || '').trim().toLowerCase();
  const category = searchParams.get('category') || '';
  const shopId = searchParams.get('shopId') || '';
  const minPrice = parseFloat(searchParams.get('minPrice') || '0');
  const maxPrice = parseFloat(searchParams.get('maxPrice') || '9999999');
  const minRating = parseFloat(searchParams.get('minRating') || '0');
  const maxDistance = parseFloat(searchParams.get('maxDistance') || '1000');
  const minQty = parseInt(searchParams.get('minQty') || '0', 10);
  const deliveryOnly = searchParams.get('delivery') === '1';
  const color = (searchParams.get('color') || '').trim().toLowerCase();
  const material = (searchParams.get('material') || '').trim().toLowerCase();
  const pricingUnit = searchParams.get('pricingUnit') || '';
  const listingType = searchParams.get('listingType') || '';
  const diet = searchParams.get('diet') || '';
  const minCapacity = parseInt(searchParams.get('minCapacity') || '0', 10);
  const acOnly = searchParams.get('acOnly') === '1';
  const coverageType = (searchParams.get('coverageType') || '').trim().toLowerCase();
  const startDate = searchParams.get('startDate') || '';
  const endDate = searchParams.get('endDate') || startDate;
  const sort = searchParams.get('sort') || 'relevance';

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT p.*, s.name AS shop_name, s.rating AS shop_rating, s.city AS shop_city, s.area AS shop_area,
              s.verified AS shop_verified, s.lat AS shop_lat, s.lng AS shop_lng, s.delivery_available,
              c.name AS category_name, c.slug AS category_slug, c.icon AS category_icon
       FROM products p
       JOIN shops s ON s.id = p.shop_id
       JOIN categories c ON c.id = p.category_id
       WHERE s.status = 'approved' AND p.is_available = 1`
    )
    .all() as Array<Record<string, unknown>>;

  let products = rows.map((r) => {
    const p = mapProductRow(r);
    p.distanceKm = haversineKm(lat, lng, Number(r.shop_lat), Number(r.shop_lng));
    if (startDate) {
      const avail = getProductAvailabilityForRange(p.id, startDate, endDate);
      p.dateAvailableQty = avail.availableQuantity;
    } else {
      p.dateAvailableQty = p.availableQuantity;
    }
    return {
      ...p,
      categorySlug: String(r.category_slug),
      deliveryAvailable: Boolean(r.delivery_available),
    };
  });

  if (q) {
    products = products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q) ||
        (p.shopName || '').toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.color.toLowerCase().includes(q)
    );
  }
  if (category) {
    products = products.filter((p) => p.categoryId === category || p.categorySlug === category);
  }
  if (shopId) {
    products = products.filter((p) => p.shopId === shopId);
  }
  if (minPrice > 0) products = products.filter((p) => p.rentalPrice >= minPrice);
  if (maxPrice < 9999999) products = products.filter((p) => p.rentalPrice <= maxPrice);
  if (minRating > 0) products = products.filter((p) => p.rating >= minRating);
  if (maxDistance < 1000) products = products.filter((p) => (p.distanceKm || 0) <= maxDistance);
  if (minQty > 0) products = products.filter((p) => (p.dateAvailableQty ?? p.availableQuantity) >= minQty);
  if (deliveryOnly) products = products.filter((p) => p.deliveryAvailable);
  if (color) products = products.filter((p) => p.color.toLowerCase().includes(color));
  if (material) products = products.filter((p) => p.material.toLowerCase().includes(material));
  if (pricingUnit === 'day' || pricingUnit === 'event') {
    products = products.filter((p) => p.pricingUnit === pricingUnit);
  }
  if (listingType) {
    products = products.filter((p) => (p.listingType || 'rental') === listingType);
  }
  if (diet) {
    products = products.filter((p) => p.cateringDiet === 'both' || p.cateringDiet === diet);
  }
  if (minCapacity > 0) {
    products = products.filter((p) => (p.hallCapacity || 0) >= minCapacity);
  }
  if (acOnly) {
    products = products.filter((p) => p.hallAc);
  }
  if (coverageType) {
    products = products.filter((p) =>
      (p.studioCoverageTypes || []).some((ct) => ct.toLowerCase().includes(coverageType))
    );
  }

  switch (sort) {
    case 'price_low':
      products.sort((a, b) => a.rentalPrice - b.rentalPrice);
      break;
    case 'price_high':
      products.sort((a, b) => b.rentalPrice - a.rentalPrice);
      break;
    case 'rating':
      products.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      break;
    case 'distance':
      products.sort((a, b) => (a.distanceKm || 0) - (b.distanceKm || 0));
      break;
    case 'popularity':
      products.sort((a, b) => b.bookingCount - a.bookingCount);
      break;
    case 'relevance':
    default:
      products.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.bookingCount - a.bookingCount);
      break;
  }

  return NextResponse.json({ products, total: products.length });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user || (user.role !== 'vendor' && user.role !== 'admin')) {
    return NextResponse.json({ error: 'Vendor access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const db = getDb();
    const shop = db
      .prepare(user.role === 'admin' && body.shopId ? 'SELECT * FROM shops WHERE id = ?' : 'SELECT * FROM shops WHERE owner_id = ?')
      .get(user.role === 'admin' && body.shopId ? body.shopId : user.id) as Record<string, unknown> | undefined;

    if (!shop) {
      return NextResponse.json({ error: 'Register your shop first before adding products.' }, { status: 400 });
    }

    const name = String(body.name || '').trim();
    const categoryId = String(body.categoryId || '').trim();
    const rentalPrice = Number(body.rentalPrice || 0);
    const totalQuantity = Math.max(1, Number(body.totalQuantity || 1));

    if (!name || !categoryId || rentalPrice <= 0) {
      return NextResponse.json(
        { error: 'Product name, category, and positive rental price are required.' },
        { status: 400 }
      );
    }

    const prodId = generateId('prod');
    const images: string[] =
      Array.isArray(body.images) && body.images.length > 0
        ? body.images
        : [`/api/artwork?title=${encodeURIComponent(name)}&sub=${encodeURIComponent(`₹${rentalPrice}/${body.pricingUnit || 'day'}`)}&theme=shop&icon=📦`];

    const listingType = ['rental', 'hall', 'catering', 'studio'].includes(String(body.listingType))
      ? String(body.listingType)
      : 'rental';

    db.prepare(
      `INSERT INTO products (id, shop_id, category_id, name, slug, description, images,
        rental_price, pricing_unit, security_deposit, total_quantity, maintenance_quantity, damaged_quantity, min_quantity,
        dimensions, size, capacity, color, material, delivery_charge, setup_available, setup_charge,
        cancellation_rules, rental_conditions, is_available,
        listing_type, hall_capacity, hall_dining_capacity, hall_ac, hall_parking, hall_rooms, hall_amenities,
        catering_diet, catering_menu_items, catering_tiers,
        studio_coverage_types, studio_hours, studio_team_size, studio_deliverables, studio_addons)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      prodId,
      String(shop.id),
      categoryId,
      name,
      slugify(name),
      String(body.description || 'Commercial-grade event rental / service listing.'),
      JSON.stringify(images),
      rentalPrice,
      body.pricingUnit === 'event' ? 'event' : 'day',
      Number(body.securityDeposit || 0),
      totalQuantity,
      Number(body.maintenanceQuantity || 0),
      Number(body.damagedQuantity || 0),
      Math.max(1, Number(body.minQuantity || 1)),
      String(body.dimensions || 'Standard'),
      String(body.size || 'Standard'),
      String(body.capacity || 'Standard'),
      String(body.color || 'Standard'),
      String(body.material || 'Commercial Grade'),
      Number(body.deliveryCharge || 0),
      body.setupAvailable !== false ? 1 : 0,
      Number(body.setupCharge || 0),
      String(body.cancellationRules || 'Full advance refund if cancelled 48h prior.'),
      String(body.rentalConditions || 'Handle with care.'),
      body.isAvailable !== false ? 1 : 0,
      listingType,
      Number(body.hallCapacity || 0),
      Number(body.hallDiningCapacity || 0),
      body.hallAc ? 1 : 0,
      body.hallParking ? 1 : 0,
      Number(body.hallRooms || 0),
      JSON.stringify(Array.isArray(body.hallAmenities) ? body.hallAmenities : []),
      String(body.cateringDiet || 'both'),
      JSON.stringify(Array.isArray(body.cateringMenuItems) ? body.cateringMenuItems : []),
      JSON.stringify(Array.isArray(body.cateringTiers) ? body.cateringTiers : []),
      JSON.stringify(Array.isArray(body.studioCoverageTypes) ? body.studioCoverageTypes : []),
      String(body.studioHours || '8 Hours'),
      String(body.studioTeamSize || '2 Photographers + 1 Videographer'),
      JSON.stringify(Array.isArray(body.studioDeliverables) ? body.studioDeliverables : []),
      JSON.stringify(Array.isArray(body.studioAddons) ? body.studioAddons : [])
    );

    logAudit(user.id, user.role, 'PRODUCT_CREATED', 'product', prodId, `Added product ${name}`);
    await flushFirestoreOutbox();
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(prodId) as Record<string, unknown>;
    return NextResponse.json({ product: mapProductRow(row) }, { status: 201 });
  } catch (err) {
    console.error('Product create error:', err);
    return NextResponse.json({ error: 'Failed to create product.' }, { status: 500 });
  }
}
