import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { getDb } from '@/database/db';
import { syncUserFromFirestoreById } from '@/database/firebaseSync';
import { isAnyAdminUser, isMainAdminUser, MAIN_ADMIN_EMAIL } from '@/services/adminPermissions';
import { AdminPermission, LanguageCode, ThemeMode, User, UserRole } from '@/types';
import { generateId, safeJsonParse } from '@/utils/format';

export const SECRET_STRING =
  process.env.EVENTKART_JWT_SECRET || 'eventkart-dev-secret-key-change-in-production-2026';
export const JWT_SECRET = new TextEncoder().encode(SECRET_STRING);
export const SESSION_COOKIE_NAME = 'ek_session';
export const ACCOUNT_VAULT_COOKIE = 'kn_acct_vault';
export const ADMIN_EMAIL = MAIN_ADMIN_EMAIL;

export function isAdminUser(user: User | null | undefined): boolean {
  return isAnyAdminUser(user);
}

export { isMainAdminUser };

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

export async function signSessionToken(payload: {
  userId: string;
  role: UserRole;
  userSnapshot?: User;
}): Promise<string> {
  return new SignJWT(payload as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(JWT_SECRET);
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: string; role: UserRole; userSnapshot?: User } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (typeof payload.userId === 'string' && typeof payload.role === 'string') {
      return {
        userId: payload.userId,
        role: payload.role as UserRole,
        userSnapshot: (payload.userSnapshot as User | undefined) || undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export interface VaultAccountEntry {
  user: User;
  passwordHash: string;
}

export async function appendAccountVaultCookie(
  entry: VaultAccountEntry
): Promise<string> {
  let existing: VaultAccountEntry[] = [];
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(ACCOUNT_VAULT_COOKIE)?.value;
    if (raw) {
      const { payload } = await jwtVerify(raw, JWT_SECRET);
      if (Array.isArray(payload.accounts)) {
        existing = payload.accounts as VaultAccountEntry[];
      }
    }
  } catch {
    // ignore
  }
  const filtered = existing.filter(
    (a) => a.user?.id !== entry.user.id && a.user?.phone !== entry.user.phone
  );
  const next = [entry, ...filtered].slice(0, 4);
  return new SignJWT({ accounts: next })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(JWT_SECRET);
}

export async function findAccountInVault(
  identifier: string,
  normalizedPhone?: string
): Promise<VaultAccountEntry | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(ACCOUNT_VAULT_COOKIE)?.value;
    if (!raw) return null;
    const { payload } = await jwtVerify(raw, JWT_SECRET);
    if (!Array.isArray(payload.accounts)) return null;
    const clean = identifier.trim().toLowerCase();
    for (const acc of payload.accounts as VaultAccountEntry[]) {
      if (!acc?.user) continue;
      if (
        acc.user.email.toLowerCase() === clean ||
        acc.user.phone === clean ||
        (normalizedPhone && acc.user.phone === normalizedPhone)
      ) {
        return acc;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export function hydrateUserIntoSqlite(user: User, passwordHash = ''): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT OR IGNORE INTO users (
        id, name, email, phone, password_hash, role, address, city, area, pincode, lat, lng,
        status, language, theme, email_notifications, sms_notifications, phone_verified, email_verified, firebase_uid, avatar_url, is_sub_admin, admin_title, admin_permissions, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      user.id,
      user.name,
      user.email,
      user.phone,
      passwordHash || '$2b$10$serverless.session.hydrated.user.placeholder.hash00000',
      user.role,
      user.address || '',
      user.city || 'Tirupati',
      user.area || '',
      user.pincode || '517501',
      user.lat || 13.6288,
      user.lng || 79.4192,
      user.status || 'active',
      user.language || 'en',
      user.theme || 'light',
      user.emailNotifications === false ? 0 : 1,
      user.smsNotifications === false ? 0 : 1,
      user.phoneVerified ? 1 : 0,
      user.emailVerified ? 1 : 0,
      user.firebaseUid || null,
      user.avatarUrl || null,
      user.isSubAdmin ? 1 : 0,
      user.adminTitle || '',
      JSON.stringify(user.adminPermissions || []),
      user.createdAt || new Date().toISOString()
    );
  } catch {
    // Non-fatal
  }
}

export function mapUserRow(row: Record<string, unknown>): User {
  const email = String(row.email);
  const isMain = row.role === 'admin' && email.toLowerCase() === MAIN_ADMIN_EMAIL;
  const isSub = !isMain && row.role === 'admin' && Boolean(row.is_sub_admin);
  const rawPerms = row.admin_permissions;
  const parsedPerms: AdminPermission[] = Array.isArray(rawPerms)
    ? (rawPerms as AdminPermission[])
    : safeJsonParse<AdminPermission[]>(String(rawPerms || '[]'), []);

  return {
    id: String(row.id),
    name: String(row.name),
    email,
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
    isMainAdmin: isMain,
    isSubAdmin: isSub,
    adminTitle: row.admin_title ? String(row.admin_title) : null,
    adminPermissions: parsedPerms,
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
        `SELECT id, name, email, phone, role, address, city, area, pincode, lat, lng, status, language, theme, email_notifications, sms_notifications, phone_verified, email_verified, firebase_uid, avatar_url, is_sub_admin, admin_title, admin_permissions, created_at
         FROM users WHERE id = ?`
      )
      .get(decoded.userId) as Record<string, unknown> | undefined;

    if (!row) {
      const hydrated = await syncUserFromFirestoreById(decoded.userId);
      if (hydrated) {
        row = db
          .prepare(
            `SELECT id, name, email, phone, role, address, city, area, pincode, lat, lng, status, language, theme, email_notifications, sms_notifications, phone_verified, email_verified, firebase_uid, avatar_url, is_sub_admin, admin_title, admin_permissions, created_at
             FROM users WHERE id = ?`
          )
          .get(decoded.userId) as Record<string, unknown> | undefined;
      }
    }

    if (!row && decoded.userSnapshot && decoded.userSnapshot.id === decoded.userId) {
      const vaultAcc = await findAccountInVault(decoded.userSnapshot.email, decoded.userSnapshot.phone);
      hydrateUserIntoSqlite(decoded.userSnapshot, vaultAcc?.passwordHash || '');
      if (decoded.userSnapshot.status === 'suspended') return null;
      return decoded.userSnapshot;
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
