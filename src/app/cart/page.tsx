'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Minus,
  Plus,
  ShoppingCart,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { calculateRentalBreakdown, calculateStudioPackagePrice, getCateringRateForGuests } from '@/services/pricing';
import { CartItem } from '@/types';
import { daysBetween, formatINR } from '@/utils/format';

export default function CartPage() {
  const { user, refreshCart, toast } = useApp();
  const router = useRouter();
  const [items, setItems] = useState<Array<CartItem & { availability?: { availableQuantity: number; isBookable: boolean } }>>([]);
  const [savedItems, setSavedItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCart = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/cart');
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
        setSavedItems(d.savedItems || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCart();
  }, [loadCart, user]);

  const updateItem = async (id: string, patch: Record<string, unknown>) => {
    const res = await fetch('/api/cart', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast(d.error || 'Update failed', 'error');
      return;
    }
    await loadCart();
    await refreshCart();
  };

  const removeItem = async (id: string) => {
    await fetch(`/api/cart?id=${id}`, { method: 'DELETE' });
    await loadCart();
    await refreshCart();
    toast('Item removed from cart', 'info');
  };

  if (!user && !loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <ShoppingCart className="w-12 h-12 text-blue-600 mx-auto" />
        <h1 className="text-2xl font-extrabold text-slate-900">Sign in to view your Karya Nirvahak Cart</h1>
        <p className="text-sm text-slate-500">Save items from multiple nearby shops and lock your rental dates.</p>
        <Link href="/auth" className="inline-block px-6 py-3 rounded-xl bg-blue-600 text-white font-bold text-sm">
          Sign In to Continue
        </Link>
      </div>
    );
  }

  // Group by shop
  const byShop = new Map<string, typeof items>();
  for (const item of items) {
    const list = byShop.get(item.shopId) || [];
    list.push(item);
    byShop.set(item.shopId, list);
  }

  let grandRental = 0;
  let grandDelivery = 0;
  let grandSetup = 0;
  let grandServiceTax = 0;
  let grandDeposit = 0;
  let grandTotal = 0;
  let grandAdvance = 0;
  let hasUnavailable = false;

  for (const [, shopItems] of byShop.entries()) {
    let shopRental = 0;
    let shopSetup = 0;
    let shopDeposit = 0;
    let maxItemDeliv = 0;
    for (const item of shopItems) {
      if (!item.product) continue;
      if (item.availability && (!item.availability.isBookable || item.quantity > item.availability.availableQuantity)) {
        hasUnavailable = true;
      }
      const days = daysBetween(item.startDate, item.endDate);
      const mult = item.product.pricingUnit === 'event' ? 1 : days;
      let unitRate = item.product.rentalPrice;
      if (item.product.listingType === 'catering') {
        unitRate = getCateringRateForGuests(item.product.cateringTiers, item.quantity, unitRate);
        const sel = item.specs?.selectedDishes || [];
        for (const d of item.product.cateringMenuItems || []) {
          if (d.extraPerPlate && sel.includes(d.name)) unitRate += d.extraPerPlate;
        }
      } else if (item.product.listingType === 'studio') {
        unitRate = calculateStudioPackagePrice(
          unitRate,
          item.specs?.studioDuration,
          item.product.studioAddons,
          item.specs?.selectedAddons
        );
      }
      shopRental += unitRate * item.quantity * mult;
      if (item.specs?.includeSetup) shopSetup += item.product.setupCharge;
      shopDeposit +=
        item.product.listingType === 'catering' || item.product.listingType === 'studio'
          ? item.product.securityDeposit
          : item.product.securityDeposit * item.quantity;
      maxItemDeliv = Math.max(maxItemDeliv, item.product.deliveryCharge || 0);
    }
    const shop = shopItems[0].shop;
    const baseDeliv = shop?.deliveryBaseCharge || 300;
    const freeAbove = shop?.freeDeliveryAbove || 15000;
    const deliv = shopRental >= freeAbove ? 0 : Math.max(baseDeliv, maxItemDeliv);

    const bd = calculateRentalBreakdown({
      rentalPrice: shopRental,
      pricingUnit: 'event',
      quantity: 1,
      rentalDays: 1,
      deliveryCharge: deliv,
      setupCharge: shopSetup,
      securityDepositPerUnit: shopDeposit,
    });
    grandRental += bd.rentalCharges;
    grandDelivery += bd.deliveryCharges;
    grandSetup += bd.setupCharges;
    grandServiceTax += bd.serviceCharges + bd.taxAmount;
    grandDeposit += bd.securityDeposit;
    grandTotal += bd.totalAmount;
    grandAdvance += bd.advanceRequired;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-slate-900">
          Your Multi-Shop Rental Cart ({items.length})
        </h1>
        <Link href="/explore" className="text-xs font-bold text-blue-600 hover:underline">
          + Add More Items
        </Link>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-slate-200 animate-pulse" />
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <div className="text-4xl">🛒</div>
          <h2 className="text-lg font-bold text-slate-900">Your rental cart is empty</h2>
          <p className="text-sm text-slate-500">
            Browse nearby shops or use Build My Event to add an entire event package in one click.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/explore" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">
              Browse Rental Items
            </Link>
            <Link href="/build-event" className="px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-bold">
              Build My Event
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Shop-grouped Cart Items */}
          <div className="lg:col-span-8 space-y-5">
            {Array.from(byShop.entries()).map(([shopId, shopItems]) => {
              const shop = shopItems[0].shop;
              return (
                <div key={shopId} className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Store className="w-4 h-4 text-blue-600" />
                      <Link href={`/shops/${shopId}`} className="font-bold text-sm text-slate-900 hover:text-blue-600">
                        {shop?.name}
                      </Link>
                      <span className="text-xs text-slate-500">({shop?.area})</span>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                      <Truck className="w-3 h-3" /> Separate Shop Fulfillment • Free delivery above {formatINR(shop?.freeDeliveryAbove || 15000)}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {shopItems.map((item) => {
                      const p = item.product;
                      if (!p) return null;
                      const days = daysBetween(item.startDate, item.endDate);
                      const lineRent = p.rentalPrice * item.quantity * (p.pricingUnit === 'event' ? 1 : days);
                      const lineDep = p.securityDeposit * item.quantity;
                      const availQty = item.availability?.availableQuantity ?? p.availableQuantity;
                      const isOver = item.quantity > availQty || item.availability?.isBookable === false;

                      return (
                        <div key={item.id} className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4">
                          <img
                            src={p.images[0]}
                            alt={p.name}
                            className="w-24 h-24 rounded-2xl object-cover border border-slate-200 shrink-0"
                          />
                          <div className="flex-1 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <Link href={`/products/${p.id}`} className="font-bold text-sm sm:text-base text-slate-900 hover:text-blue-600">
                                  {p.name}
                                </Link>
                                <div className="text-xs text-slate-500 mt-0.5">
                                  {formatINR(p.rentalPrice)}/{p.pricingUnit} • Deposit {formatINR(p.securityDeposit)}/unit
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="font-extrabold text-base text-slate-900">{formatINR(lineRent)}</div>
                                <div className="text-[11px] text-violet-700 font-semibold">+ {formatINR(lineDep)} deposit</div>
                              </div>
                            </div>

                            {isOver && (
                              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold flex items-center gap-1.5">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                Only {availQty} available for {item.startDate} → {item.endDate}. Please reduce quantity or change dates.
                              </div>
                            )}

                            {/* Inline Date & Qty Controls */}
                            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                              <div className="flex items-center border border-slate-300 rounded-xl bg-white">
                                <button
                                  type="button"
                                  onClick={() => updateItem(item.id, { quantity: Math.max(p.minQuantity, item.quantity - (p.minQuantity >= 10 ? 10 : 1)) })}
                                  className="p-1.5 hover:bg-slate-100 cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="px-3 font-bold">{item.quantity}</span>
                                <button
                                  type="button"
                                  onClick={() => updateItem(item.id, { quantity: item.quantity + (p.minQuantity >= 10 ? 10 : 1) })}
                                  className="p-1.5 hover:bg-slate-100 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <input
                                  type="date"
                                  value={item.startDate}
                                  onChange={(e) => updateItem(item.id, { startDate: e.target.value })}
                                  className="px-2 py-1 rounded-lg border border-slate-200"
                                />
                                <span>→</span>
                                <input
                                  type="date"
                                  value={item.endDate}
                                  min={item.startDate}
                                  onChange={(e) => updateItem(item.id, { endDate: e.target.value })}
                                  className="px-2 py-1 rounded-lg border border-slate-200"
                                />
                                <span className="text-slate-500">({days}d)</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-4 pt-1 text-xs font-semibold">
                              <button
                                type="button"
                                onClick={() => updateItem(item.id, { savedForLater: true })}
                                className="text-slate-600 hover:text-blue-600 flex items-center gap-1 cursor-pointer"
                              >
                                <Bookmark className="w-3.5 h-3.5" /> Save for Later
                              </button>
                              <button
                                type="button"
                                onClick={() => removeItem(item.id)}
                                className="text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Summary Box */}
          <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4 sticky top-28">
            <h2 className="font-extrabold text-lg text-slate-900 border-b border-slate-100 pb-3">
              Price Summary ({byShop.size} Shop{byShop.size > 1 ? 's' : ''})
            </h2>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Item Rental Charges</span>
                <span className="font-bold text-slate-900">{formatINR(grandRental)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Delivery Charges ({byShop.size} shop dispatch)</span>
                <span className="font-bold text-slate-900">{formatINR(grandDelivery)}</span>
              </div>
              {grandSetup > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Installation &amp; Setup</span>
                  <span className="font-bold text-slate-900">{formatINR(grandSetup)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Service Fee &amp; GST (5%)</span>
                <span className="font-bold text-slate-900">{formatINR(grandServiceTax)}</span>
              </div>
              <div className="flex justify-between text-violet-700 font-semibold">
                <span>Refundable Security Deposit</span>
                <span>{formatINR(grandDeposit)}</span>
              </div>
              <div className="border-t border-slate-200 pt-2.5 flex justify-between text-base font-extrabold text-slate-900">
                <span>Total Booking Amount</span>
                <span>{formatINR(grandTotal)}</span>
              </div>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-xs space-y-1">
              <div className="flex justify-between font-bold text-emerald-900">
                <span>Advance Payable Now</span>
                <span className="text-base">{formatINR(grandAdvance)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Remaining Payable on Delivery</span>
                <span className="font-semibold">{formatINR(grandTotal - grandAdvance)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={hasUnavailable}
              onClick={() => router.push('/checkout')}
              className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow transition cursor-pointer disabled:opacity-50"
            >
              Proceed to Checkout <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Saved for Later */}
      {savedItems.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-bold text-base text-slate-900">Saved for Later ({savedItems.length})</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedItems.map((item) => (
              <div key={item.id} className="border border-slate-200 rounded-2xl p-3 flex items-center gap-3">
                <img src={item.product?.images[0]} alt="" className="w-16 h-16 rounded-xl object-cover" />
                <div className="flex-1 min-w-0 text-xs">
                  <div className="font-bold truncate">{item.product?.name}</div>
                  <div className="text-slate-500">Qty: {item.quantity} • {formatINR(item.product?.rentalPrice || 0)}</div>
                  <div className="flex gap-3 mt-1.5 font-semibold">
                    <button
                      type="button"
                      onClick={() => updateItem(item.id, { savedForLater: false })}
                      className="text-blue-600 cursor-pointer"
                    >
                      Move to Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-rose-600 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
