import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { flushFirestoreOutbox, syncUserFromFirestoreByIdentifier } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { checkRateLimit } from '@/services/auth';
import {
  isValidOtpEmail,
  isValidOtpPhone,
  issueOtpChallenge,
  normalizeOtpEmail,
  normalizeOtpPhone,
} from '@/services/otp';

export async function POST(req: NextRequest) {
  ensureSeeded();
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (!checkRateLimit(`send-otp:${ip}`, 15, 10 * 60_000)) {
    return NextResponse.json(
      { error: 'Too many OTP requests. Please wait a few minutes.' },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const rawPhone = String(body.phone || '');
    const rawEmail = String(body.email || '');
    const name = String(body.name || '').trim();
    const channelFilter = body.channel === 'phone' || body.channel === 'email' ? body.channel : 'both';

    const phone = normalizeOtpPhone(rawPhone);
    const email = normalizeOtpEmail(rawEmail);

    if (channelFilter !== 'email') {
      if (!isValidOtpPhone(phone)) {
        return NextResponse.json(
          { error: 'Please enter a valid 10-digit mobile number.' },
          { status: 400 }
        );
      }
    }

    if (email && !isValidOtpEmail(email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address or leave email blank.' },
        { status: 400 }
      );
    }

    if (channelFilter === 'email' && !email) {
      return NextResponse.json(
        { error: 'Please enter an email address to send an Email OTP.' },
        { status: 400 }
      );
    }

    const db = getDb();
    if (channelFilter !== 'email') {
      let existingPhone = db
        .prepare('SELECT id FROM users WHERE phone = ? OR phone = ? LIMIT 1')
        .get(phone, `+91${phone}`);
      if (!existingPhone) {
        const remote = await syncUserFromFirestoreByIdentifier(phone, phone);
        if (remote) {
          existingPhone = db
            .prepare('SELECT id FROM users WHERE phone = ? OR phone = ? LIMIT 1')
            .get(phone, `+91${phone}`);
        }
      }
      if (existingPhone) {
        return NextResponse.json(
          { error: 'Account already exists with this mobile number. Please sign in.' },
          { status: 409 }
        );
      }
    }

    if (email) {
      let existingEmail = db
        .prepare('SELECT id FROM users WHERE lower(email) = ? LIMIT 1')
        .get(email);
      if (!existingEmail) {
        const remote = await syncUserFromFirestoreByIdentifier(email);
        if (remote) {
          existingEmail = db
            .prepare('SELECT id FROM users WHERE lower(email) = ? LIMIT 1')
            .get(email);
        }
      }
      if (existingEmail) {
        return NextResponse.json(
          { error: 'Account already exists with this email address. Please sign in.' },
          { status: 409 }
        );
      }
    }

    const phoneResult =
      channelFilter !== 'email'
        ? await issueOtpChallenge({ channel: 'phone', target: phone, name })
        : null;

    const emailResult =
      email && channelFilter !== 'phone'
        ? await issueOtpChallenge({ channel: 'email', target: email, name })
        : null;

    await flushFirestoreOutbox();

    const deliveryFailures: string[] = [];
    if (phoneResult && phoneResult.deliveryStatus !== 'sent') {
      deliveryFailures.push(
        `SMS OTP (${phoneResult.provider}): ${phoneResult.error || 'SMS gateway not configured or rejected'}`
      );
    }
    if (emailResult && emailResult.deliveryStatus !== 'sent') {
      deliveryFailures.push(
        `Email OTP (${emailResult.provider}): ${emailResult.error || 'Email SMTP gateway not configured or rejected'}`
      );
    }

    if (deliveryFailures.length > 0) {
      return NextResponse.json(
        {
          error: `Unable to send real verification OTP. ${deliveryFailures.join(' | ')}`,
          failures: deliveryFailures,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      expiresInSeconds: 600,
      phone: phoneResult
        ? {
            target: phone,
            challengeId: phoneResult.challengeId,
            deliveryStatus: phoneResult.deliveryStatus,
            provider: phoneResult.provider,
          }
        : null,
      email: emailResult
        ? {
            target: email,
            challengeId: emailResult.challengeId,
            deliveryStatus: emailResult.deliveryStatus,
            provider: emailResult.provider,
          }
        : null,
    });
  } catch (err) {
    console.error('Send OTP error:', err);
    return NextResponse.json({ error: 'Failed to send verification OTP.' }, { status: 500 });
  }
}
