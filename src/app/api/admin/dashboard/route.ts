import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import {
  deleteDocFromFirestoreNow,
  flushFirestoreOutbox,
  syncCollectionFromFirestore,
  syncLatestFromFirestoreIfNeeded,
  syncRowToFirestoreNow,
  syncSingleDocFromFirestore,
} from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { syncFirebaseAuthRest } from '@/lib/firestoreRest';
import {
  ALL_ADMIN_PERMISSIONS,
  hasAdminPermission,
  isMainAdminUser,
  MAIN_ADMIN_EMAIL,
} from '@/services/adminPermissions';
import {
  ACCOUNT_VAULT_COOKIE,
  appendAccountVaultCookie,
  getCurrentUser,
  hashPassword,
  isAdminUser,
  logAudit,
  mapUserRow,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/services/auth';
import { dispatchUserNotification } from '@/services/notifications';
import { isValidOtpEmail, isValidOtpPhone, normalizeOtpEmail, normalizeOtpPhone } from '@/services/otp';
import { mapCategoryRow, mapOrderRow, mapProductRow, mapShopRow } from '@/services/mappers';
import { loadPlatformSettings } from '@/services/platformSettings';
import { AdminPermission, PlatformSettings } from '@/types';
import { generateId, safeJsonParse, slugify } from '@/utils/format';

export const dynamic = 'force-dynamic';

const VALID_PERMISSIONS = new Set<string>(ALL_ADMIN_PERMISSIONS.map((p) => p.key));

function sanitizePermissions(raw: unknown): AdminPermission[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((x) => String(x))
        .filter((x): x is AdminPermission => VALID_PERMISSIONS.has(x))
    )
  );
}

export async function GET(req: NextRequest) {
  ensureSeeded();
  const forceFresh = req.nextUrl.searchParams.get('fresh') === '1';
  const sessionUser = await getCurrentUser();
  await Promise.all([
    syncLatestFromFirestoreIfNeeded(forceFresh ? 0 : 4000),
    syncCollectionFromFirestore('users', true),
    syncSingleDocFromFirestore('platform_settings', 'main', 6000),
    ...(sessionUser ? [syncSingleDocFromFirestore('users', sessionUser.id, 6000)] : []),
  ]);
  const user = await getCurrentUser();
  if (!isAdminUser(user) || !user) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  const db = getDb();
  const platformSettings = loadPlatformSettings(db);

  const rawUsers = db
    .prepare(
      `SELECT id, name, email, phone, role, address, city, area, pincode, status, is_sub_admin, admin_title, admin_permissions, created_at
       FROM users ORDER BY created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const users: Array<Record<string, unknown>> = rawUsers.map((u) => ({
    ...u,
    is_sub_admin: Boolean(u.is_sub_admin),
    admin_permissions: safeJsonParse<string[]>(String(u.admin_permissions || '[]'), []),
  }));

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
  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 80').all();

  const validOrders = orders.filter((o) => o.status !== 'Cancelled' && o.status !== 'Rejected');
  const totalRevenue = validOrders.reduce((acc, o) => acc + o.totalAmount - o.securityDeposit, 0);
  const totalDepositsHeld = validOrders
    .filter((o) => o.status !== 'Order Completed')
    .reduce((acc, o) => acc + o.securityDeposit, 0);
  const avgOrderValue = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;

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
  const subAdmins = isMainAdminUser(user)
    ? users.filter((u) => Boolean(u.is_sub_admin) || (u.role === 'admin' && String(u.email).toLowerCase() !== MAIN_ADMIN_EMAIL))
    : [];

  return NextResponse.json(
    {
      users: hasAdminPermission(user, 'manage_users') || isMainAdminUser(user) ? users : [],
      subAdmins,
      shops: hasAdminPermission(user, 'manage_shops') ? shops : [],
      categories: hasAdminPermission(user, 'manage_catalog') ? categories : [],
      products: hasAdminPermission(user, 'manage_catalog') ? products : [],
      orders: hasAdminPermission(user, 'manage_orders') ? orders : [],
      payments: hasAdminPermission(user, 'manage_payments') ? payments : [],
      complaints: hasAdminPermission(user, 'manage_disputes') ? complaints : [],
      banners: hasAdminPermission(user, 'manage_catalog') ? banners : [],
      coupons: hasAdminPermission(user, 'manage_catalog') ? coupons : [],
      feedbacks: hasAdminPermission(user, 'manage_feedbacks') ? feedbacks : [],
      auditLogs: hasAdminPermission(user, 'manage_audit') ? auditLogs : [],
      platformSettings,
      kpis: {
        totalUsers: users.length,
        activeUsers: users.filter((u) => u.status === 'active').length,
        flaggedUsers: users.filter((u) => u.status === 'flagged').length,
        subAdminsCount: users.filter((u) => Boolean(u.is_sub_admin) && u.status === 'active').length,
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
        avgOrderValue,
        totalDepositsHeld,
        openDisputes: complaints.filter((c) => (c as unknown as { status: string }).status === 'open').length,
        newFeedbacks: feedbacks.filter((f) => (f as { status: string }).status === 'new').length,
      },
      charts: {
        popularCategories,
        locationDemand,
        topShops: shops.slice(0, 5).map((s) => ({
          id: s.id,
          name: s.name,
          city: s.city,
          rating: s.rating,
          reviews: s.reviewCount,
          temporaryClosed: s.temporaryClosed,
        })),
        growthSeries: [
          { month: 'Jul', users: 120, shops: 4, revenue: 98000 },
          { month: 'Aug', users: 195, shops: 6, revenue: 145000 },
          { month: 'Sep', users: 280, shops: 8, revenue: 210000 },
          { month: 'Oct', users: 410, shops: 9, revenue: 315000 },
          { month: 'Nov', users: 540 + users.length, shops: shops.length, revenue: 380000 + totalRevenue },
        ],
      },
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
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

  // ========== MAIN ADMIN ONLY: SUB-ADMIN MANAGEMENT ==========
  if (
    [
      'create_sub_admin',
      'promote_sub_admin',
      'update_sub_admin_permissions',
      'revoke_sub_admin',
    ].includes(action)
  ) {
    if (!isMainAdminUser(user)) {
      return NextResponse.json(
        { error: 'Only the Main Admin can create or configure Sub-Admins.' },
        { status: 403 }
      );
    }

    if (action === 'create_sub_admin') {
      const name = String(body.name || '').trim();
      const email = normalizeOtpEmail(String(body.email || ''));
      const phone = normalizeOtpPhone(String(body.phone || ''));
      const password = String(body.password || '');
      const adminTitle = String(body.adminTitle || 'Sub-Admin').trim();
      const permissions = sanitizePermissions(body.permissions);

      if (name.length < 2) {
        return NextResponse.json({ error: 'Sub-Admin full name is required.' }, { status: 400 });
      }
      if (!isValidOtpEmail(email)) {
        return NextResponse.json({ error: 'Please enter a valid email address for the Sub-Admin.' }, { status: 400 });
      }
      if (!isValidOtpPhone(phone)) {
        return NextResponse.json({ error: 'Please enter a valid 10-digit mobile number.' }, { status: 400 });
      }
      if (password.length < 6) {
        return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });
      }
      if (email === MAIN_ADMIN_EMAIL) {
        return NextResponse.json({ error: 'Main Admin email cannot be added as a Sub-Admin.' }, { status: 400 });
      }

      const existing = db
        .prepare('SELECT id FROM users WHERE lower(email) = ? OR phone = ? LIMIT 1')
        .get(email, phone);
      if (existing) {
        return NextResponse.json(
          { error: 'An account with this email or mobile number already exists. Use "Promote Existing User" instead.' },
          { status: 409 }
        );
      }

      const subId = generateId('sub');
      const passwordHash = await hashPassword(password);
      const firebaseUid = await syncFirebaseAuthRest(email, password, name);

      db.prepare(
        `INSERT INTO users (
          id, name, email, phone, password_hash, role, address, city, area, pincode, lat, lng,
          phone_verified, email_verified, firebase_uid, is_sub_admin, admin_title, admin_permissions, status
        ) VALUES (?, ?, ?, ?, ?, 'admin', 'Operations Portal', 'Tirupati', 'KT Road', '517501', 13.6288, 79.4192, 1, 1, ?, 1, ?, ?, 'active')`
      ).run(subId, name, email, phone, passwordHash, firebaseUid, adminTitle, JSON.stringify(permissions));

      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(subId) as Record<string, unknown>;
      await syncRowToFirestoreNow('users', subId, row);

      await dispatchUserNotification({
        userId: subId,
        title: `Sub-Admin Access Enabled (${adminTitle})`,
        message: `Main Admin enabled Sub-Admin access for your account with ${permissions.length} assigned function(s). Sign in at /auth to open /admin.`,
        type: 'system',
        link: '/admin',
      }).catch(() => {});

      logAudit(
        user.id,
        'main_admin',
        'SUB_ADMIN_CREATED',
        'user',
        subId,
        `Created Sub-Admin ${email} (${adminTitle}) with perms: ${permissions.join(', ')}`
      );
      await flushFirestoreOutbox();
      return NextResponse.json({ ok: true, id: subId });
    }

    if (action === 'promote_sub_admin') {
      const targetUserId = String(body.userId || '').trim();
      const adminTitle = String(body.adminTitle || 'Sub-Admin').trim();
      const permissions = sanitizePermissions(body.permissions);

      const target = db
        .prepare('SELECT id, email, name FROM users WHERE id = ?')
        .get(targetUserId) as { id: string; email: string; name: string } | undefined;
      if (!target) return NextResponse.json({ error: 'Selected user not found.' }, { status: 404 });
      if (target.email.toLowerCase() === MAIN_ADMIN_EMAIL) {
        return NextResponse.json({ error: 'Main Admin already has full permissions.' }, { status: 400 });
      }

      db.prepare(
        `UPDATE users SET role = 'admin', is_sub_admin = 1, admin_title = ?, admin_permissions = ?, status = 'active' WHERE id = ?`
      ).run(adminTitle, JSON.stringify(permissions), target.id);

      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id) as Record<string, unknown>;
      await syncRowToFirestoreNow('users', target.id, row);

      await dispatchUserNotification({
        userId: target.id,
        title: 'Sub-Admin Access Granted',
        message: `You were enabled as "${adminTitle}" with ${permissions.length} Admin function(s).`,
        type: 'system',
        link: '/admin',
      }).catch(() => {});

      logAudit(
        user.id,
        'main_admin',
        'SUB_ADMIN_PROMOTED',
        'user',
        target.id,
        `Promoted ${target.email} (${adminTitle}) -> ${permissions.join(', ')}`
      );
      await flushFirestoreOutbox();
      return NextResponse.json({ ok: true });
    }

    if (action === 'update_sub_admin_permissions') {
      const targetUserId = String(body.userId || '').trim();
      const target = db
        .prepare('SELECT id, email, admin_title FROM users WHERE id = ?')
        .get(targetUserId) as { id: string; email: string; admin_title: string } | undefined;
      if (!target) return NextResponse.json({ error: 'Sub-Admin not found.' }, { status: 404 });
      if (target.email.toLowerCase() === MAIN_ADMIN_EMAIL) {
        return NextResponse.json({ error: 'Cannot alter Main Admin permissions.' }, { status: 400 });
      }

      const permissions = sanitizePermissions(body.permissions);
      const adminTitle =
        body.adminTitle !== undefined ? String(body.adminTitle).trim() : target.admin_title || 'Sub-Admin';
      const nextStatus = body.status === 'suspended' ? 'suspended' : 'active';

      db.prepare(
        `UPDATE users SET role = 'admin', is_sub_admin = 1, admin_title = ?, admin_permissions = ?, status = ? WHERE id = ?`
      ).run(adminTitle, JSON.stringify(permissions), nextStatus, target.id);

      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id) as Record<string, unknown>;
      await syncRowToFirestoreNow('users', target.id, row);
      logAudit(
        user.id,
        'main_admin',
        'SUB_ADMIN_UPDATED',
        'user',
        target.id,
        `Updated ${target.email}: status=${nextStatus}, perms=${permissions.join(',')}`
      );
      await flushFirestoreOutbox();
      return NextResponse.json({ ok: true });
    }

    if (action === 'revoke_sub_admin') {
      const targetUserId = String(body.userId || '').trim();
      const target = db
        .prepare('SELECT id, email FROM users WHERE id = ?')
        .get(targetUserId) as { id: string; email: string } | undefined;
      if (!target) return NextResponse.json({ error: 'Sub-Admin not found.' }, { status: 404 });
      if (target.email.toLowerCase() === MAIN_ADMIN_EMAIL) {
        return NextResponse.json({ error: 'Cannot revoke Main Admin access.' }, { status: 400 });
      }

      db.prepare(
        `UPDATE users SET role = 'customer', is_sub_admin = 0, admin_title = '', admin_permissions = '[]' WHERE id = ?`
      ).run(target.id);

      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id) as Record<string, unknown>;
      await syncRowToFirestoreNow('users', target.id, row);
      logAudit(user.id, 'main_admin', 'SUB_ADMIN_REVOKED', 'user', target.id, `Revoked Sub-Admin ${target.email}`);
      await flushFirestoreOutbox();
      return NextResponse.json({ ok: true });
    }
  }

  // ========== PLATFORM SETTINGS ==========
  if (action === 'save_platform_settings') {
    if (!hasAdminPermission(user, 'manage_settings')) {
      return NextResponse.json({ error: 'Permission denied: manage_settings required.' }, { status: 403 });
    }
    const curr = loadPlatformSettings(db);
    const next: PlatformSettings = {
      platformName: String(body.platformName ?? curr.platformName).trim() || 'Karya Nirvahak',
      supportEmail: String(body.supportEmail ?? curr.supportEmail).trim(),
      supportPhone: String(body.supportPhone ?? curr.supportPhone).trim(),
      maintenanceMode:
        body.maintenanceMode !== undefined ? Boolean(body.maintenanceMode) : curr.maintenanceMode,
      maintenanceMessage: String(body.maintenanceMessage ?? curr.maintenanceMessage).trim(),
      announcementText: String(body.announcementText ?? curr.announcementText).trim(),
      serviceFeePercent: Math.max(0, Math.min(25, Number(body.serviceFeePercent ?? curr.serviceFeePercent))),
      taxPercent: Math.max(0, Math.min(28, Number(body.taxPercent ?? curr.taxPercent))),
      advancePercent: Math.max(10, Math.min(100, Number(body.advancePercent ?? curr.advancePercent))),
      codHandlingFee: Math.max(0, Math.min(1000, Number(body.codHandlingFee ?? curr.codHandlingFee))),
      allowCustomerRegistration:
        body.allowCustomerRegistration !== undefined
          ? Boolean(body.allowCustomerRegistration)
          : curr.allowCustomerRegistration,
      allowVendorRegistration:
        body.allowVendorRegistration !== undefined
          ? Boolean(body.allowVendorRegistration)
          : curr.allowVendorRegistration,
      autoVerifyNewShops:
        body.autoVerifyNewShops !== undefined ? Boolean(body.autoVerifyNewShops) : curr.autoVerifyNewShops,
    };

    db.prepare(
      `INSERT OR REPLACE INTO platform_settings (id, setting_value, updated_by, updated_at)
       VALUES ('main', ?, ?, datetime('now'))`
    ).run(JSON.stringify(next), user.email);

    const savedRow = db.prepare("SELECT * FROM platform_settings WHERE id = 'main'").get() as Record<string, unknown>;
    await syncRowToFirestoreNow('platform_settings', 'main', savedRow);
    logAudit(user.id, user.role, 'ADMIN_SETTINGS_SAVED', 'platform_settings', 'main', `maintenance=${next.maintenanceMode}`);
    await flushFirestoreOutbox();
    return NextResponse.json({ ok: true, platformSettings: next });
  }

  // ========== SHOPS CONTROL ==========
  if (action === 'update_shop' || action === 'toggle_shop_availability') {
    if (!hasAdminPermission(user, 'manage_shops')) {
      return NextResponse.json({ error: 'Permission denied: manage_shops required.' }, { status: 403 });
    }
    if (action === 'toggle_shop_availability') {
      const shopId = String(body.shopId || '');
      const closed = body.temporaryClosed ? 1 : 0;
      db.prepare('UPDATE shops SET temporary_closed = ? WHERE id = ?').run(closed, shopId);
      const updatedShop = db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId) as Record<string, unknown> | undefined;
      if (updatedShop) await syncRowToFirestoreNow('shops', shopId, updatedShop);
      logAudit(user.id, 'admin', 'ADMIN_SHOP_AVAILABILITY', 'shop', shopId, `temporaryClosed=${closed}`);
      await flushFirestoreOutbox();
      return NextResponse.json({ ok: true });
    }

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
    const updatedShop = db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId) as Record<string, unknown> | undefined;
    if (updatedShop) await syncRowToFirestoreNow('shops', shopId, updatedShop);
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

  // ========== USERS MANAGEMENT & EDITING ==========
  if (action === 'update_user' || action === 'admin_edit_user' || action === 'delete_user') {
    if (!hasAdminPermission(user, 'manage_users')) {
      return NextResponse.json({ error: 'Permission denied: manage_users required.' }, { status: 403 });
    }
    const targetUserId = String(body.userId || '');
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId) as
      | Record<string, unknown>
      | undefined;
    if (!target) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    if (String(target.email).toLowerCase() === MAIN_ADMIN_EMAIL && user.id !== targetUserId) {
      return NextResponse.json({ error: 'Cannot modify Main Admin from Users directory.' }, { status: 403 });
    }

    if (action === 'update_user') {
      const status = String(body.status || 'active');
      db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, targetUserId);
      const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId) as Record<string, unknown> | undefined;
      if (updatedUser) await syncRowToFirestoreNow('users', targetUserId, updatedUser);
      logAudit(user.id, 'admin', 'ADMIN_USER_STATUS', 'user', targetUserId, `Set status to ${status}`);
      await flushFirestoreOutbox();
      return NextResponse.json({ ok: true });
    }

    if (action === 'delete_user') {
      if (!isMainAdminUser(user)) {
        return NextResponse.json({ error: 'Only Main Admin can delete user accounts.' }, { status: 403 });
      }
      if (String(target.email).toLowerCase() === MAIN_ADMIN_EMAIL) {
        return NextResponse.json({ error: 'Cannot delete Main Admin account.' }, { status: 400 });
      }
      db.prepare('DELETE FROM notifications WHERE user_id = ?').run(targetUserId);
      db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(targetUserId);
      db.prepare('DELETE FROM wishlist WHERE user_id = ?').run(targetUserId);
      db.prepare('DELETE FROM users WHERE id = ?').run(targetUserId);
      await deleteDocFromFirestoreNow('users', targetUserId);
      logAudit(user.id, 'main_admin', 'ADMIN_USER_DELETED', 'user', targetUserId, `Deleted user ${target.email}`);
      await flushFirestoreOutbox();
      return NextResponse.json({ ok: true });
    }

    const nextName = String(body.name ?? target.name).trim();
    const nextPhone = normalizeOtpPhone(String(body.phone ?? target.phone));
    const rawEmail = normalizeOtpEmail(String(body.email ?? target.email));
    const nextEmail =
      String(target.email).toLowerCase() === MAIN_ADMIN_EMAIL
        ? MAIN_ADMIN_EMAIL
        : rawEmail || `${nextPhone}@phone.karyanirvahak.in`;
    const nextCity = String(body.city ?? target.city).trim();
    const nextAddress = String(body.address ?? target.address ?? '').trim();
    const nextPincode = String(body.pincode ?? target.pincode ?? '517501').trim();
    const nextStatus = ['active', 'flagged', 'suspended'].includes(String(body.status))
      ? String(body.status)
      : String(target.status);
    const nextRole =
      String(target.role) === 'admin'
        ? 'admin'
        : body.role === 'vendor'
        ? 'vendor'
        : 'customer';

    if (nextName.length < 2 || !isValidOtpPhone(nextPhone) || !isValidOtpEmail(nextEmail)) {
      return NextResponse.json(
        { error: 'Valid name, 10-digit mobile number, and email are required.' },
        { status: 400 }
      );
    }

    const dup = db
      .prepare('SELECT id FROM users WHERE (lower(email) = ? OR phone = ?) AND id != ? LIMIT 1')
      .get(nextEmail, nextPhone, targetUserId);
    if (dup) {
      return NextResponse.json({ error: 'Email or mobile number already used by another account.' }, { status: 409 });
    }

    db.prepare(
      `UPDATE users SET name = ?, email = ?, phone = ?, address = ?, city = ?, pincode = ?, role = ?, status = ? WHERE id = ?`
    ).run(nextName, nextEmail, nextPhone, nextAddress, nextCity, nextPincode, nextRole, nextStatus, targetUserId);

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId) as Record<string, unknown>;
    await syncRowToFirestoreNow('users', targetUserId, updated);
    logAudit(user.id, 'admin', 'ADMIN_USER_EDITED', 'user', targetUserId, `Edited details for ${nextEmail}`);
    await flushFirestoreOutbox();

    const mappedEdited = mapUserRow(updated);
    const res = NextResponse.json({ ok: true, user: mappedEdited });
    if (targetUserId === user.id) {
      const nextToken = await signSessionToken({
        userId: mappedEdited.id,
        role: mappedEdited.role,
        userSnapshot: mappedEdited,
      });
      const vaultToken = await appendAccountVaultCookie({
        user: mappedEdited,
        passwordHash: String(updated.password_hash || ''),
      });
      res.cookies.set(SESSION_COOKIE_NAME, nextToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
      res.cookies.set(ACCOUNT_VAULT_COOKIE, vaultToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  }

  // ========== CATALOG, CATEGORIES, BANNERS & COUPONS ==========
  if (
    [
      'toggle_featured_product',
      'toggle_product_available',
      'add_category',
      'toggle_banner',
      'add_banner',
      'add_coupon',
      'toggle_coupon',
    ].includes(action)
  ) {
    if (!hasAdminPermission(user, 'manage_catalog')) {
      return NextResponse.json({ error: 'Permission denied: manage_catalog required.' }, { status: 403 });
    }

    if (action === 'toggle_featured_product') {
      const productId = String(body.productId || '');
      const featured = body.featured ? 1 : 0;
      db.prepare('UPDATE products SET featured = ? WHERE id = ?').run(featured, productId);
      const updatedProd = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as Record<string, unknown> | undefined;
      if (updatedProd) await syncRowToFirestoreNow('products', productId, updatedProd);
      logAudit(user.id, 'admin', 'ADMIN_FEATURE_PRODUCT', 'product', productId, `featured=${featured}`);
      await flushFirestoreOutbox();
      return NextResponse.json({ ok: true });
    }

    if (action === 'toggle_product_available') {
      const productId = String(body.productId || '');
      const isAvailable = body.isAvailable ? 1 : 0;
      db.prepare('UPDATE products SET is_available = ? WHERE id = ?').run(isAvailable, productId);
      const updatedProd = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as Record<string, unknown> | undefined;
      if (updatedProd) await syncRowToFirestoreNow('products', productId, updatedProd);
      logAudit(user.id, 'admin', 'ADMIN_PRODUCT_AVAILABILITY', 'product', productId, `isAvailable=${isAvailable}`);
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
      const createdCat = db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as Record<string, unknown> | undefined;
      if (createdCat) await syncRowToFirestoreNow('categories', id, createdCat);
      logAudit(user.id, 'admin', 'ADMIN_CATEGORY_ADDED', 'category', id, name);
      await flushFirestoreOutbox();
      return NextResponse.json({ ok: true, id });
    }

    if (action === 'toggle_banner') {
      const id = String(body.bannerId || '');
      const active = body.active ? 1 : 0;
      db.prepare('UPDATE banners SET active = ? WHERE id = ?').run(active, id);
      const updatedBan = db.prepare('SELECT * FROM banners WHERE id = ?').get(id) as Record<string, unknown> | undefined;
      if (updatedBan) await syncRowToFirestoreNow('banners', id, updatedBan);
      await flushFirestoreOutbox();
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
      const createdBan = db.prepare('SELECT * FROM banners WHERE id = ?').get(id) as Record<string, unknown> | undefined;
      if (createdBan) await syncRowToFirestoreNow('banners', id, createdBan);
      logAudit(user.id, 'admin', 'ADMIN_BANNER_ADDED', 'banner', id, title);
      await flushFirestoreOutbox();
      return NextResponse.json({ ok: true, id });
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
      const createdCpn = db.prepare('SELECT * FROM coupons WHERE id = ?').get(id) as Record<string, unknown> | undefined;
      if (createdCpn) await syncRowToFirestoreNow('coupons', id, createdCpn);
      logAudit(user.id, 'admin', 'ADMIN_COUPON_ADDED', 'coupon', id, `${code} (${discountPercent}% off)`);
      await flushFirestoreOutbox();
      return NextResponse.json({ ok: true, id });
    }

    if (action === 'toggle_coupon') {
      const id = String(body.couponId || '');
      const active = body.active ? 1 : 0;
      db.prepare('UPDATE coupons SET active = ? WHERE id = ?').run(active, id);
      const updatedCpn = db.prepare('SELECT * FROM coupons WHERE id = ?').get(id) as Record<string, unknown> | undefined;
      if (updatedCpn) await syncRowToFirestoreNow('coupons', id, updatedCpn);
      await flushFirestoreOutbox();
      return NextResponse.json({ ok: true });
    }
  }

  // ========== DISPUTES & COMPLAINTS ==========
  if (action === 'resolve_complaint') {
    if (!hasAdminPermission(user, 'manage_disputes')) {
      return NextResponse.json({ error: 'Permission denied: manage_disputes required.' }, { status: 403 });
    }
    const id = String(body.complaintId || '');
    const status = String(body.status || 'resolved');
    const resolutionNote = String(body.resolutionNote || 'Reviewed and resolved by Admin.');
    const refundAdjustment = Number(body.refundAdjustment || 0);
    const comp = db.prepare('SELECT * FROM complaints WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!comp) return NextResponse.json({ error: 'Complaint not found' }, { status: 404 });

    db.prepare(
      `UPDATE complaints SET status = ?, resolution_note = ?, refund_adjustment = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(status, resolutionNote, refundAdjustment, id);

    const updatedComp = db.prepare('SELECT * FROM complaints WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (updatedComp) await syncRowToFirestoreNow('complaints', id, updatedComp);

    if (comp.order_id && refundAdjustment > 0) {
      db.prepare(
        `UPDATE security_deposits SET refunded_amount = refunded_amount + ?, status = 'settled', settled_at = datetime('now')
         WHERE order_id = ?`
      ).run(refundAdjustment, String(comp.order_id));
      const updatedDep = db.prepare('SELECT * FROM security_deposits WHERE order_id = ?').get(String(comp.order_id)) as Record<string, unknown> | undefined;
      if (updatedDep) await syncRowToFirestoreNow('security_deposits', String(updatedDep.id), updatedDep);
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

  // ========== ORDERS STATUS ==========
  if (action === 'admin_update_order_status') {
    if (!hasAdminPermission(user, 'manage_orders')) {
      return NextResponse.json({ error: 'Permission denied: manage_orders required.' }, { status: 403 });
    }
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
    const updatedOrd = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
    if (updatedOrd) await syncRowToFirestoreNow('orders', orderId, updatedOrd);
    logAudit(user.id, 'admin', 'ADMIN_ORDER_STATUS', 'order', orderId, `${ord.order_number} -> ${status}`);
    await flushFirestoreOutbox();
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown admin action' }, { status: 400 });
}
