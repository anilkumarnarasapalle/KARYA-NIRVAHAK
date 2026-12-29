import { getDb } from './db';
import { isDemoDocId } from './seed';
import { firebaseConfig } from '@/lib/firebase';
import {
  BatchWriteOp,
  commitBatchRest,
  deleteDocRest,
  getDocRest,
  listCollectionRest,
  queryEqualsRest,
  setDocRest,
} from '@/lib/firestoreRest';

export const SYNC_TABLES = [
  'users',
  'categories',
  'banners',
  'coupons',
  'shops',
  'products',
  'orders',
  'order_items',
  'payments',
  'security_deposits',
  'cart_items',
  'reviews',
  'notifications',
  'notification_deliveries',
  'messages',
  'complaints',
  'wishlist',
  'inventory_logs',
  'audit_logs',
  'otp_verifications',
  'feedbacks',
  'platform_settings',
] as const;

export type SyncTableName = (typeof SYNC_TABLES)[number];

const JSON_COLUMNS: Partial<Record<SyncTableName, string[]>> = {
  users: ['admin_permissions'],
  shops: ['gallery_images', 'service_types'],
  products: [
    'images',
    'hall_amenities',
    'catering_menu_items',
    'catering_tiers',
    'studio_coverage_types',
    'studio_deliverables',
    'studio_addons',
  ],
  cart_items: ['specs'],
  orders: ['return_images', 'timeline'],
  order_items: ['specs'],
  reviews: ['images'],
  complaints: ['evidence_images'],
};

let flushTimer: ReturnType<typeof setTimeout> | null = null;

function serializeRowForFirestore(
  table: SyncTableName,
  row: Record<string, unknown>
): Record<string, unknown> {
  const jsonCols = new Set(JSON_COLUMNS[table] || []);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v === undefined) {
      out[k] = null;
    } else if (jsonCols.has(k) && typeof v === 'string') {
      try {
        out[k] = JSON.parse(v);
      } catch {
        out[k] = v;
      }
    } else {
      out[k] = v;
    }
  }
  out._syncedAt = new Date().toISOString();
  return out;
}

function deserializeDocForSqlite(
  table: SyncTableName,
  data: Record<string, unknown>,
  validCols: Set<string>
): Record<string, unknown> {
  const jsonCols = new Set(JSON_COLUMNS[table] || []);
  const out: Record<string, unknown> = {};
  for (const col of validCols) {
    if (!(col in data)) continue;
    const val = data[col];
    if (val === undefined) {
      out[col] = null;
    } else if (jsonCols.has(col) && typeof val === 'object' && val !== null) {
      out[col] = JSON.stringify(val);
    } else if (typeof val === 'boolean') {
      out[col] = val ? 1 : 0;
    } else {
      out[col] = val;
    }
  }
  return out;
}

function isSyncTable(name: string): name is SyncTableName {
  return (SYNC_TABLES as readonly string[]).includes(name);
}

/**
 * Upserts a single SQLite record from Firestore data without triggering outbox re-queues.
 */
function upsertSqliteQuiet(table: SyncTableName, docData: Record<string, unknown>) {
  const db = getDb();
  const colInfos = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  const validCols = new Set(colInfos.map((c) => c.name));
  const clean = deserializeDocForSqlite(table, docData, validCols);
  const cols = Object.keys(clean);
  if (cols.length === 0) return;

  db.pragma('foreign_keys = OFF');
  try {
    const tx = db.transaction(() => {
      db.prepare(
        "INSERT OR REPLACE INTO _sync_control (key, value) VALUES ('suppress_outbox', '1')"
      ).run();
      if (table === 'users' && typeof clean.email === 'string' && clean.email && clean.id) {
        const conflict = db
          .prepare('SELECT id FROM users WHERE lower(email) = lower(?) AND id != ?')
          .get(clean.email, String(clean.id)) as { id: string } | undefined;
        if (conflict) {
          db.prepare('DELETE FROM users WHERE id = ?').run(conflict.id);
        }
      }
      const placeholders = cols.map(() => '?').join(', ');
      db.prepare(`INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`).run(
        ...cols.map((c) => clean[c])
      );
      db.prepare(
        "INSERT OR REPLACE INTO _sync_control (key, value) VALUES ('suppress_outbox', '0')"
      ).run();
    });
    tx();
  } finally {
    db.pragma('foreign_keys = ON');
  }
}

/**
 * Immediately persists a single row to Cloud Firestore via fast REST API (non-fatal on offline).
 */
export async function syncRowToFirestoreNow(
  table: SyncTableName,
  rowId: string,
  row: Record<string, unknown>
): Promise<boolean> {
  try {
    const ok = await setDocRest(table, rowId, serializeRowForFirestore(table, row), 4500);
    if (ok) {
      try {
        const db = getDb();
        db.prepare('DELETE FROM _firestore_outbox WHERE table_name = ? AND row_id = ?').run(
          table,
          rowId
        );
      } catch {
        // non-fatal
      }
      global.__firestoreLastSyncAt = new Date().toISOString();
      global.__firestoreLastPullMs = Date.now();
    }
    return ok;
  } catch {
    return false;
  }
}

export async function syncSingleDocFromFirestore(
  table: SyncTableName,
  docId: string,
  timeoutMs = 3500
): Promise<boolean> {
  try {
    const db = getDb();
    const pendingForDoc = (
      db
        .prepare('SELECT COUNT(*) AS c FROM _firestore_outbox WHERE table_name = ? AND row_id = ?')
        .get(table, docId) as { c: number }
    ).c;
    if (pendingForDoc > 0) return false;

    const { exists, data } = await getDocRest(table, docId, timeoutMs);
    if (!exists || !data) return false;
    upsertSqliteQuiet(table, { id: docId, ...data });
    return true;
  } catch {
    return false;
  }
}

export async function deleteDocFromFirestoreNow(
  table: SyncTableName,
  rowId: string
): Promise<boolean> {
  try {
    const ok = await deleteDocRest(table, rowId, 3200);
    if (ok) {
      global.__firestoreLastSyncAt = new Date().toISOString();
      global.__firestoreLastPullMs = Date.now();
    }
    return ok;
  } catch {
    return false;
  }
}

/**
 * Hydrates a specific user from Cloud Firestore into local SQLite on cold serverless instances.
 */
export async function syncUserFromFirestoreById(userId: string): Promise<boolean> {
  return syncSingleDocFromFirestore('users', userId, 3500);
}

/**
 * Finds a user in Cloud Firestore by email or phone and caches them in local SQLite.
 */
export async function syncUserFromFirestoreByIdentifier(
  identifier: string,
  normalizedPhone?: string
): Promise<boolean> {
  try {
    const db = getDb();
    const pendingUsers = (
      db.prepare("SELECT COUNT(*) AS c FROM _firestore_outbox WHERE table_name = 'users'").get() as {
        c: number;
      }
    ).c;
    if (pendingUsers > 0) return false;

    const clean = identifier.trim().toLowerCase();
    if (clean.includes('@')) {
      const matches = await queryEqualsRest('users', 'email', clean, 2, 8000);
      if (matches.length > 0) {
        upsertSqliteQuiet('users', { id: matches[0].id, ...matches[0].data });
        return true;
      }
      return false;
    }

    const candidates = Array.from(
      new Set([normalizedPhone || clean, clean, clean.replace(/\D/g, '')].filter(Boolean))
    );
    for (const phoneVal of candidates) {
      const matches = await queryEqualsRest('users', 'phone', phoneVal, 2, 8000);
      if (matches.length > 0) {
        upsertSqliteQuiet('users', { id: matches[0].id, ...matches[0].data });
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Schedules a debounced non-blocking flush of SQLite `_firestore_outbox` changes to Cloud Firestore.
 */
export function scheduleFirestoreFlush() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushFirestoreOutbox();
  }, 50);
}

global.__firestoreScheduleFlush = scheduleFirestoreFlush;

/**
 * Flushes pending `_firestore_outbox` mutations to Cloud Firestore via bounded REST batch commits.
 */
export async function flushFirestoreOutbox(): Promise<{ flushed: number }> {
  if (global.__firestoreFlushPromise) {
    await Promise.race([
      global.__firestoreFlushPromise,
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ]);
    return { flushed: 0 };
  }

  let totalFlushed = 0;
  const run = async () => {
    const db = getDb();
    for (let pass = 0; pass < 3; pass++) {
      const pending = db
        .prepare(
          'SELECT seq, table_name, row_id, op FROM _firestore_outbox ORDER BY seq ASC LIMIT 300'
        )
        .all() as Array<{ seq: number; table_name: string; row_id: string; op: 'upsert' | 'delete' }>;

      if (pending.length === 0) break;

      const maxSeq = pending[pending.length - 1].seq;
      const latestMap = new Map<string, { table: SyncTableName; id: string; op: 'upsert' | 'delete' }>();

      for (const entry of pending) {
        if (!isSyncTable(entry.table_name)) continue;
        latestMap.set(`${entry.table_name}::${entry.row_id}`, {
          table: entry.table_name,
          id: entry.row_id,
          op: entry.op,
        });
      }

      const ops: BatchWriteOp[] = [];
      for (const item of latestMap.values()) {
        if (item.op === 'delete') {
          ops.push({ op: 'delete', collection: item.table, id: item.id });
        } else {
          const row = db
            .prepare(`SELECT * FROM ${item.table} WHERE id = ?`)
            .get(item.id) as Record<string, unknown> | undefined;
          if (row) {
            ops.push({
              op: 'upsert',
              collection: item.table,
              id: item.id,
              data: serializeRowForFirestore(item.table, row),
            });
          } else {
            ops.push({ op: 'delete', collection: item.table, id: item.id });
          }
        }
      }

      if (ops.length > 0) {
        await commitBatchRest(ops, 10000);
      }

      db.prepare('DELETE FROM _firestore_outbox WHERE seq <= ?').run(maxSeq);
      global.__firestoreLastSyncAt = new Date().toISOString();
      totalFlushed += latestMap.size;
    }
  };

  global.__firestoreFlushPromise = run().catch((err) => {
    console.warn('[FirebaseSync] Outbox flush skipped/offline:', err instanceof Error ? err.message : err);
  });

  try {
    await Promise.race([
      global.__firestoreFlushPromise,
      new Promise<void>((resolve) => setTimeout(resolve, 12000)),
    ]);
  } finally {
    global.__firestoreFlushPromise = undefined;
  }

  return { flushed: totalFlushed };
}

/**
 * Pushes every table from SQLite to Cloud Firestore in REST batched writes.
 */
export async function pushAllTablesToFirestore(): Promise<Record<string, number>> {
  const db = getDb();
  const counts: Record<string, number> = {};

  for (const table of SYNC_TABLES) {
    const rows = db.prepare(`SELECT * FROM ${table}`).all() as Array<Record<string, unknown>>;
    const activeIds = new Set(rows.map((r) => String(r.id)));
    counts[table] = rows.length;

    const existingDocs = await listCollectionRest(table, 300, 4500);
    const ops: BatchWriteOp[] = [];
    for (const d of existingDocs) {
      if (!activeIds.has(d.id)) {
        ops.push({ op: 'delete', collection: table, id: d.id });
      }
    }
    for (const row of rows) {
      ops.push({
        op: 'upsert',
        collection: table,
        id: String(row.id),
        data: serializeRowForFirestore(table, row),
      });
    }
    if (ops.length > 0) {
      await commitBatchRest(ops, 4500);
    }
  }

  const now = new Date().toISOString();
  await setDocRest(
    '_metadata',
    'bootstrap',
    {
      initialized: true,
      appName: 'Karya Nirvahak',
      projectId: firebaseConfig.projectId,
      collections: [...SYNC_TABLES],
      rowCounts: counts,
      updatedAt: now,
    },
    3500
  );

  db.prepare('DELETE FROM _firestore_outbox').run();
  global.__firestoreLastSyncAt = now;
  global.__firestoreBootstrapped = true;

  return counts;
}

function applyFirestoreCollectionToSqlite(
  db: ReturnType<typeof getDb>,
  table: SyncTableName,
  docs: Array<{ id: string; data: Record<string, unknown> }>,
  mirrorDeletes: boolean
) {
  const colInfos = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  const validCols = new Set(colInfos.map((c) => c.name));
  const remoteIds = new Set<string>();

  for (const d of docs) {
    if (isDemoDocId(table, d.id)) continue;
    remoteIds.add(d.id);
    const clean = deserializeDocForSqlite(table, { id: d.id, ...d.data }, validCols);
    const cols = Object.keys(clean);
    if (cols.length === 0) continue;

    // Remap legacy local user rows sharing the same unique email before replacing
    if (table === 'users' && typeof clean.email === 'string' && clean.email) {
      const conflict = db
        .prepare('SELECT id FROM users WHERE lower(email) = lower(?) AND id != ?')
        .get(clean.email, d.id) as { id: string } | undefined;
      if (conflict) {
        db.prepare('DELETE FROM users WHERE id = ?').run(conflict.id);
      }
    }

    const placeholders = cols.map(() => '?').join(', ');
    const sql = `INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`;
    db.prepare(sql).run(...cols.map((c) => clean[c]));
  }

  if (mirrorDeletes) {
    const localIds = db.prepare(`SELECT id FROM ${table}`).all() as Array<{ id: string }>;
    const delStmt = db.prepare(`DELETE FROM ${table} WHERE id = ?`);
    for (const row of localIds) {
      if (!remoteIds.has(row.id)) {
        delStmt.run(row.id);
      }
    }
  }
}

/**
 * Syncs a single collection 1:1 from Cloud Firestore into SQLite (when outbox for that table is empty).
 */
export async function syncCollectionFromFirestore(
  table: SyncTableName,
  mirrorDeletes = true
): Promise<boolean> {
  try {
    const db = getDb();
    const pending = (
      db.prepare('SELECT COUNT(*) AS c FROM _firestore_outbox WHERE table_name = ?').get(table) as {
        c: number;
      }
    ).c;
    if (pending > 0) {
      await flushFirestoreOutbox();
      const stillPending = (
        db.prepare('SELECT COUNT(*) AS c FROM _firestore_outbox WHERE table_name = ?').get(table) as {
          c: number;
        }
      ).c;
      if (stillPending > 0) return false;
    }

    const docs = await listCollectionRest(table, 300, 10000);
    db.pragma('foreign_keys = OFF');
    try {
      const tx = db.transaction(() => {
        db.prepare(
          "INSERT OR REPLACE INTO _sync_control (key, value) VALUES ('suppress_outbox', '1')"
        ).run();
        applyFirestoreCollectionToSqlite(db, table, docs, mirrorDeletes);
        db.prepare(
          "INSERT OR REPLACE INTO _sync_control (key, value) VALUES ('suppress_outbox', '0')"
        ).run();
      });
      tx();
    } finally {
      db.pragma('foreign_keys = ON');
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Hydrates SQLite tables from Cloud Firestore without re-queuing outbox triggers.
 */
export async function hydrateFromFirestore(mirrorDeletes = true): Promise<Record<string, number>> {
  const db = getDb();
  const snapshots: Array<{
    table: SyncTableName;
    ok: boolean;
    docs: Array<{ id: string; data: Record<string, unknown> }>;
  }> = [];

  for (let i = 0; i < SYNC_TABLES.length; i += 5) {
    const batch = SYNC_TABLES.slice(i, i + 5);
    const batchRes = await Promise.all(
      batch.map(async (table) => {
        try {
          const docs = await listCollectionRest(table, 300, 10000);
          return { table, ok: true, docs };
        } catch {
          return { table, ok: false, docs: [] };
        }
      })
    );
    snapshots.push(...batchRes);
  }

  const counts: Record<string, number> = {};

  db.pragma('foreign_keys = OFF');
  try {
    const tx = db.transaction(() => {
      db.prepare(
        "INSERT OR REPLACE INTO _sync_control (key, value) VALUES ('suppress_outbox', '1')"
      ).run();

      for (const { table, ok, docs } of snapshots) {
        if (!ok) continue;
        counts[table] = docs.length;
        applyFirestoreCollectionToSqlite(db, table, docs, mirrorDeletes);
      }

      db.prepare('DELETE FROM _firestore_outbox').run();
      db.prepare(
        "INSERT OR REPLACE INTO _sync_control (key, value) VALUES ('suppress_outbox', '0')"
      ).run();
    });
    tx();
  } finally {
    db.pragma('foreign_keys = ON');
  }

  global.__firestoreLastSyncAt = new Date().toISOString();
  global.__firestoreLastPullMs = Date.now();
  global.__firestoreBootstrapped = true;
  return counts;
}

/**
 * Pulls fresh state from Firestore on multi-instance serverless deployments if outbox is empty
 * and the local cache window has elapsed.
 */
export async function syncLatestFromFirestoreIfNeeded(maxAgeMs = 5000): Promise<void> {
  try {
    const db = getDb();
    const pending = (
      db.prepare('SELECT COUNT(*) AS c FROM _firestore_outbox').get() as { c: number }
    ).c;
    if (pending > 0) {
      await flushFirestoreOutbox();
      const stillPending = (
        db.prepare('SELECT COUNT(*) AS c FROM _firestore_outbox').get() as { c: number }
      ).c;
      if (stillPending > 0) return;
    }
    const lastPull = global.__firestoreLastPullMs || 0;
    if (maxAgeMs > 0 && Date.now() - lastPull < maxAgeMs) return;
    await hydrateFromFirestore(true);
  } catch {
    // Offline/non-fatal: keep serving SQLite state
  }
}

/**
 * Pushes a single SQLite table to Cloud Firestore.
 */
export async function pushSingleTableToFirestore(table: SyncTableName): Promise<number> {
  const db = getDb();
  const rows = db.prepare(`SELECT * FROM ${table}`).all() as Array<Record<string, unknown>>;
  const ops: BatchWriteOp[] = rows.map((row) => ({
    op: 'upsert',
    collection: table,
    id: String(row.id),
    data: serializeRowForFirestore(table, row),
  }));
  if (ops.length > 0) {
    await commitBatchRest(ops, 4500);
  }
  await setDocRest(
    '_metadata',
    'bootstrap',
    {
      initialized: true,
      appName: 'Karya Nirvahak',
      projectId: firebaseConfig.projectId,
      updatedAt: new Date().toISOString(),
    },
    3000
  );
  global.__firestoreLastSyncAt = new Date().toISOString();
  return rows.length;
}

/**
 * Ensures Cloud Firestore is bootstrapped on startup using bounded REST calls (never hangs serverless).
 */
export async function ensureFirestoreBootstrapped(
  preferPullIfSeededFromScratch = false
): Promise<void> {
  global.__firestoreScheduleFlush = scheduleFirestoreFlush;
  if (global.__firestoreBootstrapped) return;
  if (global.__firestoreBootstrapPromise) {
    return global.__firestoreBootstrapPromise;
  }

  global.__firestoreBootstrapPromise = (async () => {
    try {
      const metaSnap = await getDocRest('_metadata', 'bootstrap', 8000);
      if (!metaSnap.exists) {
        await pushAllTablesToFirestore();
      } else {
        for (const coreTable of ['categories'] as const) {
          const docs = await listCollectionRest(coreTable, 1, 7000);
          if (docs.length === 0) {
            await pushSingleTableToFirestore(coreTable);
          }
        }
        if (preferPullIfSeededFromScratch) {
          await hydrateFromFirestore();
        } else {
          await flushFirestoreOutbox();
          global.__firestoreBootstrapped = true;
        }
      }
    } catch (err) {
      console.warn('[FirebaseSync] Bootstrap sync warning:', err instanceof Error ? err.message : err);
    }
  })();

  try {
    await Promise.race([
      global.__firestoreBootstrapPromise,
      new Promise<void>((resolve) => setTimeout(resolve, 9000)),
    ]);
  } finally {
    if (!global.__firestoreBootstrapped) {
      global.__firestoreBootstrapPromise = undefined;
    }
  }
}

/**
 * Returns live Firebase Firestore connectivity and sync queue metrics.
 */
export async function getFirestoreStatus() {
  global.__firestoreScheduleFlush = scheduleFirestoreFlush;
  const db = getDb();
  const pendingOutboxCount = (
    db.prepare('SELECT COUNT(*) AS c FROM _firestore_outbox').get() as { c: number }
  ).c;

  const sqliteCounts: Record<string, number> = {};
  for (const table of SYNC_TABLES) {
    sqliteCounts[table] = (
      db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }
    ).c;
  }

  let firestoreConnected = false;
  let bootstrapMeta: Record<string, unknown> | null = null;
  let errorMessage: string | null = null;

  try {
    const metaSnap = await getDocRest('_metadata', 'bootstrap', 3000);
    firestoreConnected = true;
    bootstrapMeta = metaSnap.exists ? metaSnap.data : null;
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : 'Unable to reach Firestore';
  }

  return {
    connected: firestoreConnected,
    projectId: firebaseConfig.projectId,
    authDomain: firebaseConfig.authDomain,
    bootstrapped: Boolean(global.__firestoreBootstrapped || bootstrapMeta?.initialized),
    pendingOutboxCount,
    lastSyncAt: global.__firestoreLastSyncAt || (bootstrapMeta?.updatedAt as string | undefined) || null,
    sqliteCounts,
    bootstrapMeta,
    error: errorMessage,
  };
}
