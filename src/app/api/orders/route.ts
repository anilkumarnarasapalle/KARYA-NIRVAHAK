import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/database/db';
import { flushFirestoreOutbox } from '@/database/firebaseSync';
import { ensureSeeded } from '@/database/seed';
import { getProductAvailabilityForRange } from '@/services/availability';
import { getCurrentUser, logAudit } from '@/services/auth';
import { dispatchUserNotification, NotificationDispatchInput } from '@/services/notifications';
import { mapOrderRow } from '@/services/mappers';
import { loadPlatformSettings } from '@/services/platformSettings';
import { calculateRentalBreakdown, calculateStudioPackagePrice, getCateringRateForGuests } from '@/services/pricing';
import { CateringDish, CateringTier, OrderItem, StudioAddon } from '@/types';
import { daysBetween, generateId, safeJsonParse } from '@/utils/format';

export async function GET(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const scope = searchParams.get('scope') || user.role;

  const db = getDb();
  let rows: Array<Record<string, unknown>> = [];

  if (scope === 'admin' && user.role === 'admin') {
    rows = db
      .prepare(
        `SELECT o.*, s.name AS shop_name, s.phone AS shop_phone, s.address AS shop_address, s.logo_url AS shop_logo
         FROM orders o JOIN shops s ON s.id = o.shop_id
         ORDER BY o.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;
  } else if (scope === 'vendor' && (user.role === 'vendor' || user.role === 'admin')) {
    const shop = db.prepare('SELECT id FROM shops WHERE owner_id = ?').get(user.id) as { id: string } | undefined;
    if (!shop) return NextResponse.json({ orders: [] });
    rows = db
      .prepare(
        `SELECT o.*, s.name AS shop_name, s.phone AS shop_phone, s.address AS shop_address, s.logo_url AS shop_logo
         FROM orders o JOIN shops s ON s.id = o.shop_id
         WHERE o.shop_id = ?
         ORDER BY o.created_at DESC`
      )
      .all(shop.id) as Array<Record<string, unknown>>;
  } else {
    rows = db
      .prepare(
        `SELECT o.*, s.name AS shop_name, s.phone AS shop_phone, s.address AS shop_address, s.logo_url AS shop_logo,
                EXISTS(SELECT 1 FROM reviews r WHERE r.order_id = o.id AND r.user_id = o.user_id) AS has_reviewed,
                (SELECT r.overall_rating FROM reviews r WHERE r.order_id = o.id AND r.user_id = o.user_id LIMIT 1) AS user_rating
         FROM orders o JOIN shops s ON s.id = o.shop_id
         WHERE o.user_id = ?
         ORDER BY o.created_at DESC`
      )
      .all(user.id) as Array<Record<string, unknown>>;
  }

  const getItemsStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  const orders = rows.map((r) => {
    const itemRows = getItemsStmt.all(String(r.id)) as Array<Record<string, unknown>>;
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
    return mapOrderRow(r, items);
  });

  return NextResponse.json({ orders });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to place an order.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const deliveryAddress = String(body.deliveryAddress || user.address || '').trim();
    const deliveryCity = String(body.deliveryCity || user.city || 'Tirupati').trim();
    const deliveryPincode = String(body.deliveryPincode || user.pincode || '517501').trim();
    const customerPhone = String(body.customerPhone || user.phone || '').trim();
    const customerName = String(body.customerName || user.name || '').trim();
    const paymentMethod = String(body.paymentMethod || 'PhonePe').trim();
    const paymentRefHint = body.utrRef
      ? String(body.utrRef).trim().slice(0, 32)
      : body.upiId
      ? String(body.upiId).trim().slice(0, 48)
      : body.cardLast4
      ? `**** ${String(body.cardLast4).replace(/\D/g, '').slice(-4)}`
      : '';
    const couponCode = String(body.couponCode || '').trim().toUpperCase();
    const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey) : null;

    if (!deliveryAddress || !customerPhone || !customerName) {
      return NextResponse.json(
        { error: 'Delivery address, contact name, and phone number are required.' },
        { status: 400 }
      );
    }

    const db = getDb();
    const platformSettings = loadPlatformSettings(db);

    if (idempotencyKey) {
      const existingOrder = db
        .prepare('SELECT id, order_number FROM orders WHERE idempotency_key = ?')
        .get(idempotencyKey) as { id: string; order_number: string } | undefined;
      if (existingOrder) {
        return NextResponse.json({
          orders: [existingOrder],
          duplicatePrevented: true,
        });
      }
    }

    const cartRows = db
      .prepare(
        `SELECT ci.*, p.name AS p_name, p.images AS p_images, p.rental_price, p.pricing_unit,
                p.security_deposit, p.delivery_charge AS p_delivery_charge, p.setup_charge, p.min_quantity,
                p.listing_type, p.catering_tiers, p.catering_menu_items, p.studio_addons,
                s.owner_id AS shop_owner_id, s.name AS shop_name, s.delivery_base_charge, s.free_delivery_above
         FROM cart_items ci
         JOIN products p ON p.id = ci.product_id
         JOIN shops s ON s.id = ci.shop_id
         WHERE ci.user_id = ? AND ci.saved_for_later = 0`
      )
      .all(user.id) as Array<Record<string, unknown>>;

    if (cartRows.length === 0) {
      return NextResponse.json({ error: 'Your cart is empty.' }, { status: 400 });
    }

    let coupon: { discount_percent: number; max_discount: number; min_order: number } | undefined;
    if (couponCode) {
      coupon = db
        .prepare("SELECT discount_percent, max_discount, min_order FROM coupons WHERE code = ? AND active = 1")
        .get(couponCode) as { discount_percent: number; max_discount: number; min_order: number } | undefined;
    }

    // Group cart items by shop for clean multi-shop fulfillment
    const byShop = new Map<string, Array<Record<string, unknown>>>();
    for (const row of cartRows) {
      const sid = String(row.shop_id);
      const list = byShop.get(sid) || [];
      list.push(row);
      byShop.set(sid, list);
    }

    const createdOrders: Array<{
      id: string;
      orderNumber: string;
      shopName: string;
      advancePaid: number;
      totalAmount: number;
      codCharge?: number;
      paymentMethod?: string;
    }> = [];
    const pendingDispatches: NotificationDispatchInput[] = [];

    const tx = db.transaction(() => {
      const maxRes = db
        .prepare("SELECT COALESCE(MAX(CAST(SUBSTR(order_number, -6) AS INTEGER)), 125) AS m FROM orders")
        .get() as { m: number };
      let seq = Math.max(125, maxRes.m) + 1;
      let shopIdx = 0;

      for (const [shopId, items] of byShop.entries()) {
        shopIdx += 1;
        const shopRow = db
          .prepare('SELECT name, temporary_closed FROM shops WHERE id = ?')
          .get(shopId) as { name: string; temporary_closed: number } | undefined;
        if (!shopRow || shopRow.temporary_closed === 1) {
          throw new Error(
            `${shopRow?.name || 'This shop'} is currently Unavailable and not accepting new orders.`
          );
        }
        // 1. Atomic availability check inside transaction to prevent double-booking!
        let rentalSubtotal = 0;
        let setupTotal = 0;
        let securityDepositTotal = 0;
        let maxProductDelivery = 0;

        for (const item of items) {
          const qty = Number(item.quantity);
          const sDate = String(item.start_date);
          const eDate = String(item.end_date);
          const avail = getProductAvailabilityForRange(String(item.product_id), sDate, eDate);
          if (!avail.isBookable || qty > avail.availableQuantity) {
            throw new Error(
              avail.availableQuantity > 0
                ? `Only ${avail.availableQuantity} units of "${item.p_name}" are available for ${sDate} to ${eDate}.`
                : `"${item.p_name}" became unavailable for ${sDate} to ${eDate}.`
            );
          }

          const days = daysBetween(sDate, eDate);
          const unit = (item.pricing_unit as 'day' | 'event') || 'day';
          const specs = safeJsonParse<Record<string, unknown>>(String(item.specs || '{}'), {});
          const lType = String(item.listing_type || 'rental');
          let effectivePrice = Number(item.rental_price);
          if (lType === 'catering') {
            const tiers = safeJsonParse<CateringTier[]>(String(item.catering_tiers || '[]'), []);
            effectivePrice = getCateringRateForGuests(tiers, qty, effectivePrice);
            const dishes = safeJsonParse<CateringDish[]>(String(item.catering_menu_items || '[]'), []);
            const selectedNames = Array.isArray(specs.selectedDishes) ? (specs.selectedDishes as string[]) : [];
            for (const d of dishes) {
              if (d.extraPerPlate && selectedNames.includes(d.name)) {
                effectivePrice += d.extraPerPlate;
              }
            }
          } else if (lType === 'studio') {
            const addons = safeJsonParse<StudioAddon[]>(String(item.studio_addons || '[]'), []);
            const selAddons = Array.isArray(specs.selectedAddons) ? (specs.selectedAddons as string[]) : [];
            effectivePrice = calculateStudioPackagePrice(
              effectivePrice,
              specs.studioDuration ? String(specs.studioDuration) : undefined,
              addons,
              selAddons
            );
          }
          const lineRental = Math.round(effectivePrice * qty * (unit === 'event' ? 1 : days));
          if (specs.includeSetup) {
            setupTotal += Number(item.setup_charge || 0);
          }
          rentalSubtotal += lineRental;
          securityDepositTotal +=
            lType === 'catering' || lType === 'studio'
              ? Math.round(Number(item.security_deposit))
              : Math.round(Number(item.security_deposit) * qty);
          maxProductDelivery = Math.max(maxProductDelivery, Number(item.p_delivery_charge || 0));
        }

        const first = items[0];
        const shopBaseDeliv = Number(first.delivery_base_charge || 300);
        const freeAbove = Number(first.free_delivery_above || 15000);
        const deliveryCharge =
          rentalSubtotal >= freeAbove ? 0 : Math.max(shopBaseDeliv, maxProductDelivery);

        const eligibleDiscount =
          coupon && rentalSubtotal >= coupon.min_order
            ? { discountPercent: coupon.discount_percent, maxDiscount: coupon.max_discount }
            : { discountPercent: 0, maxDiscount: 0 };

        const breakdown = calculateRentalBreakdown({
          rentalPrice: rentalSubtotal,
          pricingUnit: 'event',
          quantity: 1,
          rentalDays: 1,
          deliveryCharge,
          setupCharge: setupTotal,
          securityDepositPerUnit: securityDepositTotal,
          paymentMethod,
          serviceFeePercent: platformSettings.serviceFeePercent,
          taxPercent: platformSettings.taxPercent,
          advancePercent: platformSettings.advancePercent,
          codHandlingFee: platformSettings.codHandlingFee,
          ...eligibleDiscount,
        });

        const isCod = paymentMethod === 'Cash on Delivery';
        const orderId = generateId('ord');
        const orderNumber = `EVK-2026-${String(seq++).padStart(6, '0')}`;
        const txnRef = paymentRefHint
          ? `TXN-${Date.now().toString().slice(-6)}-${shopIdx} (${paymentRefHint})`
          : `TXN-${Date.now().toString().slice(-6)}-${shopIdx}`;
        const itemIdem = idempotencyKey ? `${idempotencyKey}_${shopIdx}` : null;
        const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
        const paymentStatusValue = isCod ? 'cod_pending' : 'advance_paid';

        const timeline = [
          {
            status: 'Order Placed',
            timestamp: nowStr,
            note: isCod
              ? `Cash on Delivery selected (includes ₹${breakdown.codCharge} COD handling fee). Total ₹${breakdown.totalAmount.toLocaleString('en-IN')} payable on delivery.`
              : `Advance ₹${breakdown.advanceRequired.toLocaleString('en-IN')} paid via ${paymentMethod} (${txnRef})`,
          },
        ];

        db.prepare(
          `INSERT INTO orders (
            id, order_number, idempotency_key, user_id, shop_id, status,
            event_date, delivery_date, delivery_time, pickup_date, pickup_time,
            delivery_address, delivery_city, delivery_pincode, customer_phone, customer_name,
            rental_subtotal, delivery_charge, service_charge, setup_charge, cod_charge, tax_amount, discount_amount, security_deposit,
            total_amount, advance_paid, remaining_amount, payment_status, payment_method, transaction_ref,
            delivery_status, return_status, timeline
          ) VALUES (?, ?, ?, ?, ?, 'Order Placed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Preparing', 'Pending', ?)`
        ).run(
          orderId,
          orderNumber,
          itemIdem,
          user.id,
          shopId,
          String(first.event_date),
          String(first.start_date),
          String(first.delivery_time),
          String(first.end_date),
          String(first.pickup_time),
          deliveryAddress,
          deliveryCity,
          deliveryPincode,
          customerPhone,
          customerName,
          rentalSubtotal,
          breakdown.deliveryCharges,
          breakdown.serviceCharges,
          breakdown.setupCharges,
          breakdown.codCharge,
          breakdown.taxAmount,
          breakdown.discountAmount,
          breakdown.securityDeposit,
          breakdown.totalAmount,
          breakdown.advanceRequired,
          breakdown.remainingAmount,
          paymentStatusValue,
          paymentMethod,
          txnRef,
          JSON.stringify(timeline)
        );

        for (const item of items) {
          const imgs = safeJsonParse<string[]>(String(item.p_images || '[]'), []);
          const qty = Number(item.quantity);
          const days = daysBetween(String(item.start_date), String(item.end_date));
          const unit = (item.pricing_unit as 'day' | 'event') || 'day';
          const specs = safeJsonParse<Record<string, unknown>>(String(item.specs || '{}'), {});
          const lType = String(item.listing_type || 'rental');
          let effectivePrice = Number(item.rental_price);
          if (lType === 'catering') {
            const tiers = safeJsonParse<CateringTier[]>(String(item.catering_tiers || '[]'), []);
            effectivePrice = getCateringRateForGuests(tiers, qty, effectivePrice);
            const dishes = safeJsonParse<CateringDish[]>(String(item.catering_menu_items || '[]'), []);
            const selectedNames = Array.isArray(specs.selectedDishes) ? (specs.selectedDishes as string[]) : [];
            for (const d of dishes) {
              if (d.extraPerPlate && selectedNames.includes(d.name)) {
                effectivePrice += d.extraPerPlate;
              }
            }
          } else if (lType === 'studio') {
            const addons = safeJsonParse<StudioAddon[]>(String(item.studio_addons || '[]'), []);
            const selAddons = Array.isArray(specs.selectedAddons) ? (specs.selectedAddons as string[]) : [];
            effectivePrice = calculateStudioPackagePrice(
              effectivePrice,
              specs.studioDuration ? String(specs.studioDuration) : undefined,
              addons,
              selAddons
            );
          }
          const lineRental = Math.round(effectivePrice * qty * (unit === 'event' ? 1 : days));
          const lineDeposit =
            lType === 'catering' || lType === 'studio'
              ? Math.round(Number(item.security_deposit))
              : Math.round(Number(item.security_deposit) * qty);

          db.prepare(
            `INSERT INTO order_items (id, order_id, product_id, product_name, product_image, quantity, unit_price, pricing_unit, rental_days, line_rental_total, line_deposit, specs)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            generateId('oi'),
            orderId,
            String(item.product_id),
            String(item.p_name),
            imgs[0] || '',
            qty,
            effectivePrice,
            unit,
            days,
            lineRental,
            lineDeposit,
            String(item.specs || '{}')
          );

          db.prepare('UPDATE products SET booking_count = booking_count + 1 WHERE id = ?').run(
            String(item.product_id)
          );
        }

        if (!isCod && breakdown.advanceRequired > 0) {
          db.prepare(
            `INSERT INTO payments (id, order_id, user_id, shop_id, amount, payment_type, method, gateway, transaction_ref, status)
             VALUES (?, ?, ?, ?, ?, 'advance', ?, 'EventKartPay', ?, 'success')`
          ).run(generateId('pay'), orderId, user.id, shopId, breakdown.advanceRequired, paymentMethod, txnRef);
        }

        db.prepare(
          `INSERT INTO security_deposits (id, order_id, user_id, shop_id, deposit_amount, status)
           VALUES (?, ?, ?, ?, ?, 'held')`
        ).run(generateId('dep'), orderId, user.id, shopId, breakdown.securityDeposit);

        pendingDispatches.push({
          userId: user.id,
          orderId,
          title: `Order Confirmed: ${orderNumber}`,
          message: isCod
            ? `Your booking with ${first.shop_name} is confirmed via Cash on Delivery (includes ₹${breakdown.codCharge} COD charge). Payable on delivery: ₹${breakdown.totalAmount.toLocaleString('en-IN')}.`
            : `Your booking with ${first.shop_name} is confirmed. Advance ₹${breakdown.advanceRequired.toLocaleString('en-IN')} paid via ${paymentMethod}.`,
          type: 'order',
          link: `/orders/${orderId}`,
        });

        pendingDispatches.push({
          userId: String(first.shop_owner_id),
          orderId,
          title: `New Rental Order ${orderNumber}`,
          message: `${customerName} booked ${items.length} item(s) for ${first.start_date} (${paymentMethod}). Please accept and prepare stock.`,
          type: 'order',
          link: '/vendor',
        });

        createdOrders.push({
          id: orderId,
          orderNumber,
          shopName: String(first.shop_name),
          advancePaid: breakdown.advanceRequired,
          totalAmount: breakdown.totalAmount,
          codCharge: breakdown.codCharge,
          paymentMethod,
        });
      }

      db.prepare('DELETE FROM cart_items WHERE user_id = ? AND saved_for_later = 0').run(user.id);
    });

    tx();
    await Promise.all(pendingDispatches.map((d) => dispatchUserNotification(d)));
    logAudit(
      user.id,
      user.role,
      'ORDERS_PLACED',
      'order',
      createdOrders.map((o) => o.orderNumber).join(','),
      `Placed ${createdOrders.length} shop order(s)`
    );
    await flushFirestoreOutbox();

    return NextResponse.json({ orders: createdOrders }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to place order.';
    const isConflict = message.includes('available') || message.includes('unavailable');
    return NextResponse.json({ error: message }, { status: isConflict ? 409 : 500 });
  }
}
