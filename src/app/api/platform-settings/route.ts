import { NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { syncSingleDocFromFirestore } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { loadPlatformSettings } from '@/services/platformSettings';

export const dynamic = 'force-dynamic';

export async function GET() {
  ensureSeeded();
  await syncSingleDocFromFirestore('platform_settings', 'main', 3500);
  const db = getDb();
  const platformSettings = loadPlatformSettings(db);
  return NextResponse.json(
    { platformSettings },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
