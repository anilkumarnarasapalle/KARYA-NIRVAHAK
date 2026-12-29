import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

import os from 'os';

function resolveDataDir(): string {
  const localDir = path.join(process.cwd(), 'data');
  try {
    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true });
    }
    fs.accessSync(localDir, fs.constants.W_OK);
    return localDir;
  } catch {
    const tmpDir = path.join(os.tmpdir(), 'karya-nirvahak-data');
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    return tmpDir;
  }
}

const DB_DIR = resolveDataDir();
const DB_PATH = path.join(DB_DIR, 'eventkart.db');

declare global {
  // eslint-disable-next-line no-var
  var __eventkartDb: Database.Database | undefined;
  // eslint-disable-next-line no-var
  var __eventkartSeeded: boolean | undefined;
  // eslint-disable-next-line no-var
  var __firestoreScheduleFlush: (() => void) | undefined;
  // eslint-disable-next-line no-var
  var __firestoreBootstrapped: boolean | undefined;
  // eslint-disable-next-line no-var
  var __firestoreBootstrapPromise: Promise<void> | undefined;
  // eslint-disable-next-line no-var
  var __firestoreFlushPromise: Promise<void> | undefined;
  // eslint-disable-next-line no-var
  var __firestoreLastSyncAt: string | undefined;
  // eslint-disable-next-line no-var
  var __firestoreLastPullMs: number | undefined;
}

function attachOutboxHooks(db: Database.Database) {
  const origPrepare = db.prepare.bind(db);
  db.prepare = ((source: string) => {
    const stmt = origPrepare(source);
    const skipHook =
      source.includes('_firestore_outbox') || source.includes('_sync_control');
    if (!skipHook) {
      const origRun = stmt.run.bind(stmt);
      stmt.run = ((...args: unknown[]) => {
        const info = origRun(...args);
        if (!db.inTransaction && info.changes > 0) {
          global.__firestoreScheduleFlush?.();
        }
        return info;
      }) as typeof stmt.run;
    }
    return stmt;
  }) as typeof db.prepare;

  const origTx = db.transaction.bind(db);
  db.transaction = ((fn: (...args: unknown[]) => unknown) => {
    const wrappedFn = origTx(fn);
    const outer = (...args: unknown[]) => {
      const res = wrappedFn(...args);
      if (!db.inTransaction) {
        global.__firestoreScheduleFlush?.();
      }
      return res;
    };
    Object.assign(outer, wrappedFn);
    return outer;
  }) as typeof db.transaction;
}

export function getDb(): Database.Database {
  if (!global.__eventkartDb) {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    const db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    attachOutboxHooks(db);
    global.__eventkartDb = db;
  }
  return global.__eventkartDb;
}
