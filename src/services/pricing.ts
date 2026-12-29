import { CateringTier, StudioAddon } from '@/types';

export const STUDIO_DURATION_MULTIPLIERS: Record<string, number> = {
  'Half Day (4 hrs)': 0.7,
  'Standard (8 hrs)': 1,
  'Full Day (12 hrs)': 1.25,
  '2-Day Full Wedding': 1.8,
};

export function calculateStudioPackagePrice(
  basePrice: number,
  durationLabel: string | undefined,
  addons: StudioAddon[] | undefined,
  selectedAddonNames: string[] | undefined
): number {
  const mult = STUDIO_DURATION_MULTIPLIERS[durationLabel || 'Standard (8 hrs)'] ?? 1;
  let total = Math.round(basePrice * mult);
  if (addons && selectedAddonNames && selectedAddonNames.length > 0) {
    for (const a of addons) {
      if (selectedAddonNames.includes(a.name)) {
        total += a.price;
      }
    }
  }
  return total;
}

export function getCateringRateForGuests(
  tiers: CateringTier[] | undefined,
  guests: number,
  fallbackPrice: number
): number {
  if (!tiers || tiers.length === 0) return fallbackPrice;
  const sorted = [...tiers].sort((a, b) => a.minGuests - b.minGuests);
  let rate = sorted[0].pricePerMember || fallbackPrice;
  for (const t of sorted) {
    if (guests >= t.minGuests) {
      rate = t.pricePerMember;
    }
  }
  return rate;
}

export const COD_HANDLING_FEE = 149;

export interface PriceBreakdownInput {
  rentalPrice: number;
  pricingUnit: 'day' | 'event';
  quantity: number;
  rentalDays: number;
  deliveryCharge: number;
  setupCharge?: number;
  securityDepositPerUnit: number;
  discountPercent?: number;
  maxDiscount?: number;
  paymentMethod?: string;
  serviceFeePercent?: number;
  taxPercent?: number;
  advancePercent?: number;
  codHandlingFee?: number;
}

export interface PriceBreakdown {
  rentalCharges: number;
  deliveryCharges: number;
  setupCharges: number;
  codCharge: number;
  serviceCharges: number;
  taxAmount: number;
  discountAmount: number;
  securityDeposit: number;
  totalAmount: number;
  advanceRequired: number;
  remainingAmount: number;
}

export function calculateRentalBreakdown(input: PriceBreakdownInput): PriceBreakdown {
  const multiplier = input.pricingUnit === 'event' ? 1 : Math.max(1, input.rentalDays);
  const rentalCharges = Math.round(input.rentalPrice * input.quantity * multiplier);
  const deliveryCharges = Math.round(input.deliveryCharge || 0);
  const setupCharges = Math.round(input.setupCharge || 0);
  const isCod = input.paymentMethod === 'Cash on Delivery';
  const codFee = input.codHandlingFee ?? COD_HANDLING_FEE;
  const codCharge = isCod ? codFee : 0;
  const serviceFeePct = input.serviceFeePercent ?? 3;
  const taxPct = input.taxPercent ?? 5;
  const advancePct = input.advancePercent ?? 40;
  const serviceCharges = serviceFeePct === 0 ? 0 : Math.max(50, Math.round((rentalCharges * serviceFeePct) / 100));
  const taxAmount = Math.round(((rentalCharges + serviceCharges) * taxPct) / 100);

  let discountAmount = 0;
  if (input.discountPercent && input.discountPercent > 0) {
    discountAmount = Math.round((rentalCharges * input.discountPercent) / 100);
    if (input.maxDiscount) {
      discountAmount = Math.min(discountAmount, input.maxDiscount);
    }
  }

  const securityDeposit = Math.round(input.securityDepositPerUnit * input.quantity);
  const rentalGrand = Math.max(0, rentalCharges + deliveryCharges + setupCharges + codCharge + serviceCharges + taxAmount - discountAmount);
  const totalAmount = rentalGrand + securityDeposit;
  // Advance is advancePct% of rental+charges + 50% of security deposit (0 upfront for Cash on Delivery)
  const advanceRequired = isCod
    ? 0
    : Math.max(
        100,
        Math.round((rentalGrand * (advancePct / 100) + securityDeposit * 0.5) / 50) * 50
      );
  const remainingAmount = Math.max(0, totalAmount - advanceRequired);

  return {
    rentalCharges,
    deliveryCharges,
    setupCharges,
    codCharge,
    serviceCharges,
    taxAmount,
    discountAmount,
    securityDeposit,
    totalAmount,
    advanceRequired,
    remainingAmount,
  };
}

export interface EventPackageSuggestionItem {
  categorySlug: string;
  label: string;
  recommendedQty: number;
  reason: string;
}

export function buildEventPackageSuggestions(eventType: string, guests: number): EventPackageSuggestionItem[] {
  const g = Math.max(20, guests);
  const isWeddingOrEngagement = ['Wedding', 'Engagement', 'Reception'].includes(eventType);
  const isStageHeavy = ['Wedding', 'College Event', 'Corporate Event', 'Festival', 'Function'].includes(eventType);

  const items: EventPackageSuggestionItem[] = [
    {
      categorySlug: 'chairs',
      label: isWeddingOrEngagement ? 'Banquet / Cushion Chairs' : 'Event Seating Chairs',
      recommendedQty: g,
      reason: `1 seat per guest (${g} guests)`,
    },
    {
      categorySlug: 'tables',
      label: 'Round / Banquet Dining Tables',
      recommendedQty: Math.max(4, Math.ceil(g / 10)),
      reason: '1 table per 10 guests',
    },
    {
      categorySlug: 'tents-shamiana',
      label: isWeddingOrEngagement ? 'Grand Wedding Pandal / German Tent' : 'Waterproof Event Tent / Canopy',
      recommendedQty: Math.max(1, Math.ceil(g / 250)),
      reason: `Covers ~${Math.ceil(g * 12)} sq.ft seating & dining area`,
    },
    {
      categorySlug: 'utensils',
      label: 'Buffet Chafing Dishes & Serving Sets',
      recommendedQty: Math.max(6, Math.ceil(g / 25)),
      reason: 'Complete buffet line for all guests',
    },
    {
      categorySlug: 'dining-equipment',
      label: 'SS Dinner Plates & Cutlery Sets',
      recommendedQty: g,
      reason: `Full dining count for ${g} guests`,
    },
    {
      categorySlug: 'lighting',
      label: 'LED Flood, Par & Decorative String Lights',
      recommendedQty: Math.max(4, Math.ceil(g / 50)),
      reason: 'Illumination for main tent, entrance & dining',
    },
    {
      categorySlug: 'coolers-fans',
      label: 'High-Speed Pedestal Fans / Mist Coolers',
      recommendedQty: Math.max(2, Math.ceil(g / 60)),
      reason: 'Comfort ventilation for guests',
    },
    {
      categorySlug: 'carpets-mats',
      label: 'Red / Green Event Carpet Rolls (sq.ft / rolls)',
      recommendedQty: Math.max(2, Math.ceil(g / 100)),
      reason: 'Walkway and seating floor coverage',
    },
  ];

  if (isStageHeavy) {
    items.push({
      categorySlug: 'stage-equipment',
      label: 'Modular Event Stage & Backdrop Truss',
      recommendedQty: 1,
      reason: `Main stage for ${eventType} ceremonies & speeches`,
    });
    items.push({
      categorySlug: 'sound-systems',
      label: 'PA Sound System & Wireless Mics',
      recommendedQty: 1,
      reason: 'Clear audio coverage for announcements & music',
    });
  }

  if (isWeddingOrEngagement) {
    items.push({
      categorySlug: 'decorations',
      label: 'Mandap / Stage Floral & Backdrop Decor',
      recommendedQty: 1,
      reason: 'Signature centerpiece decor',
    });
  }

  if (g >= 200) {
    items.push({
      categorySlug: 'generators',
      label: 'Silent Diesel Generator (25-62 kVA)',
      recommendedQty: 1,
      reason: 'Uninterrupted power backup for lighting & audio',
    });
    items.push({
      categorySlug: 'cooking-equipment',
      label: 'Jumbo Cooking Vessels & Gas Burners',
      recommendedQty: Math.max(4, Math.ceil(g / 80)),
      reason: 'On-site catering capacity',
    });
  }

  return items;
}
