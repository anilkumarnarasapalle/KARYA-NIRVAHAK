import dns from 'dns';
import { firebaseConfig } from '@/lib/firebase';

try {
  dns.setDefaultResultOrder?.('ipv4first');
} catch {
  // Ignore in non-Node runtimes
}

function getProjectId() {
  return process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || firebaseConfig.projectId || 'karya-nirvahak';
}

function getApiKey() {
  return process.env.NEXT_PUBLIC_FIREBASE_API_KEY || firebaseConfig.apiKey || '';
}

function docsBaseUrl(): string {
  return `https://firestore.googleapis.com/v1/projects/${getProjectId()}/databases/(default)/documents`;
}

function docNamePrefix(): string {
  return `projects/${getProjectId()}/databases/(default)/documents`;
}

type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

export function toFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { nullValue: null };
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function fromFirestoreValue(val: Record<string, unknown> | undefined): unknown {
  if (!val) return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: Array<Record<string, unknown>> })?.values || [];
    return arr.map((item) => fromFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export function toFirestoreFields(data: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

export function fromFirestoreFields(fields?: Record<string, Record<string, unknown>>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

let firestoreCooldownUntil = 0;

function isCoolingDown(): boolean {
  return Date.now() < firestoreCooldownUntil;
}

function markRateLimitedIf429(status: number) {
  if (status === 429) {
    firestoreCooldownUntil = Date.now() + 5 * 60_000;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 10000
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, cache: 'no-store' });
  } finally {
    clearTimeout(timer);
  }
}

function keyParam(): string {
  const k = getApiKey();
  return k ? `?key=${encodeURIComponent(k)}` : '';
}

export async function getDocRest(
  collectionName: string,
  docId: string,
  timeoutMs = 9000
): Promise<{ exists: boolean; data: Record<string, unknown> | null }> {
  if (isCoolingDown()) {
    throw new Error('Firestore cooldown active (429)');
  }
  const url = `${docsBaseUrl()}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}${keyParam()}`;
  const res = await fetchWithTimeout(url, { method: 'GET' }, timeoutMs);
  if (res.status === 404) return { exists: false, data: null };
  markRateLimitedIf429(res.status);
  if (!res.ok) {
    throw new Error(`Firestore GET ${collectionName}/${docId} failed (${res.status})`);
  }
  const json = (await res.json()) as { fields?: Record<string, Record<string, unknown>> };
  return { exists: true, data: fromFirestoreFields(json.fields) };
}

export async function setDocRest(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>,
  timeoutMs = 9000
): Promise<boolean> {
  if (isCoolingDown()) return false;
  const url = `${docsBaseUrl()}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}${keyParam()}`;
  const res = await fetchWithTimeout(
    url,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: toFirestoreFields(data) }),
    },
    timeoutMs
  );
  markRateLimitedIf429(res.status);
  return res.ok;
}

export async function deleteDocRest(
  collectionName: string,
  docId: string,
  timeoutMs = 9000
): Promise<boolean> {
  if (isCoolingDown()) return false;
  const url = `${docsBaseUrl()}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}${keyParam()}`;
  const res = await fetchWithTimeout(url, { method: 'DELETE' }, timeoutMs);
  markRateLimitedIf429(res.status);
  return res.ok || res.status === 404;
}

export async function listCollectionRest(
  collectionName: string,
  pageSize = 300,
  timeoutMs = 10000
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  if (isCoolingDown()) return [];
  const sep = getApiKey() ? '&' : '?';
  const url = `${docsBaseUrl()}/${encodeURIComponent(collectionName)}${keyParam()}${sep}pageSize=${pageSize}`;
  const res = await fetchWithTimeout(url, { method: 'GET' }, timeoutMs);
  if (res.status === 404) return [];
  markRateLimitedIf429(res.status);
  if (!res.ok) {
    throw new Error(`Firestore LIST ${collectionName} failed (${res.status})`);
  }
  const json = (await res.json()) as {
    documents?: Array<{ name: string; fields?: Record<string, Record<string, unknown>> }>;
  };
  return (json.documents || []).map((d) => ({
    id: d.name.split('/').pop() || '',
    data: fromFirestoreFields(d.fields),
  }));
}

export async function queryEqualsRest(
  collectionName: string,
  fieldPath: string,
  value: string,
  limitCount = 5,
  timeoutMs = 8000
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  if (isCoolingDown()) return [];
  const url = `${docsBaseUrl()}:runQuery${keyParam()}`;
  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: collectionName }],
          where: {
            fieldFilter: {
              field: { fieldPath },
              op: 'EQUAL',
              value: { stringValue: value },
            },
          },
          limit: limitCount,
        },
      }),
    },
    timeoutMs
  );
  markRateLimitedIf429(res.status);
  if (!res.ok) return [];
  const rows = (await res.json()) as Array<{
    document?: { name: string; fields?: Record<string, Record<string, unknown>> };
  }>;
  return rows
    .filter((r) => Boolean(r.document))
    .map((r) => ({
      id: r.document!.name.split('/').pop() || '',
      data: fromFirestoreFields(r.document!.fields),
    }));
}

export interface BatchWriteOp {
  op: 'upsert' | 'delete';
  collection: string;
  id: string;
  data?: Record<string, unknown>;
}

export async function commitBatchRest(
  ops: BatchWriteOp[],
  timeoutMs = 10000
): Promise<boolean> {
  if (ops.length === 0 || isCoolingDown()) return true;
  const url = `${docsBaseUrl()}:commit${keyParam()}`;
  const prefix = docNamePrefix();

  for (let i = 0; i < ops.length; i += 400) {
    const chunk = ops.slice(i, i + 400);
    const writes = chunk.map((item) => {
      const fullPath = `${prefix}/${item.collection}/${item.id}`;
      if (item.op === 'delete') {
        return { delete: fullPath };
      }
      return {
        update: {
          name: fullPath,
          fields: toFirestoreFields(item.data || {}),
        },
      };
    });

    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ writes }),
      },
      timeoutMs
    );
    markRateLimitedIf429(res.status);
    if (!res.ok) {
      throw new Error(`Firestore commit batch failed (${res.status})`);
    }
  }
  return true;
}

/**
 * Links or creates an email/password account inside Firebase Auth via REST with strict timeout (never hangs serverless).
 */
export async function syncFirebaseAuthRest(
  email: string,
  password: string,
  displayName?: string
): Promise<string | null> {
  const apiKey = getApiKey();
  if (!apiKey || !email || !email.includes('@') || password.length < 6) return null;

  try {
    const signInRes = await fetchWithTimeout(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      },
      2500
    );
    if (signInRes.ok) {
      const d = (await signInRes.json()) as { localId?: string };
      return d.localId || null;
    }

    const errJson = (await signInRes.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    const msg = errJson.error?.message || '';
    if (
      msg === 'EMAIL_NOT_FOUND' ||
      msg === 'INVALID_LOGIN_CREDENTIALS' ||
      msg === 'INVALID_PASSWORD'
    ) {
      const signUpRes = await fetchWithTimeout(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, displayName, returnSecureToken: true }),
        },
        2500
      );
      if (signUpRes.ok) {
        const d = (await signUpRes.json()) as { localId?: string };
        return d.localId || null;
      }
    }
  } catch {
    // Non-fatal timeout/offline fallback
  }
  return null;
}
