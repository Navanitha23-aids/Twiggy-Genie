import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  HeartPulse,
  KeyRound,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Star,
  Utensils,
  XCircle,
} from 'lucide-react';
import { extractErrorMessage, ordersApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { Order } from '../types';
import { OrderStatusBadge } from '../components/Badges';
import { getCategoryPlaceholder, getDishImage } from '../utils/foodImages';

const TIMELINE = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'AWAITING_CONFIRMATION',
  'DELIVERED',
];

export const OrdersPage: React.FC = () => {
  const { notify } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);

  // Inline dispute form state
  const [disputeOrderId, setDisputeOrderId] = useState<string | null>(null);
  const [disputeType, setDisputeType] = useState<'NOT_RECEIVED' | 'RECEIVED_WITH_ISSUE'>('NOT_RECEIVED');
  const [disputeNote, setDisputeNote] = useState('');

  const load = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await ordersApi.list();
        setOrders(res.orders);
        setLastSynced(new Date());
      } catch (err) {
        if (!silent) notify(extractErrorMessage(err, 'Could not load orders.'), 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    load(false);
    const interval = setInterval(() => load(true), 8000);
    return () => clearInterval(interval);
  }, [load]);

  const handleCopyOtp = async (otp: string) => {
    try {
      await navigator.clipboard.writeText(otp);
      notify('Delivery OTP copied! Share it only after receiving your food.', 'info');
    } catch {
      notify(`Delivery OTP: ${otp}`, 'info');
    }
  };

  const handleConfirmReceived = async (orderId: string) => {
    setBusyId(orderId);
    try {
      const res = await ordersApi.customerConfirm(orderId);
      const rewardMsg = (res.rewards as { awarded?: boolean; points?: number })?.awarded
        ? ` You earned ${(res.rewards as { points?: number }).points} loyalty pts!`
        : '';
      notify(`Order confirmed delivered!${rewardMsg}`, 'success');
      load(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not confirm order receipt.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitDispute = async (e: React.FormEvent, orderId: string) => {
    e.preventDefault();
    if (disputeNote.trim().length < 5) {
      notify('Please describe the issue briefly (at least 5 characters).', 'warning');
      return;
    }
    setBusyId(orderId);
    try {
      await ordersApi.reportDispute(orderId, {
        dispute_type: disputeType,
        customer_report: disputeNote.trim(),
      });
      setDisputeOrderId(null);
      setDisputeNote('');
      notify('Delivery dispute submitted. Admin will review and resolve it shortly.', 'warning');
      load(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not submit dispute.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (orderId: string) => {
    if (!window.confirm(`Cancel order ${orderId}?`)) return;
    setBusyId(orderId);
    try {
      await ordersApi.cancel(orderId, 'Cancelled by customer');
      notify('Order cancelled.', 'info');
      load(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not cancel order.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkEaten = async (orderId: string) => {
    setBusyId(orderId);
    try {
      await ordersApi.markEaten(orderId);
      notify('Marked as eaten! Here are your gentle wellness reminders.', 'success');
      load(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not update order.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-teal">
            Two-Sided Delivery Confirmation
          </span>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-charcoal mt-0.5">
            Your Orders
          </h1>
          <p className="text-sm text-charcoal-500 mt-1">
            Orders are marked delivered only after your unique Delivery OTP is verified or you confirm receipt.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {lastSynced && (
            <span className="text-[11px] text-charcoal-500 bg-white border border-cream-300 px-3 py-1.5 rounded-full inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-teal" />
              Auto-sync · {lastSynced.toLocaleTimeString()}
            </span>
          )}
          <button onClick={() => load(true)} disabled={refreshing} className="btn-secondary py-2 px-3.5 text-xs">
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="bg-white border border-cream-300 rounded-2xl h-48 animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="surface-card p-12 text-center max-w-xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-forest-50 border border-forest/15 flex items-center justify-center mx-auto mb-4">
            <PackageCheck className="w-7 h-7 text-forest" />
          </div>
          <h3 className="font-display font-bold text-charcoal text-xl">No orders yet</h3>
          <p className="text-sm text-charcoal-500 mt-1.5 mb-6">
            Once you preview and confirm an order, it will appear here with your secure delivery OTP.
          </p>
          <Link to="/restaurants" className="btn-primary">
            Explore Restaurants
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const currentIdx = TIMELINE.indexOf(order.status);
            const canCancel = ['PLACED', 'ACCEPTED', 'PREPARING'].includes(order.status);
            const isTerminalNegative = order.status === 'CANCELLED' || order.status === 'REJECTED';
            const canReportDispute = ['OUT_FOR_DELIVERY', 'AWAITING_CONFIRMATION', 'DELIVERED'].includes(order.status);
            const hasOpenDispute = (order.disputes || []).some((d) =>
              ['OPEN', 'UNDER_REVIEW'].includes(d.status)
            );

            return (
              <div key={order.id} className="surface-card p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-display font-extrabold text-charcoal text-lg">
                        {order.restaurant_name}
                      </h3>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <div className="text-xs text-charcoal-500 mt-1">
                      Order ID:{' '}
                      <code className="text-forest bg-forest-50 px-1.5 py-0.5 rounded font-semibold">
                        {order.id}
                      </code>{' '}
                      · Placed {new Date(order.created_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display font-extrabold text-2xl text-forest">
                      ₹{order.total_amount.toFixed(2)}
                    </div>
                    {order.coupon_code && (
                      <div className="text-[11px] font-semibold text-teal">
                        Coupon: {order.coupon_code}
                      </div>
                    )}
                  </div>
                </div>

                {/* Secure Customer-Only Delivery OTP Card */}
                {order.delivery_otp && !order.delivery_otp_verified && (
                  <div className="rounded-2xl bg-teal-50 border-2 border-teal/35 p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-teal text-white flex items-center justify-center shrink-0">
                        <KeyRound className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-teal-900">
                          Your Secret Delivery OTP
                        </div>
                        <p className="text-xs text-teal-800 mt-0.5">
                          Share this code with the delivery partner <strong>only after</strong> you receive your food.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <code className="px-4 py-2 rounded-xl bg-white border border-teal/30 font-mono text-2xl font-extrabold tracking-[0.22em] text-forest shadow-sm">
                        {order.delivery_otp}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyOtp(order.delivery_otp!)}
                        className="btn-teal py-2.5 px-3 text-xs"
                        aria-label="Copy Delivery OTP"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Awaiting Customer Confirmation Banner */}
                {order.status === 'AWAITING_CONFIRMATION' && (
                  <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 space-y-3">
                    <div className="flex items-start gap-2.5 text-amber-900">
                      <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-sm font-bold">
                          Staff reported this order as delivered — please confirm
                        </div>
                        <p className="text-xs text-amber-800 mt-0.5">
                          {order.staff_delivery_claim_note ||
                            'The order stays in AWAITING CONFIRMATION until you confirm receipt or OTP is verified.'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handleConfirmReceived(order.id)}
                        className="btn-forest py-2 px-4 text-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Order Received
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDisputeOrderId(order.id);
                          setDisputeType('NOT_RECEIVED');
                        }}
                        className="btn-danger py-2 px-4 text-xs"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" /> I haven&apos;t received my order
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDisputeOrderId(order.id);
                          setDisputeType('RECEIVED_WITH_ISSUE');
                        }}
                        className="btn-secondary py-2 px-4 text-xs"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-accent" /> Order received but issue
                      </button>
                    </div>
                  </div>
                )}

                {/* Progress Bar */}
                {!isTerminalNegative && order.status !== 'DISPUTED' ? (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {TIMELINE.map((step, idx) => {
                      const done = idx <= currentIdx;
                      return (
                        <div key={step} className="space-y-1.5">
                          <div className={`h-2 rounded-full transition-all ${done ? 'bg-teal' : 'bg-cream-200'}`} />
                          <div
                            className={`text-[10px] truncate uppercase tracking-wide ${
                              done ? 'text-forest font-bold' : 'text-charcoal-400'
                            }`}
                          >
                            {step.replace(/_/g, ' ')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : order.status === 'DISPUTED' ? (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 font-medium flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                    Delivery dispute opened. Our Admin team is reviewing your report and the staff delivery claim.
                  </div>
                ) : (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 font-medium">
                    {order.status === 'REJECTED'
                      ? `Order rejected by restaurant${order.cancel_reason ? `: ${order.cancel_reason}` : '.'}`
                      : `Order cancelled${order.cancel_reason ? `: ${order.cancel_reason}` : '.'}`}
                  </div>
                )}

                {/* Items */}
                <div className="rounded-2xl bg-cream-50 border border-cream-200 p-4 space-y-2.5">
                  {(order.items_snapshot || []).map((item, i) => {
                    const thumb = getDishImage(item.image_url, item.dish_name, null, null);
                    return (
                      <div key={i} className="flex items-center justify-between gap-3 text-xs text-charcoal">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={thumb}
                            alt={item.dish_name}
                            onError={(e) => {
                              const img = e.currentTarget;
                              const fallback = getCategoryPlaceholder(null, item.dish_name);
                              if (img.src !== window.location.origin + fallback) img.src = fallback;
                            }}
                            className="w-10 h-10 rounded-xl object-cover shrink-0 border border-cream-200 bg-cream-200"
                          />
                          <span className="font-medium truncate">
                            {item.quantity}× {item.dish_name}
                          </span>
                        </div>
                        <span className="font-semibold text-forest shrink-0">
                          ₹{Number(item.line_total).toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                  <div className="border-t border-cream-200 pt-2 flex flex-wrap gap-x-4 text-[11px] text-charcoal-500">
                    <span>Subtotal: ₹{order.subtotal.toFixed(2)}</span>
                    <span>Delivery: ₹{order.delivery_fee.toFixed(2)}</span>
                    <span>Tax: ₹{order.tax_amount.toFixed(2)}</span>
                    {order.discount_amount > 0 && (
                      <span className="text-forest font-semibold">Discount: -₹{order.discount_amount.toFixed(2)}</span>
                    )}
                    {order.delivery_otp_verified && (
                      <span className="text-teal font-semibold">✓ Delivery verified</span>
                    )}
                  </div>
                </div>

                {/* Inline Dispute Form */}
                {disputeOrderId === order.id && (
                  <form
                    onSubmit={(e) => handleSubmitDispute(e, order.id)}
                    className="rounded-2xl bg-rose-50/70 border border-rose-200 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-rose-800">
                        Report Delivery Issue — {order.id}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDisputeOrderId(null)}
                        className="text-xs text-charcoal-500 hover:text-charcoal"
                      >
                        Cancel
                      </button>
                    </div>
                    <select
                      value={disputeType}
                      onChange={(e) =>
                        setDisputeType(e.target.value as 'NOT_RECEIVED' | 'RECEIVED_WITH_ISSUE')
                      }
                      className="input-field py-2 text-xs"
                    >
                      <option value="NOT_RECEIVED">I haven&apos;t received my order</option>
                      <option value="RECEIVED_WITH_ISSUE">Order received but issue (wrong/missing/damaged item)</option>
                    </select>
                    <textarea
                      required
                      rows={2}
                      value={disputeNote}
                      onChange={(e) => setDisputeNote(e.target.value)}
                      placeholder="Describe what happened so our admin team can investigate..."
                      className="input-field text-xs resize-none"
                    />
                    <button type="submit" disabled={busyId === order.id} className="btn-danger py-2 px-4 text-xs">
                      Submit Dispute Report
                    </button>
                  </form>
                )}

                {/* Existing Disputes Summary */}
                {order.disputes && order.disputes.length > 0 && (
                  <div className="rounded-2xl bg-white border border-rose-200 p-3.5 space-y-2 text-xs">
                    <div className="font-bold text-rose-800">Dispute History</div>
                    {order.disputes.map((d) => (
                      <div key={d.id} className="space-y-0.5 text-charcoal-700 border-t first:border-t-0 border-cream-200 pt-2 first:pt-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="badge bg-rose-50 text-rose-800 border border-rose-200 font-semibold">
                            {d.dispute_type.replace(/_/g, ' ')}
                          </span>
                          <span className="font-bold text-forest">{d.status.replace(/_/g, ' ')}</span>
                        </div>
                        <p>{d.customer_report}</p>
                        {d.admin_resolution_note && (
                          <p className="text-teal-800 font-medium">
                            Admin resolution: {d.admin_resolution_note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2.5">
                  {canCancel && (
                    <button
                      onClick={() => handleCancel(order.id)}
                      disabled={busyId === order.id}
                      className="btn-danger py-2 px-4 text-xs"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel Order
                    </button>
                  )}
                  {canReportDispute && !hasOpenDispute && order.status !== 'AWAITING_CONFIRMATION' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setDisputeOrderId(order.id);
                          setDisputeType('NOT_RECEIVED');
                        }}
                        className="btn-danger py-2 px-3.5 text-xs"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" /> I haven&apos;t received my order
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDisputeOrderId(order.id);
                          setDisputeType('RECEIVED_WITH_ISSUE');
                        }}
                        className="btn-secondary py-2 px-3.5 text-xs"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-accent" /> Order received but issue
                      </button>
                    </>
                  )}
                  {order.status === 'DELIVERED' && !order.eaten_marked && (
                    <button
                      onClick={() => handleMarkEaten(order.id)}
                      disabled={busyId === order.id}
                      className="btn-teal py-2 px-4 text-xs"
                    >
                      <Utensils className="w-3.5 h-3.5" /> Mark as Eaten
                    </button>
                  )}
                  {order.status === 'DELIVERED' && (
                    <Link
                      to={`/reviews?order_id=${encodeURIComponent(order.id)}`}
                      className="btn-secondary py-2 px-4 text-xs"
                    >
                      <Star className="w-3.5 h-3.5 text-accent fill-accent" />
                      {order.has_review ? 'Edit Review' : 'Rate Meal'}
                    </Link>
                  )}
                </div>

                {/* Wellness Reminders */}
                {order.wellness_reminders && order.wellness_reminders.length > 0 && (
                  <div className="rounded-2xl bg-teal-50 border border-teal/25 p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-teal-900">
                      <HeartPulse className="w-4 h-4 text-teal" /> Gentle After-Meal Reminders (Non-Medical)
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {order.wellness_reminders.map((rem, idx) => (
                        <div key={idx} className="rounded-xl bg-white p-3 border border-teal/15">
                          <div className="text-[11px] font-bold text-forest flex items-center gap-1.5">
                            <Sparkles className="w-3 h-3 text-teal" /> {rem.title}
                          </div>
                          <p className="text-[11px] text-charcoal-600 mt-1 leading-relaxed">
                            {rem.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
