import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, Loader2, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { OrderPreview } from '../types';

export const CheckoutPage: React.FC = () => {
  const { user } = useAuth();
  const { cart, refreshCart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const initialCoupon = (location.state as any)?.couponCode || '';

  const [address, setAddress] = useState(user?.delivery_address || user?.city || '');
  const [couponCode, setCouponCode] = useState(initialCoupon);
  const [instructions, setInstructions] = useState('');
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  const handlePreview = async () => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<OrderPreview>('/api/orders/preview', {
        coupon_code: couponCode || undefined,
        delivery_address: address,
      });
      setPreview(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!preview) return;
    setError('');
    setPlacing(true);
    try {
      const { data: order } = await api.post('/api/orders/place', {
        confirmation_id: preview.confirmation_id,
        special_instructions: instructions,
      });
      await refreshCart();
      navigate(`/orders/${encodeURIComponent(order.id)}/track`);
    } catch (e: any) {
      setError(e.message);
      setPreview(null);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-teal">Verified Checkout</span>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-charcoal mt-0.5">
          Secure Order Checkout
        </h1>
        <p className="text-sm text-charcoal-500 mt-1">
          Every order uses a user-specific, single-use, cart-snapshot-bound confirmation ID.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">{error}</div>
      )}

      <div className="surface-card p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Delivery Address</label>
            <input className="input-field" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Your delivery address" />
          </div>
          <div>
            <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Coupon Code (Optional)</label>
            <input className="input-field uppercase" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="FIRSTGENIE / GENIE50" />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Delivery / Kitchen Instructions</label>
          <input className="input-field" value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Ring doorbell, cutlery preference..." />
        </div>

        <button onClick={handlePreview} disabled={loading || !cart?.items?.length} className="btn-forest w-full py-3">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
          Generate Verified Order Preview
        </button>
      </div>

      {preview && (
        <div className="surface-card p-6 border-2 border-forest/25 bg-forest-50/40 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg text-forest flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-teal" /> Confirmation Ready
            </h2>
            <span className="badge bg-white border border-cream-300 text-charcoal-700">
              <Clock className="w-3 h-3 text-accent" /> Expires in {preview.ttl_seconds}s
            </span>
          </div>

          <p className="text-xs text-charcoal-600">
            Confirmation ID:{' '}
            <code className="px-2 py-0.5 rounded bg-white border border-forest/15 text-forest font-semibold">
              {preview.confirmation_id}
            </code>
          </p>

          <div className="space-y-1.5 text-sm bg-white rounded-xl p-4 border border-cream-200">
            {preview.items.map((item) => (
              <div key={item.id} className="flex justify-between text-charcoal">
                <span>{item.quantity}x {item.dish_name}</span>
                <span className="font-semibold text-forest">₹{item.line_total.toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-cream-300 pt-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-charcoal-600"><span>Subtotal</span><span>₹{preview.pricing.subtotal.toFixed(2)}</span></div>
            <div className="flex justify-between text-charcoal-600"><span>Customizations</span><span>₹{preview.pricing.customization_total.toFixed(2)}</span></div>
            <div className="flex justify-between text-charcoal-600"><span>Delivery</span><span>₹{preview.pricing.delivery_fee.toFixed(2)}</span></div>
            <div className="flex justify-between text-charcoal-600"><span>Tax</span><span>₹{preview.pricing.tax_amount.toFixed(2)}</span></div>
            <div className="flex justify-between text-forest font-semibold"><span>Discount</span><span>-₹{preview.pricing.discount_amount.toFixed(2)}</span></div>
            <div className="flex justify-between text-forest font-display font-extrabold text-lg pt-2 border-t border-cream-300">
              <span>Final Payable</span><span>₹{preview.pricing.total_amount.toFixed(2)}</span>
            </div>
          </div>

          {preview.warnings?.length > 0 && (
            <div className="rounded-xl bg-accent-50 border border-accent/25 p-3 text-xs text-accent-700 space-y-1">
              {preview.warnings.map((w, i) => <p key={i}>• {w}</p>)}
            </div>
          )}

          <button onClick={handlePlaceOrder} disabled={placing} className="btn-primary w-full py-3.5 text-base">
            <CheckCircle2 className="w-5 h-5" />
            {placing ? 'Placing Verified Order...' : `Confirm & Place Order (₹${preview.pricing.total_amount.toFixed(2)})`}
          </button>
        </div>
      )}
    </div>
  );
};
