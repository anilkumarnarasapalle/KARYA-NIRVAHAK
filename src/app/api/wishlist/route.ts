import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { ensureSeeded } from '@/database/seed';
import { getCurrentUser } from '@/services/auth';
import { mapProductRow } from '@/services/mappers';
import { generateId } from '@/utils/format';

export async function GET() {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ products: [], productIds: [] });

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT p.*, s.name AS shop_name, s.rating AS shop_rating, s.city AS shop_city, s.area AS shop_area,
              s.verified AS shop_verified, c.name AS category_name, c.icon AS category_icon
       FROM wishlist w
       JOIN products p ON p.id = w.product_id
       JOIN shops s ON s.id = p.shop_id
       JOIN categories c ON c.id = p.category_id
       WHERE w.user_id = ?
       ORDER BY w.created_at DESC`
    )
    .all(user.id) as Array<Record<string, unknown>>;

  const products = rows.map(mapProductRow);
  return NextResponse.json({ products, productIds: products.map((p) => p.id) });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Please sign in to save favorites.' }, { status: 401 });

  const body = await req.json();
  const productId = String(body.productId || '');
  if (!productId) return NextResponse.json({ error: 'Product ID required' }, { status: 400 });

  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?')
    .get(user.id, productId) as { id: string } | undefined;

  if (existing) {
    db.prepare('DELETE FROM wishlist WHERE id = ?').run(existing.id);
    return NextResponse.json({ saved: false });
  }

  db.prepare('INSERT INTO wishlist (id, user_id, product_id) VALUES (?, ?, ?)').run(
    generateId('wsh'),
    user.id,
    productId
  );
  return NextResponse.json({ saved: true });
}
