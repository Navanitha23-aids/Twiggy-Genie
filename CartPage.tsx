import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  ShieldCheck,
  Tag,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Mic,
} from 'lucide-react';
import { extractErrorMessage, ordersApi } from '../api/client';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { OrderPreview } from '../types';
import { DietaryBadge, AllergenBadge } from '../components/Badges';
import { getCategoryPlaceholder, getDishImage } from '../utils/foodImages';

export const CartPage: React.FC = () => {
  const { cart, refreshCart, updateItem, removeItem, clearCart } = useCart();
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | undefined>(undefined);
  const [deliveryAddress, setDeliveryAddress] = useState(user?.delivery_address || user?.city || '');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    refreshCart(appliedCoupon);
  }, [appliedCoupon, refreshCart]);

  const invalidatePreview = () => setPreview(null);

  const handleQty = async (itemId: number, nextQty: number) => {
    invalidatePreview();
    try {
      if (nextQty <= 0) {
        await removeItem(itemId);
      } else {
        await updateItem(itemId, { quantity: nextQty });
      }
      await refreshCart(appliedCoupon);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not update cart item.'), 'error');
    }
  };

  const handleRemove = async (itemId: number) => {
    invalidatePreview();
    try {
      await removeItem(itemId);
      await refreshCart(appliedCoupon);
      notify('Item removed.', 'info');
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not remove item.'), 'error');
    }
  };

  const handleClear = async () => {
    invalidatePreview();
    try {
      await clearCart();
      notify('Cart cleared.', 'info');
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not clear cart.'), 'error');
    }
  };

  const handleApplyCoupon = async () => {
    invalidatePreview();
    const code = couponInput.trim().toUpperCase();
    setAppliedCoupon(code || undefined);
    if (code) {
      notify(`Checking coupon ${code}...`, 'info');
    }
  };

  const handlePreview = async () => {
    setBusy(true);
    try {
      const p = await ordersApi.preview({
        coupon_code: appliedCoupon,
        delivery_address: deliveryAddress.trim() || undefined,
        city: user?.city || undefined,
        customer_lat: user?.latitude ?? undefined,
        customer_lng: user?.longitude ?? undefined,
      });
      setPreview(p);
      notify('Order preview generated. Please review and confirm explicitly.', 'info');
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not generate order preview.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const order = await ordersApi.place({
        confirmation_id: preview.confirmation_id,
        special_instructions: specialInstructions.trim() || undefined,
        customer_lat: user?.latitude ?? undefined,
        customer_lng: user?.longitude ?? undefined,
      });
      setPreview(null);
      await refreshCart();
      notify(`Order ${order.id} placed successfully!`, 'success');
      navigate('/orders');
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not place order.'), 'error');
      setPreview(null);
    } finally {
      setBusy(false);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <div className="surface-card p-12 text-center max-w-xl mx-auto mt-8">
        <div className="w-16 h-16 rounded-2xl bg-accent-50 border border-accent/25 flex items-center justify-center mx-auto mb-4">
          <ShoppingCart className="w-8 h-8 text-accent" />
        </div>
        <h2 className="text-2xl font-display font-extrabold text-charcoal">Your cart is empty</h2>
        <p className="text-sm text-charcoal-500 mt-2 mb-6 leading-relaxed">
          Explore curated restaurant menus or ask AI Genie to build a personalized, allergen-safe meal for you.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/restaurants" className="btn-primary">
            Browse Restaurants <ArrowRight className="w-4 h-4" />
          </Link>
          <Link to="/genie" className="btn-teal">
            <Mic className="w-4 h-4" /> Ask AI Genie
          </Link>
        </div>
      </div>
    );
  }

  const { pricing } = cart;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-teal">
            Review & Checkout
          </span>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-charcoal mt-0.5">
            Your Cart
          </h1>
          <p className="text-sm text-charcoal-500 mt-0.5">
            Ordering from <strong className="text-forest">{cart.restaurant_name}</strong> ({cart.item_count} item(s))
          </p>
        </div>
        <button onClick={handleClear} className="btn-danger text-xs py-2 px-3.5">
          <Trash2 className="w-3.5 h-3.5" /> Clear Cart
        </button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 items-start">
        {/* Cart Items */}
        <div className="lg:col-span-2 space-y-3.5">
          {cart.items.map((item) => {
            const thumb = getDishImage(item.image_url, item.dish_name, null, null);
            return (
              <div
                key={item.id}
                className="surface-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <img
                    src={thumb}
                    alt={item.dish_name}
                    onError={(e) => {
                      const img = e.currentTarget;
                      const fallback = getCategoryPlaceholder(null, item.dish_name);
                      if (img.src !== window.location.origin + fallback) img.src = fallback;
                    }}
                    className="w-20 h-20 rounded-2xl object-cover shrink-0 bg-cream-200 border border-cream-200"
                  />
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-bold text-charcoal text-base">{item.dish_name}</h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DietaryBadge type={item.dietary_type} />
                      <AllergenBadge declared={item.allergens_declared} />
                    </div>
                    <div className="text-xs text-charcoal-500">
                      Base ₹{item.unit_price.toFixed(2)}
                      {item.customization_cost > 0 && ` + Customizations ₹${item.customization_cost.toFixed(2)}`}
                    </div>
                    {item.customization && Object.keys(item.customization).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {Object.entries(item.customization).map(([k, v]) => (
                          <span
                            key={k}
                            className="badge bg-teal-50 text-teal-800 border border-teal/20 text-[11px]"
                          >
                            {k.replace('_', ' ')}:{' '}
                            {Array.isArray(v)
                              ? v
                                  .map((e) =>
                                    typeof e === 'object' && e ? String((e as { name?: string }).name ?? '') : String(e)
                                  )
                                  .join(', ')
                              : String(v)}
                          </span>
                        ))}
                      </div>
                    )}
                    {item.notes && (
                      <div className="text-xs text-charcoal-600 italic">Note: {item.notes}</div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-cream-200">
                  <div className="flex items-center gap-1 bg-cream-50 border border-cream-300 rounded-xl p-1">
                    <button
                      onClick={() => handleQty(item.id, item.quantity - 1)}
                      className="p-1.5 rounded-lg hover:bg-cream-200 text-charcoal transition"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-7 text-center text-sm font-bold text-charcoal">{item.quantity}</span>
                    <button
                      onClick={() => handleQty(item.id, Math.min(20, item.quantity + 1))}
                      className="p-1.5 rounded-lg hover:bg-cream-200 text-charcoal transition"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-right min-w-[78px]">
                    <div className="font-display font-extrabold text-forest text-base">
                      ₹{item.line_total.toFixed(2)}
                    </div>
                  </div>
                  <button
                    onClick={() => handleRemove(item.id)}
                    className="text-charcoal-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary & Two-Step Confirmation */}
        <div className="surface-card p-6 space-y-5 sticky top-24">
          <h2 className="font-display font-extrabold text-lg text-charcoal">Order Summary</h2>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Coupon code"
                className="input-field pl-9 py-2 text-xs uppercase"
              />
            </div>
            <button onClick={handleApplyCoupon} className="btn-forest py-2 px-4 text-xs">
              Apply
            </button>
          </div>

          {pricing.notes && pricing.notes.length > 0 && (
            <div className="space-y-1 bg-teal-50 border border-teal/20 rounded-xl p-3">
              {pricing.notes.map((n, i) => (
                <p key={i} className="text-[11px] text-teal-900 font-medium">
                  {n}
                </p>
              ))}
            </div>
          )}

          <div className="space-y-2.5 text-sm border-t border-cream-200 pt-4">
            <div className="flex justify-between text-charcoal-600">
              <span>Subtotal</span>
              <span className="font-medium text-charcoal">₹{pricing.subtotal.toFixed(2)}</span>
            </div>
            {pricing.customization_total > 0 && (
              <div className="flex justify-between text-charcoal-600">
                <span>Customizations</span>
                <span className="font-medium text-charcoal">₹{pricing.customization_total.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-charcoal-600">
              <span>Delivery Fee</span>
              <span className="font-medium text-forest">
                {pricing.delivery_fee === 0 ? 'FREE' : `₹${pricing.delivery_fee.toFixed(2)}`}
              </span>
            </div>
            <div className="flex justify-between text-charcoal-600">
              <span>Taxes (GST)</span>
              <span className="font-medium text-charcoal">₹{pricing.tax_amount.toFixed(2)}</span>
            </div>
            {pricing.discount_amount > 0 && (
              <div className="flex justify-between text-forest font-semibold">
                <span>Discount ({pricing.coupon_code})</span>
                <span>-₹{pricing.discount_amount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-display font-extrabold text-xl text-forest border-t border-cream-200 pt-3">
              <span>Total</span>
              <span>₹{pricing.total_amount.toFixed(2)}</span>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">
                Delivery Address
              </label>
              <input
                value={deliveryAddress}
                onChange={(e) => {
                  setDeliveryAddress(e.target.value);
                  invalidatePreview();
                }}
                placeholder="Enter delivery address"
                className="input-field py-2.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">
                Special Instructions
              </label>
              <input
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="Optional delivery instructions"
                className="input-field py-2.5 text-xs"
              />
            </div>
          </div>

          {!preview ? (
            <button onClick={handlePreview} disabled={busy} className="btn-forest w-full py-3">
              <ShieldCheck className="w-4 h-4" />
              {busy ? 'Generating Preview...' : 'Preview & Verify Order'}
            </button>
          ) : (
            <div className="rounded-2xl bg-forest-50 border-2 border-forest/25 p-4 space-y-3">
              <div className="text-xs font-bold text-forest flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-teal" /> Confirmation Snapshot Locked
              </div>
              <p className="text-[11px] text-charcoal-600 leading-relaxed">
                ID:{' '}
                <code className="text-forest bg-white border border-forest/15 px-1.5 py-0.5 rounded font-semibold">
                  {preview.confirmation_id.slice(0, 18)}…
                </code>
                <br />
                Valid for {preview.ttl_seconds}s unless your cart changes.
              </p>
              {preview.warnings && preview.warnings.length > 0 && (
                <div className="space-y-1.5">
                  {preview.warnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-1.5 text-[11px] text-accent-700">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-accent" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}
              <button onClick={handlePlaceOrder} disabled={busy} className="btn-primary w-full py-3">
                <CheckCircle2 className="w-4 h-4" />
                {busy ? 'Placing Order...' : `Order Now · ₹${preview.pricing.total_amount.toFixed(2)}`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
