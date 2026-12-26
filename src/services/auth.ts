import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { getDb } from '@/database/db';
import { syncUserFromFirestoreById } from '@/database/firebaseSync';
import { LanguageCode, ThemeMode, User, UserRole } from '@/types';
import { generateId } from '@/utils/format';

export const SECRET_STRING =
  process.env.EVENTKART_JWT_SECRET || 'eventkart-dev-secret-key-change-in-production-2026';
export const JWT_SECRET = new TextEncoder().encode(SECRET_STRING);
export const SESSION_COOKIE_NAME = 'ek_session';
export const ADMIN_EMAIL = 'anilkumarnarasapalle@gmail.com';

export function isAdminUser(user: User | null | undefined): boolean {
  return Boolean(user && user.role === 'admin' && user.email.toLowerCase() === ADMIN_EMAIL);
}

// Simple in-memory sliding window rate limiter
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxRequests = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  const existing = rateLimitMap.get(key);
  if (!existing || existing.resetAt < now) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(payload: { userId: string; role: UserRole }): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(JWT_SECRET);
}

export async function verifySessionToken(token: string): Promise<{ userId: string; role: UserRole } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (typeof payload.userId === 'string' && typeof payload.role === 'string') {
      return { userId: payload.userId, role: payload.role as UserRole };
    }
    return null;
  } catch {
    return null;
  }
}

export function mapUserRow(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone),
    role: row.role as UserRole,
    address: String(row.address || ''),
    city: String(row.city || 'Tirupati'),
    area: String(row.area || ''),
    pincode: String(row.pincode || '517501'),
    lat: Number(row.lat || 13.6288),
    lng: Number(row.lng || 79.4192),
    status: (row.status as User['status']) || 'active',
    language: (row.language as LanguageCode) || 'en',
    theme: (row.theme as ThemeMode) || 'light',
    emailNotifications: row.email_notifications === undefined ? true : Boolean(row.email_notifications),
    smsNotifications: row.sms_notifications === undefined ? true : Boolean(row.sms_notifications),
    phoneVerified: Boolean(row.phone_verified),
    emailVerified: Boolean(row.email_verified),
    firebaseUid: row.firebase_uid ? String(row.firebase_uid) : null,
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    createdAt: String(row.created_at),
  };
}

export async function getCurrentUser(): Promise<User | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const decoded = await verifySessionToken(token);
    if (!decoded) return null;

    const db = getDb();
    let row = db
      .prepare(
        `SELECT id, name, email, phone, role, address, city, area, pincode, lat, lng, status, language, theme, email_notifications, sms_notifications, phone_verified, email_verified, firebase_uid, avatar_url, created_at
         FROM users WHERE id = ?`
      )
      .get(decoded.userId) as Record<string, unknown> | undefined;

    if (!row) {
      const hydrated = await syncUserFromFirestoreById(decoded.userId);
      if (hydrated) {
        row = db
          .prepare(
            `SELECT id, name, email, phone, role, address, city, area, pincode, lat, lng, status, language, theme, email_notifications, sms_notifications, phone_verified, email_verified, firebase_uid, avatar_url, created_at
             FROM users WHERE id = ?`
          )
          .get(decoded.userId) as Record<string, unknown> | undefined;
      }
    }

    if (!row) return null;
    const user = mapUserRow(row);
    if (user.status === 'suspended') return null;
    return user;
  } catch {
    return null;
  }
}

export function logAudit(
  actorId: string | null,
  actorRole: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  details: string
) {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, details)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(generateId('aud'), actorId, actorRole, action, entityType, entityId, details);
  } catch {
    // Non-fatal
  }
}
