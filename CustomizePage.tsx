import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, ShoppingBag, SlidersHorizontal } from 'lucide-react';
import { api } from '../services/api';
import { useCart } from '../context/CartContext';
import { Dish } from '../types';
import { getDishImage } from '../utils/foodImages';

export const CustomizePage: React.FC = () => {
  const { dishId } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [dish, setDish] = useState<Dish | null>(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [spiceLevel, setSpiceLevel] = useState('');
  const [oilLevel, setOilLevel] = useState('');
  const [saltLevel, setSaltLevel] = useState('');
  const [portion, setPortion] = useState('');
  const [toppings, setToppings] = useState<string[]>([]);
  const [addOns, setAddOns] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!dishId) return;
    api
      .get(`/api/dishes/${encodeURIComponent(dishId)}`)
      .then((res) => setDish(res.data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [dishId]);

  const opts = (dish?.customization_options || {}) as Record<string, any[] | undefined>;

  const getOptionDelta = (list: any[] | undefined, value: string): number => {
    if (!list || !value) return 0;
    const found = list.find((o) =>
      typeof o === 'string' ? o === value : (o.value || o.label || o.name) === value
    );
    if (!found || typeof found === 'string') return 0;
    return Number(found.price_delta ?? found.price ?? 0);
  };

  const extraUnitCost = useMemo(() => {
    let total = 0;
    total += getOptionDelta(opts.spice_levels, spiceLevel);
    total += getOptionDelta(opts.oil_levels, oilLevel);
    total += getOptionDelta(opts.salt_levels, saltLevel);
    total += getOptionDelta(opts.portions, portion);
    toppings.forEach((t) => (total += getOptionDelta(opts.toppings, t)));
    addOns.forEach((a) => (total += getOptionDelta(opts.add_ons, a)));
    return total;
  }, [opts, spiceLevel, oilLevel, saltLevel, portion, toppings, addOns]);

  const toggleMulti = (
    arr: string[],
    setArr: React.Dispatch<React.SetStateAction<string[]>>,
    val: string
  ) => {
    setArr(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  const handleAdd = async () => {
    if (!dish) return;
    setSubmitting(true);
    setError('');
    try {
      const customization: Record<string, any> = {};
      if (spiceLevel) customization.spice_level = spiceLevel;
      if (oilLevel) customization.oil_level = oilLevel;
      if (saltLevel) customization.salt_level = saltLevel;
      if (portion) customization.portion = portion;
      if (toppings.length) customization.toppings = toppings;
      if (addOns.length) customization.add_ons = addOns;

      await addToCart({ dish_id: dish.id, quantity, customization, notes });
      navigate('/cart');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading)
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-teal" />
      </div>
    );
  if (!dish)
    return <div className="surface-card p-6 text-rose-700 border-rose-200">{error || 'Dish not found.'}</div>;

  const hasAnyOptions = ['spice_levels', 'oil_levels', 'salt_levels', 'portions', 'toppings', 'add_ons'].some(
    (k) => Array.isArray(opts[k]) && (opts[k]?.length ?? 0) > 0
  );

  const finalItemPrice = (dish.price + extraUnitCost) * quantity;
  const imgSrc = getDishImage(dish.image_url, dish.name, dish.cuisine, dish.category);

  const renderSingleGroup = (
    title: string,
    items: any[] | undefined,
    value: string,
    onChange: (v: string) => void
  ) => {
    if (!Array.isArray(items) || items.length === 0) return null;
    return (
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-forest">{title}</p>
        <div className="flex flex-wrap gap-2">
          {items.map((o) => {
            const val = typeof o === 'string' ? o : o.value || o.label;
            const label = typeof o === 'string' ? o : o.label || o.value;
            const delta = typeof o === 'string' ? 0 : Number(o.price_delta ?? o.price ?? 0);
            const active = value === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => onChange(active ? '' : val)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition ${
                  active
                    ? 'bg-teal-50 border-teal text-teal-900 ring-1 ring-teal/30'
                    : 'bg-white border-cream-300 text-charcoal-700 hover:bg-cream-50'
                }`}
              >
                {label} {delta > 0 ? `(+₹${delta})` : ''}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderMultiGroup = (
    title: string,
    items: any[] | undefined,
    selected: string[],
    setSelected: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    if (!Array.isArray(items) || items.length === 0) return null;
    return (
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-forest">{title}</p>
        <div className="flex flex-wrap gap-2">
          {items.map((o) => {
            const val = typeof o === 'string' ? o : o.name || o.label || o.value;
            const delta = typeof o === 'string' ? 0 : Number(o.price ?? o.price_delta ?? 0);
            const active = selected.includes(val);
            return (
              <button
                key={val}
                type="button"
                onClick={() => toggleMulti(selected, setSelected, val)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition ${
                  active
                    ? 'bg-forest-50 border-forest text-forest'
                    : 'bg-white border-cream-300 text-charcoal-700 hover:bg-cream-50'
                }`}
              >
                {val} {delta > 0 ? `(+₹${delta})` : ''}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link to="/menu" className="btn-secondary py-2 px-3.5 text-xs">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Menu
      </Link>

      <div className="surface-card overflow-hidden">
        <div className="relative h-56 bg-cream-200">
          <img src={imgSrc} alt={dish.name} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-charcoal-900/75 via-charcoal-900/20 to-transparent" />
          <div className="absolute bottom-5 left-6 right-6 flex items-end justify-between gap-4 text-white">
            <div>
              <p className="text-xs text-teal-100 font-semibold inline-flex items-center gap-1 mb-1">
                <SlidersHorizontal className="w-3.5 h-3.5" /> Customize Dish
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">{dish.name}</h1>
              <p className="text-xs text-white/85">{dish.restaurant_name}</p>
            </div>
            <p className="text-2xl font-display font-extrabold text-white bg-forest/90 px-3.5 py-1.5 rounded-xl">
              ₹{dish.price.toFixed(0)}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {dish.description && <p className="text-sm text-charcoal-600 leading-relaxed">{dish.description}</p>}

          {dish.warnings && dish.warnings.length > 0 && (
            <div className="rounded-2xl bg-accent-50 border border-accent/30 p-3.5 text-xs text-accent-700 space-y-1">
              {dish.warnings.map((w, i) => (
                <p key={i} className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-accent" /> {w}
                </p>
              ))}
            </div>
          )}

          {!hasAnyOptions && (
            <div className="rounded-2xl bg-cream-100 border border-cream-300 p-3.5 text-xs text-charcoal-600">
              This restaurant does not list extra modification options for this dish. Only quantity and special preparation notes can be adjusted.
            </div>
          )}

          {renderSingleGroup('Spice Level', opts.spice_levels, spiceLevel, setSpiceLevel)}
          {renderSingleGroup('Oil Preference', opts.oil_levels, oilLevel, setOilLevel)}
          {renderSingleGroup('Salt Preference', opts.salt_levels, saltLevel, setSaltLevel)}
          {renderSingleGroup('Portion Size', opts.portions, portion, setPortion)}
          {renderMultiGroup('Available Toppings', opts.toppings, toppings, setToppings)}
          {renderMultiGroup('Add-ons', opts.add_ons, addOns, setAddOns)}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Quantity</label>
              <div className="inline-flex items-center gap-3 bg-cream-50 border border-cream-300 rounded-xl p-1">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="btn-secondary px-3 py-1.5 border-0 shadow-none"
                >
                  -
                </button>
                <span className="text-base font-bold text-charcoal w-8 text-center">{quantity}</span>
                <button
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  className="btn-secondary px-3 py-1.5 border-0 shadow-none"
                >
                  +
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Kitchen Notes</label>
              <input
                className="input-field"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note for kitchen"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-cream-50 border border-cream-300 p-4 space-y-2 text-sm">
            <div className="flex justify-between text-charcoal-600">
              <span>Original Price ({quantity}x)</span>
              <span>₹{(dish.price * quantity).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-charcoal-600">
              <span>Additional Customization Cost ({quantity}x)</span>
              <span>+₹{(extraUnitCost * quantity).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-forest font-display font-extrabold text-base pt-2 border-t border-cream-300">
              <span>Final Item Price</span>
              <span>₹{finalItemPrice.toFixed(2)}</span>
            </div>
          </div>

          {error && <p className="text-sm text-rose-700">{error}</p>}

          <button onClick={handleAdd} disabled={submitting || !dish.is_available} className="btn-primary w-full py-3">
            <ShoppingBag className="w-4 h-4" />
            {submitting ? 'Adding to Cart...' : `Add ${quantity} to Cart — ₹${finalItemPrice.toFixed(2)}`}
          </button>
        </div>
      </div>
    </div>
  );
};
