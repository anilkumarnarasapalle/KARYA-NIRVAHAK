import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { flushFirestoreOutbox } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { getCurrentUser, logAudit } from '@/services/auth';
import { dispatchUserNotification } from '@/services/notifications';
import { mapOrderRow } from '@/services/mappers';
import { ORDER_STATUS_PIPELINE, OrderItem, OrderStatus } from '@/types';
import { getDeliveryVerificationPin } from '@/utils/delivery';
import { generateId, safeJsonParse } from '@/utils/format';

function loadOrder(id: string) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT o.*, s.name AS shop_name, s.phone AS shop_phone, s.address AS shop_address,
              s.logo_url AS shop_logo, s.owner_id AS shop_owner_id
       FROM orders o JOIN shops s ON s.id = o.shop_id
       WHERE o.id = ? OR o.order_number = ?`
    )
    .get(id, id) as Record<string, unknown> | undefined;
  if (!row) return null;

  const itemRows = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(String(row.id)) as Array<
    Record<string, unknown>
  >;
  const items: OrderItem[] = itemRows.map((ir) => ({
    id: String(ir.id),
    orderId: String(ir.order_id),
    productId: String(ir.product_id),
    productName: String(ir.product_name),
    productImage: String(ir.product_image),
    quantity: Number(ir.quantity),
    unitPrice: Number(ir.unit_price),
    pricingUnit: (ir.pricing_unit as 'day' | 'event') || 'day',
    rentalDays: Number(ir.rental_days),
    lineRentalTotal: Number(ir.line_rental_total),
    lineDeposit: Number(ir.line_deposit),
    specs: safeJsonParse(String(ir.specs || '{}'), {}),
  }));
  return { order: mapOrderRow(row, items), shopOwnerId: String(row.shop_owner_id) };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const loaded = loadOrder(id);
  if (!loaded) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

  if (
    loaded.order.userId !== user.id &&
    loaded.shopOwnerId !== user.id &&
    user.role !== 'admin'
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const db = getDb();
  const payments = db
    .prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY created_at ASC')
    .all(loaded.order.id);
  const deposit = db
    .prepare('SELECT * FROM security_deposits WHERE order_id = ?')
    .get(loaded.order.id);
  const review = db
    .prepare('SELECT id, shop_rating, product_rating, delivery_rating, overall_rating, comment, created_at FROM reviews WHERE order_id = ? AND user_id = ?')
    .get(loaded.order.id, loaded.order.userId);

  return NextResponse.json({ order: loaded.order, payments, deposit, hasReviewed: Boolean(review), review: review || null });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const loaded = loadOrder(id);
  if (!loaded) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

  const { order, shopOwnerId } = loaded;
  const isOwner = order.userId === user.id;
  const isVendor = shopOwnerId === user.id;
  const isAdmin = user.role === 'admin';

  if (!isOwner && !isVendor && !isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const action = String(body.action || '');
  const db = getDb();
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const timeline = [...order.timeline];

  if (action === 'cancel' && (isOwner || isAdmin)) {
    const nonCancellable = new Set(['Out for Delivery', 'Delivered', 'Event Completed', 'Pickup Scheduled', 'Items Returned', 'Order Completed', 'Cancelled', 'Rejected']);
    if (nonCancellable.has(order.status) && !isAdmin) {
      return NextResponse.json(
        { error: `Order cannot be cancelled once status is "${order.status}".` },
        { status: 400 }
      );
    }
    const reason = String(body.reason || 'Cancelled by customer').trim();
    timeline.push({ status: 'Cancelled', timestamp: nowStr, note: reason });
    db.prepare(
      `UPDATE orders SET status = 'Cancelled', cancellation_reason = ?, payment_status = 'refunded', timeline = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(reason, JSON.stringify(timeline), order.id);

    db.prepare(
      `INSERT INTO payments (id, order_id, user_id, shop_id, amount, payment_type, method, gateway, transaction_ref, status)
       VALUES (?, ?, ?, ?, ?, 'refund', ?, 'EventKartPay', ?, 'success')`
    ).run(generateId('pay'), order.id, order.userId, order.shopId, order.advancePaid, order.paymentMethod, `REF-${Date.now().toString().slice(-6)}`);

    await dispatchUserNotification({
      userId: shopOwnerId,
      orderId: order.id,
      title: `Order Cancelled: ${order.orderNumber}`,
      message: `Customer cancelled order. Reason: ${reason}`,
      type: 'order',
      link: '/vendor',
    });
    await dispatchUserNotification({
      userId: order.userId,
      orderId: order.id,
      title: `Order Cancelled: ${order.orderNumber}`,
      message: `Your order ${order.orderNumber} was cancelled.${order.advancePaid > 0 ? ` Refund of ₹${order.advancePaid.toLocaleString('en-IN')} initiated.` : ''}`,
      type: 'order',
      link: `/orders/${order.id}`,
    });
  } else if (action === 'request_modification' && isOwner) {
    const note = String(body.note || '').trim();
    if (!note) return NextResponse.json({ error: 'Modification note required' }, { status: 400 });
    timeline.push({ status: order.status, timestamp: nowStr, note: `Modification requested: ${note}` });
    db.prepare(`UPDATE orders SET modification_request = ?, timeline = ?, updated_at = datetime('now') WHERE id = ?`).run(
      note,
      JSON.stringify(timeline),
      order.id
    );
    await dispatchUserNotification({
      userId: shopOwnerId,
      orderId: order.id,
      title: `Modification Request: ${order.orderNumber}`,
      message: note,
      type: 'order',
      link: '/vendor',
    });
  } else if (action === 'pay_remaining' && (isOwner || isAdmin)) {
    if (order.remainingAmount <= 0 || order.paymentStatus === 'fully_paid') {
      return NextResponse.json({ error: 'No remaining balance due.' }, { status: 400 });
    }
    const method = String(body.method || 'UPI');
    const txnRef = `TXN-BAL-${Date.now().toString().slice(-6)}`;
    timeline.push({
      status: order.status,
      timestamp: nowStr,
      note: `Remaining ₹${order.remainingAmount.toLocaleString('en-IN')} paid via ${method}`,
    });
    db.prepare(
      `UPDATE orders SET remaining_amount = 0, payment_status = 'fully_paid', timeline = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(JSON.stringify(timeline), order.id);
    db.prepare(
      `INSERT INTO payments (id, order_id, user_id, shop_id, amount, payment_type, method, gateway, transaction_ref, status)
       VALUES (?, ?, ?, ?, ?, 'remaining', ?, 'EventKartPay', ?, 'success')`
    ).run(generateId('pay'), order.id, order.userId, order.shopId, order.remainingAmount, method, txnRef);
  } else if (action === 'update_status' && (isVendor || isAdmin)) {
    const nextStatus = String(body.status || '') as OrderStatus;
    const validStatuses = new Set<string>([...ORDER_STATUS_PIPELINE, 'Rejected']);
    if (!validStatuses.has(nextStatus)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }
    const note = String(body.note || `Status updated to ${nextStatus}`);
    timeline.push({ status: nextStatus, timestamp: nowStr, note });

    const deliveryStatus =
      nextStatus === 'Out for Delivery'
        ? 'Out for Delivery'
        : nextStatus === 'Delivered'
        ? 'Delivered'
        : nextStatus === 'Items Being Prepared'
        ? 'Packed'
        : order.deliveryStatus;

    db.prepare(
      `UPDATE orders SET
        status = ?,
        delivery_person_name = COALESCE(?, delivery_person_name),
        delivery_person_phone = COALESCE(?, delivery_person_phone),
        delivery_status = ?,
        cancellation_reason = COALESCE(?, cancellation_reason),
        timeline = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      nextStatus,
      body.deliveryPersonName ? String(body.deliveryPersonName) : null,
      body.deliveryPersonPhone ? String(body.deliveryPersonPhone) : null,
      deliveryStatus,
      nextStatus === 'Rejected' ? note : null,
      JSON.stringify(timeline),
      order.id
    );

    await dispatchUserNotification({
      userId: order.userId,
      orderId: order.id,
      title: `${order.orderNumber}: ${nextStatus}`,
      message: note,
      type: 'order',
      link: `/orders/${order.id}`,
    });
  } else if (action === 'delivery_checkin' && (isVendor || isAdmin)) {
    const step = String(body.step || 'package_checked');
    const stepNote =
      step === 'contacted_customer'
        ? `Delivery Executive contacted customer (${order.customerPhone}) prior to arrival.`
        : 'Delivery Executive received package & verified delivery address, items, and schedule.';
    const nextDeliveryStatus =
      step === 'contacted_customer' ? 'Out for Delivery' : 'Packed';
    const nextStatus =
      order.status === 'Order Placed' || order.status === 'Shop Accepted'
        ? 'Items Being Prepared'
        : order.status;

    timeline.push({ status: nextStatus, timestamp: nowStr, note: stepNote });
    db.prepare(
      `UPDATE orders SET status = ?, delivery_status = ?, timeline = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(nextStatus, nextDeliveryStatus, JSON.stringify(timeline), order.id);

    if (step === 'contacted_customer') {
      await dispatchUserNotification({
        userId: order.userId,
        orderId: order.id,
        title: `Delivery Executive Contacting You (${order.orderNumber})`,
        message: `${order.deliveryPersonName || 'Our delivery partner'} is reaching out to coordinate delivery. Share PIN ${getDeliveryVerificationPin(order.id, order.orderNumber)} upon handover.`,
        type: 'order',
        link: `/orders/${order.id}`,
      });
    }
  } else if (action === 'verify_and_deliver' && (isVendor || isAdmin)) {
    const expectedPin = getDeliveryVerificationPin(order.id, order.orderNumber);
    const enteredPin = String(body.pin || '').trim();
    if (!enteredPin || enteredPin !== expectedPin) {
      return NextResponse.json(
        { error: 'Invalid 4-digit Delivery Verification PIN. Ask the customer for their handover PIN.' },
        { status: 400 }
      );
    }
    const execNote = `Delivery verified via customer PIN & product handed over by ${order.deliveryPersonName || 'Delivery Executive'}.`;
    timeline.push({ status: 'Delivered', timestamp: nowStr, note: execNote });
    db.prepare(
      `UPDATE orders SET status = 'Delivered', delivery_status = 'Delivered', timeline = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(JSON.stringify(timeline), order.id);

    await dispatchUserNotification({
      userId: order.userId,
      orderId: order.id,
      title: `Delivery Confirmed: ${order.orderNumber}`,
      message: 'Handover verified successfully! Your booking has been delivered.',
      type: 'order',
      link: `/orders/${order.id}`,
    });
  } else if (action === 'confirm_delivery_received' && isOwner) {
    if (order.status !== 'Out for Delivery' && order.status !== 'Items Being Prepared') {
      return NextResponse.json({ error: 'Order is not currently out for delivery.' }, { status: 400 });
    }
    timeline.push({
      status: 'Delivered',
      timestamp: nowStr,
      note: 'Customer verified & confirmed product delivery handover.',
    });
    db.prepare(
      `UPDATE orders SET status = 'Delivered', delivery_status = 'Delivered', timeline = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(JSON.stringify(timeline), order.id);

    await dispatchUserNotification({
      userId: shopOwnerId,
      orderId: order.id,
      title: `Delivery Confirmed by Customer: ${order.orderNumber}`,
      message: `${order.customerName} confirmed receipt of ${order.orderNumber}.`,
      type: 'order',
      link: '/vendor',
    });
  } else if (action === 'inspect_return' && (isVendor || isAdmin)) {
    const damageDeduction = Math.max(0, Math.min(order.securityDeposit, Number(body.damageDeduction || 0)));
    const returnNotes = String(body.returnNotes || 'Return inspection completed.');
    const returnImages = Array.isArray(body.returnImages) ? body.returnImages : [];
    const settledAmount = Math.max(0, order.securityDeposit - damageDeduction);
    const raiseDispute = Boolean(body.raiseDispute);

    timeline.push({
      status: 'Items Returned',
      timestamp: nowStr,
      note: `Inspected: ${returnNotes}`,
    });
    timeline.push({
      status: 'Order Completed',
      timestamp: nowStr,
      note:
        damageDeduction > 0
          ? `Deposit settled: ₹${settledAmount.toLocaleString('en-IN')} refunded, ₹${damageDeduction.toLocaleString('en-IN')} deducted for damages.`
          : `Full security deposit ₹${settledAmount.toLocaleString('en-IN')} refunded.`,
    });

    db.prepare(
      `UPDATE orders SET
        status = 'Order Completed',
        return_status = ?,
        return_notes = ?,
        return_images = ?,
        damage_deduction = ?,
        deposit_settled_amount = ?,
        remaining_amount = 0,
        payment_status = 'fully_paid',
        timeline = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      raiseDispute ? 'Disputed' : 'Deposit Settled',
      returnNotes,
      JSON.stringify(returnImages),
      damageDeduction,
      settledAmount,
      JSON.stringify(timeline),
      order.id
    );

    db.prepare(
      `UPDATE security_deposits SET deducted_amount = ?, refunded_amount = ?, status = ?, settled_at = datetime('now')
       WHERE order_id = ?`
    ).run(damageDeduction, settledAmount, raiseDispute ? 'disputed' : 'settled', order.id);

    if (settledAmount > 0) {
      db.prepare(
        `INSERT INTO payments (id, order_id, user_id, shop_id, amount, payment_type, method, gateway, transaction_ref, status)
         VALUES (?, ?, ?, ?, ?, 'deposit_settlement', ?, 'EventKartPay', ?, 'success')`
      ).run(
        generateId('pay'),
        order.id,
        order.userId,
        order.shopId,
        settledAmount,
        order.paymentMethod,
        `DEP-${Date.now().toString().slice(-6)}`
      );
    }

    if (raiseDispute && damageDeduction > 0) {
      db.prepare(
        `INSERT INTO complaints (id, order_id, user_id, shop_id, type, subject, description, evidence_images, status)
         VALUES (?, ?, ?, ?, 'damage_dispute', ?, ?, ?, 'open')`
      ).run(
        generateId('cmp'),
        order.id,
        order.userId,
        order.shopId,
        `Return Damage Deduction (₹${damageDeduction}) on ${order.orderNumber}`,
        returnNotes,
        JSON.stringify(returnImages)
      );
    }

    await dispatchUserNotification({
      userId: order.userId,
      orderId: order.id,
      title: `Deposit Settled: ${order.orderNumber}`,
      message: `₹${settledAmount.toLocaleString('en-IN')} security deposit refunded${damageDeduction > 0 ? ` (₹${damageDeduction} deducted)` : ''}. Leave a verified review!`,
      type: 'return',
      link: `/orders/${order.id}`,
    });
  } else {
    return NextResponse.json({ error: 'Invalid action or insufficient permissions' }, { status: 400 });
  }

  logAudit(user.id, user.role, `ORDER_${action.toUpperCase()}`, 'order', order.id, `Order ${order.orderNumber}`);
  await flushFirestoreOutbox();
  const updated = loadOrder(order.id);
  return NextResponse.json({ order: updated?.order });
}
