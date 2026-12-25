import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { ensureSeeded } from '@/database/seed';

export async function GET(req: NextRequest) {
  ensureSeeded();
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get('code') || '').trim().toUpperCase();
  const subtotal = parseFloat(searchParams.get('subtotal') || '0');
  const db = getDb();

  if (!code) {
    const coupons = db.prepare('SELECT * FROM coupons WHERE active = 1').all();
    return NextResponse.json({ coupons });
  }

  const coupon = db
    .prepare('SELECT * FROM coupons WHERE code = ? AND active = 1')
    .get(code) as
    | { id: string; code: string; title: string; discount_percent: number; max_discount: number; min_order: number }
    | undefined;

  if (!coupon) {
    return NextResponse.json({ error: 'Invalid or expired coupon code.' }, { status: 404 });
  }
  if (subtotal < coupon.min_order) {
    return NextResponse.json(
      { error: `Minimum rental subtotal of ₹${coupon.min_order.toLocaleString('en-IN')} required for ${coupon.code}.` },
      { status: 400 }
    );
  }

  const discount = Math.min(
    coupon.max_discount,
    Math.round((subtotal * coupon.discount_percent) / 100)
  );
  return NextResponse.json({ coupon, discount });
}
