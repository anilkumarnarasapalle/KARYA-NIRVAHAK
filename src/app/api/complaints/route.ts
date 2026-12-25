import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { flushFirestoreOutbox } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { getCurrentUser, isAdminUser, logAudit } from '@/services/auth';
import { generateId, safeJsonParse } from '@/utils/format';

export async function GET() {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ complaints: [] });

  const db = getDb();
  let rows: Array<Record<string, unknown>> = [];
  if (isAdminUser(user)) {
    rows = db
      .prepare(
        `SELECT c.*, u.name AS user_name, s.name AS shop_name, o.order_number
         FROM complaints c
         JOIN users u ON u.id = c.user_id
         LEFT JOIN shops s ON s.id = c.shop_id
         LEFT JOIN orders o ON o.id = c.order_id
         ORDER BY c.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;
  } else {
    rows = db
      .prepare(
        `SELECT c.*, u.name AS user_name, s.name AS shop_name, o.order_number
         FROM complaints c
         JOIN users u ON u.id = c.user_id
         LEFT JOIN shops s ON s.id = c.shop_id
         LEFT JOIN orders o ON o.id = c.order_id
         WHERE c.user_id = ?
         ORDER BY c.created_at DESC`
      )
      .all(user.id) as Array<Record<string, unknown>>;
  }

  const complaints = rows.map((r) => ({
    id: String(r.id),
    orderId: r.order_id ? String(r.order_id) : null,
    userId: String(r.user_id),
    shopId: r.shop_id ? String(r.shop_id) : null,
    type: String(r.type),
    subject: String(r.subject),
    description: String(r.description),
    evidenceImages: safeJsonParse<string[]>(String(r.evidence_images || '[]'), []),
    status: String(r.status),
    resolutionNote: r.resolution_note ? String(r.resolution_note) : null,
    refundAdjustment: Number(r.refund_adjustment || 0),
    userName: String(r.user_name),
    shopName: r.shop_name ? String(r.shop_name) : undefined,
    orderNumber: r.order_number ? String(r.order_number) : undefined,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));

  return NextResponse.json({ complaints });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });

  const body = await req.json();
  const subject = String(body.subject || '').trim();
  const description = String(body.description || '').trim();
  const type = String(body.type || 'other');
  const orderId = body.orderId ? String(body.orderId) : null;
  const shopId = body.shopId ? String(body.shopId) : null;
  const evidenceImages = Array.isArray(body.evidenceImages) ? body.evidenceImages : [];

  if (!subject || !description) {
    return NextResponse.json({ error: 'Subject and description are required.' }, { status: 400 });
  }

  const db = getDb();
  const id = generateId('cmp');
  db.prepare(
    `INSERT INTO complaints (id, order_id, user_id, shop_id, type, subject, description, evidence_images, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open')`
  ).run(id, orderId, user.id, shopId, type, subject, description, JSON.stringify(evidenceImages));

  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all() as Array<{ id: string }>;
  for (const adm of admins) {
    db.prepare(
      `INSERT INTO notifications (id, user_id, title, message, type, link)
       VALUES (?, ?, ?, ?, 'system', '/admin')`
    ).run(generateId('not'), adm.id, 'New Dispute / Complaint Raised', subject);
  }

  logAudit(user.id, user.role, 'COMPLAINT_OPENED', 'complaint', id, subject);
  await flushFirestoreOutbox();
  return NextResponse.json({ id, ok: true }, { status: 201 });
}
