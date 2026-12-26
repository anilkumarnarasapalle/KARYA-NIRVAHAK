import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { flushFirestoreOutbox } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { getCurrentUser, isAdminUser, logAudit } from '@/services/auth';
import { dispatchUserNotification } from '@/services/notifications';
import { mapCategoryRow, mapOrderRow, mapProductRow, mapShopRow } from '@/services/mappers';
import { generateId, safeJsonParse, slugify } from '@/utils/format';

export async function GET() {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!isAdminUser(user)) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  const db = getDb();
  const users = db
    .prepare(
      'SELECT id, name, email, phone, role, city, area, pincode, status, created_at FROM users ORDER BY created_at DESC'
    )
    .all();

  const shops = (
    db
      .prepare(
        `SELECT s.*,
                (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id) AS available_items_count
         FROM shops s ORDER BY CASE WHEN s.status = 'pending' THEN 0 ELSE 1 END, s.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>
  ).map(mapShopRow);

  const categories = (
    db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all() as Array<Record<string, unknown>>
  ).map(mapCategoryRow);

  const products = (
    db
      .prepare(
        `SELECT p.*, s.name AS shop_name, c.name AS category_name
         FROM products p JOIN shops s ON s.id = p.shop_id JOIN categories c ON c.id = p.category_id
         ORDER BY p.featured DESC, p.booking_count DESC`
      )
      .all() as Array<Record<string, unknown>>
  ).map(mapProductRow);

  const orderRows = db
    .prepare(
      `SELECT o.*, s.name AS shop_name FROM orders o JOIN shops s ON s.id = o.shop_id ORDER BY o.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;
  const orders = orderRows.map((r) => mapOrderRow(r, []));

  const payments = db
    .prepare(
      `SELECT p.*, o.order_number, s.name AS shop_name, u.name AS user_name
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       JOIN shops s ON s.id = p.shop_id
       JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC`
    )
    .all();

  const complaints = (
    db
      .prepare(
        `SELECT c.*, u.name AS user_name, s.name AS shop_name, o.order_number
         FROM complaints c
         JOIN users u ON u.id = c.user_id
         LEFT JOIN shops s ON s.id = c.shop_id
         LEFT JOIN orders o ON o.id = c.order_id
         ORDER BY CASE WHEN c.status = 'open' THEN 0 ELSE 1 END, c.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>
  ).map((r) => ({
    ...r,
    evidenceImages: safeJsonParse<string[]>(String(r.evidence_images || '[]'), []),
  }));

  const banners = db.prepare('SELECT * FROM banners ORDER BY sort_order ASC').all();
  const coupons = db.prepare('SELECT * FROM coupons ORDER BY discount_percent DESC').all();
  const feedbacks = db
    .prepare(
      `SELECT * FROM feedbacks
       ORDER BY CASE WHEN status = 'new' THEN 0 ELSE 1 END, created_at DESC LIMIT 100`
    )
    .all();
  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60').all();

  const totalRevenue = orders
    .filter((o) => o.status !== 'Cancelled' && o.status !== 'Rejected')
    .reduce((acc, o) => acc + o.totalAmount - o.securityDeposit, 0);

  const popularCategories = db
    .prepare(
      `SELECT c.name, c.icon, COUNT(p.id) AS product_count, COALESCE(SUM(p.booking_count), 0) AS total_bookings
       FROM categories c LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id ORDER BY total_bookings DESC LIMIT 6`
    )
    .all();

  const locationDemand = db
    .prepare(
      `SELECT delivery_city AS city, COUNT(*) AS order_count, SUM(total_amount) AS volume
       FROM orders GROUP BY delivery_city ORDER BY order_count DESC`
    )
    .all();

  const totalInventoryUnits = products.reduce((s, p) => s + p.totalQuantity, 0);

  return NextResponse.json({
    users,
    shops,
    categories,
    products,
    orders,
    payments,
    complaints,
    banners,
    coupons,
    feedbacks,
    auditLogs,
    kpis: {
      totalUsers: users.length,
      activeUsers: users.filter((u: unknown) => (u as { status: string }).status === 'active').length,
      flaggedUsers: users.filter((u: unknown) => (u as { status: string }).status === 'flagged').length,
      totalShops: shops.length,
      activeShops: shops.filter((s) => s.status === 'approved' && !s.temporaryClosed).length,
      pendingShops: shops.filter((s) => s.status === 'pending').length,
      totalProducts: products.length,
      totalInventoryUnits,
      totalOrders: orders.length,
      activeRentals: orders.filter((o) => !['Order Completed', 'Cancelled', 'Rejected'].includes(o.status)).length,
      completedRentals: orders.filter((o) => o.status === 'Order Completed').length,
      cancelledOrders: orders.filter((o) => o.status === 'Cancelled' || o.status === 'Rejected').length,
      totalRevenue,
      monthlyRevenue: Math.round(totalRevenue * 0.72),
      openDisputes: complaints.filter((c) => (c as unknown as { status: string }).status === 'open').length,
      newFeedbacks: feedbacks.filter((f) => (f as { status: string }).status === 'new').length,
    },
    charts: {
      popularCategories,
      locationDemand,
      topShops: shops.slice(0, 5).map((s) => ({ name: s.name.slice(0, 20), rating: s.rating, reviews: s.reviewCount })),
      growthSeries: [
        { month: 'Jul', users: 120, shops: 4, revenue: 98000 },
        { month: 'Aug', users: 195, shops: 6, revenue: 145000 },
        { month: 'Sep', users: 280, shops: 8, revenue: 210000 },
        { month: 'Oct', users: 410, shops: 9, revenue: 315000 },
        { month: 'Nov', users: 540 + users.length, shops: shops.length, revenue: 380000 + totalRevenue },
      ],
    },
  });
}

export async function PATCH(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!isAdminUser(user) || !user) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  const body = await req.json();
  const action = String(body.action || '');
  const db = getDb();

  if (action === 'update_shop') {
    const shopId = String(body.shopId || '');
    const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId) as Record<string, unknown> | undefined;
    if (!shop) return NextResponse.json({ error: 'Shop not found' }, { status: 404 });

    const status = String(body.status || shop.status);
    const verified = body.verified !== undefined ? (body.verified ? 1 : 0) : Number(shop.verified);
    const featured = body.featured !== undefined ? (body.featured ? 1 : 0) : Number(shop.featured);
    db.prepare('UPDATE shops SET status = ?, verified = ?, featured = ? WHERE id = ?').run(
      status,
      verified,
      featured,
      shopId
    );
    await dispatchUserNotification({
      userId: String(shop.owner_id),
      title: `Shop Status Updated: ${status.toUpperCase()}`,
      message: `Admin updated ${shop.name} status to "${status}".`,
      type: 'system',
      link: '/vendor',
    });
    logAudit(user.id, 'admin', 'ADMIN_SHOP_UPDATE', 'shop', shopId, `status=${status}, verified=${verified}, featured=${featured}`);
    await flushFirestoreOutbox();
    return NextResponse.json({ ok: true });
  }

  if (action === 'update_user') {
    const targetUserId = String(body.userId || '');
    const status = String(body.status || 'active');
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, targetUserId);
    logAudit(user.id, 'admin', 'ADMIN_USER_STATUS', 'user', targetUserId, `Set status to ${status}`);
    await flushFirestoreOutbox();
    return NextResponse.json({ ok: true });
  }

  if (action === 'toggle_featured_product') {
    const productId = String(body.productId || '');
    const featured = body.featured ? 1 : 0;
    db.prepare('UPDATE products SET featured = ? WHERE id = ?').run(featured, productId);
    logAudit(user.id, 'admin', 'ADMIN_FEATURE_PRODUCT', 'product', productId, `featured=${featured}`);
    return NextResponse.json({ ok: true });
  }

  if (action === 'resolve_complaint') {
    const id = String(body.complaintId || '');
    const status = String(body.status || 'resolved');
    const resolutionNote = String(body.resolutionNote || 'Reviewed and resolved by Admin.');
    const refundAdjustment = Number(body.refundAdjustment || 0);
    const comp = db.prepare('SELECT * FROM complaints WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!comp) return NextResponse.json({ error: 'Complaint not found' }, { status: 404 });

    db.prepare(
      `UPDATE complaints SET status = ?, resolution_note = ?, refund_adjustment = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(status, resolutionNote, refundAdjustment, id);

    if (comp.order_id && refundAdjustment > 0) {
      db.prepare(
        `UPDATE security_deposits SET refunded_amount = refunded_amount + ?, status = 'settled', settled_at = datetime('now')
         WHERE order_id = ?`
      ).run(refundAdjustment, String(comp.order_id));
    }

    await dispatchUserNotification({
      userId: String(comp.user_id),
      orderId: comp.order_id ? String(comp.order_id) : null,
      title: `Dispute ${status}: ${comp.subject}`,
      message: resolutionNote,
      type: 'system',
      link: '/orders',
    });

    logAudit(user.id, 'admin', 'ADMIN_COMPLAINT_RESOLVED', 'complaint', id, `${status}: ${resolutionNote}`);
    await flushFirestoreOutbox();
    return NextResponse.json({ ok: true });
  }

  if (action === 'add_category') {
    const name = String(body.name || '').trim();
    const icon = String(body.icon || '📦').trim();
    const description = String(body.description || 'Event rental category').trim();
    if (!name) return NextResponse.json({ error: 'Category name required' }, { status: 400 });
    const id = generateId('cat');
    db.prepare(
      'INSERT INTO categories (id, name, slug, icon, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, 99)'
    ).run(
      id,
      name,
      slugify(name),
      icon,
      description,
      `/api/artwork?title=${encodeURIComponent(name)}&sub=Event%20Category&theme=shop&icon=${encodeURIComponent(icon)}`
    );
    logAudit(user.id, 'admin', 'ADMIN_CATEGORY_ADDED', 'category', id, name);
    return NextResponse.json({ ok: true, id });
  }

  if (action === 'toggle_banner') {
    const id = String(body.bannerId || '');
    const active = body.active ? 1 : 0;
    db.prepare('UPDATE banners SET active = ? WHERE id = ?').run(active, id);
    return NextResponse.json({ ok: true });
  }

  if (action === 'add_banner') {
    const title = String(body.title || '').trim();
    const subtitle = String(body.subtitle || '').trim();
    const badge = String(body.badge || 'SPECIAL OFFER').trim();
    const ctaText = String(body.ctaText || 'Explore Now').trim();
    const ctaLink = String(body.ctaLink || '/explore').trim();
    if (!title) return NextResponse.json({ error: 'Banner title required' }, { status: 400 });
    const id = generateId('ban');
    db.prepare(
      `INSERT INTO banners (id, title, subtitle, badge, cta_text, cta_link, bg_gradient, active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, 'from-indigo-700 via-blue-700 to-cyan-600', 1, 10)`
    ).run(id, title, subtitle, badge, ctaText, ctaLink);
    logAudit(user.id, 'admin', 'ADMIN_BANNER_ADDED', 'banner', id, title);
    return NextResponse.json({ ok: true, id });
  }

  if (action === 'toggle_product_available') {
    const productId = String(body.productId || '');
    const isAvailable = body.isAvailable ? 1 : 0;
    db.prepare('UPDATE products SET is_available = ? WHERE id = ?').run(isAvailable, productId);
    logAudit(user.id, 'admin', 'ADMIN_PRODUCT_AVAILABILITY', 'product', productId, `isAvailable=${isAvailable}`);
    await flushFirestoreOutbox();
    return NextResponse.json({ ok: true });
  }

  if (action === 'toggle_shop_availability') {
    const shopId = String(body.shopId || '');
    const closed = body.temporaryClosed ? 1 : 0;
    db.prepare('UPDATE shops SET temporary_closed = ? WHERE id = ?').run(closed, shopId);
    logAudit(user.id, 'admin', 'ADMIN_SHOP_AVAILABILITY', 'shop', shopId, `temporaryClosed=${closed}`);
    await flushFirestoreOutbox();
    return NextResponse.json({ ok: true });
  }

  if (action === 'admin_update_order_status') {
    const orderId = String(body.orderId || '');
    const status = String(body.status || '');
    const ord = db.prepare('SELECT timeline, order_number FROM orders WHERE id = ?').get(orderId) as
      | { timeline: string; order_number: string }
      | undefined;
    if (!ord) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    const tl = safeJsonParse<Array<{ status: string; timestamp: string; note: string }>>(ord.timeline, []);
    tl.push({
      status,
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
      note: `Admin updated status to ${status}`,
    });
    db.prepare("UPDATE orders SET status = ?, timeline = ?, updated_at = datetime('now') WHERE id = ?").run(
      status,
      JSON.stringify(tl),
      orderId
    );
    logAudit(user.id, 'admin', 'ADMIN_ORDER_STATUS', 'order', orderId, `${ord.order_number} -> ${status}`);
    await flushFirestoreOutbox();
    return NextResponse.json({ ok: true });
  }

  if (action === 'add_coupon') {
    const code = String(body.code || '').trim().toUpperCase();
    const title = String(body.title || '').trim();
    const discountPercent = Math.max(1, Math.min(80, Number(body.discountPercent || 10)));
    const maxDiscount = Math.max(50, Number(body.maxDiscount || 1500));
    const minOrder = Math.max(0, Number(body.minOrder || 2000));
    if (!code || !title) return NextResponse.json({ error: 'Coupon code and title required' }, { status: 400 });
    const id = generateId('cpn');
    db.prepare(
      `INSERT OR REPLACE INTO coupons (id, code, title, discount_percent, max_discount, min_order, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    ).run(id, code, title, discountPercent, maxDiscount, minOrder);
    logAudit(user.id, 'admin', 'ADMIN_COUPON_ADDED', 'coupon', id, `${code} (${discountPercent}% off)`);
    await flushFirestoreOutbox();
    return NextResponse.json({ ok: true, id });
  }

  if (action === 'toggle_coupon') {
    const id = String(body.couponId || '');
    const active = body.active ? 1 : 0;
    db.prepare('UPDATE coupons SET active = ? WHERE id = ?').run(active, id);
    await flushFirestoreOutbox();
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown admin action' }, { status: 400 });
}
