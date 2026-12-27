import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Star } from 'lucide-react';
import { extractErrorMessage, ordersApi, reviewsApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { Order, Review } from '../types';

const StarRow: React.FC<{ label: string; value: number; onChange: (n: number) => void }> = ({
  label,
  value,
  onChange,
}) => (
  <div className="flex items-center justify-between gap-3">
    <span className="text-xs font-semibold text-charcoal-700">{label}</span>
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} className="p-0.5">
          <Star
            className={`w-5 h-5 transition ${
              n <= value ? 'fill-accent text-accent' : 'text-cream-300 hover:text-accent-400'
            }`}
          />
        </button>
      ))}
    </div>
  </div>
);

export const ReviewsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialOrderId = searchParams.get('order_id') || '';
  const { notify } = useToast();

  const [deliveredOrders, setDeliveredOrders] = useState<Order[]>([]);
  const [myReviews, setMyReviews] = useState<Review[]>([]);
  const [orderId, setOrderId] = useState(initialOrderId);
  const [taste, setTaste] = useState(5);
  const [quantity, setQuantity] = useState(5);
  const [packaging, setPackaging] = useState(5);
  const [accuracy, setAccuracy] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [ordRes, revRes] = await Promise.all([ordersApi.list(), reviewsApi.listMine()]);
      const del = ordRes.orders.filter((o) => o.status === 'DELIVERED');
      setDeliveredOrders(del);
      setMyReviews(revRes.reviews);
      if (!orderId && del.length > 0) {
        setOrderId(del[0].id);
      }
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not load reviews.'), 'error');
    }
  }, [notify, orderId]);

  useEffect(() => {
    load();
  }, [load]);

  const existingForOrder = myReviews.find((r) => r.order_id === orderId);

  useEffect(() => {
    if (existingForOrder) {
      setTaste(existingForOrder.taste_rating);
      setQuantity(existingForOrder.quantity_rating);
      setPackaging(existingForOrder.packaging_rating);
      setAccuracy(existingForOrder.customization_accuracy_rating);
      setFeedback(existingForOrder.feedback_text || '');
    } else {
      setTaste(5);
      setQuantity(5);
      setPackaging(5);
      setAccuracy(5);
      setFeedback('');
    }
  }, [existingForOrder]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderId) return;
    setSaving(true);
    const payload = {
      order_id: orderId,
      taste_rating: taste,
      quantity_rating: quantity,
      packaging_rating: packaging,
      customization_accuracy_rating: accuracy,
      feedback_text: feedback.trim() || undefined,
    };
    try {
      if (existingForOrder) {
        await reviewsApi.updateByOrder(orderId, payload);
        notify('Review updated!', 'success');
      } else {
        await reviewsApi.create(payload);
        notify('Review submitted! Thank you.', 'success');
      }
      load();
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not save review.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-teal">
          Verified Feedback
        </span>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-charcoal mt-0.5">
          Ratings & Reviews
        </h1>
        <p className="text-sm text-charcoal-500 mt-1">
          Rate delivered orders on taste, quantity, packaging, and customization accuracy. Edit anytime.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <div className="surface-card p-6">
          <h2 className="font-display font-bold text-charcoal text-lg mb-4">
            {existingForOrder ? 'Edit Your Review' : 'Submit a Review'}
          </h2>
          {deliveredOrders.length === 0 ? (
            <p className="text-sm text-charcoal-500 leading-relaxed">
              You don&apos;t have any delivered orders yet. Advance an order to DELIVERED to review it.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">
                  Delivered Order
                </label>
                <select
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  className="input-field"
                >
                  {deliveredOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.id} — {o.restaurant_name} (₹{o.total_amount.toFixed(0)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-3 rounded-2xl bg-cream-50 border border-cream-200 p-4">
                <StarRow label="Taste" value={taste} onChange={setTaste} />
                <StarRow label="Quantity" value={quantity} onChange={setQuantity} />
                <StarRow label="Packaging" value={packaging} onChange={setPackaging} />
                <StarRow label="Customization Accuracy" value={accuracy} onChange={setAccuracy} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">
                  Feedback
                </label>
                <textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Share how your meal tasted and whether customizations were accurate..."
                  className="input-field resize-none"
                />
              </div>
              <button type="submit" disabled={saving} className="btn-primary w-full py-3">
                {saving ? 'Saving...' : existingForOrder ? 'Update Review' : 'Submit Review'}
              </button>
            </form>
          )}
        </div>

        <div className="space-y-3.5">
          <h2 className="font-display font-bold text-charcoal text-lg">
            Your Past Reviews ({myReviews.length})
          </h2>
          {myReviews.length === 0 ? (
            <div className="surface-card p-8 text-sm text-charcoal-500 text-center">
              No reviews submitted yet.
            </div>
          ) : (
            myReviews.map((r) => (
              <div key={r.id} className="surface-card p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-charcoal text-sm">{r.restaurant_name}</div>
                    <div className="text-[11px] text-charcoal-500">Order {r.order_id}</div>
                  </div>
                  <span className="badge bg-accent-50 text-accent-700 border border-accent/25 font-bold">
                    <Star className="w-3 h-3 fill-accent text-accent" /> {r.overall_rating.toFixed(1)}
                  </span>
                </div>
                <div className="text-[11px] text-charcoal-500 flex flex-wrap gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-cream-100">Taste {r.taste_rating}/5</span>
                  <span className="px-2 py-0.5 rounded-md bg-cream-100">Qty {r.quantity_rating}/5</span>
                  <span className="px-2 py-0.5 rounded-md bg-cream-100">Pkg {r.packaging_rating}/5</span>
                  <span className="px-2 py-0.5 rounded-md bg-cream-100">
                    Custom {r.customization_accuracy_rating}/5
                  </span>
                </div>
                {r.feedback_text && (
                  <p className="text-xs text-charcoal-700 leading-relaxed">{r.feedback_text}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
