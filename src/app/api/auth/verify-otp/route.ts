import { NextRequest, NextResponse } from 'next/server';
import { flushFirestoreOutbox } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { checkRateLimit } from '@/services/auth';
import {
  normalizeOtpEmail,
  normalizeOtpPhone,
  OtpChannel,
  validateOtpChallenge,
} from '@/services/otp';

export async function POST(req: NextRequest) {
  ensureSeeded();
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (!checkRateLimit(`verify-otp:${ip}`, 30, 10 * 60_000)) {
    return NextResponse.json(
      { error: 'Too many OTP verification attempts. Please wait a minute.' },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const channel: OtpChannel = body.channel === 'email' ? 'email' : 'phone';
    const challengeId = String(body.challengeId || '').trim();
    const otp = String(body.otp || '').trim();
    const target =
      channel === 'email'
        ? normalizeOtpEmail(String(body.target || ''))
        : normalizeOtpPhone(String(body.target || ''));

    if (!challengeId || !target) {
      return NextResponse.json(
        { error: 'Missing OTP challenge or contact target.' },
        { status: 400 }
      );
    }

    const result = await validateOtpChallenge({
      challengeId,
      channel,
      target,
      otp,
    });

    await flushFirestoreOutbox();

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      verified: true,
      channel,
      target,
      verificationToken: result.verificationToken,
    });
  } catch (err) {
    console.error('Verify OTP error:', err);
    return NextResponse.json({ error: 'Failed to verify OTP.' }, { status: 500 });
  }
}
