import bcrypt from 'bcryptjs';
import { getDb } from './db';
import { initSchema } from './schema';
import { ensureFirestoreBootstrapped } from './firebaseSync';
import { addDays, slugify } from '@/utils/format';

function artUrl(params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString();
  return `/api/artwork?${qs}`;
}

export function ensureSeeded() {
  if (global.__eventkartSeeded) return;
  initSchema();
  const db = getDb();

  const existing = db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number };
  if (existing.c > 0) {
    ensureMultiServiceData(db);
    ensurePhotoStudiosData(db);
    ensureProductionAdminAndCleanDemoUsers(db);
    global.__eventkartSeeded = true;
    void ensureFirestoreBootstrapped(false);
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const vendorHash = bcrypt.hashSync('Vendor@123', 10);
  const adminHash = bcrypt.hashSync('Anil@r240029', 10);

  const tx = db.transaction(() => {
    // 1. Users (Platform Admin + Marketplace Shop Owners; real customers register via /auth)
    const insertUser = db.prepare(
      `INSERT INTO users (id, name, email, phone, password_hash, role, address, city, area, pincode, lat, lng, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const users = [
      ['usr_admin_anil', 'Anil Kumar Narasapalle', 'anilkumarnarasapalle@gmail.com', '9848099999', adminHash, 'admin', 'Karya Nirvahak HQ, KT Road', 'Tirupati', 'KT Road', '517501', 13.6310, 79.4200, 'active'],
      ['usr_vend_1', 'Ramesh Naidu', 'ramesh@royalrentals.in', '9440111001', vendorHash, 'vendor', 'Plot 45, Tiruchanoor Road', 'Tirupati', 'Tiruchanoor Road', '517503', 13.6210, 79.4310, 'active'],
      ['usr_vend_2', 'Lakshmi Narayana', 'lakshmi@balajishamiyana.in', '9440111002', vendorHash, 'vendor', '18, Renigunta Road', 'Tirupati', 'Renigunta Road', '517501', 13.6360, 79.4370, 'active'],
      ['usr_vend_3', 'Srinivasulu Chetty', 'srinivas@tirumalacatering.in', '9440111003', vendorHash, 'vendor', '88, Prakasam Road', 'Tirupati', 'Town Club', '517501', 13.6270, 79.4260, 'active'],
      ['usr_vend_4', 'Karthik Varma', 'karthik@soundwave.in', '9440111004', vendorHash, 'vendor', '9, SVU Bypass Road', 'Tirupati', 'Alipiri', '517502', 13.6380, 79.3970, 'active'],
      ['usr_vend_5', 'Padmavathi Devi', 'padma@lakshmidecors.in', '9440111005', vendorHash, 'vendor', '33, MR Palli Circle', 'Tirupati', 'MR Palli', '517502', 13.6190, 79.4060, 'active'],
      ['usr_vend_6', 'Mahesh Babu G', 'mahesh@powermaxrentals.in', '9440111006', vendorHash, 'vendor', 'Industrial Estate, Karakambadi', 'Tirupati', 'Karakambadi', '517507', 13.6490, 79.4520, 'active'],
      ['usr_vend_7', 'Deepak Agarwal', 'deepak@elitebanquet.in', '9440111007', vendorHash, 'vendor', '104, Leela Mahal Circle', 'Tirupati', 'Leela Mahal', '517501', 13.6330, 79.4280, 'active'],
      ['usr_vend_8', 'Suresh Kumar', 'suresh@sparklelights.in', '9440111008', vendorHash, 'vendor', '12, Bhavani Nagar', 'Tirupati', 'Bhavani Nagar', '517501', 13.6240, 79.4130, 'active'],
      ['usr_vend_9', 'Venkatesh Rao', 'venkat@annapurnakitchen.in', '9440111009', vendorHash, 'vendor', '56, Kapila Theertham Road', 'Tirupati', 'Kapila Theertham', '517507', 13.6460, 79.4190, 'active'],
      ['usr_vend_10', 'Nagaraju P', 'nagaraju@deccancarpets.in', '9440111010', vendorHash, 'vendor', '71, Chandragiri Bypass', 'Tirupati', 'Chandragiri', '517101', 13.6050, 79.3810, 'active'],
      ['usr_vend_11', 'Kalyani Prasad', 'kalyani@kalyanitents.in', '9440111011', vendorHash, 'vendor', '4, Padmavathi Puram', 'Tirupati', 'Padmavathi Puram', '517501', 13.6160, 79.4290, 'active'],
    ];
    for (const u of users) insertUser.run(...u);

    // 2. Categories (18 categories)
    const insertCat = db.prepare(
      `INSERT INTO categories (id, name, slug, icon, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const categories = [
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
      insertCat.run(c[0], c[1], c[2], c[3], c[4], artUrl({ title: String(c[1]), sub: 'Event Category', theme: String(c[5]), icon: String(c[3]) }), c[6]);
    }

    // 3. Shops (10 approved + 1 pending)
    const insertShop = db.prepare(
      `INSERT INTO shops (id, owner_id, name, slug, description, logo_url, banner_url, gallery_images,
        address, city, area, pincode, lat, lng, phone, email, open_hours,
        delivery_available, delivery_base_charge, delivery_per_km, free_delivery_above,
        response_time_text, rating, review_count, popularity_score, verified, featured, status, temporary_closed)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const shopsData = [
      ['shop_1', 'usr_vend_1', 'Royal Tent & Event Rentals', 'royal-tent-event-rentals',
        'Tirupati’s #1 full-service wedding & corporate event rental warehouse. 500+ plastic & banquet chairs, German tents, stages and lighting under one roof with guaranteed on-time delivery.',
        'tents', '🏕️', 'Plot 45, Tiruchanoor Road', 'Tirupati', 'Tiruchanoor Road', '517503', 13.6210, 79.4310,
        '9440111001', 'ramesh@royalrentals.in', '7:30 AM - 10:00 PM', 1, 350, 25, 18000, 'Usually responds within 8 minutes', 4.8, 142, 980, 1, 1, 'approved', 0],
      ['shop_2', 'usr_vend_2', 'Sri Balaji Shamiana & Pandals', 'sri-balaji-shamiana-pandals',
        'Trusted since 2004 for traditional shamianas, waterproof German hangars, wedding pandals, and high-volume chairs & dining setups across Tirupati and Renigunta.',
        'chairs', '🎪', '18, Renigunta Road', 'Tirupati', 'Renigunta Road', '517501', 13.6360, 79.4370,
        '9440111002', 'lakshmi@balajishamiyana.in', '8:00 AM - 9:30 PM', 1, 300, 20, 15000, 'Usually responds within 10 minutes', 4.7, 118, 920, 1, 1, 'approved', 0],
      ['shop_3', 'usr_vend_3', 'Tirumala Grand Catering & Utensils', 'tirumala-grand-catering-utensils',
        'Hygienic stainless steel catering utensils, buffet counters, jumbo cooking vessels, and 2,000+ dinner plate sets sanitized before every dispatch.',
        'utensils', '🍽️', '88, Prakasam Road', 'Tirupati', 'Town Club', '517501', 13.6270, 79.4260,
        '9440111003', 'srinivas@tirumalacatering.in', '6:30 AM - 9:00 PM', 1, 250, 20, 12000, 'Usually responds within 12 minutes', 4.6, 89, 860, 1, 0, 'approved', 0],
      ['shop_4', 'usr_vend_4', 'SoundWave Pro Audio & Stage', 'soundwave-pro-audio-stage',
        'Concert-grade JBL & Bose PA sound systems, DJ rigs, modular stages, P3 LED video walls, and truss lighting with certified audio technicians.',
        'sound', '🔊', '9, SVU Bypass Road', 'Tirupati', 'Alipiri', '517502', 13.6380, 79.3970,
        '9440111004', 'karthik@soundwave.in', '9:00 AM - 10:00 PM', 1, 500, 30, 25000, 'Usually responds within 5 minutes', 4.9, 164, 995, 1, 1, 'approved', 0],
      ['shop_5', 'usr_vend_5', 'Lakshmi Floral & Mandap Decors', 'lakshmi-floral-mandap-decors',
        'Designer wedding mandaps, floral arches, reception sofa stages, haldi backdrops, and theme birthday installations.',
        'flowers', '🌸', '33, MR Palli Circle', 'Tirupati', 'MR Palli', '517502', 13.6190, 79.4060,
        '9440111005', 'padma@lakshmidecors.in', '8:00 AM - 9:00 PM', 1, 450, 25, 20000, 'Usually responds within 15 minutes', 4.7, 96, 875, 1, 1, 'approved', 0],
      ['shop_6', 'usr_vend_6', 'PowerMax Generators & Cooling', 'powermax-generators-cooling',
        'Silent diesel generators (15–125 kVA), industrial mist coolers, tower ACs, and heavy-duty pedestal fans for outdoor summer events.',
        'generators', '⚡', 'Industrial Estate, Karakambadi', 'Tirupati', 'Karakambadi', '517507', 13.6490, 79.4520,
        '9440111006', 'mahesh@powermaxrentals.in', '24 Hours Emergency Support', 1, 600, 35, 30000, 'Usually responds within 10 minutes', 4.5, 74, 810, 1, 0, 'approved', 0],
      ['shop_7', 'usr_vend_7', 'Elite Banquet Furniture Co.', 'elite-banquet-furniture-co',
        'Luxury Tiffany Chiavari chairs, velvet banquet seating, round glass-top tables, cocktail highboys, and royal bride-groom couches.',
        'furniture', '🛋️', '104, Leela Mahal Circle', 'Tirupati', 'Leela Mahal', '517501', 13.6330, 79.4280,
        '9440111007', 'deepak@elitebanquet.in', '9:00 AM - 8:30 PM', 1, 400, 25, 18000, 'Usually responds within 10 minutes', 4.8, 109, 910, 1, 0, 'approved', 0],
      ['shop_8', 'usr_vend_8', 'Sparkle LED & Truss Lighting', 'sparkle-led-truss-lighting',
        'Architectural warm uplights, sharpy beams, fairy light canopies, crystal chandeliers, and LED buffet counter fronts.',
        'lighting', '💡', '12, Bhavani Nagar', 'Tirupati', 'Bhavani Nagar', '517501', 13.6240, 79.4130,
        '9440111008', 'suresh@sparklelights.in', '9:00 AM - 9:30 PM', 1, 300, 20, 15000, 'Usually responds within 15 minutes', 4.6, 68, 790, 1, 0, 'approved', 0],
      ['shop_9', 'usr_vend_9', 'Annapurna Mega Kitchen Rentals', 'annapurna-mega-kitchen-rentals',
        'Heavy commercial biriyani handis, 4-burner gas ranges, steam boilers, and giant food warmers built for 1,000+ guest feasts.',
        'cooking', '🍳', '56, Kapila Theertham Road', 'Tirupati', 'Kapila Theertham', '517507', 13.6460, 79.4190,
        '9440111009', 'venkat@annapurnakitchen.in', '7:00 AM - 9:00 PM', 1, 350, 25, 14000, 'Usually responds within 20 minutes', 4.5, 57, 740, 1, 0, 'approved', 0],
      ['shop_10', 'usr_vend_10', 'Deccan Event Carpets & Furniture', 'deccan-event-carpets-furniture',
        'Bulk red VIP carpets, synthetic green lawn turf, coir mats, crowd barricades, and budget plastic seating for rallies & college fests.',
        'carpets', '🧺', '71, Chandragiri Bypass', 'Tirupati', 'Chandragiri', '517101', 13.6050, 79.3810,
        '9440111010', 'nagaraju@deccancarpets.in', '8:00 AM - 8:00 PM', 1, 400, 22, 16000, 'Usually responds within 15 minutes', 4.4, 51, 700, 0, 0, 'approved', 0],
      ['shop_11', 'usr_vend_11', 'Kalyani Celebrations & Tent House', 'kalyani-celebrations-tent-house',
        'Newly registered boutique event rental house specializing in birthday decor, pastel canopies, and garden party furniture.',
        'decor', '🎉', '4, Padmavathi Puram', 'Tirupati', 'Padmavathi Puram', '517501', 13.6160, 79.4290,
        '9440111011', 'kalyani@kalyanitents.in', '9:00 AM - 8:00 PM', 1, 300, 20, 12000, 'Usually responds within 15 minutes', 4.5, 0, 100, 0, 0, 'pending', 0],
    ];

    for (const s of shopsData) {
      const [id, ownerId, name, slug, desc, theme, icon, addr, city, area, pin, lat, lng, phone, email, hours, deliv, dBase, dKm, freeD, resp, rat, revC, pop, ver, feat, status, tempC] = s;
      const logo = artUrl({ kind: 'logo', title: String(name), theme: String(theme) });
      const banner = artUrl({ kind: 'banner', title: String(name), sub: `${area}, ${city}`, theme: String(theme), icon: String(icon) });
      const gallery = JSON.stringify([
        banner,
        artUrl({ title: `${name} Warehouse`, sub: 'Verified Stock & Equipment', theme: String(theme), icon: String(icon), v: '3' }),
      ]);
      insertShop.run(id, ownerId, name, slug, desc, logo, banner, gallery, addr, city, area, pin, lat, lng, phone, email, hours, deliv, dBase, dKm, freeD, resp, rat, revC, pop, ver, feat, status, tempC);
    }

    // 4. Products (58 realistic products across all 10 approved shops and 18 categories)
    const insertProd = db.prepare(
      `INSERT INTO products (id, shop_id, category_id, name, slug, description, images,
        rental_price, pricing_unit, security_deposit, total_quantity, maintenance_quantity, damaged_quantity, min_quantity,
        dimensions, size, capacity, color, material, delivery_charge, setup_available, setup_charge,
        cancellation_rules, rental_conditions, rating, review_count, booking_count, featured, is_available)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // Format: [id, shopId, catId, name, price, unit, deposit, total, maint, dmg, minQty, dim, size, cap, color, mat, deliv, setupAvail, setupChg, rating, revCount, bookings, featured, theme, icon, desc]
    const productsData: Array<[
      string, string, string, string, number, 'day' | 'event', number, number, number, number, number,
      string, string, string, string, string, number, number, number, number, number, number, number, string, string, string
    ]> = [
      // Shop 1: Royal Tent & Event Rentals (7 items - note prod_chair_royal has 500 total, 30 maint -> 470 operable, or let's make 530 total & 30 maint = 500 operable so 500 - 100 - 150 = 250!)
      ['prod_1', 'shop_1', 'cat_chairs', 'Premium Plastic Event Chair', 15, 'day', 50, 530, 30, 0, 20, '52 x 48 x 82 cm', 'Standard', '120 kg load', 'Ivory White', 'Virgin Polypropylene', 250, 0, 0, 4.8, 64, 340, 1, 'chairs', '🪑', 'Heavy-duty stackable plastic chairs ideal for weddings, functions, and large gatherings. Cleaned and inspected before every dispatch.'],
      ['prod_2', 'shop_1', 'cat_tents', 'Grand Wedding German Hangar Tent', 5000, 'day', 3000, 8, 0, 0, 1, '40 x 60 x 14 ft', '40x60 ft', '400 Guests', 'White & Gold', 'Waterproof PVC + Aluminum', 1200, 1, 1500, 4.9, 41, 128, 1, 'tents', '🏕️', 'All-weather German hangar tent with side curtains, ceiling draping hooks, and wind-resistant aluminum frame.'],
      ['prod_3', 'shop_1', 'cat_tables', 'Round Banquet Table (6-8 Seater)', 150, 'day', 200, 85, 5, 0, 2, '60 in Dia x 30 in H', '5 ft Round', '8 Guests', 'White / Teak', 'HDPE + Folding Steel', 250, 1, 200, 4.7, 29, 175, 1, 'tables', '🪵', 'Sturdy folding round banquet table suitable for seated dining and VIP buffet zones.'],
      ['prod_4', 'shop_1', 'cat_stage', 'Modular Event Stage Platform', 8000, 'event', 4000, 5, 0, 0, 1, '24 x 16 x 3 ft', '24x16 ft', '25 Performers', 'Black Carpeted', 'Steel Truss + Marine Ply', 1500, 1, 2000, 4.8, 22, 68, 1, 'stage', '🎤', 'Heavy-duty modular stage with carpeted deck, access steps, and skirting ready for weddings or college events.'],
      ['prod_5', 'shop_1', 'cat_lighting', 'LED Flood & Warm Focus Light Set (10 Pack)', 800, 'day', 500, 30, 2, 0, 1, '30 x 20 x 12 cm', '100W Pack', '10 Fixtures', 'Warm White / RGB', 'Die-Cast Aluminum', 200, 1, 400, 4.7, 19, 110, 0, 'lighting', '💡', 'Set of 10 high-lumen IP65 waterproof LED flood & warm wash lights with cabling and distribution box.'],
      ['prod_6', 'shop_1', 'cat_carpets', 'Royal Red Event Carpet Roll', 20, 'day', 10, 3000, 100, 0, 100, '4 ft Width (per sq.ft)', 'Custom sq.ft', 'Heavy Footfall', 'Crimson Red', 'Needlepunch Pile', 300, 1, 400, 4.6, 15, 92, 0, 'carpets', '🧺', 'Freshly vacuumed red aisle and floor carpet priced per sq.ft. Minimum booking 100 sq.ft.'],
      ['prod_7', 'shop_1', 'cat_coolers', 'Jumbo Outdoor Mist Cooler (120L)', 950, 'day', 800, 24, 2, 0, 1, '72 x 50 x 160 cm', '120 Litre', '600 sq.ft throw', 'Grey/White', 'ABS + Copper Motor', 300, 0, 0, 4.7, 24, 145, 0, 'coolers', '❄️', 'High-velocity water mist cooler for open pandals and outdoor dining halls.'],

      // Shop 2: Sri Balaji Shamiana & Pandals (6 items)
      ['prod_8', 'shop_2', 'cat_tents', 'Traditional Cloth Shamiana Canopy', 2800, 'day', 1500, 14, 1, 0, 1, '30 x 30 x 11 ft', '30x30 ft', '180 Guests', 'Maroon & Cream', 'Cotton Canvas + Bamboo/Iron', 600, 1, 800, 4.7, 38, 190, 1, 'tents', '🏕️', 'Classic South Indian festive shamiana with pleated ceiling drapes and side walls.'],
      ['prod_9', 'shop_2', 'cat_tents', 'Pagoda Reception Canopy Tent', 2200, 'day', 1500, 18, 0, 0, 1, '15 x 15 x 12 ft', '15x15 ft', '60 Guests', 'Pure White', 'PVC Coated Fabric', 450, 1, 600, 4.8, 21, 95, 0, 'tents', '⛺', 'Pointed-peak European style pagoda canopy perfect for food stalls, welcome counters, and small functions.'],
      ['prod_10', 'shop_2', 'cat_chairs', 'Cushioned Banquet Armless Chair', 35, 'day', 80, 400, 15, 0, 10, '46 x 52 x 90 cm', 'Standard', '140 kg load', 'Maroon & Gold', 'Steel Frame + Velvet', 300, 0, 0, 4.7, 33, 210, 1, 'chairs', '🪑', 'Plush velvet-cushioned banquet chairs for wedding ceremonies and VIP rows.'],
      ['prod_11', 'shop_2', 'cat_tables', 'Rectangular Buffet Table (6x2.5 ft)', 140, 'day', 180, 90, 4, 0, 2, '72 x 30 x 30 in', '6 ft Long', 'Buffet Setup', 'Ivory / Steel', 'Laminated Ply + Steel', 250, 0, 0, 4.6, 20, 130, 0, 'tables', '🪵', 'Heavy-duty rectangular table with optional satin skirting for catering lines and gift counters.'],
      ['prod_12', 'shop_2', 'cat_coolers', 'High-Speed Pedestal Fan (24 inch)', 220, 'day', 200, 60, 4, 0, 2, '24 in Blade', '24 inch', '35 ft airflow', 'Black', 'Heavy Cast Iron Base', 200, 0, 0, 4.6, 17, 160, 0, 'coolers', '🌀', 'Commercial oscillating pedestal fan for tents and dining areas.'],
      ['prod_13', 'shop_2', 'cat_other', 'Steel Crowd Control Barricade (8 ft)', 180, 'day', 250, 75, 0, 0, 4, '96 x 42 in', '8 ft', 'Queue Control', 'Galvanized Silver', 'Galvanized Steel', 400, 1, 300, 4.5, 9, 44, 0, 'shop', '🚧', 'Interlocking steel barricades for temple functions, concerts, and VIP entrances.'],

      // Shop 3: Tirumala Grand Catering & Utensils (6 items)
      ['prod_14', 'shop_3', 'cat_dining', 'Stainless Steel Dinner Plate & Tumbler Set', 10, 'day', 25, 1800, 40, 10, 25, '12 in 5-Comp Plate', 'Standard', '1 Guest Set', 'Mirror Steel', 'Food-Grade 304 SS', 200, 0, 0, 4.7, 52, 410, 1, 'dining', '🍴', 'Hygienically steam-washed stainless steel 5-compartment meal plate + tumbler + spoon set.'],
      ['prod_15', 'shop_3', 'cat_utensils', 'Copper-Bottom Chafing Dish (8L Buffet Warmer)', 220, 'day', 300, 65, 2, 0, 2, '58 x 35 x 30 cm', '8 Litre', '50 Servings', 'Silver & Brass', 'Stainless Steel + Brass', 250, 0, 0, 4.8, 34, 225, 1, 'utensils', '🍽️', 'Roll-top stainless steel chafing dish with dual fuel holders for hot buffet service.'],
      ['prod_16', 'shop_3', 'cat_counters', 'Illuminated LED Buffet Counter (6 ft)', 1200, 'day', 1000, 16, 1, 0, 1, '72 x 28 x 34 in', '6 ft', '3 Chafing Dishes', 'Warm Gold LED', 'Acrylic + Steel Frame', 400, 1, 350, 4.8, 28, 118, 1, 'utensils', '🍱', 'Modern backlit glass-top buffet counter for upscale wedding and reception dining lines.'],
      ['prod_17', 'shop_3', 'cat_utensils', 'Traditional Brass Urli & Serving Handi Set', 450, 'day', 600, 22, 0, 0, 1, '18 in Diameter', 'Large', '100 Servings', 'Antique Brass', 'Pure Brass', 250, 0, 0, 4.6, 11, 58, 0, 'utensils', '🏺', 'Authentic heavy brass serving vessels and ladles for traditional South Indian wedding feasts.'],
      ['prod_18', 'shop_3', 'cat_dining', 'Melamine Banquet Crockery & Glassware Set', 25, 'day', 50, 600, 15, 0, 20, '11 in Dinner + Bowl', 'Premium', '1 Guest Set', 'Pearl White', 'Break-Resistant Melamine', 250, 0, 0, 4.7, 19, 134, 0, 'dining', '🍽️', 'Elegant pearl-white banquet plates with soup bowls, dessert cups, and crystal water glasses.'],
      ['prod_19', 'shop_3', 'cat_other', 'Insulated Steel Water Dispenser (40L)', 250, 'day', 300, 25, 1, 0, 1, '40 x 40 x 70 cm', '40 Litre', '200 Cups', 'Silver', '304 Stainless Steel', 150, 0, 0, 4.6, 14, 90, 0, 'utensils', '🚰', 'Double-wall insulated drinking water dispenser with brass tap for dining halls.'],

      // Shop 4: SoundWave Pro Audio & Stage (6 items)
      ['prod_20', 'shop_4', 'cat_sound', 'JBL Dual Top + Bass PA Sound System', 4000, 'event', 2500, 10, 1, 0, 1, '2x15" Tops + 2x18" Sub', '3000W RMS', '400 Guests', 'Matte Black', 'Birch Ply Cabinet', 600, 1, 500, 4.9, 61, 210, 1, 'sound', '🔊', 'Complete PA audio package with 2 tops, 2 subwoofers, amplifier rack, 12-ch mixer & 2 wireless UHF mics.'],
      ['prod_21', 'shop_4', 'cat_sound', 'Pro DJ Console & Club Audio Rig', 7500, 'event', 5000, 4, 0, 0, 1, 'Full DJ Booth + 6000W', '6000W', '800 Guests', 'Black / RGB', 'Pro Audio Rig', 800, 1, 1000, 4.9, 36, 94, 1, 'sound', '🎧', 'Pioneer controller, dual line-array stacks, subwoofers, and fog machine for sangeet & college fests.'],
      ['prod_22', 'shop_4', 'cat_photo', 'P3 Indoor/Outdoor LED Video Wall (12x8 ft)', 14000, 'event', 8000, 3, 0, 0, 1, '12 x 8 ft Screen', '96 sq.ft', '500+ Viewing', 'Full Color HD', 'Die-Cast LED Panels', 1500, 1, 2000, 4.9, 25, 52, 1, 'stage', '📺', 'Ultra-bright P3 LED video wall with NovaStar processor, HDMI live feed input, and truss mounting.'],
      ['prod_23', 'shop_4', 'cat_stage', 'Aluminum Box Truss Arch (24x12 ft)', 4500, 'event', 2500, 6, 0, 0, 1, '24 x 12 x 14 ft', '24x12 ft', '600 kg Load', 'Brushed Aluminum', '6082-T6 Alloy', 800, 1, 1200, 4.8, 18, 63, 0, 'stage', '🏗️', 'Heavy-duty square aluminum box trussing for lighting rigs, banners, and concert backdrops.'],
      ['prod_24', 'shop_4', 'cat_sound', 'Cordless Lapel & Handheld Mic Kit (4 Mics)', 1200, 'day', 1000, 15, 0, 0, 1, '4-Ch Receiver Case', 'UHF Quad', '100m Range', 'Black', 'Metal Handheld', 150, 0, 0, 4.8, 22, 140, 0, 'sound', '🎙️', 'Shure/Sennheiser-grade quad wireless mic kit for speeches, anchors, and priest chanting.'],
      ['prod_25', 'shop_4', 'cat_photo', '360° Slow-Motion Video Selfie Booth', 6500, 'event', 3000, 3, 0, 0, 1, '4 ft Platform + Ring LED', '4 Guests', 'Unlimited Clips', 'Black & Gold', 'Tempered Glass + Steel', 600, 1, 500, 4.9, 17, 41, 0, 'decor', '📸', 'Automated 360-degree spinning camera platform with instant QR sharing & RGB ring light.'],

      // Shop 5: Lakshmi Floral & Mandap Decors (6 items)
      ['prod_26', 'shop_5', 'cat_flowers', 'Royal Carved Wedding Mandap Setup', 18000, 'event', 6000, 4, 0, 0, 1, '16 x 16 x 12 ft', '16x16 ft', 'Traditional', 'Ivory & Marigold', 'Fiber Pillars + Fresh Flowers', 1500, 1, 2500, 4.9, 44, 78, 1, 'flowers', '🌸', 'Grand 4-pillar carved wedding mandap adorned with fresh marigold, jasmine, and rose garlands plus havan platform.'],
      ['prod_27', 'shop_5', 'cat_decor', 'Pastel Floral Reception Backdrop Arch', 6500, 'event', 2500, 8, 0, 0, 1, '20 x 10 ft', '20x10 ft', 'Stage Backdrop', 'Blush Pink & Gold', 'Silk Florals + Iron Frame', 700, 1, 1000, 4.8, 31, 105, 1, 'decor', '🎉', 'Instagram-worthy floral arch backdrop with neon signage hook and warm fairy curtain lights.'],
      ['prod_28', 'shop_5', 'cat_decor', 'Theme Birthday Balloon & Backdrop Kit', 3200, 'event', 1000, 15, 0, 0, 1, '10 x 8 ft Arch', '10x8 ft', 'Birthday / Naming', 'Custom Pastel/Blue', 'Acrylic Board + Balloons', 400, 1, 600, 4.7, 29, 148, 0, 'decor', '🎈', 'Complete customizable birthday backdrop with 200-balloon organic garland, cake pedestal, and neon Happy Birthday sign.'],
      ['prod_29', 'shop_5', 'cat_flowers', 'Grand Entrance Floral Toran & Pillars (Pair)', 3500, 'event', 1200, 12, 0, 0, 1, '12 x 10 ft Gate', '12 ft Wide', 'Entrance Gate', 'Marigold & Mango Leaf', 'Live/Faux Mixed', 450, 1, 500, 4.6, 16, 86, 0, 'flowers', '💐', 'Welcoming ceremonial entrance gate with twin floral urn pillars and auspicious toran drapes.'],
      ['prod_30', 'shop_5', 'cat_decor', 'Haldi & Mehendi Marigold Canopy Setup', 5500, 'event', 2000, 6, 0, 0, 1, '14 x 14 ft', '14x14 ft', 'Pre-Wedding', 'Yellow & Orange', 'Drapes + Brass Urli', 600, 1, 900, 4.8, 24, 92, 0, 'decor', '🌼', 'Vibrant yellow marigold curtain setup with brass urlis, bolsters, and traditional swing seating.'],
      ['prod_31', 'shop_5', 'cat_other', 'Wooden Welcome Signage Easel & Mirror Board', 650, 'day', 400, 12, 0, 0, 1, '24 x 36 in Board', 'Standard', 'Entrance Sign', 'Antique Gold', 'Teak Wood + Acrylic', 150, 0, 0, 4.7, 13, 67, 0, 'decor', '🪧', 'Elegant wedding welcome mirror/easel stand with custom vinyl lettering option.'],

      // Shop 6: PowerMax Generators & Cooling (5 items)
      ['prod_32', 'shop_6', 'cat_generators', 'Silent Diesel Generator 62.5 kVA', 5500, 'day', 4000, 5, 0, 0, 1, '280 x 110 x 150 cm', '62.5 kVA', 'Full Wedding Load', 'Acoustic Blue', 'Kirloskar Silent DG', 1200, 1, 500, 4.7, 29, 98, 1, 'generators', '⚡', 'Super-silent 62.5 kVA 3-phase DG set ideal for heavy AC, LED wall, sound & kitchen loads. Fuel billed separately or per hour.'],
      ['prod_33', 'shop_6', 'cat_generators', 'Portable Silent Generator 25 kVA', 3000, 'day', 2500, 8, 1, 0, 1, '210 x 95 x 125 cm', '25 kVA', 'Mid Event Load', 'Yellow/Grey', 'Acoustic Canopy DG', 800, 1, 300, 4.6, 22, 114, 1, 'generators', '⚡', 'Reliable 25 kVA generator for lighting, fans, and PA systems. Includes 50m armored power cable.'],
      ['prod_34', 'shop_6', 'cat_coolers', 'Tower Portable Event AC (4 Ton)', 4200, 'day', 3000, 10, 1, 0, 1, '60 x 45 x 185 cm', '4 Ton', '500 sq.ft cooling', 'White', 'Commercial HVAC', 700, 1, 500, 4.6, 15, 62, 0, 'coolers', '❄️', 'High-capacity floor-standing event air conditioner for closed German hangars and VIP lounges.'],
      ['prod_35', 'shop_6', 'cat_coolers', 'Industrial Drum Air Cooler (150L)', 1100, 'day', 800, 20, 1, 0, 1, '85 x 60 x 165 cm', '150 Litre', '750 sq.ft', 'Slate Grey', 'Metal Body', 350, 0, 0, 4.5, 18, 104, 0, 'coolers', '❄️', 'Heavy-duty air cooler with honeycomb pads and auto water float valve.'],
      ['prod_36', 'shop_6', 'cat_other', '3-Phase Event Power Distribution Board + 100m Cable', 600, 'day', 500, 14, 0, 0, 1, '63A 3-Phase Box', '63 Amp', '12 Outlets', 'Industrial Yellow', 'MCB Protected Steel', 200, 1, 200, 4.6, 8, 49, 0, 'generators', '🔌', 'Safety-tested MCB & ELCB power distribution box with 100m copper armored cabling.'],

      // Shop 7: Elite Banquet Furniture Co. (6 items)
      ['prod_37', 'shop_7', 'cat_chairs', 'Golden Chiavari (Tiffany) Banquet Chair', 85, 'day', 150, 320, 10, 0, 10, '40 x 42 x 92 cm', 'Standard', '150 kg load', 'Champagne Gold', 'Resin + Cushion', 350, 0, 0, 4.9, 48, 215, 1, 'chairs', '🪑', 'Luxury champagne-gold Chiavari chairs with ivory seat pads — top choice for receptions and sangeet nights.'],
      ['prod_38', 'shop_7', 'cat_furniture', 'Royal Maharaja Bride & Groom Sofa', 4500, 'event', 2500, 6, 0, 0, 1, '78 x 34 x 48 in', '3-Seater', 'VIP Couple', 'Gold & Cream Velvet', 'Carved Teak + Velvet', 600, 1, 300, 4.9, 37, 112, 1, 'furniture', '🛋️', 'Hand-carved teakwood royal wedding couch upholstered in tufted cream velvet with side bolsters.'],
      ['prod_39', 'shop_7', 'cat_furniture', 'VIP Lounge 5-Seater Leatherette Sofa Set', 3200, 'day', 2000, 8, 0, 0, 1, '3+1+1 Seater + Table', '5-Seater', '5 VIP Guests', 'Ivory White', 'Leatherette + Chrome', 600, 1, 250, 4.8, 21, 79, 0, 'furniture', '🛋️', 'Modern white lounge seating cluster with glass coffee table for corporate lounges and VVIP guest enclosures.'],
      ['prod_40', 'shop_7', 'cat_tables', 'Glass-Top Cocktail Highboy Table', 450, 'day', 400, 28, 0, 0, 2, '30 in Dia x 42 in H', '42 in Tall', 'Standing Cocktail', 'Black / Gold Bow', 'Tempered Glass + Steel', 300, 0, 0, 4.7, 16, 88, 0, 'tables', '🍸', 'Sleek tall cocktail tables with optional spandex cover and gold sash for networking & sangeet parties.'],
      ['prod_41', 'shop_7', 'cat_chairs', 'Executive Leather Conference Chair', 180, 'day', 250, 80, 2, 0, 4, '60 x 58 x 98 cm', 'Mid-Back', 'Corporate VIP', 'Jet Black', 'PU Leather + Chrome', 300, 0, 0, 4.7, 14, 65, 0, 'chairs', '🪑', 'Ergonomic black executive chairs for corporate seminars, press meets, and VIP front rows.'],
      ['prod_42', 'shop_7', 'cat_tables', '8-Seater Banquet Round Table + Damask Cloth', 260, 'day', 250, 60, 0, 0, 2, '72 in Dia x 30 in H', '6 ft Round', '8-10 Guests', 'Ivory Damask', 'Wood + Steel Folding', 300, 1, 150, 4.8, 19, 102, 0, 'tables', '🪵', '6-foot round banquet table complete with pressed floor-length ivory damask tablecloth.'],

      // Shop 8: Sparkle LED & Truss Lighting (5 items)
      ['prod_43', 'shop_8', 'cat_lighting', 'RGBW LED Par Can Uplight Pack (12 Lights)', 1200, 'day', 800, 25, 1, 0, 1, '12x 54W LED Par', 'DMX Pack', '12 Lights', 'Multi-Color DMX', 'Aluminum Housing', 250, 1, 450, 4.7, 26, 132, 1, 'lighting', '💡', 'DMX-controllable 12-pack RGBW par lights for stage washes, tent pillars, and architectural facade lighting.'],
      ['prod_44', 'shop_8', 'cat_lighting', 'Warm Fairy String Light Canopy (1000 ft)', 1800, 'event', 800, 18, 0, 0, 1, '1000 running ft', '1000 ft', '2500 sq.ft Roof', 'Warm Golden 2700K', 'Copper Waterproof Wire', 250, 1, 600, 4.8, 31, 156, 1, 'lighting', '✨', 'Romantic warm-glow Edison & fairy string canopy installation for garden receptions and lawns.'],
      ['prod_45', 'shop_8', 'cat_lighting', 'Crystal Wedding Chandelier (36 inch)', 1500, 'event', 1200, 10, 0, 0, 1, '36 x 42 in Drop', '36 inch', 'Centerpiece', 'Crystal & Gold', 'K9 Crystal + Brass', 350, 1, 400, 4.9, 19, 73, 0, 'lighting', '🏮', 'Sparkling tiered crystal chandelier designed to hang cleanly inside mandaps and German tents.'],
      ['prod_46', 'shop_8', 'cat_lighting', 'Moving Head Sharpy Beam Lights (Pair)', 2400, 'event', 1500, 8, 0, 0, 1, '2x 230W 7R Beam', 'Pair + DMX', 'Dance Floor', 'Multi Beam', 'Pro Moving Head', 300, 1, 500, 4.7, 14, 59, 0, 'lighting', '🎆', 'High-intensity 7R Sharpy beam lights with DMX controller for sangeet entry and concert stages.'],
      ['prod_47', 'shop_8', 'cat_counters', 'Live Chaat & Dessert Stall Canopy Counter', 1400, 'day', 1000, 10, 0, 0, 1, '6 x 3 x 7.5 ft', '6 ft Stall', 'Food Stall', 'White & Warm Wood', 'Pinewood + Warm LEDs', 350, 1, 300, 4.6, 12, 47, 0, 'decor', '🍨', 'Themed wooden stall counter with overhead awning and LED bulbs for live chaat, mocktails, or ice cream.'],

      // Shop 9: Annapurna Mega Kitchen Rentals (5 items)
      ['prod_48', 'shop_9', 'cat_cooking', 'Jumbo Stainless Steel Cooking Vessel (100L Degchi)', 250, 'day', 400, 45, 2, 0, 1, '28 in Dia x 24 in H', '100 Litre', '350 Servings', 'Mirror Steel', 'Heavy Gauge SS', 200, 0, 0, 4.6, 23, 180, 1, 'cooking', '🍳', 'Extra-thick bottom 100L catering handi/degchi with fitted lid for biriyani, sambar, and curries.'],
      ['prod_49', 'shop_9', 'cat_cooking', 'Commercial 3-Burner High-Pressure Gas Range', 650, 'day', 600, 20, 1, 0, 1, '60 x 24 x 30 in', '3-Burner', 'Bulk Cooking', 'Steel Grey', 'Cast Iron + SS Frame', 300, 0, 0, 4.7, 18, 122, 0, 'cooking', '🔥', 'Heavy-duty 3-burner commercial catering stove with high-pressure regulators and hoses.'],
      ['prod_50', 'shop_9', 'cat_cooking', 'Tandoor Clay Oven Drum (Commercial)', 900, 'day', 800, 8, 0, 0, 1, '34 in Dia x 38 in H', 'Large', '120 Naan/hr', 'Stainless Steel Drum', 'SS + Insulated Clay', 400, 0, 0, 4.6, 14, 64, 0, 'cooking', '🥘', 'Insulated stainless-steel charcoal/gas tandoor drum complete with skewers and gaddi pad.'],
      ['prod_51', 'shop_9', 'cat_utensils', 'Insulated Food Carrier Hot Box (60L)', 280, 'day', 350, 35, 1, 0, 2, '55 x 42 x 48 cm', '60 Litre', '200 Servings', 'Royal Blue / Steel', 'PUF Insulated', 200, 0, 0, 4.5, 11, 95, 0, 'utensils', '🍲', 'Keeps cooked rice, curries, and sweets piping hot for 6+ hours during transit and service.'],
      ['prod_52', 'shop_9', 'cat_cooking', 'Commercial Wet Grinder & Idli Steamer Tower', 750, 'day', 700, 10, 0, 0, 1, '12-Tray Steamer', '144 Idlis/Batch', 'Large Breakfast', 'Silver Steel', '304 Stainless Steel', 300, 0, 0, 4.7, 9, 43, 0, 'cooking', '♨️', '12-tray commercial steam idli cooker for wedding breakfasts and temple annadanam events.'],

      // Shop 10: Deccan Event Carpets & Furniture (6 items)
      ['prod_53', 'shop_10', 'cat_carpets', 'Synthetic Green Event Lawn Turf (sq.ft)', 18, 'day', 10, 4500, 0, 0, 100, '6.5 ft Roll (per sq.ft)', 'Custom sq.ft', 'Outdoor Flooring', 'Lush Green', 'UV-Stabilized PP Turf', 350, 1, 450, 4.5, 17, 88, 0, 'carpets', '🌿', 'Clean, plush artificial green grass carpet for outdoor lawns, stages, and wedding walkways.'],
      ['prod_54', 'shop_10', 'cat_carpets', 'Traditional Coir & Jute Event Matting (100 sq.ft)', 14, 'day', 8, 5000, 0, 0, 100, '6 x 18 ft Mats', 'Per sq.ft', 'Budget Flooring', 'Natural Tan', 'Woven Coir', 300, 1, 300, 4.4, 12, 74, 0, 'carpets', '🧺', 'Breathable traditional coir matting for community halls and open ground pandals.'],
      ['prod_55', 'shop_10', 'cat_chairs', 'Budget Stackable Plastic Chair (Bulk)', 12, 'day', 35, 900, 40, 0, 50, '50 x 46 x 80 cm', 'Standard', '110 kg load', 'Blue / Red / White', 'Molded Polypropylene', 350, 0, 0, 4.4, 29, 260, 0, 'chairs', '🪑', 'Economical high-volume seating for college festivals, rallies, and community functions.'],
      ['prod_56', 'shop_10', 'cat_stage', 'Wooden Speaker Podium with Mic Stand', 550, 'day', 500, 10, 0, 0, 1, '24 x 20 x 46 in', 'Standard', 'Conference', 'Walnut Wood', 'Teak Veneer', 200, 0, 0, 4.6, 8, 39, 0, 'stage', '🎙️', 'Polished wooden lectern podium with dual gooseneck mic mounts for corporate & college events.'],
      ['prod_57', 'shop_10', 'cat_other', 'Brass Queue Stanchions with Red Velvet Rope (Pair)', 350, 'day', 400, 24, 0, 0, 2, '38 in Tall + 5 ft Rope', 'Pair', 'VIP Entry', 'Gold & Crimson', 'Stainless Brass Plated', 200, 0, 0, 4.7, 11, 52, 0, 'decor', '🚧', 'Red carpet VIP queue posts with braided crimson velvet ropes for stage & photo booth entries.'],
      ['prod_58', 'shop_10', 'cat_tents', '10x10 Pop-Up Canopy Gazebo Tent', 900, 'day', 600, 22, 1, 0, 1, '10 x 10 x 9.5 ft', '10x10 ft', '15 Guests / Stall', 'Royal Blue', 'Powder-Coated Steel', 250, 1, 200, 4.5, 16, 104, 0, 'tents', '⛺', 'Quick-setup pop-up gazebo ideal for registration desks, ticket counters, and college fest stalls.'],
    ];

    for (const p of productsData) {
      const [id, shopId, catId, name, price, unit, dep, tot, maint, dmg, minQ, dim, size, cap, color, mat, deliv, sAvail, sChg, rat, revC, bookC, feat, theme, icon, desc] = p;
      const imgs = JSON.stringify([
        artUrl({ title: name, sub: `${size} • ₹${price}/${unit}`, theme, icon, v: '1' }),
        artUrl({ title: `${name}`, sub: `Specs: ${dim} • ${mat}`, theme, icon, v: '2' }),
        artUrl({ title: `${name}`, sub: `Event Setup & Bulk Stock (${tot - maint - dmg} units)`, theme, icon, v: '3' }),
      ]);
      insertProd.run(
        id, shopId, catId, name, slugify(name), desc, imgs,
        price, unit, dep, tot, maint, dmg, minQ,
        dim, size, cap, color, mat, deliv, sAvail, sChg,
        'Full advance refund if cancelled 48+ hours before delivery. 20% fee within 48 hours.',
        'Clean condition required upon pickup. Any lost or broken units deducted from security deposit at replacement cost.',
        rat, revC, bookC, feat, 1
      );
    }

    // 5. Notifications (Admin operational alert)
    db.prepare(
      `INSERT INTO notifications (id, user_id, title, message, type, link, read) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run('not_5', 'usr_admin_anil', 'Pending Shop Approval', 'Kalyani Celebrations & Tent House submitted registration for review.', 'system', '/admin', 0);

    // 6. Coupons & Banners
    const insertCoupon = db.prepare(
      `INSERT INTO coupons (id, code, title, discount_percent, max_discount, min_order, active, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertCoupon.run('cpn_1', 'FESTIVE15', '15% Off on Event Rentals (up to ₹2,000)', 15, 2000, 3000, 1, addDays(today, 90));
    insertCoupon.run('cpn_2', 'FIRSTEVENT', '10% Off Your First Booking (up to ₹1,000)', 10, 1000, 1000, 1, addDays(today, 180));
    insertCoupon.run('cpn_3', 'WEDDING20', '20% Off Wedding Tents & Mandaps (up to ₹4,000)', 20, 4000, 10000, 1, addDays(today, 120));

    const insertBanner = db.prepare(
      `INSERT INTO banners (id, title, subtitle, badge, cta_text, cta_link, bg_gradient, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertBanner.run('ban_1', 'Wedding & Muhurtham Season Mega Rentals', 'Book German Hangars, 500+ Chairs, Mandaps & Pro Sound from verified local shops with 40% advance.', 'UP TO 20% OFF • USE CODE WEDDING20', 'Explore Nearby Shops', '/explore', 'from-blue-700 via-indigo-700 to-violet-700', 1, 1);
    insertBanner.run('ban_2', 'Plan Your Entire Event in 60 Seconds', 'Use Build My Event to auto-calculate chairs, tables, tents, lighting, cooling & utensils for 50 to 1,000+ guests.', 'SMART PACKAGE WIZARD', 'Build My Event', '/build-event', 'from-violet-700 via-purple-700 to-fuchsia-600', 1, 2);
    insertBanner.run('ban_3', 'Live Date-Lock Availability Guarantee', 'Zero double-booking surprises. Lock verified stock for your exact event, delivery & pickup hours.', 'REAL-TIME INVENTORY', 'Calculate Rental Cost', '/calculator', 'from-sky-700 via-blue-700 to-indigo-800', 1, 3);

    // 7. Audit Log
    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run('aud_seed_1', 'usr_admin_anil', 'admin', 'SYSTEM_INIT', 'platform', 'karya-nirvahak', 'Initialized Karya Nirvahak marketplace catalog');
  });

  tx();
  ensureMultiServiceData(db);
  ensurePhotoStudiosData(db);
  ensureProductionAdminAndCleanDemoUsers(db);
  global.__eventkartSeeded = true;
  void ensureFirestoreBootstrapped(true);
}

function ensureMultiServiceData(db: ReturnType<typeof getDb>) {
  const hasHallsCat = db.prepare("SELECT id FROM categories WHERE id = 'cat_halls'").get();
  if (hasHallsCat) return;

  const vendorHash = bcrypt.hashSync('Vendor@123', 10);

  const tx = db.transaction(() => {
    // Add Function Halls & Catering Services categories
    const insertCat = db.prepare(
      `INSERT OR IGNORE INTO categories (id, name, slug, icon, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    insertCat.run(
      'cat_halls',
      'Function Halls & Venues',
      'function-halls',
      '🏛️',
      'AC convention halls, Kalyana Mandapams, banquet halls & wedding lawns',
      artUrl({ title: 'Function Halls & Venues', sub: 'Book Venues Online', theme: 'stage', icon: '🏛️' }),
      0
    );
    insertCat.run(
      'cat_catering',
      'Catering Services',
      'catering-services',
      '🍛',
      'Pure Veg, Non-Veg & Multi-Cuisine wedding catering with per-member rates',
      artUrl({ title: 'Catering Services', sub: 'Veg & Non-Veg Menus', theme: 'cooking', icon: '🍛' }),
      0
    );

    // Upgrade shop_1 (Royal Tent & Event Rentals) to All-in-One partner & add bank payout details to demo shops
    db.prepare(
      `UPDATE shops SET
         service_types = '["rentals","hall","catering"]',
         catering_diet_type = 'both',
         bank_account_name = 'Royal Tent & Event Rentals Pvt Ltd',
         bank_name = 'HDFC Bank',
         bank_account_number = '50200044881290',
         bank_ifsc = 'HDFC0001042',
         upi_id = 'royalrentals@hdfcbank'
       WHERE id = 'shop_1'`
    ).run();

    db.prepare(
      `UPDATE shops SET
         service_types = '["rentals","catering"]',
         catering_diet_type = 'veg',
         bank_account_name = 'Tirumala Grand Catering',
         bank_name = 'SBI',
         bank_account_number = '309812349901',
         bank_ifsc = 'SBIN0001899',
         upi_id = 'tirumalacatering@sbi'
       WHERE id = 'shop_3'`
    ).run();

    db.prepare(
      `UPDATE shops SET
         service_types = '["rentals","catering"]',
         catering_diet_type = 'both',
         bank_account_name = 'Annapurna Mega Kitchen',
         bank_name = 'ICICI Bank',
         bank_account_number = '004505008812',
         bank_ifsc = 'ICIC0000045',
         upi_id = 'annapurnakitchen@icici'
       WHERE id = 'shop_9'`
    ).run();

    // Add dedicated Function Hall & Catering Owner Users
    const insertUser = db.prepare(
      `INSERT OR IGNORE INTO users (id, name, email, phone, password_hash, role, address, city, area, pincode, lat, lng, status)
       VALUES (?, ?, ?, ?, ?, 'vendor', ?, 'Tirupati', ?, ?, ?, ?, 'active')`
    );
    insertUser.run('usr_vend_hall1', 'Subba Rao M', 'subbarao@svconvention.in', '9440222001', vendorHash, 'Bypass Road, Tiruchanoor', 'Tiruchanoor', '517503', 13.6120, 79.4420);
    insertUser.run('usr_vend_hall2', 'Gayathri Devi', 'gayathri@padmavathimandapam.in', '9440222002', vendorHash, '44, KT Road', 'KT Road', '517501', 13.6345, 79.4185);
    insertUser.run('usr_vend_cat1', 'Imran & Team', 'imran@deccanfeast.in', '9440222003', vendorHash, '19, Tilak Road', 'Town Club', '517501', 13.6295, 79.4230);

    // Add 3 new dedicated Hall / Catering Shops
    const insertShop = db.prepare(
      `INSERT OR IGNORE INTO shops (
         id, owner_id, name, slug, description, logo_url, banner_url, gallery_images,
         address, city, area, pincode, lat, lng, phone, email, open_hours,
         delivery_available, delivery_base_charge, delivery_per_km, free_delivery_above,
         response_time_text, rating, review_count, popularity_score, verified, featured, status, temporary_closed,
         service_types, catering_diet_type, bank_account_name, bank_name, bank_account_number, bank_ifsc, upi_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 0, 0, 'Usually responds within 8 minutes', ?, ?, ?, 1, 1, 'approved', 0, ?, ?, ?, ?, ?, ?, ?)`
    );

    insertShop.run(
      'shop_hall_1', 'usr_vend_hall1', 'SV Grand AC Convention & Function Hall', 'sv-grand-ac-convention',
      'Central AC convention center with 1,000-seat main auditorium, 450-seat dining hall, valet parking for 180 cars, 8 AC guest rooms, and standby generator.',
      artUrl({ kind: 'logo', title: 'SV Grand Hall', theme: 'stage' }),
      artUrl({ kind: 'banner', title: 'SV Grand AC Convention Hall', sub: '1,000 Guest Capacity • Tiruchanoor, Tirupati', theme: 'stage', icon: '🏛️' }),
      JSON.stringify([artUrl({ title: 'Main AC Banquet Hall', sub: '1000 Seating • Stage Ready', theme: 'stage', icon: '🏛️', v: '3' })]),
      'Bypass Road, Tiruchanoor', 'Tirupati', 'Tiruchanoor', '517503', 13.6120, 79.4420,
      '9440222001', 'subbarao@svconvention.in', '6:00 AM - 11:30 PM',
      4.9, 88, 970, '["hall","rentals"]', 'both',
      'SV Convention Centers LLP', 'Axis Bank', '919020045123890', 'UTIB0000412', 'svconvention@axisbank'
    );

    insertShop.run(
      'shop_hall_2', 'usr_vend_hall2', 'Padmavathi Heritage Kalyana Mandapam', 'padmavathi-heritage-mandapam',
      'Traditional South Indian Kalyana Mandapam & Garden Lawn near KT Road with dedicated marriage mandap, pure veg kitchen, and 600-guest seating.',
      artUrl({ kind: 'logo', title: 'Padmavathi Mandapam', theme: 'flowers' }),
      artUrl({ kind: 'banner', title: 'Padmavathi Heritage Mandapam', sub: '600 Guests • KT Road, Tirupati', theme: 'flowers', icon: '🕌' }),
      JSON.stringify([artUrl({ title: 'Kalyana Mandapam Hall', sub: 'Traditional Decor & Dining', theme: 'flowers', icon: '🏛️', v: '3' })]),
      '44, KT Road', 'Tirupati', 'KT Road', '517501', 13.6345, 79.4185,
      '9440222002', 'gayathri@padmavathimandapam.in', '6:00 AM - 11:00 PM',
      4.8, 72, 930, '["hall","catering"]', 'veg',
      'Padmavathi Heritage Trust', 'Canara Bank', '2451101009981', 'CNRB0002451', 'padmavathihall@cnrb'
    );

    insertShop.run(
      'shop_cat_1', 'usr_vend_cat1', 'Deccan Royal Veg & Non-Veg Catering', 'deccan-royal-catering',
      'Hygienic live wedding & corporate catering specialists offering authentic Andhra, Hyderabadi Dum Biryani, North Indian & continental buffet menus for 100 to 2,000+ members.',
      artUrl({ kind: 'logo', title: 'Deccan Royal Catering', theme: 'cooking' }),
      artUrl({ kind: 'banner', title: 'Deccan Royal Veg & Non-Veg Catering', sub: 'Veg & Non-Veg • Member-Tier Pricing', theme: 'cooking', icon: '🍛' }),
      JSON.stringify([artUrl({ title: 'Royal Buffet Setup', sub: '100 to 2000+ Members', theme: 'cooking', icon: '🍛', v: '3' })]),
      '19, Tilak Road', 'Tirupati', 'Town Club', '517501', 13.6295, 79.4230,
      '9440222003', 'imran@deccanfeast.in', '6:00 AM - 10:30 PM',
      4.8, 114, 960, '["catering"]', 'both',
      'Deccan Royal Hospitality', 'Kotak Mahindra Bank', '771244098123', 'KKBK0007451', 'deccanroyal@kotak'
    );

    // Add Function Hall & Catering Listings
    const insertListing = db.prepare(
      `INSERT OR IGNORE INTO products (
         id, shop_id, category_id, name, slug, description, images,
         rental_price, pricing_unit, security_deposit, total_quantity, maintenance_quantity, damaged_quantity, min_quantity,
         dimensions, size, capacity, color, material, delivery_charge, setup_available, setup_charge,
         cancellation_rules, rental_conditions, rating, review_count, booking_count, featured, is_available,
         listing_type, hall_capacity, hall_dining_capacity, hall_ac, hall_parking, hall_rooms, hall_amenities,
         catering_diet, catering_menu_items, catering_tiers
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, 0, 1, 0, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // 3 Function Halls
    insertListing.run(
      'prod_hall_1', 'shop_hall_1', 'cat_halls', 'SV Grand Central AC Convention Hall (1000 Guests)', 'sv-grand-ac-hall',
      'Flagship centralized AC wedding & corporate convention hall with plush theatre/banquet seating, 450-seat separate dining hall, bridal suite, and 180-car valet parking.',
      JSON.stringify([
        artUrl({ title: 'SV Grand AC Convention Hall', sub: '1,000 Guests • AC + 8 Rooms', theme: 'stage', icon: '🏛️', v: '1' }),
        artUrl({ title: 'Banquet & Dining Floorplan', sub: '450 Dining Seats • Valet Parking', theme: 'stage', icon: '🏛️', v: '2' }),
        artUrl({ title: 'Grand Stage & Lighting Ready', sub: 'Full Day / 24h Slot', theme: 'stage', icon: '✨', v: '3' }),
      ]),
      45000, 'day', 15000, 1, 1,
      '14,000 sq.ft Hall', '1000 Capacity', '1000 Seating / 450 Dining', 'Ivory & Gold', 'Central AC Marble Hall',
      '80% refund if cancelled 15+ days prior. 50% refund up to 7 days prior.',
      'Electricity & DG backup billed at actuals if exceeded 12 hours. Outside sound allowed up to 10:30 PM.',
      4.9, 64, 145,
      'hall', 1000, 450, 1, 1, 8,
      JSON.stringify(['Central AC', '450-Seat Dining Hall', '180-Car Valet Parking', '8 AC Guest Rooms', '250 kVA DG Backup', 'Commercial Kitchen']),
      'both', '[]', '[]'
    );

    insertListing.run(
      'prod_hall_2', 'shop_hall_2', 'cat_halls', 'Padmavathi Heritage Kalyana Mandapam (600 Guests)', 'padmavathi-kalyana-mandapam',
      'Auspicious Vastu-compliant marriage hall & courtyard near KT Road ideal for traditional weddings, engagements, upanayanam, and naming ceremonies.',
      JSON.stringify([
        artUrl({ title: 'Padmavathi Kalyana Mandapam', sub: '600 Guests • Traditional Mandap', theme: 'flowers', icon: '🏛️', v: '1' }),
        artUrl({ title: 'Pure Veg Dining Wing', sub: '300 Leaf-Dining Seats', theme: 'flowers', icon: '🌿', v: '2' }),
      ]),
      28000, 'day', 10000, 1, 1,
      '9,500 sq.ft Hall', '600 Capacity', '600 Seating / 300 Dining', 'Sandalwood & Gold', 'Heritage Stone & AC',
      'Full refund 14 days prior. Rescheduling allowed once.',
      'Pure vegetarian kitchen premises. Traditional Nadaswaram & Mandap setup included.',
      4.8, 52, 118,
      'hall', 600, 300, 1, 1, 6,
      JSON.stringify(['AC Main Hall', '6 Bride/Groom & Family Rooms', 'Pure Veg Kitchen', 'Car & Bus Parking', 'In-house Mandap Stage']),
      'veg', '[]', '[]'
    );

    insertListing.run(
      'prod_hall_3', 'shop_1', 'cat_halls', 'Royal Garden Banquet Hall & Open Lawn (500 Guests)', 'royal-garden-banquet-hall',
      'All-in-one indoor AC banquet + lush evening reception lawn managed by Royal Tent & Event Rentals — combine hall, tenting, chairs & catering seamlessly.',
      JSON.stringify([
        artUrl({ title: 'Royal Garden Banquet & Lawn', sub: '500 Guests • Indoor + Lawn', theme: 'tents', icon: '🏛️', v: '1' }),
        artUrl({ title: 'Evening Reception Setup', sub: 'Stage + Parking + Rooms', theme: 'tents', icon: '✨', v: '3' }),
      ]),
      22000, 'day', 8000, 1, 1,
      '8,000 sq.ft + Lawn', '500 Capacity', '500 Guests', 'Pearl White', 'AC Banquet + Lawn',
      'Free cancellation up to 10 days before event.',
      'Can bundle Royal Tent decor & sound packages at 15% partner discount.',
      4.8, 39, 94,
      'hall', 500, 250, 1, 1, 4,
      JSON.stringify(['AC Hall + Open Lawn', '4 Guest Rooms', 'Parking for 90 Vehicles', 'In-house Sound & Decor Ready']),
      'both', '[]', '[]'
    );

    // 4 Catering Packages with Veg / Non-Veg / Both & Member-Tier Pricing (100, 200, 300, 500, 1000+)
    const vegDishes = [
      { name: 'Welcome Badam Milk / Fresh Lime', course: 'Welcome Drink', diet: 'veg' },
      { name: 'Crispy Veg Manchurian & Paneer Tikka', course: 'Starters', diet: 'veg' },
      { name: 'Veg Dum Biryani + Raita', course: 'Rice & Biryani', diet: 'veg' },
      { name: 'Paneer Butter Masala + Naan', course: 'Main Course', diet: 'veg' },
      { name: 'Andhra Pappu, Sambar, Rasam & Curd', course: 'Traditional', diet: 'veg' },
      { name: 'Gulab Jamun & Double Ka Meetha', course: 'Desserts', diet: 'veg' },
      { name: 'Vanilla / Butterscotch Ice Cream', course: 'Desserts', diet: 'veg' },
    ];

    const bothDishes = [
      { name: 'Hyderabadi Chicken Dum Biryani', course: 'Non-Veg Special', diet: 'non_veg' },
      { name: 'Apollo Fish / Chicken 65 Starter', course: 'Starters', diet: 'non_veg' },
      { name: 'Mutton Rogan Josh / Natu Kodi Curry', course: 'Main Course', diet: 'non_veg', extraPerPlate: 80 },
      { name: 'Paneer Tikka & Veg Spring Roll', course: 'Veg Starters', diet: 'veg' },
      { name: 'Veg Pulao, Dal Makhani & Butter Naan', course: 'Veg Main Course', diet: 'veg' },
      { name: 'Apricot Delight & Qubani Ka Meetha', course: 'Desserts', diet: 'veg' },
    ];

    const nonVegDishes = [
      { name: 'Mutton Zafrani Dum Biryani', course: 'Biryani', diet: 'non_veg' },
      { name: 'Tandoori Chicken & Mutton Seekh Kabab', course: 'Live Grill', diet: 'non_veg' },
      { name: 'Andhra Prawns Fry & Fish Masala', course: 'Seafood', diet: 'non_veg', extraPerPlate: 90 },
      { name: 'Chicken Curry + Rumali Roti', course: 'Main Course', diet: 'non_veg' },
      { name: 'Jeera Rice + Dal Tadka (Veg Option)', course: 'Veg Accompaniment', diet: 'veg' },
      { name: 'Shahi Tukda & Ice Cream', course: 'Desserts', diet: 'veg' },
    ];

    insertListing.run(
      'prod_cat_1', 'shop_3', 'cat_catering', 'Grand Pure Veg Wedding & Sadhya Catering', 'grand-pure-veg-catering',
      '100% pure vegetarian South & North Indian wedding feast prepared fresh on-site with stainless steel buffet service, uniformed servers, and leaf/plate dining.',
      JSON.stringify([
        artUrl({ title: 'Pure Veg Wedding Catering', sub: '100+ Members • From ₹260/plate', theme: 'utensils', icon: '🥗', v: '1' }),
        artUrl({ title: 'Live Buffet & Service Crew', sub: '100 / 200 / 300 / 500+ Member Tiers', theme: 'utensils', icon: '🍽️', v: '3' }),
      ]),
      340, 'event', 5000, 3000, 100,
      'Per Member / Plate', '100-2000 Members', '100+ Guests', 'Pure Veg', 'Live Kitchen + Buffet Service',
      'Full advance refund 7 days prior. Headcount adjustable up to 48 hours before event.',
      'Includes serving staff (1 per 25 guests), chafing dishes, and plates. Drinking water cans included.',
      4.8, 76, 210,
      'catering', 0, 0, 0, 0, 0, '[]',
      'veg',
      JSON.stringify(vegDishes),
      JSON.stringify([
        { minGuests: 100, pricePerMember: 340 },
        { minGuests: 200, pricePerMember: 310 },
        { minGuests: 300, pricePerMember: 285 },
        { minGuests: 500, pricePerMember: 260 },
        { minGuests: 1000, pricePerMember: 240 },
      ])
    );

    insertListing.run(
      'prod_cat_2', 'shop_cat_1', 'cat_catering', 'Royal Veg & Non-Veg Dual Buffet Catering', 'royal-veg-nonveg-catering',
      'Separate hygienic Veg and Non-Veg counters prepared by specialist chefs — featuring Hyderabadi Dum Biryani, Chicken 65, Paneer Butter Masala, and live dessert counters.',
      JSON.stringify([
        artUrl({ title: 'Veg & Non-Veg Royal Catering', sub: 'Separate Counters • From ₹390/plate', theme: 'cooking', icon: '🍛', v: '1' }),
        artUrl({ title: 'Guest-Tier Preparing Rates', sub: '100 / 200 / 300 / 500+ Members', theme: 'cooking', icon: '🍗', v: '2' }),
      ]),
      480, 'event', 8000, 3000, 100,
      'Per Member / Plate', '100-2500 Members', '100+ Guests', 'Veg + Non-Veg', 'Separate Veg & Non-Veg Kitchens',
      'Free headcount edits up to 48h prior. 75% refund 5 days prior.',
      'Separate utensils and servers strictly maintained for Veg and Non-Veg sections.',
      4.9, 98, 240,
      'catering', 0, 0, 0, 0, 0, '[]',
      'both',
      JSON.stringify(bothDishes),
      JSON.stringify([
        { minGuests: 100, pricePerMember: 480 },
        { minGuests: 200, pricePerMember: 450 },
        { minGuests: 300, pricePerMember: 420 },
        { minGuests: 500, pricePerMember: 390 },
        { minGuests: 1000, pricePerMember: 365 },
      ])
    );

    insertListing.run(
      'prod_cat_3', 'shop_cat_1', 'cat_catering', 'Signature Non-Veg & Live Tandoor Feast', 'signature-nonveg-feast',
      'Rich celebratory Non-Veg banquet featuring Mutton Dum Biryani, Tandoori Kababs, Andhra Seafood specials & warm desserts for receptions and sangeet nights.',
      JSON.stringify([
        artUrl({ title: 'Non-Veg & Tandoor Feast', sub: 'Live Kababs + Biryani • ₹450+/plate', theme: 'cooking', icon: '🍗', v: '1' }),
      ]),
      550, 'event', 8000, 2000, 100,
      'Per Member / Plate', '100-1500 Members', '100+ Guests', 'Non-Veg Focused', 'Live Tandoor & Dum Cooking',
      'Headcount adjustable up to 48h before event.',
      'Includes live tandoor chef, buffet counters, and service team.',
      4.8, 54, 132,
      'catering', 0, 0, 0, 0, 0, '[]',
      'non_veg',
      JSON.stringify(nonVegDishes),
      JSON.stringify([
        { minGuests: 100, pricePerMember: 550 },
        { minGuests: 200, pricePerMember: 510 },
        { minGuests: 300, pricePerMember: 480 },
        { minGuests: 500, pricePerMember: 450 },
      ])
    );

    insertListing.run(
      'prod_cat_4', 'shop_1', 'cat_catering', 'Royal All-in-One Event Catering (Veg & Non-Veg)', 'royal-all-in-one-catering',
      'Full-service event catering offered directly by Royal Tent & Event Rentals — combine your tent, chairs, function hall, and complete catering under one booking.',
      JSON.stringify([
        artUrl({ title: 'Royal All-in-One Catering', sub: 'Veg & Non-Veg • Bundle Ready', theme: 'cooking', icon: '🍱', v: '1' }),
      ]),
      420, 'event', 6000, 2500, 100,
      'Per Member / Plate', '100-1500 Members', '100+ Guests', 'Veg & Non-Veg', 'Full Event Kitchen',
      'Full refund 7 days prior.',
      'Eligible for combo discount when booked alongside Royal Tent chairs or Royal Garden Banquet Hall.',
      4.8, 41, 110,
      'catering', 0, 0, 0, 0, 0, '[]',
      'both',
      JSON.stringify(bothDishes),
      JSON.stringify([
        { minGuests: 100, pricePerMember: 420 },
        { minGuests: 200, pricePerMember: 390 },
        { minGuests: 300, pricePerMember: 365 },
        { minGuests: 500, pricePerMember: 340 },
      ])
    );
  });

  tx();
}

function ensurePhotoStudiosData(db: ReturnType<typeof getDb>) {
  const hasStudio = db.prepare("SELECT id FROM products WHERE id = 'prod_studio_1'").get();
  if (hasStudio) return;

  const vendorHash = bcrypt.hashSync('Vendor@123', 10);

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT OR IGNORE INTO categories (id, name, slug, icon, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'cat_studio',
      'Photo Studios & Coverage',
      'photo-studios',
      '📸',
      'Candid wedding photography, 4K cinema films, drone coverage & live LED mixing',
      artUrl({ title: 'Photo Studios & Coverage', sub: 'Book Top-Rated Photographers', theme: 'lighting', icon: '📸' }),
      0
    );

    const insertUser = db.prepare(
      `INSERT OR IGNORE INTO users (id, name, email, phone, password_hash, role, address, city, area, pincode, lat, lng, status)
       VALUES (?, ?, ?, ?, ?, 'vendor', ?, 'Tirupati', ?, ?, ?, ?, 'active')`
    );
    insertUser.run('usr_vend_studio1', 'Arun Kumar Studio', 'arun@pixelcraftstudio.in', '9440333001', vendorHash, '27, Tilak Road, Near Korlagunta', 'Korlagunta', '517501', 13.6305, 79.4205);
    insertUser.run('usr_vend_studio2', 'Suresh Rao Films', 'suresh@kalamandira.in', '9440333002', vendorHash, '112, Prakasam Road', 'Town Club', '517501', 13.6265, 79.4255);
    insertUser.run('usr_vend_studio3', 'Kavya Reddy', 'kavya@shutterbug.in', '9440333003', vendorHash, '14, SVU Bypass Road', 'Alipiri', '517502', 13.6390, 79.3990);

    const insertShop = db.prepare(
      `INSERT OR IGNORE INTO shops (
         id, owner_id, name, slug, description, logo_url, banner_url, gallery_images,
         address, city, area, pincode, lat, lng, phone, email, open_hours,
         delivery_available, delivery_base_charge, delivery_per_km, free_delivery_above,
         response_time_text, rating, review_count, popularity_score, verified, featured, status, temporary_closed,
         service_types, catering_diet_type, bank_account_name, bank_name, bank_account_number, bank_ifsc, upi_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 0, 0, 'Usually responds within 5 minutes', ?, ?, ?, 1, 1, 'approved', 0, '["studio"]', 'both', ?, ?, ?, ?, ?)`
    );

    insertShop.run(
      'shop_studio_1', 'usr_vend_studio1', 'PixelCraft Wedding Films & Photo Studio', 'pixelcraft-wedding-studio',
      'Award-winning candid photography, 4K Sony FX3 cinema crew, DJI Mavic 3 Pro drone coverage, and luxury Italian Karizma albums for weddings & grand events.',
      artUrl({ kind: 'logo', title: 'PixelCraft Studio', theme: 'lighting' }),
      artUrl({ kind: 'banner', title: 'PixelCraft Wedding Films', sub: '★ 4.9 Rated • Candid, 4K Cinema & Drone', theme: 'lighting', icon: '📸' }),
      JSON.stringify([artUrl({ title: 'PixelCraft Studio Gear', sub: 'Sony FX3 • DJI Drone • Gimbal Crew', theme: 'lighting', icon: '🎥', v: '3' })]),
      '27, Tilak Road, Near Korlagunta', 'Tirupati', 'Korlagunta', '517501', 13.6305, 79.4205,
      '9440333001', 'arun@pixelcraftstudio.in', '8:00 AM - 10:00 PM',
      4.9, 136, 990,
      'PixelCraft Studio LLP', 'HDFC Bank', '50200077889911', 'HDFC0001042', 'pixelcraft@hdfcbank'
    );

    insertShop.run(
      'shop_studio_2', 'usr_vend_studio2', 'Kala Mandira Photography & LED Live', 'kala-mandira-photography',
      'Trusted traditional + candid event photography studio offering multi-cam HD/4K live mixing for auditorium LED walls, engagement shoots, and same-day edits.',
      artUrl({ kind: 'logo', title: 'Kala Mandira', theme: 'sound' }),
      artUrl({ kind: 'banner', title: 'Kala Mandira Photo & Live Mixing', sub: '★ 4.8 Rated • Traditional + LED Live Broadcast', theme: 'sound', icon: '🎥' }),
      JSON.stringify([artUrl({ title: 'Multi-Cam Live Mixing', sub: 'Live LED Broadcast Desk', theme: 'sound', icon: '📹', v: '2' })]),
      '112, Prakasam Road', 'Tirupati', 'Town Club', '517501', 13.6265, 79.4255,
      '9440333002', 'suresh@kalamandira.in', '8:30 AM - 9:30 PM',
      4.8, 94, 940,
      'Kala Mandira Digital Studio', 'SBI', '310055443322', 'SBIN0001899', 'kalamandira@sbi'
    );

    insertShop.run(
      'shop_studio_3', 'usr_vend_studio3', 'ShutterBug Event & Birthday Studios', 'shutterbug-event-studios',
      'Creative photography & reels team specializing in birthdays, naming ceremonies, corporate conferences, college fests, and instant on-site photo printing.',
      artUrl({ kind: 'logo', title: 'ShutterBug Studios', theme: 'decor' }),
      artUrl({ kind: 'banner', title: 'ShutterBug Event Studios', sub: '★ 4.7 Rated • Birthdays, Corporate & Instant Prints', theme: 'decor', icon: '📷' }),
      JSON.stringify([artUrl({ title: 'Instant Photo Print Booth', sub: '4x6 Prints in 15 Seconds', theme: 'decor', icon: '📸', v: '1' })]),
      '14, SVU Bypass Road', 'Tirupati', 'Alipiri', '517502', 13.6390, 79.3990,
      '9440333003', 'kavya@shutterbug.in', '9:00 AM - 9:00 PM',
      4.7, 68, 880,
      'ShutterBug Media', 'ICICI Bank', '004505009911', 'ICIC0000045', 'shutterbug@icici'
    );

    const insertStudio = db.prepare(
      `INSERT OR IGNORE INTO products (
         id, shop_id, category_id, name, slug, description, images,
         rental_price, pricing_unit, security_deposit, total_quantity, maintenance_quantity, damaged_quantity, min_quantity,
         dimensions, size, capacity, color, material, delivery_charge, setup_available, setup_charge,
         cancellation_rules, rental_conditions, rating, review_count, booking_count, featured, is_available,
         listing_type, studio_coverage_types, studio_hours, studio_team_size, studio_deliverables, studio_addons
       ) VALUES (?, ?, 'cat_studio', ?, ?, ?, ?, ?, 'event', ?, 3, 0, 0, 1, ?, ?, ?, 'Full Frame 4K', 'Sony / Canon Pro Gear', 0, 1, 0, ?, ?, ?, ?, ?, 1, 1, 'studio', ?, ?, ?, ?, ?)`
    );

    insertStudio.run(
      'prod_studio_1', 'shop_studio_1', 'Grand Wedding Candid + 4K Cinema Coverage', 'grand-wedding-candid-cinema',
      'Complete flagship wedding coverage with Candid Photographer, Traditional Photographer, 4K Gimbal Cinematographer, edited teaser reel, and 40-sheet Karizma album.',
      JSON.stringify([
        artUrl({ title: 'Grand Wedding Candid + 4K', sub: '★ 4.9 • 3-Person Crew • ₹22,000', theme: 'lighting', icon: '📸', v: '1' }),
        artUrl({ title: '40-Sheet Karizma Album + 4K Film', sub: '48h Cloud Sneak Peek Included', theme: 'lighting', icon: '🎥', v: '3' }),
      ]),
      22000, 5000, '8 Hours Coverage', '3-Member Crew', 'Up to 1000 Guests',
      '85% refund 10+ days prior. Free date reschedule once.',
      'Raw backup delivered via cloud link. Final edited photos in 7 days, 4K film in 15 days.',
      4.9, 86, 174,
      JSON.stringify(['Candid Photography', 'Traditional Photography', '4K Cinematic Videography', 'Drone Aerial Coverage']),
      '8 Hours',
      '1 Candid + 1 Traditional Photographer + 1 4K Cinematographer',
      JSON.stringify([
        '600+ Color-Graded High-Res Photos',
        '3-Min Cinematic Teaser + 30-Min Full 4K Film',
        'Printed Karizma Wedding Album (40 Sheets)',
        'Cloud Sneak Peek Gallery in 48 Hours',
      ]),
      JSON.stringify([
        { name: 'DJI Mavic 3 Pro Drone Aerial Coverage', price: 4500 },
        { name: 'Same-Day Express Reel Edit', price: 3500 },
        { name: 'Pre-Wedding Outdoor Shoot (4 hrs)', price: 8500 },
        { name: 'Extra 20-Sheet Hardbound Album', price: 3000 },
      ])
    );

    insertStudio.run(
      'prod_studio_2', 'shop_studio_2', 'Traditional + LED Live Mixing Event Coverage', 'traditional-led-live-coverage',
      'Multi-camera HD/4K live switching directly onto your venue LED walls or YouTube livestream, paired with crisp traditional photo & video coverage.',
      JSON.stringify([
        artUrl({ title: 'Traditional + LED Live Mixing', sub: '★ 4.8 • Live Venue Broadcast • ₹16,500', theme: 'sound', icon: '🎥', v: '1' }),
      ]),
      16500, 4000, '8 Hours Coverage', '3-Member Crew', 'Any Hall / Auditorium',
      'Full advance refund 7 days prior.',
      'Requires 15A power point near stage or mixing desk.',
      4.8, 62, 132,
      JSON.stringify(['Traditional Photography', 'LED Live Mixing & Broadcast', '4K Videography']),
      '8 Hours',
      '1 Traditional Photographer + 2 Video Cameramen + Live Switcher',
      JSON.stringify([
        'Live Feed to Venue LED Screens & YouTube',
        '400+ Edited Event Photos',
        'Full Event Video on 128GB Pendrive',
      ]),
      JSON.stringify([
        { name: 'Candid Photographer Upgrade', price: 5000 },
        { name: 'Drone Aerial Coverage', price: 4000 },
        { name: 'Printed Album (30 Sheets)', price: 2800 },
      ])
    );

    insertStudio.run(
      'prod_studio_3', 'shop_studio_3', 'Birthday, Engagement & Function Photo + Reels Pack', 'birthday-engagement-photo-reels',
      'Vibrant candid photo coverage + vertical Instagram Reels edit tailored for birthday parties, engagements, naming ceremonies & housewarmings.',
      JSON.stringify([
        artUrl({ title: 'Birthday & Function Photo + Reels', sub: '★ 4.7 • Instant Cloud + Reels • ₹8,500', theme: 'decor', icon: '📷', v: '1' }),
      ]),
      8500, 2000, '4-8 Hours Coverage', '2-Member Crew', 'Intimate & Mid Events',
      'Free cancellation 72 hours before event.',
      'Digital gallery & 2 vertical Reels delivered within 72 hours.',
      4.7, 54, 158,
      JSON.stringify(['Candid Photography', 'Instagram Event Reels', 'Instant Photo Prints']),
      '8 Hours',
      '1 Candid Photographer + 1 Reels Videographer',
      JSON.stringify([
        '300+ Edited High-Res Photos',
        '2 Vertical Highlight Reels (60 sec)',
        'Online Shareable Gallery Link',
      ]),
      JSON.stringify([
        { name: 'Instant On-Site Photo Print Counter (100 Prints)', price: 3200 },
        { name: '360° Spin Video Selfie Booth', price: 5000 },
        { name: 'Mini Photobook (20 Pages)', price: 1800 },
      ])
    );

    insertStudio.run(
      'prod_studio_4', 'shop_studio_1', 'Corporate Conference & College Fest Media Crew', 'corporate-college-media-crew',
      'High-speed event coverage for corporate summits, graduations, and college fests with same-day press photos and aftermovie edit.',
      JSON.stringify([
        artUrl({ title: 'Corporate & Fest Media Crew', sub: '★ 4.9 • Same-Day Press Kit • ₹14,000', theme: 'lighting', icon: '🎬', v: '1' }),
      ]),
      14000, 3000, '8 Hours Coverage', '2-Member Crew', 'Conferences & Fests',
      'Free cancellation 5 days prior.',
      '50 same-evening press/PR photos delivered within 3 hours of event wrap.',
      4.9, 39, 89,
      JSON.stringify(['Candid Photography', '4K Cinematic Videography', 'Drone Aerial Coverage']),
      '8 Hours',
      '1 Event Photographer + 1 Aftermovie Filmmaker',
      JSON.stringify([
        '50 Same-Day PR & Social Media Photos',
        '400+ Full Event Edited Gallery',
        '2-Min 4K Event Aftermovie',
      ]),
      JSON.stringify([
        { name: 'Drone Aerial Campus/Venue Shots', price: 4000 },
        { name: 'Stage Live Stream Setup', price: 4500 },
      ])
    );
  });

  tx();
}

function ensureProductionAdminAndCleanDemoUsers(db: ReturnType<typeof getDb>) {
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
    if (existingAdmin) {
      db.prepare(
        `UPDATE users SET name = 'Anil Kumar Narasapalle', role = 'admin', status = 'active', password_hash = ? WHERE id = ?`
      ).run(adminHash, existingAdmin.id);
    } else {
      db.prepare(
        `INSERT INTO users (id, name, email, phone, password_hash, role, address, city, area, pincode, lat, lng, status)
         VALUES ('usr_admin_anil', 'Anil Kumar Narasapalle', ?, '9848099999', ?, 'admin', 'Karya Nirvahak HQ, KT Road', 'Tirupati', 'KT Road', '517501', 13.6310, 79.4200, 'active')`
      ).run(adminEmail, adminHash);
    }

    // Ensure no other user holds admin role
    db.prepare(
      `UPDATE users SET role = 'customer' WHERE role = 'admin' AND lower(email) != ?`
    ).run(adminEmail);

    // Reassign admin notification if it pointed to legacy demo admin
    db.prepare(
      `UPDATE notifications SET user_id = COALESCE((SELECT id FROM users WHERE lower(email) = ? LIMIT 1), 'usr_admin_anil') WHERE user_id = 'usr_admin_1'`
    ).run(adminEmail);

    // Remove legacy example customer accounts, fake flagged account, demo admin, and any sample orders/messages/reviews tied to them
    const demoIds = ['usr_cust_1', 'usr_cust_2', 'usr_cust_3', 'usr_cust_flag', 'usr_admin_1'];
    const ph = demoIds.map(() => '?').join(', ');

    db.prepare(`DELETE FROM reviews WHERE user_id IN (${ph})`).run(...demoIds);
    db.prepare(`DELETE FROM complaints WHERE user_id IN (${ph})`).run(...demoIds);
    db.prepare(`DELETE FROM messages WHERE sender_id IN (${ph}) OR receiver_id IN (${ph})`).run(...demoIds, ...demoIds);
    db.prepare(`DELETE FROM notifications WHERE user_id IN (${ph})`).run(...demoIds);
    db.prepare(`DELETE FROM wishlist WHERE user_id IN (${ph})`).run(...demoIds);
    db.prepare(`DELETE FROM cart_items WHERE user_id IN (${ph})`).run(...demoIds);
    db.prepare(`DELETE FROM payments WHERE user_id IN (${ph})`).run(...demoIds);
    db.prepare(`DELETE FROM security_deposits WHERE user_id IN (${ph})`).run(...demoIds);
    db.prepare(`DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id IN (${ph}))`).run(...demoIds);
    db.prepare(`DELETE FROM orders WHERE user_id IN (${ph})`).run(...demoIds);
    db.prepare(`DELETE FROM audit_logs WHERE actor_id IN (${ph}) AND id != 'aud_seed_1'`).run(...demoIds);
    db.prepare(
      `UPDATE audit_logs SET actor_id = COALESCE((SELECT id FROM users WHERE lower(email) = ? LIMIT 1), 'usr_admin_anil'), details = 'Initialized Karya Nirvahak marketplace catalog' WHERE id = 'aud_seed_1'`
    ).run(adminEmail);
    db.prepare(`DELETE FROM users WHERE id IN (${ph})`).run(...demoIds);
  });

  tx();
}
