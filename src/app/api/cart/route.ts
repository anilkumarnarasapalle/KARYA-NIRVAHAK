import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { ensureSeeded } from '@/database/seed';
import { getProductAvailabilityForRange } from '@/services/availability';
import { getCurrentUser } from '@/services/auth';
import { mapProductRow, mapShopRow } from '@/services/mappers';
import { generateId, safeJsonParse } from '@/utils/format';

export async function GET() {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ items: [], savedItems: [] });
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ci.*, p.name AS p_name, p.images AS p_images, p.rental_price, p.pricing_unit, p.security_deposit,
              p.total_quantity, p.maintenance_quantity, p.damaged_quantity, p.min_quantity, p.dimensions, p.size,
              p.capacity, p.color, p.material, p.delivery_charge, p.setup_available, p.setup_charge, p.is_available,
              p.listing_type, p.hall_capacity, p.hall_dining_capacity, p.hall_ac, p.hall_parking, p.hall_rooms, p.hall_amenities,
              p.catering_diet, p.catering_menu_items, p.catering_tiers,
              p.studio_coverage_types, p.studio_hours, p.studio_team_size, p.studio_deliverables, p.studio_addons,
              p.rating AS p_rating, p.review_count AS p_review_count, p.booking_count AS p_booking_count, p.category_id,
              s.name AS shop_name, s.area AS shop_area, s.city AS shop_city, s.delivery_base_charge, s.free_delivery_above,
              s.verified AS shop_verified, s.logo_url AS shop_logo, s.status AS shop_status, s.temporary_closed
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       JOIN shops s ON s.id = ci.shop_id
       WHERE ci.user_id = ?
       ORDER BY ci.created_at DESC`
    )
    .all(user.id) as Array<Record<string, unknown>>;

  const mapped = rows.map((r) => {
    const avail = getProductAvailabilityForRange(
      String(r.product_id),
      String(r.start_date),
      String(r.end_date)
    );
    const product = mapProductRow({
      ...r,
      id: r.product_id,
      name: r.p_name,
      images: r.p_images,
      rating: r.p_rating,
      review_count: r.p_review_count,
      booking_count: r.p_booking_count,
    });
    product.dateAvailableQty = avail.availableQuantity;

    const shop = mapShopRow({
      id: r.shop_id,
      owner_id: '',
      name: r.shop_name,
      slug: '',
      description: '',
      logo_url: r.shop_logo,
      banner_url: '',
      address: '',
      city: r.shop_city,
      area: r.shop_area,
      pincode: '',
      lat: 0,
      lng: 0,
      phone: '',
      email: '',
      open_hours: '',
      delivery_available: 1,
      delivery_base_charge: r.delivery_base_charge,
      delivery_per_km: 25,
      free_delivery_above: r.free_delivery_above,
      response_time_text: '',
      rating: 4.7,
      review_count: 0,
      popularity_score: 0,
      verified: r.shop_verified,
      featured: 0,
      status: r.shop_status,
      temporary_closed: r.temporary_closed,
      cancellation_policy: '',
      created_at: '',
    });

    return {
      id: String(r.id),
      userId: String(r.user_id),
      productId: String(r.product_id),
      shopId: String(r.shop_id),
      quantity: Number(r.quantity),
      eventDate: String(r.event_date),
      startDate: String(r.start_date),
      endDate: String(r.end_date),
      deliveryTime: String(r.delivery_time),
      pickupTime: String(r.pickup_time),
      specs: safeJsonParse(String(r.specs || '{}'), {}),
      savedForLater: Boolean(r.saved_for_later),
      createdAt: String(r.created_at),
      availability: avail,
      product,
      shop,
    };
  });

  return NextResponse.json({
    items: mapped.filter((i) => !i.savedForLater),
    savedItems: mapped.filter((i) => i.savedForLater),
  });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to add items to your cart.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const productId = String(body.productId || '');
    const quantity = Math.max(1, Number(body.quantity || 1));
    const startDate = String(body.startDate || body.eventDate || new Date().toISOString().slice(0, 10));
    const endDate = String(body.endDate || startDate);
    const eventDate = String(body.eventDate || startDate);
    const deliveryTime = String(body.deliveryTime || '09:00 AM');
    const pickupTime = String(body.pickupTime || '10:00 AM');
    const specs = body.specs && typeof body.specs === 'object' ? body.specs : {};

    const db = getDb();
    const prod = db
      .prepare(
        `SELECT p.id, p.shop_id, p.min_quantity, p.name, s.temporary_closed, s.name AS shop_name
         FROM products p JOIN shops s ON s.id = p.shop_id WHERE p.id = ?`
      )
      .get(productId) as
      | { id: string; shop_id: string; min_quantity: number; name: string; temporary_closed: number; shop_name: string }
      | undefined;

    if (!prod) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }
    if (prod.temporary_closed === 1) {
      return NextResponse.json(
        { error: `${prod.shop_name} is currently marked Unavailable and has paused incoming orders.` },
        { status: 409 }
      );
    }
    if (quantity < prod.min_quantity) {
      return NextResponse.json(
        { error: `Minimum rental quantity for ${prod.name} is ${prod.min_quantity}.` },
        { status: 400 }
      );
    }

    const avail = getProductAvailabilityForRange(productId, startDate, endDate);
    if (!avail.isBookable || quantity > avail.availableQuantity) {
      return NextResponse.json(
        {
          error:
            avail.availableQuantity > 0
              ? `Only ${avail.availableQuantity} units of ${prod.name} are available for these dates.`
              : avail.reason || `${prod.name} is unavailable for the selected dates.`,
          availableQuantity: avail.availableQuantity,
        },
        { status: 409 }
      );
    }

    // Check if same product + dates already in active cart
    const existing = db
      .prepare(
        `SELECT id FROM cart_items
         WHERE user_id = ? AND product_id = ? AND start_date = ? AND end_date = ? AND saved_for_later = 0`
      )
      .get(user.id, productId, startDate, endDate) as { id: string } | undefined;

    if (existing) {
      db.prepare(
        `UPDATE cart_items SET quantity = ?, event_date = ?, delivery_time = ?, pickup_time = ?, specs = ?
         WHERE id = ?`
      ).run(quantity, eventDate, deliveryTime, pickupTime, JSON.stringify(specs), existing.id);
      return NextResponse.json({ ok: true, id: existing.id });
    }

    const id = generateId('crt');
    db.prepare(
      `INSERT INTO cart_items (id, user_id, product_id, shop_id, quantity, event_date, start_date, end_date, delivery_time, pickup_time, specs)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, user.id, productId, prod.shop_id, quantity, eventDate, startDate, endDate, deliveryTime, pickupTime, JSON.stringify(specs));

    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    console.error('Cart POST error:', err);
    return NextResponse.json({ error: 'Failed to update cart.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const id = String(body.id || '');
  const db = getDb();
  const item = db.prepare('SELECT * FROM cart_items WHERE id = ? AND user_id = ?').get(id, user.id) as
    | Record<string, unknown>
    | undefined;
  if (!item) return NextResponse.json({ error: 'Cart item not found' }, { status: 404 });

  const quantity = body.quantity !== undefined ? Math.max(1, Number(body.quantity)) : Number(item.quantity);
  const startDate = String(body.startDate || item.start_date);
  const endDate = String(body.endDate || item.end_date);
  const savedForLater =
    body.savedForLater !== undefined ? (body.savedForLater ? 1 : 0) : Number(item.saved_for_later);

  if (savedForLater === 0) {
    const prod = db.prepare('SELECT min_quantity, name FROM products WHERE id = ?').get(String(item.product_id)) as {
      min_quantity: number;
      name: string;
    };
    if (quantity < prod.min_quantity) {
      return NextResponse.json(
        { error: `Minimum rental quantity for ${prod.name} is ${prod.min_quantity}.` },
        { status: 400 }
      );
    }
    const avail = getProductAvailabilityForRange(String(item.product_id), startDate, endDate);
    if (quantity > avail.availableQuantity) {
      return NextResponse.json(
        {
          error: `Only ${avail.availableQuantity} units of ${prod.name} are available for these dates.`,
          availableQuantity: avail.availableQuantity,
        },
        { status: 409 }
      );
    }
  }

  db.prepare(
    `UPDATE cart_items SET
      quantity = ?, event_date = ?, start_date = ?, end_date = ?,
      delivery_time = ?, pickup_time = ?, specs = ?, saved_for_later = ?
     WHERE id = ?`
  ).run(
    quantity,
    String(body.eventDate || item.event_date),
    startDate,
    endDate,
    String(body.deliveryTime || item.delivery_time),
    String(body.pickupTime || item.pickup_time),
    body.specs ? JSON.stringify(body.specs) : String(item.specs),
    savedForLater,
    id
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const db = getDb();
  if (id) {
    db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?').run(id, user.id);
  } else {
    db.prepare('DELETE FROM cart_items WHERE user_id = ? AND saved_for_later = 0').run(user.id);
  }
  return NextResponse.json({ ok: true });
}
