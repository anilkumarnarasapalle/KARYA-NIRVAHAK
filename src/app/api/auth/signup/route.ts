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
  hashPassword,
  logAudit,
  mapUserRow,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/services/auth';
import { dispatchUserNotification } from '@/services/notifications';
import {
  isValidOtpEmail,
  isValidOtpPhone,
  normalizeOtpEmail,
  normalizeOtpPhone,
  verifyContactToken,
} from '@/services/otp';
import { resolveLocationQuery } from '@/services/location';
import { generateId } from '@/utils/format';

export async function POST(req: NextRequest) {
  ensureSeeded();
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (!checkRateLimit(`signup:${ip}`, 25, 60_000)) {
    return NextResponse.json({ error: 'Too many signup attempts. Please wait a minute.' }, { status: 429 });
  }

  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    const email = normalizeOtpEmail(String(body.email || ''));
    const phone = normalizeOtpPhone(String(body.phone || ''));
    const phoneVerificationToken = String(body.phoneVerificationToken || '');
    const emailVerificationToken = String(body.emailVerificationToken || '');
    const password = String(body.password || '');
    const role = body.role === 'vendor' ? 'vendor' : 'customer';
    const address = String(body.address || '').trim();
    const city = String(body.city || 'Tirupati').trim();
    const area = String(body.area || 'Korlagunta').trim();
    const pincode = String(body.pincode || '517501').trim();

    if (!name || name.length < 2) {
      return NextResponse.json({ error: 'Please enter your full name.' }, { status: 400 });
    }
    if (!isValidOtpPhone(phone)) {
      return NextResponse.json({ error: 'Please enter a valid 10-digit mobile number.' }, { status: 400 });
    }
    if (email && !isValidOtpEmail(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address or leave email blank.' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });
    }

    const phoneVerified = await verifyContactToken(phoneVerificationToken, 'phone', phone);
    if (!phoneVerified) {
      return NextResponse.json(
        { error: 'Please verify your mobile number using the 6-digit OTP first.' },
        { status: 400 }
      );
    }

    let emailVerified = false;
    if (email) {
      emailVerified = await verifyContactToken(emailVerificationToken, 'email', email);
      if (!emailVerified) {
        return NextResponse.json(
          { error: 'Please verify your email address using the 6-digit OTP sent to your email.' },
          { status: 400 }
        );
      }
    }

    const db = getDb();
    const normalizedEmail = email || `${phone}@phone.karyanirvahak.in`;

    let existingPhone = db
      .prepare('SELECT id FROM users WHERE phone = ? OR phone = ? LIMIT 1')
      .get(phone, `+91${phone}`);
    if (!existingPhone) {
      const remoteByPhone = await syncUserFromFirestoreByIdentifier(phone, phone);
      if (remoteByPhone) {
        existingPhone = db
          .prepare('SELECT id FROM users WHERE phone = ? OR phone = ? LIMIT 1')
          .get(phone, `+91${phone}`);
      }
    }
    if (existingPhone) {
      return NextResponse.json({ error: 'Account already exists with this mobile number. Please sign in.' }, { status: 409 });
    }

    let exists = db.prepare('SELECT id FROM users WHERE lower(email) = ? LIMIT 1').get(normalizedEmail);
    if (!exists) {
      const remoteByEmail = await syncUserFromFirestoreByIdentifier(normalizedEmail);
      if (remoteByEmail) {
        exists = db.prepare('SELECT id FROM users WHERE lower(email) = ? LIMIT 1').get(normalizedEmail);
      }
    }
    if (exists) {
      return NextResponse.json({ error: 'Account already exists with this email address. Please sign in.' }, { status: 409 });
    }

    const resolved = resolveLocationQuery(pincode) || resolveLocationQuery(city);
    const lat = Number(body.lat) || resolved?.lat || 13.6288;
    const lng = Number(body.lng) || resolved?.lng || 79.4192;

    const userId = generateId('usr');
    const passwordHash = await hashPassword(password);
    const firebaseUid = await syncFirebaseAuthRest(normalizedEmail, password, name);

    db.prepare(
      `INSERT INTO users (id, name, email, phone, password_hash, role, address, city, area, pincode, lat, lng, phone_verified, email_verified, firebase_uid, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
    ).run(
      userId,
      name,
      normalizedEmail,
      phone,
      passwordHash,
      role,
      address,
      city,
      area,
      pincode,
      lat,
      lng,
      1,
      emailVerified ? 1 : 0,
      firebaseUid
    );

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    await syncRowToFirestoreNow('users', userId, row);

    await dispatchUserNotification({
      userId,
      title: 'Welcome to Karya Nirvahak!',
      message:
        role === 'vendor'
          ? 'Your Business Owner account is verified and ready. Complete your shop registration from the Vendor Dashboard to start receiving bookings.'
          : 'Your Karya Nirvahak account is verified and ready. Discover nearby rental shops, function halls, catering, and photo studios.',
      type: 'system',
      link: role === 'vendor' ? '/vendor' : '/explore',
    }).catch(() => {});

    logAudit(
      userId,
      role,
      'USER_SIGNUP',
      'user',
      userId,
      `Registered as ${role} (phone verified: ${phone}${email ? `, email verified: ${email}` : ', email optional skipped'})`
    );
    void flushFirestoreOutbox();

    const user = mapUserRow(row);
    const token = await signSessionToken({ userId: user.id, role: user.role, userSnapshot: user });
    const vaultToken = await appendAccountVaultCookie({ user, passwordHash });

    const res = NextResponse.json({ user }, { status: 201 });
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
    console.error('Signup error:', err);
    return NextResponse.json({ error: 'Failed to create account.' }, { status: 500 });
  }
}
