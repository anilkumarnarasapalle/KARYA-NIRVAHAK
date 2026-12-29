import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import {
  flushFirestoreOutbox,
  syncRowToFirestoreNow,
  syncUserFromFirestoreById,
} from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import {
  ACCOUNT_VAULT_COOKIE,
  appendAccountVaultCookie,
  getCurrentUser,
  hashPassword,
  isMainAdminUser,
  logAudit,
  mapUserRow,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from '@/services/auth';
import { isValidOtpEmail, isValidOtpPhone, normalizeOtpEmail, normalizeOtpPhone } from '@/services/otp';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  ensureSeeded();
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const decoded = await verifySessionToken(token);
    if (decoded?.userId) {
      const db = getDb();
      const pending = (
        db.prepare('SELECT COUNT(*) AS c FROM _firestore_outbox').get() as { c: number }
      ).c;
      if (pending === 0) {
        await syncUserFromFirestoreById(decoded.userId);
      }
    }
  }
  const user = await getCurrentUser();
  return NextResponse.json({ user }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PATCH(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const db = getDb();
  const currentRow = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as
    | Record<string, unknown>
    | undefined;
  if (!currentRow) {
    return NextResponse.json({ error: 'User record not found' }, { status: 404 });
  }

  const nextName = String(body.name ?? user.name).trim();
  if (nextName.length < 2) {
    return NextResponse.json({ error: 'Full name must be at least 2 characters.' }, { status: 400 });
  }

  // Phone number change support with validation & uniqueness check
  let nextPhone = user.phone;
  if (body.phone !== undefined) {
    const cleanPhone = normalizeOtpPhone(String(body.phone || ''));
    if (!isValidOtpPhone(cleanPhone)) {
      return NextResponse.json({ error: 'Please enter a valid 10-digit mobile number.' }, { status: 400 });
    }
    const conflictPhone = db
      .prepare('SELECT id FROM users WHERE (phone = ? OR phone = ?) AND id != ? LIMIT 1')
      .get(cleanPhone, `+91${cleanPhone}`, user.id);
    if (conflictPhone) {
      return NextResponse.json(
        { error: 'This mobile number is already registered with another account.' },
        { status: 409 }
      );
    }
    nextPhone = cleanPhone;
  }

  // Email change support with validation & uniqueness check
  let nextEmail = user.email;
  let nextEmailVerified = user.emailVerified ? 1 : 0;
  if (body.email !== undefined) {
    const cleanEmail = normalizeOtpEmail(String(body.email || ''));
    if (cleanEmail) {
      if (!isValidOtpEmail(cleanEmail)) {
        return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
      }
      if (isMainAdminUser(user) && cleanEmail !== user.email.toLowerCase()) {
        return NextResponse.json(
          { error: 'Primary Main Admin login email cannot be changed directly so admin access stays protected.' },
          { status: 400 }
        );
      }
      const conflictEmail = db
        .prepare('SELECT id FROM users WHERE lower(email) = ? AND id != ? LIMIT 1')
        .get(cleanEmail, user.id);
      if (conflictEmail) {
        return NextResponse.json(
          { error: 'This email address is already registered with another account.' },
          { status: 409 }
        );
      }
      nextEmail = cleanEmail;
      nextEmailVerified = 1;
    } else if (!isMainAdminUser(user)) {
      // Allow clearing optional email back to phone placeholder
      nextEmail = `${nextPhone}@phone.karyanirvahak.in`;
      nextEmailVerified = 0;
    }
  }

  // Password change support (optional)
  let nextPasswordHash = String(currentRow.password_hash);
  if (body.newPassword) {
    const newPass = String(body.newPassword);
    const currPass = String(body.currentPassword || '');
    if (newPass.length < 6) {
      return NextResponse.json({ error: 'New password must be at least 6 characters.' }, { status: 400 });
    }
    if (!currPass) {
      return NextResponse.json({ error: 'Please enter your current password to set a new password.' }, { status: 400 });
    }
    const validOld = await verifyPassword(currPass, nextPasswordHash);
    if (!validOld) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
    }
    nextPasswordHash = await hashPassword(newPass);
  }

  const validLangs = new Set(['en', 'hi', 'te', 'ta', 'kn', 'es']);
  const nextLang =
    body.language && validLangs.has(String(body.language))
      ? String(body.language)
      : user.language || 'en';
  const nextTheme =
    body.theme === 'dark' || body.theme === 'light'
      ? String(body.theme)
      : user.theme || 'light';
  const nextEmailNotif =
    body.emailNotifications === undefined
      ? user.emailNotifications !== false
        ? 1
        : 0
      : body.emailNotifications
      ? 1
      : 0;
  const nextSmsNotif =
    body.smsNotifications === undefined
      ? user.smsNotifications !== false
        ? 1
        : 0
      : body.smsNotifications
      ? 1
      : 0;

  db.prepare(
    `UPDATE users SET
      name = ?, email = ?, phone = ?, password_hash = ?,
      address = ?, city = ?, area = ?, pincode = ?, lat = ?, lng = ?,
      language = ?, theme = ?, email_notifications = ?, sms_notifications = ?, email_verified = ?
     WHERE id = ?`
  ).run(
    nextName,
    nextEmail,
    nextPhone,
    nextPasswordHash,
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
    nextEmailVerified,
    user.id
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>;
  const mappedUser = mapUserRow(updated);
  await syncRowToFirestoreNow('users', user.id, updated);
  logAudit(user.id, user.role, 'USER_PROFILE_UPDATED', 'user', user.id, 'Updated account/contact details');
  await flushFirestoreOutbox();

  const nextToken = await signSessionToken({
    userId: mappedUser.id,
    role: mappedUser.role,
    userSnapshot: mappedUser,
  });
  const vaultToken = await appendAccountVaultCookie({
    user: mappedUser,
    passwordHash: nextPasswordHash,
  });

  const res = NextResponse.json({ user: mappedUser });
  res.cookies.set(SESSION_COOKIE_NAME, nextToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  res.cookies.set(ACCOUNT_VAULT_COOKIE, vaultToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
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
