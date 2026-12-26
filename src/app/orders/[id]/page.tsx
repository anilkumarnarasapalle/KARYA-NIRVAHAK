'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  KeyRound,
  MessageSquare,
  Phone,
  ShieldAlert,
  Star,
  Truck,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { ImageUploader } from '@/components/ImageUploader';
import { ORDER_STATUS_PIPELINE, Order } from '@/types';
import { getDeliveryExecProgress, getDeliveryVerificationPin } from '@/utils/delivery';
import { formatINR, formatShortDate } from '@/utils/format';

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const { toast } = useApp();

  const [order, setOrder] = useState<Order | null>(null);
  const [hasReviewed, setHasReviewed] = useState(false);
  const [submittedReview, setSubmittedReview] = useState<{
    overall_rating: number;
    comment: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const [modNote, setModNote] = useState('');
  const [showModBox, setShowModBox] = useState(false);

  // Review state
  const [shopRating, setShopRating] = useState(5);
  const [productRating, setProductRating] = useState(5);
  const [deliveryRating, setDeliveryRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewImages, setReviewImages] = useState<string[]>([]);

  // Complaint / Dispute state
  const [showDispute, setShowDispute] = useState(false);
  const [disputeSubject, setDisputeSubject] = useState('');
  const [disputeDesc, setDisputeDesc] = useState('');
  const [disputeImages, setDisputeImages] = useState<string[]>([]);

  const loadOrder = useCallback(async () => {
    const res = await fetch(`/api/orders/${params.id}`);
    if (res.ok) {
      const d = await res.json();
      setOrder(d.order);
      setHasReviewed(Boolean(d.hasReviewed));
      setSubmittedReview(d.review || null);
    }
    setLoading(false);
  }, [params.id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleAction = async (action: string, payload: Record<string, unknown> = {}) => {
    const res = await fetch(`/api/orders/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast(d.error || 'Action failed', 'error');
      return;
    }
    toast('Order updated!', 'success');
    loadOrder();
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: order?.id,
        shopRating,
        productRating,
        deliveryRating,
        comment: reviewComment,
        images: reviewImages,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast(d.error || 'Review failed', 'error');
      return;
    }
    toast('Thank you! Your order rating has been saved.', 'success');
    setHasReviewed(true);
    loadOrder();
  };

  const submitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/complaints', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: order?.id,
        shopId: order?.shopId,
        type: 'damage_dispute',
        subject: disputeSubject,
        description: disputeDesc,
        evidenceImages: disputeImages,
      }),
    });
    if (res.ok) {
      toast('Dispute submitted to Admin for resolution.', 'success');
      setShowDispute(false);
      setDisputeSubject('');
      setDisputeDesc('');
      setDisputeImages([]);
    }
  };

  if (loading) return <div className="max-w-5xl mx-auto p-8 text-sm text-slate-500">Loading order details...</div>;
  if (!order) return <div className="max-w-5xl mx-auto p-12 text-center font-bold">Order not found.</div>;

  const currentIdx = ORDER_STATUS_PIPELINE.indexOf(order.status);
  const canCancel = !['Out for Delivery', 'Delivered', 'Event Completed', 'Pickup Scheduled', 'Items Returned', 'Order Completed', 'Cancelled', 'Rejected'].includes(order.status);
  const canReview = !hasReviewed;
  const deliveryPin = getDeliveryVerificationPin(order.id, order.orderNumber);
  const execProgress = getDeliveryExecProgress(order);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/orders" className="text-xs font-bold text-blue-600 hover:underline">
            ← Back to All Orders
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
            Order {order.orderNumber}
          </h1>
          <div className="text-xs text-slate-500">
            Shop: <Link href={`/shops/${order.shopId}`} className="font-bold text-slate-800 hover:underline">{order.shopName}</Link> • Transaction: {order.transactionRef}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/messages?shopId=${order.shopId}`}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50"
          >
            <MessageSquare className="w-4 h-4 text-blue-600" /> Message Shop
          </Link>
          {order.remainingAmount > 0 && order.status !== 'Cancelled' && order.status !== 'Rejected' && (
            <button
              type="button"
              onClick={() => handleAction('pay_remaining', { method: 'UPI' })}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <CreditCard className="w-4 h-4" /> Pay Balance {formatINR(order.remainingAmount)}
            </button>
          )}
        </div>
      </div>

      {/* 9-Step Order Tracking Pipeline */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base text-slate-900">Live Order &amp; Return Tracking</h2>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700">
            {order.status}
          </span>
        </div>

        {order.status === 'Cancelled' || order.status === 'Rejected' ? (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>
              This order was <strong>{order.status}</strong>. {order.cancellationReason}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-9 gap-2 pt-2">
            {ORDER_STATUS_PIPELINE.map((step, idx) => {
              const done = idx <= currentIdx;
              const active = idx === currentIdx;
              return (
                <div key={step} className="flex flex-col items-center text-center">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold mb-1.5 ${
                      done
                        ? active
                          ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                          : 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {done ? '✓' : idx + 1}
                  </div>
                  <span className={`text-[10px] leading-tight font-semibold ${done ? 'text-slate-900' : 'text-slate-400'}`}>
                    {step}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Delivery Executive Handover & Verification Card */}
        {order.status !== 'Cancelled' && order.status !== 'Rejected' && (
          <div className="bg-gradient-to-r from-indigo-50 via-blue-50 to-emerald-50 rounded-2xl p-4 border border-blue-200 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold text-slate-900">
                <Truck className="w-4 h-4 text-blue-600" />
                Delivery Executive &amp; Handover Verification
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-100 text-amber-950 border border-amber-300 font-black">
                <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                Handover PIN: <span className="font-mono text-sm tracking-wider">{deliveryPin}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
              {[
                { label: 'Receive Package', done: execProgress.packageReceived },
                { label: 'Check Delivery Data', done: execProgress.dataChecked },
                { label: 'Travel to Customer', done: execProgress.travelingToCustomer },
                { label: 'Contact Customer', done: execProgress.customerContacted },
                { label: 'Verify Delivery PIN', done: execProgress.deliveryVerified },
                { label: 'Hand Over & Confirm', done: execProgress.handedOver },
              ].map((st) => (
                <div
                  key={st.label}
                  className={`px-2 py-1.5 rounded-xl border text-[10px] font-bold text-center ${
                    st.done
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white/80 text-slate-500 border-slate-200'
                  }`}
                >
                  {st.done ? '✓ ' : ''}
                  {st.label}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {order.deliveryPersonName ? (
                <div className="flex flex-wrap items-center gap-3 text-blue-950 font-semibold">
                  <span>
                    Executive: <strong>{order.deliveryPersonName}</strong>
                  </span>
                  {order.deliveryPersonPhone && (
                    <a
                      href={`tel:${order.deliveryPersonPhone}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700"
                    >
                      <Phone className="w-3 h-3" /> Call {order.deliveryPersonPhone}
                    </a>
                  )}
                </div>
              ) : (
                <span className="text-slate-600">
                  Share your 4-digit Handover PIN <strong>{deliveryPin}</strong> with the Delivery Executive upon arrival.
                </span>
              )}

              {(order.status === 'Out for Delivery' || order.status === 'Items Being Prepared') && (
                <button
                  type="button"
                  onClick={() => void handleAction('confirm_delivery_received')}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer"
                >
                  ✓ Confirm Delivery Received
                </button>
              )}
            </div>
          </div>
        )}

        {/* Timeline Log */}
        <div className="border-t border-slate-100 pt-3 space-y-2">
          <div className="text-xs font-bold text-slate-500 uppercase">Status Updates</div>
          {order.timeline.map((t, i) => (
            <div key={i} className="flex items-start gap-2.5 text-xs">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
              <div>
                <span className="font-bold text-slate-900">{t.status}</span>{' '}
                <span className="text-slate-400">({t.timestamp})</span> —{' '}
                <span className="text-slate-600">{t.note}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Customer Actions */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          {canCancel && (
            <button
              type="button"
              onClick={() => handleAction('cancel', { reason: 'Customer requested cancellation' })}
              className="px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
            >
              Cancel Order
            </button>
          )}
          {order.status !== 'Order Completed' && order.status !== 'Cancelled' && (
            <button
              type="button"
              onClick={() => setShowModBox(!showModBox)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold cursor-pointer"
            >
              Request Modification
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowDispute(!showDispute)}
            className="px-3.5 py-2 rounded-xl border border-amber-200 text-amber-800 hover:bg-amber-50 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" /> Report Issue / Deposit Dispute
          </button>
        </div>

        {showModBox && (
          <div className="flex gap-2 pt-2">
            <input
              type="text"
              value={modNote}
              onChange={(e) => setModNote(e.target.value)}
              placeholder="e.g., Please shift delivery time to 7:00 AM or add 20 chairs..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                handleAction('request_modification', { note: modNote });
                setShowModBox(false);
                setModNote('');
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
            >
              Send Request
            </button>
          </div>
        )}
      </div>

      {/* Items & Financial Summary */}
      <div className="grid md:grid-cols-12 gap-5">
        <div className="md:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-bold text-base text-slate-900">Rented Items &amp; Schedule</h3>
          <div className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 space-y-1">
            <div><strong>Delivery:</strong> {formatShortDate(order.deliveryDate)} at {order.deliveryTime}</div>
            <div><strong>Pickup / Return:</strong> {formatShortDate(order.pickupDate)} at {order.pickupTime}</div>
            <div><strong>Venue:</strong> {order.deliveryAddress}, {order.deliveryCity} - {order.deliveryPincode}</div>
          </div>
          <div className="divide-y divide-slate-100">
            {(order.items || []).map((item) => (
              <div key={item.id} className="py-3 flex items-center gap-3">
                <img src={item.productImage} alt={item.productName} className="w-14 h-14 rounded-xl object-cover border" />
                <div className="flex-1 text-xs">
                  <div className="font-bold text-slate-900">{item.productName}</div>
                  <div className="text-slate-500">
                    Qty: {item.quantity} • {formatINR(item.unitPrice)}/{item.pricingUnit} × {item.rentalDays}d
                  </div>
                </div>
                <div className="text-right text-xs">
                  <div className="font-bold text-slate-900">{formatINR(item.lineRentalTotal)}</div>
                  <div className="text-violet-700">Dep: {formatINR(item.lineDeposit)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="md:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 space-y-2 text-xs">
          <h3 className="font-bold text-base text-slate-900 mb-2">Payment &amp; Deposit Breakdown</h3>
          <div className="flex justify-between"><span>Rental Charges</span><span className="font-bold">{formatINR(order.rentalSubtotal)}</span></div>
          <div className="flex justify-between"><span>Delivery Charges</span><span className="font-bold">{formatINR(order.deliveryCharge)}</span></div>
          {order.setupCharge > 0 && <div className="flex justify-between"><span>Setup Charges</span><span className="font-bold">{formatINR(order.setupCharge)}</span></div>}
          {(order.codCharge || 0) > 0 && (
            <div className="flex justify-between text-amber-700 font-bold">
              <span>COD Handling Charges</span>
              <span>+ {formatINR(order.codCharge || 0)}</span>
            </div>
          )}
          <div className="flex justify-between"><span>Service &amp; Tax</span><span className="font-bold">{formatINR(order.serviceCharge + order.taxAmount)}</span></div>
          <div className="flex justify-between text-violet-700 font-semibold"><span>Security Deposit</span><span>{formatINR(order.securityDeposit)}</span></div>
          <div className="border-t border-slate-200 pt-2 flex justify-between text-sm font-extrabold"><span>Total</span><span>{formatINR(order.totalAmount)}</span></div>
          <div className="flex justify-between text-emerald-700 font-bold"><span>Advance Paid</span><span>{formatINR(order.advancePaid)}</span></div>
          <div className="flex justify-between text-amber-700 font-bold"><span>Remaining Balance</span><span>{formatINR(order.remainingAmount)}</span></div>
          {order.depositSettledAmount !== undefined && order.depositSettledAmount > 0 && (
            <div className="mt-2 p-2.5 rounded-xl bg-emerald-50 text-emerald-800 font-semibold">
              Deposit Settled: {formatINR(order.depositSettledAmount)} refunded {order.damageDeduction ? `(₹${order.damageDeduction} deducted)` : ''}
            </div>
          )}
        </div>
      </div>

      {/* Dispute Form */}
      {showDispute && (
        <form onSubmit={submitDispute} className="bg-amber-50 border border-amber-200 rounded-3xl p-6 space-y-3">
          <h3 className="font-bold text-base text-amber-950">Submit Return / Service Dispute to Admin</h3>
          <input
            type="text"
            required
            placeholder="Issue Subject (e.g., Unfair damage deduction or missing item)"
            value={disputeSubject}
            onChange={(e) => setDisputeSubject(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-sm"
          />
          <textarea
            required
            rows={3}
            placeholder="Describe what happened..."
            value={disputeDesc}
            onChange={(e) => setDisputeDesc(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-sm"
          />
          <div>
            <div className="text-xs font-bold text-amber-900 mb-1.5">Upload Evidence Photos (Optional)</div>
            <ImageUploader images={disputeImages} onChange={setDisputeImages} label="Add Evidence" />
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer">
            Submit Dispute for Admin Review
          </button>
        </form>
      )}

      {/* Rating Requested on Every Order */}
      {canReview ? (
        <form id="rate" onSubmit={submitReview} className="bg-white rounded-3xl border border-blue-200 p-6 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-extrabold text-lg text-slate-900">Rate Your Order Experience</h3>
            <span className="text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1 rounded-full">
              ★ Rating Requested
            </span>
          </div>
          <div className="grid sm:grid-cols-3 gap-4 text-xs">
            {[
              { label: 'Shop Rating', val: shopRating, set: setShopRating },
              { label: 'Item Quality', val: productRating, set: setProductRating },
              { label: 'Delivery & Setup', val: deliveryRating, set: setDeliveryRating },
            ].map((r) => (
              <div key={r.label}>
                <div className="font-bold text-slate-700 mb-1">{r.label}</div>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => r.set(n)} className="cursor-pointer">
                      <Star className={`w-5 h-5 ${n <= r.val ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <textarea
            rows={3}
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            placeholder="Share your experience with shop communication, item cleanliness, or delivery (optional)..."
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <div>
            <div className="text-xs font-bold text-slate-700 mb-1.5">Upload Event Setup Photos (Optional)</div>
            <ImageUploader images={reviewImages} onChange={setReviewImages} label="Upload Photos" />
          </div>
          <button type="submit" className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm cursor-pointer">
            Submit Order Rating
          </button>
        </form>
      ) : (
        submittedReview && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-5 flex items-start justify-between gap-4">
            <div className="space-y-1 text-xs">
              <div className="font-extrabold text-emerald-900 flex items-center gap-1.5 text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Thank you for rating this order! ({submittedReview.overall_rating} ★)
              </div>
              <p className="text-emerald-800">{submittedReview.comment}</p>
            </div>
          </div>
        )
      )}
    </div>
  );
}
