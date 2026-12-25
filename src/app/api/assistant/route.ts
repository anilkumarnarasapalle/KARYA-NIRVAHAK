import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { ensureSeeded } from '@/database/seed';
import { getCurrentUser } from '@/services/auth';
import { resolveLocationQuery } from '@/services/location';
import { formatINR } from '@/utils/format';

interface AssistantCard {
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
}

interface AssistantLink {
  label: string;
  href: string;
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  try {
    const body = await req.json();
    const rawMsg = String(body.message || '').trim();
    const q = rawMsg.toLowerCase();
    const userCity = String(body.city || 'Tirupati').trim();

    if (!rawMsg) {
      return NextResponse.json({ error: 'Please type a question.' }, { status: 400 });
    }

    const db = getDb();
    const user = await getCurrentUser();
    const cards: AssistantCard[] = [];
    const links: AssistantLink[] = [];
    const suggestions: string[] = [];

    // 1. Order tracking, balance payment & rating help
    if (/(order|track|status|cancel|modify|rating|rate|review|deposit|refund)/.test(q)) {
      if (user) {
        const myOrders = db
          .prepare(
            `SELECT o.id, o.order_number, o.status, o.total_amount, o.remaining_amount, s.name AS shop_name,
                    EXISTS(SELECT 1 FROM reviews r WHERE r.order_id = o.id AND r.user_id = o.user_id) AS has_reviewed
             FROM orders o JOIN shops s ON s.id = o.shop_id
             WHERE o.user_id = ?
             ORDER BY o.created_at DESC LIMIT 4`
          )
          .all(user.id) as Array<{
          id: string;
          order_number: string;
          status: string;
          total_amount: number;
          remaining_amount: number;
          shop_name: string;
          has_reviewed: number;
        }>;

        if (myOrders.length > 0) {
          for (const ord of myOrders) {
            cards.push({
              title: `${ord.order_number} • ${ord.shop_name}`,
              subtitle: `Status: ${ord.status} • Total ${formatINR(ord.total_amount)} (Balance ${formatINR(ord.remaining_amount)})`,
              href: `/orders/${ord.id}`,
              badge: ord.has_reviewed ? 'Rated ✓' : 'Rate ★',
            });
          }
          const unrated = myOrders.filter((o) => !o.has_reviewed);
          links.push({ label: 'Open My Orders', href: '/orders' });
          suggestions.push('How do security deposit refunds work?', 'Submit feedback');
          return NextResponse.json({
            reply:
              unrated.length > 0
                ? `Hi ${user.name}! Here are your latest bookings. You have ${unrated.length} order(s) waiting for your rating — tap any order card below to track status, pay remaining balance, or leave a 1–5★ rating:`
                : `Hi ${user.name}! Here are your latest orders on Karya Nirvahak. Tap any booking to view the 9-step tracking timeline:`,
            cards,
            links,
            suggestions,
          });
        }
      }

      links.push({ label: 'Track My Orders', href: '/orders' });
      links.push({ label: 'Browse Rentals', href: '/explore' });
      suggestions.push('Show active coupon codes', 'How do advance & COD payments work?');
      return NextResponse.json({
        reply: user
          ? `You don't have any rental bookings yet, ${user.name}. Once you place an order, you can track all 9 stages (Order Placed → Delivered → Pickup → Deposit Settlement) and rate every order from My Orders.`
          : 'Sign in first to view live order tracking, cancel eligible bookings, pay remaining balances, and rate every order from 1 to 5 stars.',
        cards,
        links: user ? links : [{ label: 'Sign In / Create Account', href: '/auth' }, ...links],
        suggestions,
      });
    }

    // 2. Payment / Advance / COD / Coupon queries
    if (/(pay|payment|advance|upi|phonepe|gpay|google pay|bhim|card|qr|cod|cash on delivery|coupon|discount|offer)/.test(q)) {
      const coupons = db
        .prepare('SELECT code, title, discount_percent, min_order FROM coupons WHERE active = 1 ORDER BY discount_percent DESC LIMIT 3')
        .all() as Array<{ code: string; title: string; discount_percent: number; min_order: number }>;

      for (const c of coupons) {
        cards.push({
          title: `Code: ${c.code} (${c.discount_percent}% OFF)`,
          subtitle: `${c.title} • Min order ${formatINR(c.min_order)}`,
          href: '/cart',
          badge: 'COUPON',
        });
      }
      links.push({ label: 'Go to Cart & Checkout', href: '/cart' });
      links.push({ label: 'Cost Calculator', href: '/calculator' });
      suggestions.push('Function halls near me', 'Veg & Non-Veg catering menus', 'Photo studios near me');

      return NextResponse.json({
        reply:
          'At Checkout you pay a 40% advance to lock live inventory (and 60% remaining before or at delivery). Supported methods: PhonePe, Google Pay, BHIM UPI, Debit Card, Dynamic UPI QR Scanner, and Cash on Delivery (+₹149 COD handling fee). Refundable security deposits are tracked separately from rental charges.',
        cards,
        links,
        suggestions,
      });
    }

    // 3. OTP / Signup / Login / Account help
    if (/(otp|signup|sign up|register account|email optional|mobile|verify|login|sign in|password)/.test(q)) {
      links.push({ label: 'Open Sign In / Create Account', href: '/auth' });
      links.push({ label: 'App Settings', href: '/settings' });
      suggestions.push('Register my rental shop / hall', 'Show nearby rental shops');
      return NextResponse.json({
        reply:
          'Creating an account requires your Name, 10-digit Mobile Number (verified by a 6-digit SMS OTP), and Password. Email Address is completely optional — if you enter an email, a second 6-digit OTP verifies your email too; if left blank, only mobile OTP verification is needed!',
        cards,
        links,
        suggestions,
      });
    }

    // 4. Vendor / Owner onboarding (Rentals, Halls, Catering, Studios)
    if (/(owner|vendor|list shop|register shop|my business|bank|add product|upload)/.test(q)) {
      links.push({ label: 'Open Vendor Dashboard', href: '/vendor' });
      links.push({ label: 'Create Business Account', href: '/auth' });
      suggestions.push('How do platform commissions & payouts work?', 'Give platform feedback');
      return NextResponse.json({
        reply:
          'Business Owners can create a Vendor account on /auth and register rental shops, Function Halls, Veg/Non-Veg Catering services, Photo Studios, or multi-service businesses in /vendor. You can upload shop logos/photos, enter bank & UPI payout details, manage stock dates, and respond to customer ratings.',
        cards,
        links,
        suggestions,
      });
    }

    // 5. Event planning / Calculator / Wedding / Guests
    if (/(build my event|package|wedding|birthday|corporate|calculator|estimate|guests)/.test(q)) {
      links.push({ label: 'Open Build My Event', href: '/build-event' });
      links.push({ label: 'Rental Cost Calculator', href: '/calculator' });
      suggestions.push('Show active coupon codes', 'Function halls near me');
      return NextResponse.json({
        reply:
          'Use "Build My Event" to choose your occasion (Wedding, Birthday, Corporate, College Event, etc.) and guest count (50 to 1,000+) — we auto-calculate chairs, tables, tents, vessels, lighting, fans, and stage packages in one click! Or try the Rental Cost Calculator for instant pricing.',
        cards,
        links,
        suggestions,
      });
    }

    // 6. Location / City / PIN search
    const locMatch = resolveLocationQuery(rawMsg);
    if (locMatch) {
      const cityShops = db
        .prepare(
          `SELECT id, name, rating, review_count, area, city, pincode, service_types
           FROM shops WHERE status = 'approved' AND lower(city) = lower(?)
           ORDER BY rating DESC, popularity_score DESC LIMIT 4`
        )
        .all(locMatch.city) as Array<{
        id: string;
        name: string;
        rating: number;
        review_count: number;
        area: string;
        city: string;
        pincode: string;
      }>;

      for (const s of cityShops) {
        cards.push({
          title: s.name,
          subtitle: `${s.rating} ★ (${s.review_count} reviews) • ${s.area}, ${s.city} (${s.pincode})`,
          href: `/shops/${s.id}`,
          badge: 'Verified Shop',
        });
      }
      links.push({ label: `Explore ${locMatch.city} Shops`, href: `/explore?city=${encodeURIComponent(locMatch.city)}` });
      suggestions.push('Function halls', 'Veg & Non-Veg catering', 'Photo studios');
      return NextResponse.json({
        reply:
          cityShops.length > 0
            ? `Found ${cityShops.length} top verified shops in ${locMatch.city} (${locMatch.pincode}). Tap any shop below or browse with GPS distance on the Explore Map:`
            : `We resolved location ${locMatch.city}, ${locMatch.state || ''} (${locMatch.pincode}). Click below to browse shops closest to this area:`,
        cards,
        links,
        suggestions,
      });
    }

    // 7. Live product & service search (Function Halls, Catering, Studios, Tents, Chairs, etc.)
    const serviceFilter = /hall|mandap|venue|convention/.test(q)
      ? 'hall'
      : /cater|veg|non-veg|biryani|food|dinner/.test(q)
      ? 'catering'
      : /studio|photo|camera|video|drone|candid/.test(q)
      ? 'studio'
      : null;

    if (serviceFilter) {
      const items = db
        .prepare(
          `SELECT p.id, p.name, p.rental_price, p.pricing_unit, p.rating, s.name AS shop_name, s.city
           FROM products p JOIN shops s ON s.id = p.shop_id
           WHERE p.listing_type = ? AND p.is_available = 1 AND s.status = 'approved'
           ORDER BY p.rating DESC, p.booking_count DESC LIMIT 4`
        )
        .all(serviceFilter) as Array<{
        id: string;
        name: string;
        rental_price: number;
        pricing_unit: string;
        rating: number;
        shop_name: string;
        city: string;
      }>;

      for (const it of items) {
        cards.push({
          title: it.name,
          subtitle: `${formatINR(it.rental_price)}/${it.pricing_unit} • ★ ${it.rating} • ${it.shop_name} (${it.city})`,
          href: `/products/${it.id}`,
          badge: serviceFilter.toUpperCase(),
        });
      }
      links.push({
        label: `View All ${serviceFilter === 'hall' ? 'Function Halls' : serviceFilter === 'catering' ? 'Catering' : 'Photo Studios'}`,
        href: `/explore?listingType=${serviceFilter}`,
      });
      suggestions.push('How do advance & COD payments work?', 'Show active coupon codes');
      return NextResponse.json({
        reply: `Here are the top-rated ${serviceFilter === 'hall' ? 'Function Halls & Mandapams' : serviceFilter === 'catering' ? 'Veg & Non-Veg Catering packages' : 'Photo Studios & Video Coverage crews'} currently available on Karya Nirvahak:`,
        cards,
        links,
        suggestions,
      });
    }

    // Generic keyword product/shop lookup
    const keywords = q
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !['what', 'near', 'with', 'need', 'find', 'show', 'best', 'price', 'for', 'the', 'and', 'you'].includes(w));

    if (keywords.length > 0) {
      const kw = `%${keywords[0]}%`;
      const matched = db
        .prepare(
          `SELECT p.id, p.name, p.rental_price, p.pricing_unit, p.total_quantity, p.maintenance_quantity, s.name AS shop_name, s.city
           FROM products p JOIN shops s ON s.id = p.shop_id
           WHERE (lower(p.name) LIKE ? OR lower(p.description) LIKE ? OR lower(s.name) LIKE ?)
             AND p.is_available = 1 AND s.status = 'approved'
           ORDER BY p.featured DESC, p.rating DESC LIMIT 4`
        )
        .all(kw, kw, kw) as Array<{
        id: string;
        name: string;
        rental_price: number;
        pricing_unit: string;
        total_quantity: number;
        maintenance_quantity: number;
        shop_name: string;
        city: string;
      }>;

      if (matched.length > 0) {
        for (const m of matched) {
          cards.push({
            title: m.name,
            subtitle: `${formatINR(m.rental_price)}/${m.pricing_unit} • ${Math.max(0, m.total_quantity - m.maintenance_quantity)} units • ${m.shop_name}`,
            href: `/products/${m.id}`,
          });
        }
        links.push({ label: `Search "${keywords[0]}" in Explore`, href: `/explore?q=${encodeURIComponent(keywords[0])}` });
        suggestions.push('How do advance & COD payments work?', 'Check my order status');
        return NextResponse.json({
          reply: `I found ${matched.length} matching rental listing(s) for "${keywords[0]}" near ${userCity}:`,
          cards,
          links,
          suggestions,
        });
      }
    }

    // Default helpful assistant fallback
    const shopCount = (db.prepare("SELECT COUNT(*) AS c FROM shops WHERE status = 'approved'").get() as { c: number }).c;
    const prodCount = (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c;
    links.push({ label: 'Explore All Rentals', href: '/explore' });
    links.push({ label: 'Build My Event', href: '/build-event' });
    links.push({ label: 'Send App Feedback', href: '/feedback' });
    suggestions.push(
      'Best photo studios nearby',
      'Function halls in Tirupati',
      'How does 6-digit OTP signup work?',
      'Show active coupon codes'
    );

    return NextResponse.json({
      reply: `Hello! I'm the Karya Nirvahak AI Help Assistant. We currently have ${shopCount} verified shops & ${prodCount} rental items, halls, catering menus, and studio packages ready. Ask me about pricing, availability by PIN code, my order tracking & ratings, UPI/COD advance payments, or share feedback anytime!`,
      cards,
      links,
      suggestions,
    });
  } catch (err) {
    console.error('Assistant error:', err);
    return NextResponse.json({ error: 'Assistant temporarily unavailable.' }, { status: 500 });
  }
}
