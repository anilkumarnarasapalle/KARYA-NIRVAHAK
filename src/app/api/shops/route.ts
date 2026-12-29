import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { flushFirestoreOutbox, syncLatestFromFirestoreIfNeeded, syncRowToFirestoreNow } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { getCurrentUser, logAudit } from '@/services/auth';
import { haversineKm, resolveLocationQuery } from '@/services/location';
import { mapShopRow } from '@/services/mappers';
import { loadPlatformSettings } from '@/services/platformSettings';
import { generateId, slugify } from '@/utils/format';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  ensureSeeded();
  await syncLatestFromFirestoreIfNeeded(5000);
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get('lat') || '13.6288');
  const lng = parseFloat(searchParams.get('lng') || '79.4192');
  const q = (searchParams.get('q') || '').trim().toLowerCase();
  const sort = searchParams.get('sort') || 'nearest';
  const category = searchParams.get('category') || '';
  const serviceType = searchParams.get('serviceType') || '';
  const diet = searchParams.get('diet') || '';
  const minRating = parseFloat(searchParams.get('minRating') || '0');
  const maxDistance = parseFloat(searchParams.get('maxDistance') || '1000');
  const deliveryOnly = searchParams.get('delivery') === '1';

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT s.*,
              (SELECT COALESCE(SUM(p.total_quantity - p.maintenance_quantity - p.damaged_quantity), 0)
               FROM products p WHERE p.shop_id = s.id AND p.is_available = 1) AS total_stock,
              (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.is_available = 1) AS available_items_count,
              (SELECT MIN(p.rental_price) FROM products p WHERE p.shop_id = s.id AND p.is_available = 1) AS min_price
       FROM shops s
       WHERE s.status = 'approved'`
    )
    .all() as Array<Record<string, unknown>>;

  let shops = rows.map((row) => {
    const s = mapShopRow(row);
    s.distanceKm = haversineKm(lat, lng, s.lat, s.lng);
    const cats = db
      .prepare(
        `SELECT DISTINCT c.name, c.slug FROM categories c
         JOIN products p ON p.category_id = c.id
         WHERE p.shop_id = ?`
      )
      .all(s.id) as Array<{ name: string; slug: string }>;
    s.categories = cats.map((c) => c.name);
    // Strip raw bank account number on public discovery
    const { bankAccountNumber: _bn, bankIfsc: _ifsc, ...publicShop } = s;
    return {
      ...publicShop,
      minPrice: Number(row.min_price || 0),
      totalStock: Number(row.total_stock || 0),
      categorySlugs: cats.map((c) => c.slug),
    };
  });

  if (q) {
    shops = shops.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.area.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        (s.categories || []).some((c) => c.toLowerCase().includes(q))
    );
  }
  if (category) {
    shops = shops.filter((s) => s.categorySlugs.includes(category) || (s.categories || []).includes(category));
  }
  if (serviceType) {
    shops = shops.filter((s) => (s.serviceTypes || ['rentals']).includes(serviceType as 'rentals' | 'hall' | 'catering'));
  }
  if (diet) {
    shops = shops.filter((s) => s.cateringDietType === 'both' || s.cateringDietType === diet);
  }
  if (minRating > 0) {
    shops = shops.filter((s) => s.rating >= minRating);
  }
  if (maxDistance < 1000) {
    shops = shops.filter((s) => (s.distanceKm || 0) <= maxDistance);
  }
  if (deliveryOnly) {
    shops = shops.filter((s) => s.deliveryAvailable);
  }

  switch (sort) {
    case 'rating':
      shops.sort((a, b) => b.rating - a.rating || (a.distanceKm || 0) - (b.distanceKm || 0));
      break;
    case 'popularity':
      shops.sort((a, b) => b.popularityScore - a.popularityScore);
      break;
    case 'availability':
      shops.sort((a, b) => b.totalStock - a.totalStock);
      break;
    case 'price_low':
      shops.sort((a, b) => a.minPrice - b.minPrice);
      break;
    case 'nearest':
    default:
      shops.sort((a, b) => (a.distanceKm || 0) - (b.distanceKm || 0));
      break;
  }

  return NextResponse.json({ shops });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to register a shop.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    const description = String(body.description || '').trim();
    const address = String(body.address || '').trim();
    const city = String(body.city || user.city || 'Tirupati').trim();
    const area = String(body.area || user.area || '').trim();
    const pincode = String(body.pincode || user.pincode || '517501').trim();
    const phone = String(body.phone || user.phone || '').trim();
    const email = String(body.email || user.email || '').trim();
    const openHours = String(body.openHours || '8:00 AM - 9:00 PM').trim();

    if (!name || !address || !phone) {
      return NextResponse.json(
        { error: 'Shop name, address, and contact phone are required.' },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM shops WHERE owner_id = ?').get(user.id);
    if (existing) {
      return NextResponse.json({ error: 'You already have a registered shop.' }, { status: 409 });
    }

    // Upgrade customer to vendor if needed
    if (user.role === 'customer') {
      db.prepare("UPDATE users SET role = 'vendor' WHERE id = ?").run(user.id);
    }

    const resolved = resolveLocationQuery(pincode) || resolveLocationQuery(city);
    const lat = Number(body.lat) || resolved?.lat || 13.6288;
    const lng = Number(body.lng) || resolved?.lng || 79.4192;
    const shopId = generateId('shop');
    const slug = `${slugify(name)}-${shopId.slice(-4)}`;

    const logoUrl =
      String(body.logoUrl || '') ||
      `/api/artwork?kind=logo&title=${encodeURIComponent(name)}&theme=shop`;
    const bannerUrl =
      String(body.bannerUrl || '') ||
      `/api/artwork?kind=banner&title=${encodeURIComponent(name)}&sub=${encodeURIComponent(`${area}, ${city}`)}&theme=shop&icon=🎪`;
    const galleryImages = Array.isArray(body.galleryImages) ? body.galleryImages : [];

    const serviceTypes =
      Array.isArray(body.serviceTypes) && body.serviceTypes.length > 0
        ? body.serviceTypes
        : ['rentals'];
    const cateringDietType = ['veg', 'non_veg', 'both'].includes(String(body.cateringDietType))
      ? String(body.cateringDietType)
      : 'both';
    const bankAccountName = String(body.bankAccountName || '').trim();
    const bankName = String(body.bankName || '').trim();
    const bankAccountNumber = String(body.bankAccountNumber || '').trim();
    const bankIfsc = String(body.bankIfsc || '').trim().toUpperCase();
    const upiId = String(body.upiId || '').trim();

    const platformSettings = loadPlatformSettings(db);
    const autoVerified = platformSettings.autoVerifyNewShops ? 1 : 0;

    db.prepare(
      `INSERT INTO shops (id, owner_id, name, slug, description, logo_url, banner_url, gallery_images,
        address, city, area, pincode, lat, lng, phone, email, open_hours,
        delivery_available, delivery_base_charge, delivery_per_km, free_delivery_above,
        cancellation_policy, service_types, catering_diet_type,
        bank_account_name, bank_name, bank_account_number, bank_ifsc, upi_id, verified, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`
    ).run(
      shopId,
      user.id,
      name,
      slug,
      description || 'Full-service event supply, venue & catering partner.',
      logoUrl,
      bannerUrl,
      JSON.stringify(galleryImages),
      address,
      city,
      area || city,
      pincode,
      lat,
      lng,
      phone,
      email,
      openHours,
      body.deliveryAvailable !== false ? 1 : 0,
      Number(body.deliveryBaseCharge ?? 300),
      Number(body.deliveryPerKm ?? 25),
      Number(body.freeDeliveryAbove ?? 15000),
      String(body.cancellationPolicy || 'Free cancellation up to 48 hours before delivery.'),
      JSON.stringify(serviceTypes),
      cateringDietType,
      bankAccountName,
      bankName,
      bankAccountNumber,
      bankIfsc,
      upiId,
      autoVerified
    );

    const row = db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId) as Record<string, unknown>;
    await syncRowToFirestoreNow('shops', shopId, row);

    // Notify admins
    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all() as Array<{ id: string }>;
    for (const adm of admins) {
      db.prepare(
        `INSERT INTO notifications (id, user_id, title, message, type, link)
         VALUES (?, ?, ?, ?, 'system', '/admin')`
      ).run(generateId('not'), adm.id, 'New Shop Joined Karya Nirvahak', `${name} (${city}) is now active on the marketplace.`);
    }

    logAudit(user.id, 'vendor', 'SHOP_REGISTERED', 'shop', shopId, `Registered shop ${name} (auto-active)`);
    await flushFirestoreOutbox();

    return NextResponse.json({ shop: mapShopRow(row) }, { status: 201 });
  } catch (err) {
    console.error('Shop register error:', err);
    return NextResponse.json({ error: 'Failed to register shop.' }, { status: 500 });
  }
}
