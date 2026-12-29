import { getDb } from './db';

export function initSchema() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('customer', 'vendor', 'admin')),
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT 'Tirupati',
      area TEXT NOT NULL DEFAULT 'Korlagunta',
      pincode TEXT NOT NULL DEFAULT '517501',
      lat REAL NOT NULL DEFAULT 13.6288,
      lng REAL NOT NULL DEFAULT 79.4192,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended', 'flagged')),
      language TEXT NOT NULL DEFAULT 'en',
      theme TEXT NOT NULL DEFAULT 'light',
      avatar_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shops (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id),
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL,
      logo_url TEXT NOT NULL,
      banner_url TEXT NOT NULL,
      gallery_images TEXT NOT NULL DEFAULT '[]',
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      area TEXT NOT NULL,
      pincode TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      open_hours TEXT NOT NULL DEFAULT '8:00 AM - 9:00 PM',
      delivery_available INTEGER NOT NULL DEFAULT 1,
      delivery_base_charge REAL NOT NULL DEFAULT 300,
      delivery_per_km REAL NOT NULL DEFAULT 25,
      free_delivery_above REAL NOT NULL DEFAULT 15000,
      response_time_text TEXT NOT NULL DEFAULT 'Usually responds within 10 minutes',
      rating REAL NOT NULL DEFAULT 4.6,
      review_count INTEGER NOT NULL DEFAULT 0,
      popularity_score INTEGER NOT NULL DEFAULT 100,
      verified INTEGER NOT NULL DEFAULT 0,
      featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected', 'suspended')),
      temporary_closed INTEGER NOT NULL DEFAULT 0,
      cancellation_policy TEXT NOT NULL DEFAULT 'Free cancellation up to 48 hours before delivery date. 20% fee within 48 hours.',
      service_types TEXT NOT NULL DEFAULT '["rentals"]',
      catering_diet_type TEXT NOT NULL DEFAULT 'both',
      bank_account_name TEXT NOT NULL DEFAULT '',
      bank_name TEXT NOT NULL DEFAULT '',
      bank_account_number TEXT NOT NULL DEFAULT '',
      bank_ifsc TEXT NOT NULL DEFAULT '',
      upi_id TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      icon TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES categories(id),
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      description TEXT NOT NULL,
      images TEXT NOT NULL DEFAULT '[]',
      rental_price REAL NOT NULL,
      pricing_unit TEXT NOT NULL DEFAULT 'day' CHECK(pricing_unit IN ('day', 'event')),
      security_deposit REAL NOT NULL DEFAULT 0,
      total_quantity INTEGER NOT NULL DEFAULT 1,
      maintenance_quantity INTEGER NOT NULL DEFAULT 0,
      damaged_quantity INTEGER NOT NULL DEFAULT 0,
      min_quantity INTEGER NOT NULL DEFAULT 1,
      dimensions TEXT NOT NULL DEFAULT 'Standard',
      size TEXT NOT NULL DEFAULT 'Standard',
      capacity TEXT NOT NULL DEFAULT 'Standard',
      color TEXT NOT NULL DEFAULT 'Standard',
      material TEXT NOT NULL DEFAULT 'Commercial Grade',
      delivery_charge REAL NOT NULL DEFAULT 0,
      setup_available INTEGER NOT NULL DEFAULT 1,
      setup_charge REAL NOT NULL DEFAULT 0,
      cancellation_rules TEXT NOT NULL DEFAULT 'Full advance refund if cancelled 48h prior to delivery.',
      rental_conditions TEXT NOT NULL DEFAULT 'Handle with care. Damages beyond normal wear deducted from security deposit.',
      rating REAL NOT NULL DEFAULT 4.5,
      review_count INTEGER NOT NULL DEFAULT 0,
      booking_count INTEGER NOT NULL DEFAULT 0,
      featured INTEGER NOT NULL DEFAULT 0,
      is_available INTEGER NOT NULL DEFAULT 1,
      listing_type TEXT NOT NULL DEFAULT 'rental',
      hall_capacity INTEGER NOT NULL DEFAULT 0,
      hall_dining_capacity INTEGER NOT NULL DEFAULT 0,
      hall_ac INTEGER NOT NULL DEFAULT 0,
      hall_parking INTEGER NOT NULL DEFAULT 0,
      hall_rooms INTEGER NOT NULL DEFAULT 0,
      hall_amenities TEXT NOT NULL DEFAULT '[]',
      catering_diet TEXT NOT NULL DEFAULT 'both',
      catering_menu_items TEXT NOT NULL DEFAULT '[]',
      catering_tiers TEXT NOT NULL DEFAULT '[]',
      studio_coverage_types TEXT NOT NULL DEFAULT '[]',
      studio_hours TEXT NOT NULL DEFAULT '8 Hours',
      studio_team_size TEXT NOT NULL DEFAULT '2 Photographers + 1 Videographer',
      studio_deliverables TEXT NOT NULL DEFAULT '[]',
      studio_addons TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inventory_logs (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      shop_id TEXT NOT NULL REFERENCES shops(id),
      change_type TEXT NOT NULL,
      quantity_delta INTEGER NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL,
      event_date TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      delivery_time TEXT NOT NULL DEFAULT '09:00 AM',
      pickup_time TEXT NOT NULL DEFAULT '10:00 AM',
      specs TEXT NOT NULL DEFAULT '{}',
      saved_for_later INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT UNIQUE NOT NULL,
      idempotency_key TEXT UNIQUE,
      user_id TEXT NOT NULL REFERENCES users(id),
      shop_id TEXT NOT NULL REFERENCES shops(id),
      status TEXT NOT NULL DEFAULT 'Order Placed',
      event_date TEXT NOT NULL,
      delivery_date TEXT NOT NULL,
      delivery_time TEXT NOT NULL,
      pickup_date TEXT NOT NULL,
      pickup_time TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      delivery_city TEXT NOT NULL,
      delivery_pincode TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      rental_subtotal REAL NOT NULL,
      delivery_charge REAL NOT NULL,
      service_charge REAL NOT NULL,
      setup_charge REAL NOT NULL DEFAULT 0,
      tax_amount REAL NOT NULL DEFAULT 0,
      discount_amount REAL NOT NULL DEFAULT 0,
      security_deposit REAL NOT NULL,
      total_amount REAL NOT NULL,
      advance_paid REAL NOT NULL,
      remaining_amount REAL NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'advance_paid',
      payment_method TEXT NOT NULL DEFAULT 'UPI',
      transaction_ref TEXT NOT NULL,
      modification_request TEXT,
      cancellation_reason TEXT,
      delivery_person_name TEXT,
      delivery_person_phone TEXT,
      delivery_status TEXT DEFAULT 'Preparing',
      return_status TEXT DEFAULT 'Pending',
      return_notes TEXT,
      return_images TEXT NOT NULL DEFAULT '[]',
      damage_deduction REAL NOT NULL DEFAULT 0,
      deposit_settled_amount REAL NOT NULL DEFAULT 0,
      timeline TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL REFERENCES products(id),
      product_name TEXT NOT NULL,
      product_image TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      pricing_unit TEXT NOT NULL,
      rental_days INTEGER NOT NULL,
      line_rental_total REAL NOT NULL,
      line_deposit REAL NOT NULL,
      specs TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id),
      shop_id TEXT NOT NULL REFERENCES shops(id),
      amount REAL NOT NULL,
      payment_type TEXT NOT NULL CHECK(payment_type IN ('advance', 'remaining', 'refund', 'deposit_settlement')),
      method TEXT NOT NULL,
      gateway TEXT NOT NULL DEFAULT 'EventKartPay',
      transaction_ref TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'success',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS security_deposits (
      id TEXT PRIMARY KEY,
      order_id TEXT UNIQUE NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id),
      shop_id TEXT NOT NULL REFERENCES shops(id),
      deposit_amount REAL NOT NULL,
      deducted_amount REAL NOT NULL DEFAULT 0,
      refunded_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'held' CHECK(status IN ('held', 'settled', 'disputed', 'refunded')),
      settled_at TEXT
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id),
      shop_id TEXT NOT NULL REFERENCES shops(id),
      product_id TEXT REFERENCES products(id),
      shop_rating INTEGER NOT NULL,
      product_rating INTEGER NOT NULL,
      delivery_rating INTEGER NOT NULL,
      overall_rating REAL NOT NULL,
      comment TEXT NOT NULL,
      images TEXT NOT NULL DEFAULT '[]',
      verified_rental INTEGER NOT NULL DEFAULT 1,
      vendor_reply TEXT,
      vendor_replied_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'order',
      link TEXT,
      read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      sender_id TEXT NOT NULL REFERENCES users(id),
      receiver_id TEXT NOT NULL REFERENCES users(id),
      shop_id TEXT NOT NULL REFERENCES shops(id),
      sender_role TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      content TEXT NOT NULL,
      product_ref_id TEXT,
      read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      order_id TEXT REFERENCES orders(id),
      user_id TEXT NOT NULL REFERENCES users(id),
      shop_id TEXT REFERENCES shops(id),
      type TEXT NOT NULL,
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      evidence_images TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'investigating', 'resolved', 'rejected')),
      resolution_note TEXT,
      refund_adjustment REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      discount_percent INTEGER NOT NULL,
      max_discount REAL NOT NULL,
      min_order REAL NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS banners (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      badge TEXT NOT NULL,
      cta_text TEXT NOT NULL,
      cta_link TEXT NOT NULL,
      bg_gradient TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS wishlist (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_role TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_shops_city ON shops(city, status);
    CREATE INDEX IF NOT EXISTS idx_products_shop ON products(shop_id, category_id);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_orders_shop ON orders(shop_id, status, delivery_date, pickup_date);
    CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);
    CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages(thread_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read);
  `);

  const alterCols = [
    "ALTER TABLE users ADD COLUMN language TEXT NOT NULL DEFAULT 'en'",
    "ALTER TABLE users ADD COLUMN theme TEXT NOT NULL DEFAULT 'light'",
    "ALTER TABLE users ADD COLUMN email_notifications INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE users ADD COLUMN sms_notifications INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE users ADD COLUMN firebase_uid TEXT",
    "ALTER TABLE users ADD COLUMN phone_verified INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN is_sub_admin INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN admin_title TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN admin_permissions TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE orders ADD COLUMN cod_charge REAL NOT NULL DEFAULT 0",
    "ALTER TABLE shops ADD COLUMN service_types TEXT NOT NULL DEFAULT '[\"rentals\"]'",
    "ALTER TABLE shops ADD COLUMN catering_diet_type TEXT NOT NULL DEFAULT 'both'",
    "ALTER TABLE shops ADD COLUMN bank_account_name TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE shops ADD COLUMN bank_name TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE shops ADD COLUMN bank_account_number TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE shops ADD COLUMN bank_ifsc TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE shops ADD COLUMN upi_id TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE products ADD COLUMN listing_type TEXT NOT NULL DEFAULT 'rental'",
    "ALTER TABLE products ADD COLUMN hall_capacity INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN hall_dining_capacity INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN hall_ac INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN hall_parking INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN hall_rooms INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN hall_amenities TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE products ADD COLUMN catering_diet TEXT NOT NULL DEFAULT 'both'",
    "ALTER TABLE products ADD COLUMN catering_menu_items TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE products ADD COLUMN catering_tiers TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE products ADD COLUMN studio_coverage_types TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE products ADD COLUMN studio_hours TEXT NOT NULL DEFAULT '8 Hours'",
    "ALTER TABLE products ADD COLUMN studio_team_size TEXT NOT NULL DEFAULT '2 Photographers + 1 Videographer'",
    "ALTER TABLE products ADD COLUMN studio_deliverables TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE products ADD COLUMN studio_addons TEXT NOT NULL DEFAULT '[]'",
  ];
  for (const sql of alterCols) {
    try {
      db.exec(sql);
    } catch {
      // Column already exists
    }
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS _sync_control (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS _firestore_outbox (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      table_name TEXT NOT NULL,
      row_id TEXT NOT NULL,
      op TEXT NOT NULL CHECK(op IN ('upsert', 'delete')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notification_deliveries (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      order_id TEXT,
      channel TEXT NOT NULL CHECK(channel IN ('email', 'sms')),
      recipient TEXT NOT NULL,
      subject TEXT,
      body TEXT NOT NULL,
      provider TEXT NOT NULL,
      status TEXT NOT NULL,
      provider_message_id TEXT,
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS otp_verifications (
      id TEXT PRIMARY KEY,
      channel TEXT NOT NULL CHECK(channel IN ('phone', 'email')),
      target TEXT NOT NULL,
      otp_hash TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 0,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS feedbacks (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      user_name TEXT NOT NULL,
      user_contact TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'general',
      rating INTEGER NOT NULL DEFAULT 5,
      subject TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      page_url TEXT NOT NULL DEFAULT '/',
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'reviewed', 'resolved')),
      admin_reply TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      id TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_by TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_firestore_outbox_seq ON _firestore_outbox(seq);
    CREATE INDEX IF NOT EXISTS idx_notif_deliveries_user ON notification_deliveries(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_otp_target ON otp_verifications(channel, target, created_at);
    CREATE INDEX IF NOT EXISTS idx_feedbacks_created ON feedbacks(created_at);
  `);

  const syncTables = [
    'users',
    'shops',
    'categories',
    'products',
    'inventory_logs',
    'cart_items',
    'orders',
    'order_items',
    'payments',
    'security_deposits',
    'reviews',
    'notifications',
    'notification_deliveries',
    'messages',
    'complaints',
    'coupons',
    'banners',
    'wishlist',
    'audit_logs',
    'otp_verifications',
    'feedbacks',
    'platform_settings',
  ];

  for (const tbl of syncTables) {
    db.exec(`
      CREATE TRIGGER IF NOT EXISTS trg_fs_ins_${tbl} AFTER INSERT ON ${tbl}
      WHEN COALESCE((SELECT value FROM _sync_control WHERE key = 'suppress_outbox'), '0') != '1'
      BEGIN
        INSERT INTO _firestore_outbox (table_name, row_id, op) VALUES ('${tbl}', NEW.id, 'upsert');
      END;

      CREATE TRIGGER IF NOT EXISTS trg_fs_upd_${tbl} AFTER UPDATE ON ${tbl}
      WHEN COALESCE((SELECT value FROM _sync_control WHERE key = 'suppress_outbox'), '0') != '1'
      BEGIN
        INSERT INTO _firestore_outbox (table_name, row_id, op) VALUES ('${tbl}', NEW.id, 'upsert');
      END;

      CREATE TRIGGER IF NOT EXISTS trg_fs_del_${tbl} AFTER DELETE ON ${tbl}
      WHEN COALESCE((SELECT value FROM _sync_control WHERE key = 'suppress_outbox'), '0') != '1'
      BEGIN
        INSERT INTO _firestore_outbox (table_name, row_id, op) VALUES ('${tbl}', OLD.id, 'delete');
      END;
    `);
  }
}
