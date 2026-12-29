import bcrypt from 'bcryptjs';
import { getDb } from './db';
import { initSchema } from './schema';
import { ensureFirestoreBootstrapped } from './firebaseSync';
import { addDays } from '@/utils/format';

function artUrl(params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString();
  return `/api/artwork?${qs}`;
}

export const DEMO_USER_IDS = [
  'usr_cust_1',
  'usr_cust_2',
  'usr_cust_3',
  'usr_cust_flag',
  'usr_admin_1',
  'usr_vend_1',
  'usr_vend_2',
  'usr_vend_3',
  'usr_vend_4',
  'usr_vend_5',
  'usr_vend_6',
  'usr_vend_7',
  'usr_vend_8',
  'usr_vend_9',
  'usr_vend_10',
  'usr_vend_11',
  'usr_vend_hall1',
  'usr_vend_hall2',
  'usr_vend_cat1',
  'usr_vend_studio1',
  'usr_vend_studio2',
  'usr_vend_studio3',
];

export const DEMO_SHOP_IDS = [
  'shop_1',
  'shop_2',
  'shop_3',
  'shop_4',
  'shop_5',
  'shop_6',
  'shop_7',
  'shop_8',
  'shop_9',
  'shop_10',
  'shop_11',
  'shop_hall_1',
  'shop_hall_2',
  'shop_cat_1',
  'shop_studio_1',
  'shop_studio_2',
  'shop_studio_3',
];

export const DEMO_PRODUCT_IDS = [
  ...Array.from({ length: 58 }, (_, i) => `prod_${i + 1}`),
  'prod_hall_1',
  'prod_hall_2',
  'prod_hall_3',
  'prod_cat_1',
  'prod_cat_2',
  'prod_cat_3',
  'prod_cat_4',
  'prod_studio_1',
  'prod_studio_2',
  'prod_studio_3',
  'prod_studio_4',
];

export const DEMO_NOTIFICATION_IDS = ['not_1', 'not_2', 'not_3', 'not_4', 'not_5'];

const DEMO_USER_SET = new Set(DEMO_USER_IDS);
const DEMO_SHOP_SET = new Set(DEMO_SHOP_IDS);
const DEMO_PRODUCT_SET = new Set(DEMO_PRODUCT_IDS);
const DEMO_NOTIF_SET = new Set(DEMO_NOTIFICATION_IDS);

export function isDemoDocId(table: string, id: string): boolean {
  if (table === 'users') return DEMO_USER_SET.has(id);
  if (table === 'shops') return DEMO_SHOP_SET.has(id);
  if (table === 'products') return DEMO_PRODUCT_SET.has(id);
  if (table === 'notifications') return DEMO_NOTIF_SET.has(id);
  return false;
}

export function ensureSeeded() {
  if (global.__eventkartSeeded) return;
  initSchema();
  const db = getDb();

  const existing = db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number };
  if (existing.c > 0) {
    ensureCoreCategories(db);
    ensureProductionAdminAndCleanDemoData(db);
    global.__eventkartSeeded = true;
    void ensureFirestoreBootstrapped(false);
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const adminHash = bcrypt.hashSync('Anil@r240029', 10);

  const tx = db.transaction(() => {
    db.prepare(
      "INSERT OR REPLACE INTO _sync_control (key, value) VALUES ('suppress_outbox', '1')"
    ).run();

    // 1. Platform Administrator only (all real customers & shop owners register on app)
    db.prepare(
      `INSERT OR IGNORE INTO users (id, name, email, phone, password_hash, role, address, city, area, pincode, lat, lng, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'usr_admin_anil',
      'Anil Kumar Narasapalle',
      'anilkumarnarasapalle@gmail.com',
      '9848099999',
      adminHash,
      'admin',
      'Karya Nirvahak HQ, KT Road',
      'Tirupati',
      'KT Road',
      '517501',
      13.631,
      79.42,
      'active'
    );

    // 2. Marketplace Categories
    ensureCoreCategories(db);

    // 3. Coupons & Banners
    const insertCoupon = db.prepare(
      `INSERT OR IGNORE INTO coupons (id, code, title, discount_percent, max_discount, min_order, active, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertCoupon.run('cpn_1', 'FESTIVE15', '15% Off on Event Rentals (up to ₹2,000)', 15, 2000, 3000, 1, addDays(today, 90));
    insertCoupon.run('cpn_2', 'FIRSTEVENT', '10% Off Your First Booking (up to ₹1,000)', 10, 1000, 1000, 1, addDays(today, 180));
    insertCoupon.run('cpn_3', 'WEDDING20', '20% Off Wedding Tents & Mandaps (up to ₹4,000)', 20, 4000, 10000, 1, addDays(today, 120));

    const insertBanner = db.prepare(
      `INSERT OR IGNORE INTO banners (id, title, subtitle, badge, cta_text, cta_link, bg_gradient, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertBanner.run(
      'ban_1',
      'Wedding & Muhurtham Season Mega Rentals',
      'Book German Hangars, Chairs, Function Halls, Catering & Photo Studios from verified local partners.',
      'UP TO 20% OFF • USE CODE WEDDING20',
      'Explore Nearby Shops',
      '/explore',
      'from-blue-700 via-indigo-700 to-violet-700',
      1,
      1
    );
    insertBanner.run(
      'ban_2',
      'Plan Your Entire Event in 60 Seconds',
      'Use Build My Event to estimate chairs, tables, tents, lighting, cooling & utensils for 50 to 1,000+ guests.',
      'SMART PACKAGE WIZARD',
      'Build My Event',
      '/build-event',
      'from-violet-700 via-purple-700 to-fuchsia-600',
      1,
      2
    );
    insertBanner.run(
      'ban_3',
      'Live Date-Lock Availability Guarantee',
      'Zero double-booking surprises. Lock verified stock for your exact event, delivery & pickup hours.',
      'REAL-TIME INVENTORY',
      'Calculate Rental Cost',
      '/calculator',
      'from-sky-700 via-blue-700 to-indigo-800',
      1,
      3
    );

    // 4. Audit Log
    db.prepare(
      `INSERT OR IGNORE INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run('aud_seed_1', 'usr_admin_anil', 'admin', 'SYSTEM_INIT', 'platform', 'karya-nirvahak', 'Initialized clean Karya Nirvahak platform');

    db.prepare(
      "INSERT OR REPLACE INTO _sync_control (key, value) VALUES ('suppress_outbox', '0')"
    ).run();
  });

  tx();
  ensureProductionAdminAndCleanDemoData(db);
  global.__eventkartSeeded = true;
  void ensureFirestoreBootstrapped(true);
}

function ensureCoreCategories(db: ReturnType<typeof getDb>) {
  const insertCat = db.prepare(
    `INSERT OR IGNORE INTO categories (id, name, slug, icon, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const categories: Array<[string, string, string, string, string, string, number]> = [
    ['cat_halls', 'Function Halls & Venues', 'function-halls', '🏛️', 'AC convention halls, Kalyana Mandapams, banquet halls & wedding lawns', 'stage', 0],
    ['cat_catering', 'Catering Services', 'catering-services', '🍛', 'Pure Veg, Non-Veg & Multi-Cuisine wedding catering with per-member rates', 'cooking', 0],
    ['cat_studio', 'Photo Studios & Coverage', 'photo-studios', '📸', 'Candid wedding photography, 4K cinema films, drone coverage & live LED mixing', 'lighting', 0],
    ['cat_tents', 'Tents & Shamiana', 'tents-shamiana', '🏕️', 'German hangars, wedding pandals, waterproof canopies & pagoda tents', 'tents', 1],
    ['cat_chairs', 'Chairs', 'chairs', '🪑', 'Plastic chairs, banquet cushion chairs, VIP sofa chairs & Tiffany chairs', 'chairs', 2],
    ['cat_tables', 'Tables', 'tables', '🪵', 'Round banquet tables, rectangular buffet tables & cocktail tables', 'tables', 3],
    ['cat_utensils', 'Utensils', 'utensils', '🍽️', 'Buffet chafing dishes, serving bowls, trays & catering ware', 'utensils', 4],
    ['cat_cooking', 'Cooking Equipment', 'cooking-equipment', '🍳', 'Commercial gas stoves, jumbo biriyani vessels & tandoor ovens', 'cooking', 5],
    ['cat_lighting', 'Lighting', 'lighting', '💡', 'LED par lights, chandeliers, fairy strings & wedding floodlights', 'lighting', 6],
    ['cat_sound', 'Sound Systems', 'sound-systems', '🔊', 'JBL line arrays, DJ consoles, PA speakers & wireless microphones', 'sound', 7],
    ['cat_decor', 'Decorations', 'decorations', '🎉', 'Stage backdrops, entrance arches, drapes & theme party props', 'decor', 8],
    ['cat_flowers', 'Flowers & Wedding Decor', 'flowers-wedding-decor', '🌸', 'Mandap floral pillars, varmala stage & marigold garlands', 'flowers', 9],
    ['cat_stage', 'Stage Equipment', 'stage-equipment', '🎤', 'Modular wooden stages, aluminum trussing, ramps & podiums', 'stage', 10],
    ['cat_carpets', 'Carpets & Mats', 'carpets-mats', '🧺', 'Red VIP carpets, green synthetic turf & coir event mats', 'carpets', 11],
    ['cat_coolers', 'Coolers & Fans', 'coolers-fans', '❄️', 'Jumbo mist coolers, pedestal fans & portable event AC units', 'coolers', 12],
    ['cat_generators', 'Generators', 'generators', '⚡', 'Silent diesel generators from 15 kVA to 125 kVA with operator', 'generators', 13],
    ['cat_dining', 'Dining Equipment', 'dining-equipment', '🍴', 'Stainless steel dinner plates, glass tumblers & chafing sets', 'dining', 14],
    ['cat_furniture', 'Event Furniture', 'event-furniture', '🛋️', 'Bride & groom maharaja sofas, lounge couches & VIP seating', 'furniture', 15],
    ['cat_counters', 'Catering Counters', 'catering-counters', '🍱', 'Illuminated LED buffet counters, live chaat & ice cream stalls', 'utensils', 16],
    ['cat_photo', 'Photo Booth & LED Walls', 'photo-booth-led', '📺', 'P3 LED video walls, 360 selfie booths & red carpet backdrops', 'stage', 17],
    ['cat_other', 'Other Rentals', 'other-rentals', '📦', 'Crowd barricades, dustbins, water dispensers & sign stands', 'shop', 18],
  ];
  for (const c of categories) {
    insertCat.run(
      c[0],
      c[1],
      c[2],
      c[3],
      c[4],
      artUrl({ title: c[1], sub: 'Event Category', theme: c[5], icon: c[3] }),
      c[6]
    );
  }
}

export function ensureProductionAdminAndCleanDemoData(db: ReturnType<typeof getDb>) {
  const adminEmail = 'anilkumarnarasapalle@gmail.com';
  const existingAdmin = db
    .prepare('SELECT id, password_hash FROM users WHERE lower(email) = ?')
    .get(adminEmail) as { id: string; password_hash: string } | undefined;

  const adminPassValid = existingAdmin
    ? bcrypt.compareSync('Anil@r240029', existingAdmin.password_hash)
    : false;
  const adminHash = adminPassValid
    ? existingAdmin!.password_hash
    : bcrypt.hashSync('Anil@r240029', 10);

  const tx = db.transaction(() => {
    db.prepare(
      "INSERT OR REPLACE INTO _sync_control (key, value) VALUES ('suppress_outbox', '1')"
    ).run();

    if (existingAdmin) {
      db.prepare(
        `UPDATE users SET role = 'admin', status = 'active' WHERE id = ? AND (role != 'admin' OR status != 'active')`
      ).run(existingAdmin.id);
    } else {
      db.prepare(
        `INSERT INTO users (id, name, email, phone, password_hash, role, address, city, area, pincode, lat, lng, status)
         VALUES ('usr_admin_anil', 'Anil Kumar Narasapalle', ?, '9848099999', ?, 'admin', 'Karya Nirvahak HQ, KT Road', 'Tirupati', 'KT Road', '517501', 13.6310, 79.4200, 'active')`
      ).run(adminEmail, adminHash);
    }

    // Ensure unauthorized accounts do not hold admin role (preserve Main Admin + enabled Sub-Admins)
    db.prepare(
      `UPDATE users SET role = 'customer' WHERE role = 'admin' AND lower(email) != ? AND COALESCE(is_sub_admin, 0) = 0`
    ).run(adminEmail);

    const userPh = DEMO_USER_IDS.map(() => '?').join(', ');
    const shopPh = DEMO_SHOP_IDS.map(() => '?').join(', ');
    const prodPh = DEMO_PRODUCT_IDS.map(() => '?').join(', ');
    const notifPh = DEMO_NOTIFICATION_IDS.map(() => '?').join(', ');

    // Remove any demo notifications
    db.prepare(`DELETE FROM notifications WHERE id IN (${notifPh}) OR user_id IN (${userPh})`).run(
      ...DEMO_NOTIFICATION_IDS,
      ...DEMO_USER_IDS
    );

    // Remove any orders / cart / reviews / wishlist / messages tied to demo users, shops, or products
    db.prepare(`DELETE FROM reviews WHERE user_id IN (${userPh}) OR shop_id IN (${shopPh})`).run(
      ...DEMO_USER_IDS,
      ...DEMO_SHOP_IDS
    );
    db.prepare(`DELETE FROM complaints WHERE user_id IN (${userPh}) OR shop_id IN (${shopPh})`).run(
      ...DEMO_USER_IDS,
      ...DEMO_SHOP_IDS
    );
    db.prepare(`DELETE FROM messages WHERE sender_id IN (${userPh}) OR receiver_id IN (${userPh}) OR shop_id IN (${shopPh})`).run(
      ...DEMO_USER_IDS,
      ...DEMO_USER_IDS,
      ...DEMO_SHOP_IDS
    );
    db.prepare(`DELETE FROM wishlist WHERE user_id IN (${userPh}) OR product_id IN (${prodPh})`).run(
      ...DEMO_USER_IDS,
      ...DEMO_PRODUCT_IDS
    );
    db.prepare(`DELETE FROM cart_items WHERE user_id IN (${userPh}) OR shop_id IN (${shopPh}) OR product_id IN (${prodPh})`).run(
      ...DEMO_USER_IDS,
      ...DEMO_SHOP_IDS,
      ...DEMO_PRODUCT_IDS
    );
    db.prepare(`DELETE FROM payments WHERE user_id IN (${userPh}) OR shop_id IN (${shopPh})`).run(
      ...DEMO_USER_IDS,
      ...DEMO_SHOP_IDS
    );
    db.prepare(`DELETE FROM security_deposits WHERE user_id IN (${userPh}) OR shop_id IN (${shopPh})`).run(
      ...DEMO_USER_IDS,
      ...DEMO_SHOP_IDS
    );
    db.prepare(
      `DELETE FROM order_items WHERE product_id IN (${prodPh}) OR order_id IN (SELECT id FROM orders WHERE user_id IN (${userPh}) OR shop_id IN (${shopPh}))`
    ).run(...DEMO_PRODUCT_IDS, ...DEMO_USER_IDS, ...DEMO_SHOP_IDS);
    db.prepare(`DELETE FROM orders WHERE user_id IN (${userPh}) OR shop_id IN (${shopPh})`).run(
      ...DEMO_USER_IDS,
      ...DEMO_SHOP_IDS
    );
    db.prepare(`DELETE FROM inventory_logs WHERE product_id IN (${prodPh})`).run(...DEMO_PRODUCT_IDS);

    // Delete demo products, demo shops, and demo users
    db.prepare(`DELETE FROM products WHERE id IN (${prodPh}) OR shop_id IN (${shopPh})`).run(
      ...DEMO_PRODUCT_IDS,
      ...DEMO_SHOP_IDS
    );
    db.prepare(`DELETE FROM shops WHERE id IN (${shopPh}) OR owner_id IN (${userPh})`).run(
      ...DEMO_SHOP_IDS,
      ...DEMO_USER_IDS
    );
    db.prepare(`DELETE FROM audit_logs WHERE actor_id IN (${userPh}) AND id != 'aud_seed_1'`).run(
      ...DEMO_USER_IDS
    );
    db.prepare(
      `UPDATE audit_logs SET actor_id = COALESCE((SELECT id FROM users WHERE lower(email) = ? LIMIT 1), 'usr_admin_anil'), details = 'Initialized clean Karya Nirvahak platform' WHERE id = 'aud_seed_1'`
    ).run(adminEmail);
    db.prepare(`DELETE FROM users WHERE id IN (${userPh})`).run(...DEMO_USER_IDS);
    db.prepare(
      "INSERT OR REPLACE INTO _sync_control (key, value) VALUES ('suppress_outbox', '0')"
    ).run();
  });

  tx();
}
