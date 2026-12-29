import { NextRequest, NextResponse } from 'next/server';
import { ensureSeeded } from '@/database/seed';
import {
  ensureFirestoreBootstrapped,
  flushFirestoreOutbox,
  getFirestoreStatus,
  hydrateFromFirestore,
  pushAllTablesToFirestore,
} from '@/database/firebaseSync';
import { hasAdminPermission } from '@/services/adminPermissions';
import { getCurrentUser, isAdminUser } from '@/services/auth';

export async function GET() {
  ensureSeeded();
  await ensureFirestoreBootstrapped(false);
  await flushFirestoreOutbox();
  const status = await getFirestoreStatus();
  return NextResponse.json(status);
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!isAdminUser(user) || !hasAdminPermission(user, 'manage_audit')) {
    return NextResponse.json({ error: 'Admin audit/database permission required' }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'flush');

    if (action === 'push_all') {
      const counts = await pushAllTablesToFirestore();
      const status = await getFirestoreStatus();
      return NextResponse.json({ message: 'All collections pushed to Cloud Firestore', counts, status });
    }

    if (action === 'pull_all') {
      const counts = await hydrateFromFirestore();
      const status = await getFirestoreStatus();
      return NextResponse.json({ message: 'Local database hydrated from Cloud Firestore', counts, status });
    }

    const res = await flushFirestoreOutbox();
    const status = await getFirestoreStatus();
    return NextResponse.json({ message: 'Pending Firestore outbox flushed', ...res, status });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Firebase sync failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
