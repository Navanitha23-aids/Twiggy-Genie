import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Store,
  Gift,
  ShoppingCart,
  Wallet,
  PackageCheck,
  ArrowRight,
  Star,
  Mic,
  Clock,
  Tag,
  ShieldCheck,
} from 'lucide-react';
import { extractErrorMessage, userApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import type { CustomizationSelection, DashboardData, Dish } from '../types';
import { DishCard } from '../components/DishCard';
import { CustomizationModal } from '../components/CustomizationModal';
import { EmptyDatasetNotice } from '../components/EmptyDatasetNotice';
import { OrderStatusBadge } from '../components/Badges';
import { HERO_FOOD_IMAGE, getCategoryPlaceholder, getRestaurantImage } from '../utils/foodImages';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { addItem } = useCart();
  const { notify } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await userApi.getDashboard();
      setData(res);
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to load dashboard.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load, user?.city, user?.delivery_address, user?.latitude, user?.longitude]);

  const handleAddToCart = async (payload: {
    dish_id: string;
    quantity: number;
    customization?: CustomizationSelection;
    notes?: string;
  }) => {
    try {
      await addItem(payload);
      notify('Added to cart!', 'success');
      load();
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not add item to cart.'), 'error');
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-cream-300 rounded-3xl h-56 animate-pulse" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white border border-cream-300 rounded-2xl h-28 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const progressPct =
    data.loyalty.milestone_target > 0
      ? Math.round(
          ((data.loyalty.milestone_target - data.loyalty.orders_until_next_milestone) /
            data.loyalty.milestone_target) *
            100
        )
      : 0;

  return (
    <div className="space-y-8">
      {/* Premium Editorial Hero Banner */}
      <section className="rounded-3xl bg-forest text-white overflow-hidden shadow-forest grid lg:grid-cols-12">
        <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-50 bg-teal/35 border border-teal/50 px-3 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5" />
                Smart Food Concierge
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-forest-100 bg-white/10 px-3 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-100" />
                Allergen Guard Active
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-white tracking-tight leading-[1.12]">
              Good food awaits, {data.user.full_name.split(' ')[0]}.
            </h1>

            <p className="text-sm text-forest-100/90 leading-relaxed max-w-xl">
              Showing personalized picks for{' '}
              <strong className="text-white capitalize">
                {data.user.dietary_preference.replace('_', '-')}
              </strong>{' '}
              · Spice:{' '}
              <strong className="text-white capitalize">{data.user.spice_preference}</strong>
              {data.user.allergens.length > 0 && (
                <>
                  {' '}· Avoiding:{' '}
                  <strong className="text-accent-100">{data.user.allergens.join(', ')}</strong>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link to="/genie" className="btn-teal py-3 px-5 text-sm">
              <Mic className="w-4 h-4" /> Ask Genie AI
            </Link>
            <Link to="/restaurants" className="btn-primary py-3 px-5 text-sm">
              Order Now <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/budget"
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium text-white bg-white/10 hover:bg-white/20 border border-white/15 transition"
            >
              <Wallet className="w-4 h-4" /> Budget Planner
            </Link>
          </div>
        </div>

        {/* Hero Food Photography */}
        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full overflow-hidden">
          <img
            src={HERO_FOOD_IMAGE}
            alt="Fresh curated dishes served on warm linen"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-forest/80 via-forest/20 to-transparent lg:block hidden" />
          <div className="absolute inset-0 bg-gradient-to-t from-forest/65 via-transparent to-transparent lg:hidden" />
          <div className="absolute bottom-4 right-4 bg-white/95 text-charcoal px-3.5 py-2 rounded-2xl shadow-card flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-50 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-teal" />
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-500">
                Smart Curated
              </div>
              <div className="text-xs font-display font-bold text-forest">
                {data.dish_count} Verified Dishes
              </div>
            </div>
          </div>
        </div>
      </section>

      {!data.dataset_loaded && <EmptyDatasetNotice onImported={load} />}

      {/* KPI Metrics Row */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">
              Catalog Loaded
            </span>
            <span className="w-9 h-9 rounded-xl bg-forest-50 flex items-center justify-center text-forest">
              <Store className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-display font-extrabold text-charcoal leading-none">
              {data.restaurant_count}
            </div>
            <div className="text-xs text-charcoal-500 mt-1.5">
              Restaurants · {data.dish_count} dishes
            </div>
          </div>
        </div>

        <Link to="/cart" className="surface-card-hover p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">
              Active Cart
            </span>
            <span className="w-9 h-9 rounded-xl bg-accent-50 flex items-center justify-center text-accent">
              <ShoppingCart className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-display font-extrabold text-charcoal leading-none">
              ₹{data.budget_summary.active_cart_total.toFixed(0)}
            </div>
            <div className="text-xs text-accent-700 font-medium mt-1.5">
              {data.cart.item_count} item(s) ready to checkout
            </div>
          </div>
        </Link>

        <Link to="/rewards" className="surface-card-hover p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">
              Loyalty Points
            </span>
            <span className="w-9 h-9 rounded-xl bg-teal-50 flex items-center justify-center text-teal">
              <Gift className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-display font-extrabold text-charcoal leading-none">
                {data.loyalty.points}
              </span>
              <span className="text-xs font-semibold text-teal">pts</span>
            </div>
            <div className="mt-2.5 h-2 rounded-full bg-cream-200 overflow-hidden">
              <div
                className="h-full bg-teal rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, progressPct)}%` }}
              />
            </div>
            <div className="text-[11px] text-charcoal-500 mt-1.5">
              {data.loyalty.orders_until_next_milestone} order(s) to next reward coupon
            </div>
          </div>
        </Link>

        <div className="surface-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">
              Meal Budget
            </span>
            <span className="w-9 h-9 rounded-xl bg-forest-50 flex items-center justify-center text-forest">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-display font-extrabold text-charcoal leading-none">
              ₹{(data.budget_summary.default_budget ?? 0).toFixed(0)}
            </div>
            <div className="text-xs text-charcoal-500 mt-1.5">
              Recent spend: ₹{data.budget_summary.recent_spend_total.toFixed(0)}
            </div>
          </div>
        </div>
      </section>

      {/* Active Orders */}
      {data.active_orders.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-display font-extrabold text-charcoal flex items-center gap-2">
              <PackageCheck className="w-5 h-5 text-teal" /> Active Orders
            </h2>
            <Link
              to="/orders"
              className="text-xs font-semibold text-forest hover:text-forest-600 inline-flex items-center gap-1"
            >
              Track all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {data.active_orders.map((o) => (
              <Link
                key={o.id}
                to="/orders"
                className="surface-card-hover p-5 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="font-display font-bold text-charcoal">{o.restaurant_name}</div>
                  <div className="text-xs text-charcoal-500 mt-1">
                    {o.id} · <span className="font-semibold text-forest">₹{o.total_amount.toFixed(2)}</span>
                  </div>
                </div>
                <OrderStatusBadge status={o.status} />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Recommended Dishes */}
      {data.dataset_loaded && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-teal inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Smart Recommendations
              </span>
              <h2 className="text-xl sm:text-2xl font-display font-extrabold text-charcoal mt-0.5">
                Picked For Your Taste & Safety
              </h2>
            </div>
            <Link
              to="/restaurants"
              className="text-xs font-semibold text-forest hover:text-forest-600 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-forest-50 border border-forest/15"
            >
              Explore full menu <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {data.recommended_dishes.length === 0 ? (
            <div className="surface-card p-8 text-sm text-charcoal-600 text-center">
              No dishes currently match your strict dietary/allergen filters from open restaurants.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
              {data.recommended_dishes.map((d) => (
                <DishCard key={d.id} dish={d} onAdd={setSelectedDish} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Restaurants & Offers */}
      <section className="grid lg:grid-cols-3 gap-7">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-display font-extrabold text-charcoal">
              Featured Restaurants
            </h2>
            <Link
              to="/restaurants"
              className="text-xs font-semibold text-forest hover:underline inline-flex items-center gap-1"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {data.available_restaurants.length === 0 ? (
            <div className="surface-card p-6 text-sm text-charcoal-500">
              No restaurants in the database yet.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {data.available_restaurants.map((r) => (
                <Link
                  key={r.id}
                  to={`/restaurants?id=${encodeURIComponent(r.id)}`}
                  className="surface-card-hover overflow-hidden group flex flex-col"
                >
                  <div className="relative h-32 bg-cream-200 overflow-hidden">
                    <img
                      src={getRestaurantImage(r.image_url, r.cuisines, r.name, r.id)}
                      alt={r.name}
                      loading="lazy"
                      onError={(e) => {
                        const img = e.currentTarget;
                        const fallback = getCategoryPlaceholder(r.cuisines?.[0], r.name);
                        if (img.src !== window.location.origin + fallback) img.src = fallback;
                      }}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-charcoal-900/45 via-transparent to-transparent" />
                    <span
                      className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shadow-sm ${
                        r.is_open ? 'bg-forest text-white' : 'bg-white/90 text-rose-700'
                      }`}
                    >
                      {r.is_open ? 'Open Now' : 'Closed'}
                    </span>
                    {r.rating !== null && (
                      <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 text-charcoal text-[11px] font-bold shadow-sm">
                        <Star className="w-3 h-3 fill-accent text-accent" /> {r.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-display font-bold text-charcoal truncate">{r.name}</div>
                        {r.delivery_status === 'unverified' && (
                          <span className="badge bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold shrink-0">
                            Unverified
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-charcoal-500 truncate mt-0.5">
                        {r.cuisines.join(', ') || r.city || 'Restaurant'}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-charcoal-500 mt-3 pt-2.5 border-t border-cream-200">
                      <span className="font-medium text-forest">{r.dish_count} dishes</span>
                      {r.avg_delivery_time_min !== null && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {r.avg_delivery_time_min} min
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-display font-extrabold text-charcoal flex items-center gap-2">
              <Tag className="w-5 h-5 text-accent" /> Active Offers
            </h2>
            <Link to="/rewards" className="text-xs font-semibold text-teal hover:underline">
              Rewards
            </Link>
          </div>
          <div className="space-y-3">
            {data.available_discounts.map((c) => (
              <div
                key={c.code}
                className="surface-card p-4 border-l-4 border-l-accent space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs font-bold text-accent-700 bg-accent-50 px-2.5 py-1 rounded-lg border border-accent/25">
                    {c.code}
                  </code>
                  <span
                    className={`badge ${
                      c.eligible
                        ? 'bg-forest-50 text-forest border border-forest/20'
                        : 'bg-cream-200 text-charcoal-500'
                    }`}
                  >
                    {c.eligible ? 'Eligible' : 'Locked'}
                  </span>
                </div>
                <div className="text-sm font-display font-bold text-charcoal">{c.title}</div>
                <p className="text-xs text-charcoal-500 leading-relaxed">{c.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {selectedDish && (
        <CustomizationModal
          dish={selectedDish}
          onClose={() => setSelectedDish(null)}
          onConfirm={handleAddToCart}
        />
      )}
    </div>
  );
};
