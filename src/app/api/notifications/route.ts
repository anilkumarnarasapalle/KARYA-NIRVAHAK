import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { flushFirestoreOutbox } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { getCurrentUser } from '@/services/auth';
import { dispatchUserNotification } from '@/services/notifications';

export async function GET() {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ notifications: [], deliveries: [], unreadCount: 0 });

  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(user.id) as Array<Record<string, unknown>>;

  const notifications = rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    title: String(r.title),
    message: String(r.message),
    type: String(r.type),
    link: r.link ? String(r.link) : null,
    read: Boolean(r.read),
    createdAt: String(r.created_at),
  }));

  const deliveryRows = db
    .prepare(
      'SELECT * FROM notification_deliveries WHERE user_id = ? ORDER BY created_at DESC LIMIT 25'
    )
    .all(user.id) as Array<Record<string, unknown>>;

  const deliveries = deliveryRows.map((d) => ({
    id: String(d.id),
    channel: String(d.channel),
    recipient: String(d.recipient),
    subject: d.subject ? String(d.subject) : null,
    body: String(d.body),
    provider: String(d.provider),
    status: String(d.status),
    providerMessageId: d.provider_message_id ? String(d.provider_message_id) : null,
    errorMessage: d.error_message ? String(d.error_message) : null,
    createdAt: String(d.created_at),
  }));

  const unreadCount = notifications.filter((n) => !n.read).length;
  const emailConfigured = Boolean(
    (process.env.SMTP_USER || process.env.GMAIL_USER) &&
      (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD)
  );
  const smsConfigured = Boolean(process.env.FAST2SMS_API_KEY);
  return NextResponse.json({
    notifications,
    deliveries,
    unreadCount,
    gatewayStatus: {
      emailConfigured,
      emailProvider: emailConfigured ? 'gmail-smtp' : 'preview',
      smsConfigured,
      smsProvider: smsConfigured ? 'fast2sms' : 'preview',
    },
  });
}

export async function PATCH(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const db = getDb();
  if (body.id) {
    db.prepare('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?').run(
      String(body.id),
      user.id
    );
  } else {
    db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(user.id);
  }
  await flushFirestoreOutbox();
  return NextResponse.json({ ok: true });
}

export async function POST() {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const dispatched = await dispatchUserNotification({
    userId: user.id,
    title: 'Test Email & SMS Alert',
    message: `Notifications are active for ${user.name} (${user.email} / ${user.phone}).`,
    type: 'system',
    link: '/settings',
  });
  await flushFirestoreOutbox();

  return NextResponse.json({
    ok: true,
    ...dispatched,
  });
}
