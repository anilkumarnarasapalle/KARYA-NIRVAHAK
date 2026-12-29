import { NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { syncLatestFromFirestoreIfNeeded } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { loadPlatformSettings } from '@/services/platformSettings';

export const dynamic = 'force-dynamic';

export async function GET() {
  ensureSeeded();
  await syncLatestFromFirestoreIfNeeded(5000);
  const db = getDb();
  const platformSettings = loadPlatformSettings(db);
  return NextResponse.json(
    { platformSettings },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
