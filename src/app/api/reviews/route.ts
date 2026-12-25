import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { flushFirestoreOutbox } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { getCurrentUser } from '@/services/auth';
import { generateId } from '@/utils/format';

export async function POST(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });

  const body = await req.json();
  const db = getDb();

  // Vendor replying to a review
  if (body.action === 'reply' && body.reviewId) {
    const rev = db
      .prepare('SELECT r.*, s.owner_id FROM reviews r JOIN shops s ON s.id = r.shop_id WHERE r.id = ?')
      .get(String(body.reviewId)) as Record<string, unknown> | undefined;
    if (!rev) return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    if (rev.owner_id !== user.id && user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const reply = String(body.reply || '').trim();
    if (!reply) return NextResponse.json({ error: 'Reply text required' }, { status: 400 });

    db.prepare("UPDATE reviews SET vendor_reply = ?, vendor_replied_at = datetime('now') WHERE id = ?").run(
      reply,
      String(body.reviewId)
    );
    return NextResponse.json({ ok: true });
  }

  // Customer submitting a verified rental review
  const orderId = String(body.orderId || '');
  const shopRating = Math.min(5, Math.max(1, Number(body.shopRating || 5)));
  const productRating = Math.min(5, Math.max(1, Number(body.productRating || 5)));
  const deliveryRating = Math.min(5, Math.max(1, Number(body.deliveryRating || 5)));
  const comment = String(body.comment || '').trim();
  const images = Array.isArray(body.images) ? body.images : [];

  if (!orderId || !comment) {
    return NextResponse.json({ error: 'Order and review comment are required.' }, { status: 400 });
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, user.id) as
    | Record<string, unknown>
    | undefined;
  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }
  if (order.status !== 'Order Completed' && order.status !== 'Items Returned') {
    return NextResponse.json(
      { error: 'Verified reviews can only be submitted after your rental order is completed.' },
      { status: 400 }
    );
  }

  const existing = db.prepare('SELECT id FROM reviews WHERE order_id = ? AND user_id = ?').get(orderId, user.id);
  if (existing) {
    return NextResponse.json({ error: 'You have already reviewed this order.' }, { status: 409 });
  }

  const firstItem = db.prepare('SELECT product_id FROM order_items WHERE order_id = ? LIMIT 1').get(orderId) as
    | { product_id: string }
    | undefined;
  const overall = Math.round(((shopRating + productRating + deliveryRating) / 3) * 10) / 10;
  const revId = generateId('rev');

  db.prepare(
    `INSERT INTO reviews (id, order_id, user_id, shop_id, product_id, shop_rating, product_rating, delivery_rating, overall_rating, comment, images, verified_rental)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  ).run(
    revId,
    orderId,
    user.id,
    String(order.shop_id),
    firstItem?.product_id || null,
    shopRating,
    productRating,
    deliveryRating,
    overall,
    comment,
    JSON.stringify(images)
  );

  // Recalculate shop rating
  const agg = db
    .prepare('SELECT AVG(overall_rating) AS avg_r, COUNT(*) AS cnt FROM reviews WHERE shop_id = ?')
    .get(String(order.shop_id)) as { avg_r: number; cnt: number };
  if (agg && agg.cnt > 0) {
    db.prepare('UPDATE shops SET rating = ?, review_count = review_count + 1 WHERE id = ?').run(
      Math.round(agg.avg_r * 10) / 10,
      String(order.shop_id)
    );
  }

  await flushFirestoreOutbox();

  return NextResponse.json({ ok: true, id: revId }, { status: 201 });
}
