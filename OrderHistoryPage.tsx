import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Package, Star } from 'lucide-react';
import { api } from '../services/api';
import { Order } from '../types';
import { OrderStatusBadge } from '../components/Badges';

export const OrderHistoryPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/orders')
      .then((res) => setOrders(res.data.orders || []))
      .finally(() => setLoading(false));
  }, []);

  if (loading)
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-teal" />
      </div>
    );

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-teal">Archive</span>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-charcoal mt-0.5">
          Order History
        </h1>
        <p className="text-sm text-charcoal-500 mt-1">
          Track active orders, review delivered meals, and check wellness reminders.
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="surface-card p-12 text-center space-y-3">
          <Package className="w-10 h-10 mx-auto text-forest/50" />
          <p className="text-charcoal-600">No orders placed yet.</p>
          <Link to="/genie" className="btn-primary">
            Order with Genie
          </Link>
        </div>
      ) : (
        <div className="space-y-3.5">
          {orders.map((o) => (
            <div
              key={o.id}
              className="surface-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <code className="text-xs font-bold text-forest bg-forest-50 px-2 py-0.5 rounded">{o.id}</code>
                  <OrderStatusBadge status={o.status} />
                </div>
                <h3 className="font-display font-bold text-charcoal">{o.restaurant_name}</h3>
                <p className="text-xs text-charcoal-500">
                  {o.items_snapshot.map((i: any) => `${i.quantity}x ${i.dish_name}`).join(', ')} • ₹
                  {o.total_amount.toFixed(2)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link to={`/orders/${encodeURIComponent(o.id)}/track`} className="btn-secondary text-xs py-2">
                  Track Order
                </Link>
                {o.status === 'DELIVERED' && !o.has_review && (
                  <Link to={`/reviews?order=${encodeURIComponent(o.id)}`} className="btn-primary text-xs py-2">
                    <Star className="w-3.5 h-3.5" /> Review
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
