'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Tag,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { COD_HANDLING_FEE, calculateRentalBreakdown, calculateStudioPackagePrice, getCateringRateForGuests } from '@/services/pricing';
import { CartItem } from '@/types';
import { daysBetween, formatINR } from '@/utils/format';

export default function CheckoutPage() {
  const { user, location, refreshCart, refreshNotifications, toast } = useApp();
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('');
  const [deliveryPincode, setDeliveryPincode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('PhonePe');
  const [upiId, setUpiId] = useState('');
  const [utrRef, setUtrRef] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardDigits, setCardDigits] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState<{ percent: number; max: number; min: number } | null>(null);

  const [confirmedOrders, setConfirmedOrders] = useState<
    Array<{ id: string; orderNumber: string; shopName: string; advancePaid: number; totalAmount: number }>
  >([]);

  useEffect(() => {
    if (user) {
      setCustomerName((v) => v || user.name);
      setCustomerPhone((v) => v || user.phone);
      setDeliveryAddress((v) => v || user.address || `${location.area}, ${location.city}`);
      setDeliveryCity((v) => v || user.city || location.city);
      setDeliveryPincode((v) => v || user.pincode || location.pincode);
    }
  }, [user, location]);

  useEffect(() => {
    fetch('/api/cart')
      .then((r) => r.json())
      .then((d) => setItems(d.items || []))
      .finally(() => setLoading(false));
  }, []);

  const byShop = new Map<string, CartItem[]>();
  for (const item of items) {
    const list = byShop.get(item.shopId) || [];
    list.push(item);
    byShop.set(item.shopId, list);
  }

  let totalRental = 0;
  let totalDeliv = 0;
  let totalSetup = 0;
  let totalCod = 0;
  let totalServiceTax = 0;
  let totalDiscount = 0;
  let totalDeposit = 0;
  let grandTotal = 0;
  let advanceRequired = 0;

  let shopIdxCount = 0;
  for (const [, shopItems] of byShop.entries()) {
    shopIdxCount += 1;
    let sRental = 0;
    let sSetup = 0;
    let sDeposit = 0;
    let maxD = 0;
    for (const item of shopItems) {
      if (!item.product) continue;
      const days = daysBetween(item.startDate, item.endDate);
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
      sRental += unitRate * item.quantity * (item.product.pricingUnit === 'event' ? 1 : days);
      if (item.specs?.includeSetup) sSetup += item.product.setupCharge;
      sDeposit +=
        item.product.listingType === 'catering' || item.product.listingType === 'studio'
          ? item.product.securityDeposit
          : item.product.securityDeposit * item.quantity;
      maxD = Math.max(maxD, item.product.deliveryCharge || 0);
    }
    const shop = shopItems[0].shop;
    const deliv = sRental >= (shop?.freeDeliveryAbove || 15000) ? 0 : Math.max(shop?.deliveryBaseCharge || 300, maxD);
    const eligible = couponDiscount && sRental >= couponDiscount.min;
    const bd = calculateRentalBreakdown({
      rentalPrice: sRental,
      pricingUnit: 'event',
      quantity: 1,
      rentalDays: 1,
      deliveryCharge: deliv,
      setupCharge: sSetup,
      securityDepositPerUnit: sDeposit,
      paymentMethod: shopIdxCount === 1 ? paymentMethod : paymentMethod,
      discountPercent: eligible ? couponDiscount.percent : 0,
      maxDiscount: eligible ? couponDiscount.max : 0,
    });
    totalRental += bd.rentalCharges;
    totalDeliv += bd.deliveryCharges;
    totalSetup += bd.setupCharges;
    totalCod += bd.codCharge;
    totalServiceTax += bd.serviceCharges + bd.taxAmount;
    totalDiscount += bd.discountAmount;
    totalDeposit += bd.securityDeposit;
    grandTotal += bd.totalAmount;
    advanceRequired += bd.advanceRequired;
  }

  const upiDeepLink = `upi://pay?pa=karyanirvahak@upi&pn=Karya%20Nirvahak&am=${advanceRequired}&cu=INR&tn=${encodeURIComponent('Event Advance Booking')}`;

  useEffect(() => {
    if (paymentMethod === 'QR Scanner' && advanceRequired > 0) {
      QRCode.toDataURL(upiDeepLink, { width: 220, margin: 1 })
        .then((url) => setQrDataUrl(url))
        .catch(() => setQrDataUrl(''));
    }
  }, [paymentMethod, advanceRequired, upiDeepLink]);

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    const res = await fetch(`/api/coupons?code=${encodeURIComponent(couponCode.trim())}&subtotal=${totalRental}`);
    const d = await res.json();
    if (!res.ok) {
      toast(d.error || 'Coupon not applicable', 'error');
      setCouponDiscount(null);
      return;
    }
    setCouponDiscount({
      percent: d.coupon.discount_percent,
      max: d.coupon.max_discount,
      min: d.coupon.min_order,
    });
    toast(`Coupon ${d.coupon.code} applied!`, 'success');
  };

  const handlePayAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentMethod === 'Debit Card') {
      const cleanDigits = cardDigits.replace(/\D/g, '');
      if (cleanDigits.length < 12 || !cardHolder.trim() || !cardExpiry.trim() || cardCvv.length < 3) {
        toast('Please enter valid Debit Card holder name, card number, expiry, and CVV.', 'error');
        return;
      }
    }
    setSubmitting(true);
    try {
      const idempotencyKey = `idem_${Date.now()}_${user?.id}`;
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          deliveryAddress,
          deliveryCity,
          deliveryPincode,
          paymentMethod,
          upiId: ['PhonePe', 'Google Pay', 'BHIM UPI'].includes(paymentMethod) ? upiId : undefined,
          utrRef: paymentMethod === 'QR Scanner' ? utrRef : undefined,
          cardLast4: paymentMethod === 'Debit Card' ? cardDigits.replace(/\D/g, '').slice(-4) : undefined,
          couponCode: couponDiscount ? couponCode : '',
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Order checkout failed', 'error');
        return;
      }
      setConfirmedOrders(data.orders || []);
      await refreshCart();
      await refreshNotifications();
      toast('Advance payment successful! Booking confirmed.', 'success');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrders.length > 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10">
        <div className="bg-white rounded-3xl border border-emerald-200 shadow-lg p-6 sm:p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Your rental order has been confirmed!
          </h1>
          <p className="text-sm text-slate-600">
            Advance payment was processed securely and your event inventory is locked for your dates.
          </p>

          <div className="space-y-3 text-left">
            {confirmedOrders.map((ord) => (
              <div key={ord.id} className="bg-slate-50 rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500">Order ID</div>
                  <div className="text-lg font-black text-blue-700">{ord.orderNumber}</div>
                  <div className="text-xs font-semibold text-slate-700">{ord.shopName}</div>
                </div>
                <div className="text-right text-xs">
                  <div>Advance Paid: <strong className="text-emerald-700">{formatINR(ord.advancePaid)}</strong></div>
                  <div>Remaining: <strong>{formatINR(ord.totalAmount - ord.advancePaid)}</strong></div>
                  <Link href={`/orders/${ord.id}`} className="inline-block mt-1.5 text-blue-600 font-bold hover:underline">
                    Track Order →
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href="/orders" className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm">
              Track All Orders
            </Link>
            <Link href="/" className="px-6 py-3 rounded-xl border border-slate-200 text-slate-700 font-bold text-sm">
              Continue Browsing
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!loading && items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-3">
        <h1 className="text-xl font-bold">No items in cart to checkout</h1>
        <Link href="/explore" className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold">
          Explore Rental Items
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handlePayAdvance} className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-5">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="font-extrabold text-lg text-slate-900">1. Event Delivery Address &amp; Contact</h2>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Recipient Name *</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Mobile Number *</label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Venue / Delivery Street Address *</label>
            <textarea
              required
              rows={2}
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="Function hall name, plot/door no, landmark..."
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">City *</label>
              <input
                type="text"
                required
                value={deliveryCity}
                onChange={(e) => setDeliveryCity(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">PIN Code *</label>
              <input
                type="text"
                required
                value={deliveryPincode}
                onChange={(e) => setDeliveryPincode(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
          </div>
        </div>

        {/* Payment Method */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-lg text-slate-900">2. Advance Payment Gateway</h2>
            <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" /> 256-bit Secured
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {[
              { id: 'PhonePe', label: 'PhonePe UPI', sub: 'Instant UPI App', icon: Smartphone },
              { id: 'Google Pay', label: 'Google Pay', sub: 'GPay UPI Intent', icon: Smartphone },
              { id: 'BHIM UPI', label: 'BHIM UPI', sub: 'All Bank UPI IDs', icon: ShieldCheck },
              { id: 'Debit Card', label: 'Debit Card', sub: 'Visa / RuPay / Master', icon: CreditCard },
              { id: 'QR Scanner', label: 'QR Scanner', sub: 'Scan & Pay Any UPI', icon: QrCode },
              { id: 'Cash on Delivery', label: 'Cash on Delivery', sub: `+₹${COD_HANDLING_FEE} Extra Charge`, icon: Banknote },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaymentMethod(m.id)}
                className={`p-3.5 rounded-2xl border text-left text-xs font-bold flex flex-col gap-1 cursor-pointer transition ${
                  paymentMethod === m.id
                    ? m.id === 'Cash on Delivery'
                      ? 'border-amber-500 bg-amber-50 text-amber-900 ring-2 ring-amber-200'
                      : 'border-blue-600 bg-blue-50 text-blue-800 ring-2 ring-blue-100'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <m.icon className="w-5 h-5" />
                <div>{m.label}</div>
                <div className={`text-[10px] font-semibold ${m.id === 'Cash on Delivery' ? 'text-amber-700' : 'text-slate-500'}`}>
                  {m.sub}
                </div>
              </button>
            ))}
          </div>

          {['PhonePe', 'Google Pay', 'BHIM UPI'].includes(paymentMethod) && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800">{paymentMethod} Verification</span>
                <a
                  href={
                    paymentMethod === 'PhonePe'
                      ? upiDeepLink.replace('upi://', 'phonepe://')
                      : paymentMethod === 'Google Pay'
                      ? upiDeepLink.replace('upi://', 'tez://upi/')
                      : upiDeepLink
                  }
                  className="text-blue-600 font-bold hover:underline"
                >
                  Open {paymentMethod} App →
                </a>
              </div>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder={
                  paymentMethod === 'PhonePe'
                    ? 'Enter PhonePe UPI ID (e.g., 9876543210@ybl)'
                    : paymentMethod === 'Google Pay'
                    ? 'Enter Google Pay UPI ID (e.g., name@okicici)'
                    : 'Enter BHIM UPI ID (e.g., 9876543210@upi)'
                }
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>
          )}

          {paymentMethod === 'Debit Card' && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3 text-xs">
              <div className="font-bold text-slate-800">Debit Card Details (Encrypted — Only Last 4 Digits Stored)</div>
              <input
                type="text"
                value={cardHolder}
                onChange={(e) => setCardHolder(e.target.value)}
                placeholder="Cardholder Name"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={19}
                value={cardDigits}
                onChange={(e) => setCardDigits(e.target.value.replace(/[^\d\s]/g, ''))}
                placeholder="Debit Card Number (16 digits)"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-mono"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  maxLength={5}
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(e.target.value)}
                  placeholder="MM/YY"
                  className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                />
                <input
                  type="password"
                  maxLength={4}
                  value={cardCvv}
                  onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                  placeholder="CVV"
                  className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                />
              </div>
            </div>
          )}

          {paymentMethod === 'QR Scanner' && (
            <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4 text-xs">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="UPI QR Code for Advance Payment"
                  className="w-36 h-36 rounded-xl border border-slate-200 bg-white p-1.5 shrink-0"
                />
              )}
              <div className="flex-1 space-y-2 w-full">
                <div className="font-extrabold text-sm text-slate-900">
                  Scan QR with PhonePe, GPay, Paytm or BHIM
                </div>
                <p className="text-slate-600">
                  Pay exact advance of <strong className="text-blue-700">{formatINR(advanceRequired)}</strong> to{' '}
                  <span className="font-mono font-bold">karyanirvahak@upi</span>
                </p>
                <input
                  type="text"
                  value={utrRef}
                  onChange={(e) => setUtrRef(e.target.value)}
                  placeholder="Optional: Enter 12-digit UPI UTR / Reference No."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
            </div>
          )}

          {paymentMethod === 'Cash on Delivery' && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-xs text-amber-900 space-y-1">
              <div className="font-extrabold text-sm">Cash on Delivery Selected (+₹{COD_HANDLING_FEE}/shop handling fee)</div>
              <p>
                Additional COD handling &amp; doorstep collection charges of <strong>{formatINR(totalCod)}</strong> are
                added to your total. Pay <strong>{formatINR(grandTotal)}</strong> directly to the delivery partner upon arrival.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Right Summary */}
      <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4 sticky top-28">
        <h2 className="font-extrabold text-lg text-slate-900">Complete Price Breakdown</h2>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Tag className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Promo code (e.g. FESTIVE15)"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={applyCoupon}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
          >
            Apply
          </button>
        </div>

        <div className="space-y-2 text-xs border-t border-slate-100 pt-3">
          <div className="flex justify-between">
            <span className="text-slate-600">Item Rental Charges</span>
            <span className="font-bold">{formatINR(totalRental)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Delivery Charges</span>
            <span className="font-bold">{formatINR(totalDeliv)}</span>
          </div>
          {totalSetup > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-600">Setup &amp; Installation</span>
              <span className="font-bold">{formatINR(totalSetup)}</span>
            </div>
          )}
          {totalCod > 0 && (
            <div className="flex justify-between text-amber-800 font-bold">
              <span>COD Cash Handling Charges</span>
              <span>+ {formatINR(totalCod)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-slate-600">Service Charges &amp; GST</span>
            <span className="font-bold">{formatINR(totalServiceTax)}</span>
          </div>
          {totalDiscount > 0 && (
            <div className="flex justify-between text-emerald-700 font-bold">
              <span>Coupon Discount</span>
              <span>- {formatINR(totalDiscount)}</span>
            </div>
          )}
          <div className="flex justify-between text-violet-700 font-semibold">
            <span>Refundable Security Deposit</span>
            <span>{formatINR(totalDeposit)}</span>
          </div>
          <div className="border-t border-slate-200 pt-2.5 flex justify-between text-base font-extrabold text-slate-900">
            <span>Total Amount</span>
            <span>{formatINR(grandTotal)}</span>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-1.5 text-xs">
          <div className="flex justify-between text-sm font-extrabold text-blue-900">
            <span>Advance Payment Required Now</span>
            <span>{formatINR(advanceRequired)}</span>
          </div>
          <div className="flex justify-between text-blue-700">
            <span>Remaining Payable (on Delivery)</span>
            <span className="font-bold">{formatINR(grandTotal - advanceRequired)}</span>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || items.length === 0}
          className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow transition cursor-pointer disabled:opacity-50"
        >
          {submitting
            ? 'Confirming Order...'
            : paymentMethod === 'Cash on Delivery'
            ? `Confirm Cash on Delivery (${formatINR(grandTotal)} on Delivery)`
            : `Pay Advance ${formatINR(advanceRequired)} via ${paymentMethod}`}
        </button>
      </div>
    </form>
  );
}
