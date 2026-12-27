import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Heart, Loader2, RefreshCw, Star, XCircle } from 'lucide-react';
import { api } from '../services/api';
import { Order } from '../types';
import { OrderStatusBadge } from '../components/Badges';

const STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export const OrderTrackingPage: React.FC = () => {
  const { id } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const { data } = await api.get<Order>(`/api/orders/${encodeURIComponent(id)}/track`);
      setOrder(data);
      setError('');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [load]);

  const cancel = async () => {
    if (!id) return;
    setError('');
    try {
      const { data } = await api.post(`/api/orders/${encodeURIComponent(id)}/cancel`, {
        reason: 'Cancelled by customer',
      });
      setOrder(data);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const markEaten = async () => {
    if (!id) return;
    const { data } = await api.post(`/api/orders/${encodeURIComponent(id)}/mark-eaten`);
    setOrder(data);
  };

  if (loading)
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-teal" />
      </div>
    );
  if (!order)
    return (
      <div className="surface-card p-6 text-rose-700 border-rose-200">
        {error || 'Order not found.'}
      </div>
    );

  const currentIdx = STEPS.indexOf(order.status);
  const isTerminalNeg = order.status === 'CANCELLED' || order.status === 'REJECTED';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="surface-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-teal font-semibold">ORDER #{order.id}</p>
            <h1 className="font-display text-2xl font-extrabold text-charcoal">{order.restaurant_name}</h1>
            <p className="text-xs text-charcoal-500 mt-0.5">
              Total: <strong className="text-forest">₹{order.total_amount.toFixed(2)}</strong> •{' '}
              {order.delivery_address}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <OrderStatusBadge status={order.status} />
            <button onClick={load} className="btn-secondary p-2" title="Refresh status">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {!isTerminalNeg && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
            {STEPS.map((step, i) => {
              const done = i <= currentIdx;
              return (
                <div
                  key={step}
                  className={`rounded-xl p-3 text-center text-[11px] font-semibold border transition ${
                    done
                      ? 'bg-teal-50 border-teal/35 text-forest'
                      : 'bg-cream-50 border-cream-300 text-charcoal-400'
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 mx-auto mb-1 ${done ? 'text-teal' : 'text-charcoal-300'}`}
                  />
                  {step.replace(/_/g, ' ')}
                </div>
              );
            })}
          </div>
        )}

        <p className="text-xs text-charcoal-500">
          Live tracking updates automatically every few seconds as the restaurant prepares and delivers your order.
        </p>

        <div className="flex flex-wrap gap-3 pt-1">
          {['PLACED', 'ACCEPTED', 'PREPARING'].includes(order.status) && (
            <button onClick={cancel} className="btn-danger text-xs">
              <XCircle className="w-4 h-4" /> Cancel Order
            </button>
          )}
          {order.status === 'DELIVERED' && !order.eaten_marked && (
            <button onClick={markEaten} className="btn-teal text-xs">
              <Heart className="w-4 h-4" /> Mark Meal as Eaten
            </button>
          )}
          {order.status === 'DELIVERED' && !order.has_review && (
            <Link to={`/reviews?order_id=${encodeURIComponent(order.id)}`} className="btn-secondary text-xs">
              <Star className="w-4 h-4 text-accent" /> Rate & Review
            </Link>
          )}
        </div>
      </div>

      {order.wellness_reminders && order.wellness_reminders.length > 0 && (
        <div className="surface-card p-6 border-teal/25 bg-teal-50 space-y-3">
          <h2 className="font-display font-bold text-lg text-teal-900 flex items-center gap-2">
            <Heart className="w-5 h-5 text-teal" /> After-Meal Wellness Reminders
          </h2>
          <p className="text-xs text-charcoal-600">General everyday reminders only — not medical advice.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {order.wellness_reminders.map((rem, i) => (
              <div key={i} className="rounded-xl bg-white border border-teal/20 p-3.5 text-xs space-y-1">
                <p className="text-teal font-semibold uppercase tracking-wide text-[10px]">{rem.category}</p>
                <p className="text-charcoal font-bold">{rem.title}</p>
                <p className="text-charcoal-600">{rem.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="surface-card p-5 space-y-2 text-xs">
          <h3 className="font-display font-bold text-charcoal text-sm mb-2">Items Ordered</h3>
          {order.items_snapshot.map((it: any, i: number) => (
            <div key={i} className="flex justify-between text-charcoal-700">
              <span>{it.quantity}x {it.dish_name}</span>
              <span className="font-semibold text-forest">₹{Number(it.line_total).toFixed(2)}</span>
            </div>
          ))}
        </div>
        <div className="surface-card p-5 space-y-2 text-xs">
          <h3 className="font-display font-bold text-charcoal text-sm mb-2">Timeline</h3>
          {order.status_history.map((h, i) => (
            <div key={i} className="border-l-2 border-teal pl-3 py-1">
              <p className="text-forest font-bold">{h.status}</p>
              <p className="text-charcoal-600">{h.note}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
