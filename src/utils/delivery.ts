import { Order } from '@/types';

/**
 * Generates a deterministic 4-digit delivery verification PIN from order identity
 * so customers and delivery executives can verify handover without extra DB columns.
 */
export function getDeliveryVerificationPin(orderId: string, orderNumber: string): string {
  const seed = `${orderId}:${orderNumber}:kn-handover`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9000;
  }
  return String(1000 + Math.abs(hash));
}

export interface DeliveryExecProgress {
  packageReceived: boolean;
  dataChecked: boolean;
  travelingToCustomer: boolean;
  customerContacted: boolean;
  deliveryVerified: boolean;
  handedOver: boolean;
  orderCompleted: boolean;
}

export function getDeliveryExecProgress(order: Order): DeliveryExecProgress {
  const notes = order.timeline.map((t) => `${t.status} ${t.note}`.toLowerCase()).join(' | ');
  const idxMap: Record<string, number> = {
    'Order Placed': 0,
    'Shop Accepted': 1,
    'Items Being Prepared': 2,
    'Out for Delivery': 3,
    Delivered: 4,
    'Event Completed': 5,
    'Pickup Scheduled': 6,
    'Items Returned': 7,
    'Order Completed': 8,
  };
  const stageIdx = idxMap[order.status] ?? 0;

  return {
    packageReceived: stageIdx >= 2 || notes.includes('package received') || notes.includes('packed'),
    dataChecked: stageIdx >= 2 || notes.includes('delivery data checked') || notes.includes('packed'),
    travelingToCustomer: stageIdx >= 3,
    customerContacted: stageIdx >= 4 || notes.includes('contacted customer'),
    deliveryVerified: stageIdx >= 4,
    handedOver: stageIdx >= 4,
    orderCompleted: stageIdx >= 8,
  };
}
