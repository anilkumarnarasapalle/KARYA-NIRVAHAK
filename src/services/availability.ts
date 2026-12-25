import { getDb } from '@/database/db';
import { addDays } from '@/utils/format';

const NON_HOLDING_STATUSES = new Set([
  'Cancelled',
  'Rejected',
  'Items Returned',
  'Order Completed',
]);

export interface AvailabilityResult {
  productId: string;
  totalQuantity: number;
  maintenanceQuantity: number;
  damagedQuantity: number;
  operableQuantity: number;
  bookedMaxQuantity: number;
  availableQuantity: number;
  isBookable: boolean;
  reason?: string;
}

export function getProductAvailabilityForRange(
  productId: string,
  startDate: string,
  endDate: string,
  excludeOrderId?: string
): AvailabilityResult {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.id, p.total_quantity, p.maintenance_quantity, p.damaged_quantity, p.is_available,
              s.status AS shop_status, s.temporary_closed
       FROM products p
       JOIN shops s ON s.id = p.shop_id
       WHERE p.id = ?`
    )
    .get(productId) as
    | {
        id: string;
        total_quantity: number;
        maintenance_quantity: number;
        damaged_quantity: number;
        is_available: number;
        shop_status: string;
        temporary_closed: number;
      }
    | undefined;

  if (!row) {
    return {
      productId,
      totalQuantity: 0,
      maintenanceQuantity: 0,
      damagedQuantity: 0,
      operableQuantity: 0,
      bookedMaxQuantity: 0,
      availableQuantity: 0,
      isBookable: false,
      reason: 'Product not found',
    };
  }

  const operableQuantity = Math.max(
    0,
    row.total_quantity - row.maintenance_quantity - row.damaged_quantity
  );

  if (row.shop_status !== 'approved' || row.temporary_closed === 1 || row.is_available === 0) {
    return {
      productId,
      totalQuantity: row.total_quantity,
      maintenanceQuantity: row.maintenance_quantity,
      damagedQuantity: row.damaged_quantity,
      operableQuantity,
      bookedMaxQuantity: 0,
      availableQuantity: 0,
      isBookable: false,
      reason:
        row.temporary_closed === 1
          ? 'Shop is temporarily closed'
          : row.is_available === 0
          ? 'Item is currently marked unavailable by shop'
          : 'Shop is not currently active',
    };
  }

  const sDate = startDate || new Date().toISOString().slice(0, 10);
  const eDate = endDate && endDate >= sDate ? endDate : sDate;

  const overlappingOrders = db
    .prepare(
      `SELECT o.id, o.delivery_date, o.pickup_date, o.status, oi.quantity
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE oi.product_id = ?
         AND o.delivery_date <= ?
         AND o.pickup_date >= ?`
    )
    .all(productId, eDate, sDate) as Array<{
    id: string;
    delivery_date: string;
    pickup_date: string;
    status: string;
    quantity: number;
  }>;

  const activeOverlaps = overlappingOrders.filter(
    (o) => !NON_HOLDING_STATUSES.has(o.status) && o.id !== excludeOrderId
  );

  // Day-by-day peak calculation over the requested window (capped at 90 days)
  let bookedMaxQuantity = 0;
  let cursor = sDate;
  for (let i = 0; i < 90; i++) {
    let dayBooked = 0;
    for (const o of activeOverlaps) {
      if (o.delivery_date <= cursor && o.pickup_date >= cursor) {
        dayBooked += o.quantity;
      }
    }
    if (dayBooked > bookedMaxQuantity) {
      bookedMaxQuantity = dayBooked;
    }
    if (cursor >= eDate) break;
    cursor = addDays(cursor, 1);
  }

  const availableQuantity = Math.max(0, operableQuantity - bookedMaxQuantity);

  return {
    productId,
    totalQuantity: row.total_quantity,
    maintenanceQuantity: row.maintenance_quantity,
    damagedQuantity: row.damaged_quantity,
    operableQuantity,
    bookedMaxQuantity,
    availableQuantity,
    isBookable: availableQuantity > 0,
    reason:
      availableQuantity === 0
        ? 'Fully booked for the selected dates'
        : undefined,
  };
}

export interface CalendarDayAvailability {
  date: string;
  availableQuantity: number;
  bookedQuantity: number;
  status: 'available' | 'partial' | 'unavailable';
}

export function getMonthlyCalendarAvailability(
  productId: string,
  year: number,
  month: number
): CalendarDayAvailability[] {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.total_quantity, p.maintenance_quantity, p.damaged_quantity, p.is_available,
              s.status AS shop_status, s.temporary_closed
       FROM products p
       JOIN shops s ON s.id = p.shop_id
       WHERE p.id = ?`
    )
    .get(productId) as
    | {
        total_quantity: number;
        maintenance_quantity: number;
        damaged_quantity: number;
        is_available: number;
        shop_status: string;
        temporary_closed: number;
      }
    | undefined;

  if (!row) return [];

  const operable = Math.max(0, row.total_quantity - row.maintenance_quantity - row.damaged_quantity);
  const daysInMonth = new Date(year, month, 0).getDate();
  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
  const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

  const orders = db
    .prepare(
      `SELECT o.delivery_date, o.pickup_date, o.status, oi.quantity
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE oi.product_id = ?
         AND o.delivery_date <= ?
         AND o.pickup_date >= ?`
    )
    .all(productId, monthEnd, monthStart) as Array<{
    delivery_date: string;
    pickup_date: string;
    status: string;
    quantity: number;
  }>;

  const active = orders.filter((o) => !NON_HOLDING_STATUSES.has(o.status));
  const shopBlocked = row.shop_status !== 'approved' || row.temporary_closed === 1 || row.is_available === 0;

  const result: CalendarDayAvailability[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (shopBlocked || operable === 0) {
      result.push({
        date: dateStr,
        availableQuantity: 0,
        bookedQuantity: operable,
        status: 'unavailable',
      });
      continue;
    }

    let booked = 0;
    for (const o of active) {
      if (o.delivery_date <= dateStr && o.pickup_date >= dateStr) {
        booked += o.quantity;
      }
    }
    const avail = Math.max(0, operable - booked);
    let status: 'available' | 'partial' | 'unavailable' = 'available';
    if (avail === 0) status = 'unavailable';
    else if (booked > 0) status = 'partial';

    result.push({
      date: dateStr,
      availableQuantity: avail,
      bookedQuantity: booked,
      status,
    });
  }
  return result;
}
