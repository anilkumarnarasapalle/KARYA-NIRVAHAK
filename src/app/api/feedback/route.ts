import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { flushFirestoreOutbox, syncRowToFirestoreNow } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { hasAdminPermission } from '@/services/adminPermissions';
import { checkRateLimit, getCurrentUser, isAdminUser, logAudit } from '@/services/auth';
import { dispatchUserNotification } from '@/services/notifications';
import { generateId } from '@/utils/format';

function mapFeedbackRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    userId: r.user_id ? String(r.user_id) : null,
    userName: String(r.user_name || 'Guest User'),
    userContact: String(r.user_contact || ''),
    category: String(r.category || 'general'),
    rating: Number(r.rating || 5),
    subject: String(r.subject || ''),
    message: String(r.message || ''),
    pageUrl: String(r.page_url || '/'),
    status: (String(r.status || 'new') as 'new' | 'reviewed' | 'resolved'),
    adminReply: r.admin_reply ? String(r.admin_reply) : null,
    createdAt: String(r.created_at || ''),
  };
}

export async function GET(req: NextRequest) {
  ensureSeeded();
  const { searchParams } = new URL(req.url);
  const scope = searchParams.get('scope') || 'public';
  const db = getDb();

  if (scope === 'admin') {
    const user = await getCurrentUser();
    if (!isAdminUser(user)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }
    const rows = db
      .prepare(
        `SELECT * FROM feedbacks
         ORDER BY CASE WHEN status = 'new' THEN 0 ELSE 1 END, created_at DESC LIMIT 200`
      )
      .all() as Array<Record<string, unknown>>;
    return NextResponse.json({ feedbacks: rows.map(mapFeedbackRow) });
  }

  const user = await getCurrentUser();
  const publicRows = db
    .prepare(
      `SELECT id, user_id, user_name, '' AS user_contact, category, rating, subject, message, page_url, status, admin_reply, created_at
       FROM feedbacks
       ORDER BY created_at DESC LIMIT 40`
    )
    .all() as Array<Record<string, unknown>>;

  const stats = db
    .prepare('SELECT COUNT(*) AS totalCount, COALESCE(AVG(rating), 0) AS avgRating FROM feedbacks')
    .get() as { totalCount: number; avgRating: number };

  return NextResponse.json({
    feedbacks: publicRows.map(mapFeedbackRow),
    myFeedbacks: user
      ? publicRows.filter((r) => r.user_id === user.id).map(mapFeedbackRow)
      : [],
    stats: {
      totalCount: Number(stats?.totalCount || 0),
      avgRating: Math.round(Number(stats?.avgRating || 0) * 10) / 10,
    },
  });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (!checkRateLimit(`feedback:${ip}`, 20, 10 * 60_000)) {
    return NextResponse.json({ error: 'Too many feedback submissions. Please wait a bit.' }, { status: 429 });
  }

  try {
    const user = await getCurrentUser();
    const body = await req.json();

    const category = String(body.category || 'general').trim().slice(0, 40);
    const rating = Math.min(5, Math.max(1, Number(body.rating || 5)));
    const subject = String(body.subject || '').trim().slice(0, 140);
    const message = String(body.message || '').trim().slice(0, 2000);
    const pageUrl = String(body.pageUrl || '/').trim().slice(0, 200);
    const userName = String(user?.name || body.name || 'Marketplace Visitor').trim().slice(0, 80);
    const userContact = String(
      (user ? `${user.phone}${user.email && !user.email.endsWith('@phone.karyanirvahak.in') ? ` / ${user.email}` : ''}` : body.contact) || ''
    )
      .trim()
      .slice(0, 120);

    if (!message || message.length < 3) {
      return NextResponse.json({ error: 'Please share a brief feedback message.' }, { status: 400 });
    }

    const id = generateId('fbk');
    const db = getDb();
    db.prepare(
      `INSERT INTO feedbacks (id, user_id, user_name, user_contact, category, rating, subject, message, page_url, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')`
    ).run(id, user?.id || null, userName, userContact, category, rating, subject, message, pageUrl);

    logAudit(
      user?.id || null,
      user?.role || 'guest',
      'FEEDBACK_SUBMITTED',
      'feedback',
      id,
      `[${category}] ${rating}★ — ${subject || message.slice(0, 60)}`
    );

    if (user) {
      await dispatchUserNotification({
        userId: user.id,
        title: 'Thank You for Your Feedback!',
        message: `We received your ${rating}★ ${category} feedback. Our team reviews every suggestion carefully.`,
        type: 'system',
        link: '/feedback',
      });
    }

    await flushFirestoreOutbox();

    const saved = db.prepare('SELECT * FROM feedbacks WHERE id = ?').get(id) as Record<string, unknown>;
    return NextResponse.json({ ok: true, feedback: mapFeedbackRow(saved) }, { status: 201 });
  } catch (err) {
    console.error('Feedback error:', err);
    return NextResponse.json({ error: 'Could not save feedback.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!isAdminUser(user) || !user || !hasAdminPermission(user, 'manage_feedbacks')) {
    return NextResponse.json({ error: 'Admin feedback permission required' }, { status: 403 });
  }

  const body = await req.json();
  const feedbackId = String(body.feedbackId || '');
  const status = ['new', 'reviewed', 'resolved'].includes(String(body.status))
    ? String(body.status)
    : 'reviewed';
  const adminReply = String(body.adminReply || '').trim().slice(0, 1000);

  const db = getDb();
  const existing = db.prepare('SELECT * FROM feedbacks WHERE id = ?').get(feedbackId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    return NextResponse.json({ error: 'Feedback not found' }, { status: 404 });
  }

  db.prepare('UPDATE feedbacks SET status = ?, admin_reply = ? WHERE id = ?').run(
    status,
    adminReply || null,
    feedbackId
  );

  if (existing.user_id) {
    await dispatchUserNotification({
      userId: String(existing.user_id),
      title: 'Update on Your Feedback',
      message: adminReply
        ? `Admin replied: "${adminReply}"`
        : `Your feedback status was updated to "${status}".`,
      type: 'system',
      link: '/feedback',
    });
  }

  logAudit(user.id, 'admin', 'ADMIN_FEEDBACK_UPDATE', 'feedback', feedbackId, `status=${status}`);
  const updated = db.prepare('SELECT * FROM feedbacks WHERE id = ?').get(feedbackId) as Record<string, unknown>;
  await syncRowToFirestoreNow('feedbacks', feedbackId, updated);
  await flushFirestoreOutbox();

  return NextResponse.json({ ok: true, feedback: mapFeedbackRow(updated) });
}
