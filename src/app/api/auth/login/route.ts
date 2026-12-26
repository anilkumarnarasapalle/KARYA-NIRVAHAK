import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import {
  flushFirestoreOutbox,
  syncRowToFirestoreNow,
  syncUserFromFirestoreByIdentifier,
} from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { syncFirebaseAuthRest } from '@/lib/firestoreRest';
import {
  ACCOUNT_VAULT_COOKIE,
  appendAccountVaultCookie,
  checkRateLimit,
  findAccountInVault,
  hydrateUserIntoSqlite,
  logAudit,
  mapUserRow,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from '@/services/auth';
import { normalizeOtpPhone } from '@/services/otp';

export async function POST(req: NextRequest) {
  ensureSeeded();
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (!checkRateLimit(`login:${ip}`, 40, 60_000)) {
    return NextResponse.json({ error: 'Too many login attempts. Please wait a minute.' }, { status: 429 });
  }

  try {
    const body = await req.json();
    const identifier = String(body.identifier || body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!identifier || !password) {
      return NextResponse.json({ error: 'Email/phone and password are required.' }, { status: 400 });
    }

    const db = getDb();
    const normalizedPhone = !identifier.includes('@') ? normalizeOtpPhone(identifier) : '';
    let row = db
      .prepare('SELECT * FROM users WHERE lower(email) = ? OR phone = ? OR phone = ? LIMIT 1')
      .get(identifier, identifier, normalizedPhone || identifier) as Record<string, unknown> | undefined;

    if (!row) {
      const foundRemote = await syncUserFromFirestoreByIdentifier(identifier, normalizedPhone);
      if (foundRemote) {
        row = db
          .prepare('SELECT * FROM users WHERE lower(email) = ? OR phone = ? OR phone = ? LIMIT 1')
          .get(identifier, identifier, normalizedPhone || identifier) as Record<string, unknown> | undefined;
      }
    }

    if (!row) {
      const vaultAcc = await findAccountInVault(identifier, normalizedPhone);
      if (vaultAcc) {
        hydrateUserIntoSqlite(vaultAcc.user, vaultAcc.passwordHash);
        row = db
          .prepare('SELECT * FROM users WHERE lower(email) = ? OR phone = ? OR phone = ? LIMIT 1')
          .get(identifier, identifier, normalizedPhone || identifier) as Record<string, unknown> | undefined;
      }
    }

    if (!row) {
      return NextResponse.json({ error: 'Account not found or invalid credentials.' }, { status: 401 });
    }

    if (row.status === 'suspended') {
      return NextResponse.json(
        { error: 'Your account has been suspended by platform moderation. Contact support.' },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(password, String(row.password_hash));
    if (!valid) {
      return NextResponse.json({ error: 'Incorrect password. Please check and try again.' }, { status: 401 });
    }

    let user = mapUserRow(row);
    if (!user.firebaseUid) {
      const uid = await syncFirebaseAuthRest(user.email, password, user.name);
      if (uid) {
        db.prepare('UPDATE users SET firebase_uid = ? WHERE id = ?').run(uid, user.id);
        const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>;
        user = mapUserRow(updatedRow);
        void syncRowToFirestoreNow('users', user.id, updatedRow);
      }
    }

    const token = await signSessionToken({ userId: user.id, role: user.role, userSnapshot: user });
    const vaultToken = await appendAccountVaultCookie({
      user,
      passwordHash: String(row.password_hash),
    });
    logAudit(user.id, user.role, 'USER_LOGIN', 'user', user.id, 'Signed in via password');
    void flushFirestoreOutbox();

    const res = NextResponse.json({ user });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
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
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Authentication failed. Please try again.' }, { status: 500 });
  }
}
