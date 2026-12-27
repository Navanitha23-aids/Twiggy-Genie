import React, { useState } from 'react';
import { Wallet, Sparkles, ShoppingCart, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { catalogApi, extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import type { Dish } from '../types';
import { getRestaurantImage } from '../utils/foodImages';

interface ComboEntry {
  restaurant_id: string;
  restaurant_name: string;
  items: Dish[];
  food_price: number;
  customization_cost: number;
  delivery_charge: number;
  discount: number;
  coupon_code: string | null;
  tax_amount: number;
  final_payable: number;
  within_budget: boolean;
  savings_vs_budget: number;
  has_unknown_allergen_items: boolean;
}

interface BudgetResponse {
  budget: number;
  allow_over_budget: boolean;
  combinations: ComboEntry[];
  over_budget_alternatives?: ComboEntry[];
  count: number;
  message: string;
}

export const BudgetPlannerPage: React.FC = () => {
  const { user } = useAuth();
  const { addItem } = useCart();
  const { notify } = useToast();

  const [budget, setBudget] = useState(String(user?.default_budget ?? 350));
  const [city, setCity] = useState(user?.city || '');
  const [cuisine, setCuisine] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [allowOver, setAllowOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BudgetResponse | null>(null);
  const [addingIdx, setAddingIdx] = useState<string | null>(null);

  const handlePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(budget);
    if (!numeric || numeric <= 0) {
      notify('Please enter a valid positive budget.', 'warning');
      return;
    }
    setLoading(true);
    try {
      const res = await catalogApi.planBudgetMeals({
        budget: numeric,
        allow_over_budget: allowOver,
        city: city.trim() || undefined,
        cuisine: cuisine.trim() || undefined,
        coupon_code: couponCode.trim().toUpperCase() || undefined,
      });
      setResult(res as unknown as BudgetResponse);
    } catch (err) {
      notify(extractErrorMessage(err, 'Budget planner failed.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAddCombo = async (combo: ComboEntry, key: string) => {
    setAddingIdx(key);
    try {
      for (let i = 0; i < combo.items.length; i++) {
        await addItem({
          dish_id: combo.items[i].id,
          quantity: 1,
          replace_cart_if_different_restaurant: i === 0,
        });
      }
      notify(`Added combo from ${combo.restaurant_name} to your cart!`, 'success');
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not add combo to cart.'), 'error');
    } finally {
      setAddingIdx(null);
    }
  };

  const renderComboCard = (combo: ComboEntry, key: string) => {
    const thumb = getRestaurantImage(
      null,
      combo.items.map((i) => i.cuisine || '').filter(Boolean),
      combo.restaurant_name
    );
    return (
      <div
        key={key}
        className={`surface-card overflow-hidden flex flex-col justify-between ${
          combo.within_budget ? 'border-forest/20' : 'border-accent/35'
        }`}
      >
        <div>
          <div className="relative h-28 bg-cream-200 overflow-hidden">
            <img src={thumb} alt={combo.restaurant_name} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-charcoal-900/65 via-charcoal-900/15 to-transparent" />
            <span
              className={`absolute top-3 right-3 badge font-semibold shadow-sm ${
                combo.within_budget
                  ? 'bg-forest text-white'
                  : 'bg-accent text-white'
              }`}
            >
              {combo.within_budget ? (
                <>
                  <CheckCircle2 className="w-3 h-3" /> Saves ₹{combo.savings_vs_budget.toFixed(0)}
                </>
              ) : (
                <>+₹{Math.abs(combo.savings_vs_budget).toFixed(0)} over</>
              )}
            </span>
            <div className="absolute bottom-2.5 left-4 right-4 text-white">
              <h3 className="font-display font-bold text-white truncate">{combo.restaurant_name}</h3>
              <p className="text-[11px] text-white/85">
                {combo.items.length} safe dish(es) · ID: <code>{combo.restaurant_id}</code>
              </p>
            </div>
          </div>

          <div className="p-5 space-y-4">
            <div className="space-y-2 bg-cream-50 border border-cream-200 rounded-xl p-3.5">
              {combo.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between text-xs text-charcoal">
                  <span className="truncate pr-2 font-medium">{item.name}</span>
                  <span className="shrink-0 font-bold text-forest">₹{item.price.toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 text-xs text-charcoal-600">
              <div className="flex justify-between">
                <span>Food Subtotal</span>
                <span className="font-medium text-charcoal">₹{combo.food_price.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery Charge</span>
                <span className="font-medium text-charcoal">
                  {combo.delivery_charge === 0 ? 'FREE' : `₹${combo.delivery_charge.toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span>GST Tax</span>
                <span className="font-medium text-charcoal">₹{combo.tax_amount.toFixed(2)}</span>
              </div>
              {combo.discount > 0 && (
                <div className="flex justify-between text-forest font-semibold">
                  <span>Discount ({combo.coupon_code})</span>
                  <span>-₹{combo.discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-display font-extrabold text-forest border-t border-cream-200 pt-2">
                <span>Final Payable</span>
                <span>₹{combo.final_payable.toFixed(2)}</span>
              </div>
            </div>

            {combo.has_unknown_allergen_items && (
              <div className="flex items-start gap-2 text-[11px] text-accent-700 bg-accent-50 border border-accent/25 rounded-xl p-2.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-accent" />
                <span>One or more items have undeclared allergen info (verify with restaurant).</span>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 pb-5">
          <button
            onClick={() => handleAddCombo(combo, key)}
            disabled={addingIdx === key}
            className="btn-primary w-full py-2.5 text-xs"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            {addingIdx === key ? 'Adding...' : 'Add Combo to Cart'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-teal">
          Smart Meal Builder
        </span>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-charcoal mt-0.5">
          Budget Meal Planner
        </h1>
        <p className="text-sm text-charcoal-500 mt-1">
          Build complete single- or two-dish meals calculated with real delivery fees, taxes, and eligible coupons.
        </p>
      </div>

      <form onSubmit={handlePlan} className="surface-card p-6 space-y-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">Total Budget (₹)</label>
            <input
              type="number"
              min="1"
              required
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="input-field font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">City (Optional)</label>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Any city"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">Cuisine (Optional)</label>
            <input
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              placeholder="Any cuisine"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">Coupon Code (Optional)</label>
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="e.g., FIRSTGENIE"
              className="input-field uppercase"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="flex items-center gap-2 text-xs text-charcoal-600 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={allowOver}
              onChange={(e) => setAllowOver(e.target.checked)}
              className="accent-teal"
            />
            Also show alternatives up to 25% above budget
          </label>
          <button type="submit" disabled={loading} className="btn-teal">
            <Sparkles className="w-4 h-4" />
            {loading ? 'Planning Meals...' : 'Generate Meal Combos'}
          </button>
        </div>
      </form>

      {result && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-teal-50 border border-teal/25 p-4 text-sm text-forest flex items-center gap-2.5 font-medium">
            <Wallet className="w-5 h-5 text-teal shrink-0" />
            <span>{result.message}</span>
          </div>

          {result.combinations.length > 0 && (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
              {result.combinations.map((combo, i) => renderComboCard(combo, `in-${i}`))}
            </div>
          )}

          {result.over_budget_alternatives && result.over_budget_alternatives.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg font-display font-bold text-accent-700">
                Slightly Over-Budget Alternatives
              </h2>
              <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
                {result.over_budget_alternatives.map((combo, i) => renderComboCard(combo, `over-${i}`))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
