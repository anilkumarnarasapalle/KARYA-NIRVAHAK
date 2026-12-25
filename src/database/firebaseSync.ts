import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDb } from './db';
import { firebaseConfig, firestoreDb } from '@/lib/firebase';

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
] as const;

export type SyncTableName = (typeof SYNC_TABLES)[number];

const JSON_COLUMNS: Partial<Record<SyncTableName, string[]>> = {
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
 * Schedules a debounced non-blocking flush of SQLite `_firestore_outbox` changes to Cloud Firestore.
 */
export function scheduleFirestoreFlush() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushFirestoreOutbox();
  }, 25);
}

global.__firestoreScheduleFlush = scheduleFirestoreFlush;

/**
 * Flushes all pending `_firestore_outbox` mutations to Cloud Firestore in atomic batches.
 */
export async function flushFirestoreOutbox(): Promise<{ flushed: number }> {
  if (global.__firestoreFlushPromise) {
    await global.__firestoreFlushPromise;
    return { flushed: 0 };
  }

  let totalFlushed = 0;
  const run = async () => {
    const db = getDb();
    while (true) {
      const pending = db
        .prepare(
          'SELECT seq, table_name, row_id, op FROM _firestore_outbox ORDER BY seq ASC LIMIT 400'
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

      const batch = writeBatch(firestoreDb);
      let opsCount = 0;

      for (const item of latestMap.values()) {
        const ref = doc(firestoreDb, item.table, item.id);
        if (item.op === 'delete') {
          batch.delete(ref);
          opsCount++;
        } else {
          const row = db
            .prepare(`SELECT * FROM ${item.table} WHERE id = ?`)
            .get(item.id) as Record<string, unknown> | undefined;
          if (row) {
            batch.set(ref, serializeRowForFirestore(item.table, row));
            opsCount++;
          } else {
            batch.delete(ref);
            opsCount++;
          }
        }
      }

      if (opsCount > 0) {
        await batch.commit();
      }

      db.prepare('DELETE FROM _firestore_outbox WHERE seq <= ?').run(maxSeq);
      global.__firestoreLastSyncAt = new Date().toISOString();
      totalFlushed += latestMap.size;
    }
  };

  global.__firestoreFlushPromise = run().catch((err) => {
    console.error('[FirebaseSync] Outbox flush error:', err);
  });

  try {
    await global.__firestoreFlushPromise;
  } finally {
    global.__firestoreFlushPromise = undefined;
  }

  return { flushed: totalFlushed };
}

/**
 * Pushes every table from SQLite to Cloud Firestore in batched writes and marks metadata initialized.
 */
export async function pushAllTablesToFirestore(): Promise<Record<string, number>> {
  const db = getDb();
  const counts: Record<string, number> = {};

  for (const table of SYNC_TABLES) {
    const rows = db.prepare(`SELECT * FROM ${table}`).all() as Array<Record<string, unknown>>;
    const activeIds = new Set(rows.map((r) => String(r.id)));
    counts[table] = rows.length;

    // Prune stale docs from Cloud Firestore that were removed locally
    const existingSnap = await getDocs(collection(firestoreDb, table));
    const staleRefs = existingSnap.docs.filter((d) => !activeIds.has(d.id)).map((d) => d.ref);
    for (let i = 0; i < staleRefs.length; i += 400) {
      const delBatch = writeBatch(firestoreDb);
      for (const ref of staleRefs.slice(i, i + 400)) {
        delBatch.delete(ref);
      }
      await delBatch.commit();
    }

    for (let i = 0; i < rows.length; i += 400) {
      const chunk = rows.slice(i, i + 400);
      const batch = writeBatch(firestoreDb);
      for (const row of chunk) {
        const id = String(row.id);
        batch.set(doc(firestoreDb, table, id), serializeRowForFirestore(table, row));
      }
      await batch.commit();
    }
  }

  const now = new Date().toISOString();
  const metaBatch = writeBatch(firestoreDb);
  metaBatch.set(doc(firestoreDb, '_metadata', 'bootstrap'), {
    initialized: true,
    appName: 'Karya Nirvahak',
    projectId: firebaseConfig.projectId,
    collections: [...SYNC_TABLES],
    rowCounts: counts,
    updatedAt: now,
  });
  await metaBatch.commit();

  db.prepare('DELETE FROM _firestore_outbox').run();
  global.__firestoreLastSyncAt = now;
  global.__firestoreBootstrapped = true;

  return counts;
}

/**
 * Hydrates SQLite tables from Cloud Firestore without re-queuing outbox triggers.
 */
export async function hydrateFromFirestore(): Promise<Record<string, number>> {
  const db = getDb();
  const snapshots = await Promise.all(
    SYNC_TABLES.map(async (table) => ({
      table,
      snap: await getDocs(collection(firestoreDb, table)),
    }))
  );

  const counts: Record<string, number> = {};

  db.pragma('foreign_keys = OFF');
  try {
    const tx = db.transaction(() => {
      db.prepare(
        "INSERT OR REPLACE INTO _sync_control (key, value) VALUES ('suppress_outbox', '1')"
      ).run();

      for (const { table, snap } of snapshots) {
        counts[table] = snap.size;
        if (snap.empty) continue;

        const colInfos = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
        const validCols = new Set(colInfos.map((c) => c.name));

        for (const d of snap.docs) {
          const clean = deserializeDocForSqlite(table, { id: d.id, ...d.data() }, validCols);
          const cols = Object.keys(clean);
          if (cols.length === 0) continue;
          const placeholders = cols.map(() => '?').join(', ');
          const sql = `INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`;
          db.prepare(sql).run(...cols.map((c) => clean[c]));
        }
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
  global.__firestoreBootstrapped = true;
  return counts;
}

/**
 * Pushes a single SQLite table to Cloud Firestore (used to restore accidentally deleted collections).
 */
export async function pushSingleTableToFirestore(table: SyncTableName): Promise<number> {
  const db = getDb();
  const rows = db.prepare(`SELECT * FROM ${table}`).all() as Array<Record<string, unknown>>;
  for (let i = 0; i < rows.length; i += 400) {
    const chunk = rows.slice(i, i + 400);
    const batch = writeBatch(firestoreDb);
    for (const row of chunk) {
      batch.set(doc(firestoreDb, table, String(row.id)), serializeRowForFirestore(table, row));
    }
    await batch.commit();
  }
  await setDoc(
    doc(firestoreDb, '_metadata', 'bootstrap'),
    {
      updatedAt: new Date().toISOString(),
      rowCounts: { [table]: rows.length },
    },
    { merge: true }
  );
  global.__firestoreLastSyncAt = new Date().toISOString();
  return rows.length;
}

/**
 * Ensures Cloud Firestore is bootstrapped on initial startup and syncs pending mutations.
 * Automatically restores core catalog collections (`shops`, `categories`, `products`) if accidentally deleted.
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
      const metaSnap = await getDoc(doc(firestoreDb, '_metadata', 'bootstrap'));
      if (!metaSnap.exists()) {
        await pushAllTablesToFirestore();
      } else {
        for (const coreTable of ['categories', 'shops', 'products'] as const) {
          const checkSnap = await getDocs(query(collection(firestoreDb, coreTable), limit(1)));
          if (checkSnap.empty) {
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
      console.error('[FirebaseSync] Bootstrap sync warning:', err);
    }
  })();

  try {
    await global.__firestoreBootstrapPromise;
  } finally {
    if (!global.__firestoreBootstrapped) {
      global.__firestoreBootstrapPromise = undefined;
    }
  }
}

/**
 * Returns live Firebase Firestore connectivity, collection document counts, and sync queue metrics.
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
    const metaSnap = await getDoc(doc(firestoreDb, '_metadata', 'bootstrap'));
    firestoreConnected = true;
    bootstrapMeta = metaSnap.exists() ? (metaSnap.data() as Record<string, unknown>) : null;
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
