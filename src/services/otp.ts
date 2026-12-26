import crypto from 'crypto';
import { SignJWT, jwtVerify } from 'jose';
import { getDb } from '@/database/db';
import { getDocRest, setDocRest } from '@/lib/firestoreRest';
import { JWT_SECRET, SECRET_STRING } from '@/services/auth';
import { sendEmailNotification, sendSmsNotification } from '@/services/notifications';
import { generateId } from '@/utils/format';

export type OtpChannel = 'phone' | 'email';

export interface OtpChallengeRecord {
  id: string;
  channel: OtpChannel;
  target: string;
  otp_hash: string;
  verified: number;
  attempts: number;
  expires_at: string;
  created_at: string;
}

const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

/**
 * Normalizes a phone string into canonical digits (10-digit Indian mobile when +91/0-prefixed).
 */
export function normalizeOtpPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

/**
 * Validates that a normalized phone number contains 10 to 15 digits.
 */
export function isValidOtpPhone(raw: string): boolean {
  const digits = normalizeOtpPhone(raw);
  return digits.length >= 10 && digits.length <= 15;
}

/**
 * Normalizes an optional email address and checks basic RFC syntax when non-empty.
 */
export function normalizeOtpEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function isValidOtpEmail(raw: string): boolean {
  const clean = normalizeOtpEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

/**
 * Generates a cryptographically secure 6-digit numeric OTP code.
 */
export function generateSixDigitOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Computes a keyed HMAC-SHA256 digest binding an OTP code to its challenge ID.
 */
export function hashOtpCode(baseChallengeId: string, otp: string): string {
  return crypto
    .createHmac('sha256', SECRET_STRING)
    .update(`${baseChallengeId}:${otp.trim()}`)
    .digest('hex');
}

export function verifyOtpHash(baseChallengeId: string, otp: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashOtpCode(baseChallengeId, otp), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function encodeStatelessChallenge(record: OtpChallengeRecord): string {
  const payload = Buffer.from(
    JSON.stringify({
      id: record.id,
      c: record.channel,
      t: record.target,
      h: record.otp_hash,
      e: record.expires_at,
      r: record.created_at,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SECRET_STRING)
    .update(`ch:${payload}`)
    .digest('base64url');
  return `${record.id}.${payload}.${sig}`;
}

function decodeStatelessChallenge(challengeId: string): OtpChallengeRecord | null {
  const parts = String(challengeId || '').split('.');
  if (parts.length !== 3) return null;
  const [, payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SECRET_STRING)
    .update(`ch:${payload}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      id: string;
      c: OtpChannel;
      t: string;
      h: string;
      e: string;
      r: string;
    };
    return {
      id: parsed.id,
      channel: parsed.c === 'email' ? 'email' : 'phone',
      target: parsed.t,
      otp_hash: parsed.h,
      verified: 0,
      attempts: 0,
      expires_at: parsed.e,
      created_at: parsed.r,
    };
  } catch {
    return null;
  }
}

async function persistChallenge(record: OtpChallengeRecord, insertLocal: boolean) {
  const db = getDb();
  if (insertLocal) {
    db.prepare(
      `INSERT OR REPLACE INTO otp_verifications (id, channel, target, otp_hash, verified, attempts, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      record.id,
      record.channel,
      record.target,
      record.otp_hash,
      record.verified,
      record.attempts,
      record.expires_at,
      record.created_at
    );
  } else {
    db.prepare(`UPDATE otp_verifications SET verified = ?, attempts = ? WHERE id = ?`).run(
      record.verified,
      record.attempts,
      record.id
    );
  }

  await setDocRest(
    'otp_verifications',
    record.id,
    { ...record, _syncedAt: new Date().toISOString() },
    2500
  ).catch(() => false);
}

export async function getOtpChallenge(challengeId: string): Promise<OtpChallengeRecord | null> {
  const baseId = String(challengeId || '').split('.')[0];
  const db = getDb();
  const local = db
    .prepare('SELECT * FROM otp_verifications WHERE id = ? LIMIT 1')
    .get(baseId) as OtpChallengeRecord | undefined;
  if (local) return local;

  try {
    const snap = await getDocRest('otp_verifications', baseId, 2500);
    if (snap.exists && snap.data) {
      const data = snap.data;
      const record: OtpChallengeRecord = {
        id: String(data.id || baseId),
        channel: (data.channel === 'email' ? 'email' : 'phone') as OtpChannel,
        target: String(data.target || ''),
        otp_hash: String(data.otp_hash || ''),
        verified: Number(data.verified || 0),
        attempts: Number(data.attempts || 0),
        expires_at: String(data.expires_at || ''),
        created_at: String(data.created_at || new Date().toISOString()),
      };
      db.prepare(
        `INSERT OR REPLACE INTO otp_verifications (id, channel, target, otp_hash, verified, attempts, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        record.id,
        record.channel,
        record.target,
        record.otp_hash,
        record.verified,
        record.attempts,
        record.expires_at,
        record.created_at
      );
      return record;
    }
  } catch {
    // fallback to stateless signed challenge below
  }

  const stateless = decodeStatelessChallenge(challengeId);
  if (stateless) {
    db.prepare(
      `INSERT OR IGNORE INTO otp_verifications (id, channel, target, otp_hash, verified, attempts, expires_at, created_at)
       VALUES (?, ?, ?, ?, 0, 0, ?, ?)`
    ).run(
      stateless.id,
      stateless.channel,
      stateless.target,
      stateless.otp_hash,
      stateless.expires_at,
      stateless.created_at
    );
    return stateless;
  }

  return null;
}

function logOtpDelivery(params: {
  channel: 'email' | 'sms';
  recipient: string;
  subject: string | null;
  maskedBody: string;
  provider: string;
  status: string;
  messageId: string | null;
  error: string | null;
}) {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO notification_deliveries (
        id, user_id, order_id, channel, recipient, subject, body, provider, status, provider_message_id, error_message
      ) VALUES (?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      generateId('dlv'),
      params.channel,
      params.recipient,
      params.subject,
      params.maskedBody,
      params.provider,
      params.status,
      params.messageId,
      params.error
    );
  } catch {
    // Non-fatal
  }
}

/**
 * Generates and dispatches a 6-digit OTP to a mobile number or optional email address.
 */
export async function issueOtpChallenge(params: {
  channel: OtpChannel;
  target: string;
  name?: string;
}): Promise<{
  challengeId: string;
  deliveryStatus: string;
  provider: string;
  previewOtp?: string;
  error?: string | null;
}> {
  const baseId = generateId('otp');
  const otp = generateSixDigitOtp();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60_000).toISOString();

  const record: OtpChallengeRecord = {
    id: baseId,
    channel: params.channel,
    target: params.target,
    otp_hash: hashOtpCode(baseId, otp),
    verified: 0,
    attempts: 0,
    expires_at: expiresAt,
    created_at: now.toISOString(),
  };

  await persistChallenge(record, true);
  const signedChallengeToken = encodeStatelessChallenge(record);

  if (params.channel === 'phone') {
    const smsText = `Karya Nirvahak verification code is ${otp}. Valid for ${OTP_EXPIRY_MINUTES} minutes. Do not share this OTP.`;
    const res = await sendSmsNotification({ to: params.target, message: smsText });
    logOtpDelivery({
      channel: 'sms',
      recipient: params.target,
      subject: null,
      maskedBody: `Karya Nirvahak 6-digit verification OTP sent (expires in ${OTP_EXPIRY_MINUTES} mins).`,
      provider: res.provider,
      status: res.status,
      messageId: res.messageId,
      error: res.error,
    });
    return {
      challengeId: signedChallengeToken,
      deliveryStatus: res.status,
      provider: res.provider,
      previewOtp: res.status === 'sent' ? undefined : otp,
      error: res.error,
    };
  }

  const greetingName = params.name ? ` ${params.name}` : '';
  const subject = 'Your Karya Nirvahak Verification Code';
  const textBody = `Hi${greetingName},\n\nYour 6-digit Karya Nirvahak email verification OTP is: ${otp}\n\nThis code is valid for ${OTP_EXPIRY_MINUTES} minutes. If you did not request this code, please ignore this email.\n\n— Karya Nirvahak`;
  const htmlBody = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px">
      <h2 style="margin:0 0 8px;color:#0f172a">Verify your Email — Karya Nirvahak</h2>
      <p style="color:#475569;font-size:14px">Hi${greetingName}, enter this 6-digit OTP to verify your email address:</p>
      <div style="margin:20px 0;padding:16px;text-align:center;background:#eff6ff;border:1px dashed #3b82f6;border-radius:12px;font-size:28px;font-weight:800;letter-spacing:8px;color:#1d4ed8">
        ${otp}
      </div>
      <p style="color:#64748b;font-size:12px">Valid for ${OTP_EXPIRY_MINUTES} minutes. Do not share this code with anyone.</p>
    </div>
  `;

  const res = await sendEmailNotification({
    to: params.target,
    subject,
    text: textBody,
    html: htmlBody,
  });

  logOtpDelivery({
    channel: 'email',
    recipient: params.target,
    subject,
    maskedBody: `Karya Nirvahak 6-digit email verification OTP sent (expires in ${OTP_EXPIRY_MINUTES} mins).`,
    provider: res.provider,
    status: res.status,
    messageId: res.messageId,
    error: res.error,
  });

  return {
    challengeId: signedChallengeToken,
    deliveryStatus: res.status,
    provider: res.provider,
    previewOtp: res.status === 'sent' ? undefined : otp,
    error: res.error,
  };
}

/**
 * Validates a submitted 6-digit OTP against the persisted/signed challenge and returns a verification JWT.
 */
export async function validateOtpChallenge(params: {
  challengeId: string;
  channel: OtpChannel;
  target: string;
  otp: string;
}): Promise<{ ok: true; verificationToken: string } | { ok: false; error: string; status: number }> {
  const cleanOtp = String(params.otp || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanOtp)) {
    return { ok: false, error: 'Please enter a valid 6-digit OTP.', status: 400 };
  }

  const record = await getOtpChallenge(params.challengeId);
  if (!record || record.channel !== params.channel || record.target !== params.target) {
    return { ok: false, error: 'OTP session not found or mismatched. Please request a new OTP.', status: 404 };
  }

  if (Date.now() > new Date(record.expires_at).getTime()) {
    return { ok: false, error: 'OTP has expired. Please request a new 6-digit code.', status: 410 };
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    return { ok: false, error: 'Too many invalid OTP attempts. Please request a new code.', status: 429 };
  }

  if (!verifyOtpHash(record.id, cleanOtp, record.otp_hash)) {
    record.attempts += 1;
    await persistChallenge(record, false);
    const left = Math.max(0, MAX_OTP_ATTEMPTS - record.attempts);
    return {
      ok: false,
      error: `Invalid 6-digit OTP.${left > 0 ? ` ${left} attempt(s) left.` : ' Please request a new OTP.'}`,
      status: 400,
    };
  }

  record.verified = 1;
  await persistChallenge(record, false);

  const verificationToken = await signVerifiedContactToken({
    channel: record.channel,
    target: record.target,
    challengeId: record.id,
  });

  return { ok: true, verificationToken };
}

export async function signVerifiedContactToken(payload: {
  channel: OtpChannel;
  target: string;
  challengeId: string;
}): Promise<string> {
  return new SignJWT({ ...payload, purpose: 'contact_otp_verified' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30m')
    .sign(JWT_SECRET);
}

export async function verifyContactToken(
  token: string,
  expectedChannel: OtpChannel,
  expectedTarget: string
): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return (
      payload.purpose === 'contact_otp_verified' &&
      payload.channel === expectedChannel &&
      payload.target === expectedTarget
    );
  } catch {
    return false;
  }
}
