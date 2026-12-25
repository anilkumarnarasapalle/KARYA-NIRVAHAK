import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { ensureSeeded } from '@/database/seed';
import { getCurrentUser } from '@/services/auth';
import { generateId } from '@/utils/format';

export async function GET(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ threads: [], messages: [] });

  const { searchParams } = new URL(req.url);
  const threadId = searchParams.get('threadId') || '';
  const shopId = searchParams.get('shopId') || '';

  const db = getDb();

  if (threadId) {
    db.prepare('UPDATE messages SET read = 1 WHERE thread_id = ? AND receiver_id = ?').run(
      threadId,
      user.id
    );
    const messages = db
      .prepare('SELECT * FROM messages WHERE thread_id = ? ORDER BY created_at ASC')
      .all(threadId);
    return NextResponse.json({ messages });
  }

  // List threads for user (both as customer or shop owner)
  const myShop = db.prepare('SELECT id, name FROM shops WHERE owner_id = ?').get(user.id) as
    | { id: string; name: string }
    | undefined;

  let rows: Array<Record<string, unknown>> = [];
  if (myShop && searchParams.get('role') === 'vendor') {
    rows = db
      .prepare(
        `SELECT m.*, s.name AS shop_name, s.logo_url AS shop_logo,
                u.name AS peer_name
         FROM messages m
         JOIN shops s ON s.id = m.shop_id
         JOIN users u ON u.id = CASE WHEN m.sender_id = ? THEN m.receiver_id ELSE m.sender_id END
         WHERE m.shop_id = ?
         ORDER BY m.created_at DESC`
      )
      .all(user.id, myShop.id) as Array<Record<string, unknown>>;
  } else {
    rows = db
      .prepare(
        `SELECT m.*, s.name AS shop_name, s.logo_url AS shop_logo
         FROM messages m
         JOIN shops s ON s.id = m.shop_id
         WHERE m.sender_id = ? OR m.receiver_id = ?
         ORDER BY m.created_at DESC`
      )
      .all(user.id, user.id) as Array<Record<string, unknown>>;
  }

  const threadMap = new Map<string, Record<string, unknown>>();
  for (const r of rows) {
    const tid = String(r.thread_id);
    if (!threadMap.has(tid)) {
      threadMap.set(tid, {
        threadId: tid,
        shopId: String(r.shop_id),
        shopName: String(r.shop_name),
        shopLogo: String(r.shop_logo),
        peerName: r.peer_name ? String(r.peer_name) : String(r.shop_name),
        lastMessage: String(r.content),
        lastAt: String(r.created_at),
        unread: r.receiver_id === user.id && r.read === 0 ? 1 : 0,
      });
    } else if (r.receiver_id === user.id && r.read === 0) {
      const existing = threadMap.get(tid)!;
      existing.unread = Number(existing.unread || 0) + 1;
    }
  }

  // If shopId requested specifically and no thread yet, synthesize metadata
  if (shopId) {
    const targetTid = `${user.id}__${shopId}`;
    if (!threadMap.has(targetTid)) {
      const shop = db.prepare('SELECT id, name, logo_url FROM shops WHERE id = ?').get(shopId) as
        | { id: string; name: string; logo_url: string }
        | undefined;
      if (shop) {
        threadMap.set(targetTid, {
          threadId: targetTid,
          shopId: shop.id,
          shopName: shop.name,
          shopLogo: shop.logo_url,
          peerName: shop.name,
          lastMessage: 'Start a conversation with this shop',
          lastAt: new Date().toISOString(),
          unread: 0,
        });
      }
    }
  }

  return NextResponse.json({ threads: Array.from(threadMap.values()) });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Please sign in to chat.' }, { status: 401 });

  const body = await req.json();
  const content = String(body.content || '').trim();
  const shopId = String(body.shopId || '');
  const productRefId = body.productRefId ? String(body.productRefId) : null;

  if (!content || !shopId) {
    return NextResponse.json({ error: 'Shop and message content are required.' }, { status: 400 });
  }

  const db = getDb();
  const shop = db.prepare('SELECT id, owner_id, name FROM shops WHERE id = ?').get(shopId) as
    | { id: string; owner_id: string; name: string }
    | undefined;
  if (!shop) return NextResponse.json({ error: 'Shop not found' }, { status: 404 });

  const isVendor = shop.owner_id === user.id;
  const threadId = String(body.threadId || `${user.id}__${shopId}`);
  let receiverId = shop.owner_id;
  if (isVendor) {
    const parts = threadId.split('__');
    receiverId = parts[0] && parts[0] !== user.id ? parts[0] : String(body.receiverId || '');
    if (!receiverId) return NextResponse.json({ error: 'Recipient required' }, { status: 400 });
  }

  const msgId = generateId('msg');
  const senderName = isVendor ? shop.name : user.name;
  db.prepare(
    `INSERT INTO messages (id, thread_id, sender_id, receiver_id, shop_id, sender_role, sender_name, content, product_ref_id, read)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
  ).run(msgId, threadId, user.id, receiverId, shopId, isVendor ? 'vendor' : user.role, senderName, content, productRefId);

  db.prepare(
    `INSERT INTO notifications (id, user_id, title, message, type, link)
     VALUES (?, ?, ?, ?, 'message', ?)`
  ).run(
    generateId('not'),
    receiverId,
    `New message from ${senderName}`,
    content.slice(0, 120),
    isVendor ? '/messages' : '/vendor'
  );

  const msg = db.prepare('SELECT * FROM messages WHERE id = ?').get(msgId);
  return NextResponse.json({ message: msg, threadId }, { status: 201 });
}
