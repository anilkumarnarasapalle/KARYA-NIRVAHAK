import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { flushFirestoreOutbox, syncRowToFirestoreNow } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import {
  getCurrentUser,
  mapUserRow,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/services/auth';

export async function GET() {
  ensureSeeded();
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function PATCH(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await req.json();
  const db = getDb();
  const validLangs = new Set(['en', 'hi', 'te', 'ta', 'kn', 'es']);
  const nextLang = body.language && validLangs.has(String(body.language)) ? String(body.language) : (user.language || 'en');
  const nextTheme = body.theme === 'dark' || body.theme === 'light' ? String(body.theme) : (user.theme || 'light');
  const nextEmailNotif = body.emailNotifications === undefined ? (user.emailNotifications !== false ? 1 : 0) : (body.emailNotifications ? 1 : 0);
  const nextSmsNotif = body.smsNotifications === undefined ? (user.smsNotifications !== false ? 1 : 0) : (body.smsNotifications ? 1 : 0);
  db.prepare(
    `UPDATE users SET name = ?, phone = ?, address = ?, city = ?, area = ?, pincode = ?, lat = ?, lng = ?, language = ?, theme = ?, email_notifications = ?, sms_notifications = ?
     WHERE id = ?`
  ).run(
    String(body.name || user.name).trim(),
    String(body.phone || user.phone).trim(),
    String(body.address ?? user.address).trim(),
    String(body.city || user.city).trim(),
    String(body.area ?? user.area).trim(),
    String(body.pincode || user.pincode).trim(),
    Number(body.lat) || user.lat,
    Number(body.lng) || user.lng,
    nextLang,
    nextTheme,
    nextEmailNotif,
    nextSmsNotif,
    user.id
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>;
  const mappedUser = mapUserRow(updated);
  await syncRowToFirestoreNow('users', user.id, updated);
  void flushFirestoreOutbox();
  const nextToken = await signSessionToken({
    userId: mappedUser.id,
    role: mappedUser.role,
    userSnapshot: mappedUser,
  });
  const res = NextResponse.json({ user: mappedUser });
  res.cookies.set(SESSION_COOKIE_NAME, nextToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const body = await req.json().catch(() => ({}));
  if (body.action === 'logout') {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }

  return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
}
