import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  History,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldAlert,
  Store,
  Trash2,
  Truck,
  UtensilsCrossed,
  XCircle,
  Flame,
} from 'lucide-react';
import { extractErrorMessage, staffApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Dish, Order, Restaurant } from '../types';
import { DietaryBadge, OrderStatusBadge } from '../components/Badges';
import { getCategoryPlaceholder, getDishImage, getRestaurantImage } from '../utils/foodImages';

const STATUS_ACTIONS: Record<string, Array<{ to: string; label: string; style: string; icon: React.ReactNode }>> = {
  PLACED: [
    { to: 'ACCEPTED', label: 'Accept Order', style: 'btn-forest', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
    { to: 'REJECTED', label: 'Reject Order', style: 'btn-danger', icon: <XCircle className="w-3.5 h-3.5" /> },
  ],
  ACCEPTED: [
    { to: 'PREPARING', label: 'Start Preparing', style: 'btn-primary', icon: <Flame className="w-3.5 h-3.5" /> },
  ],
  PREPARING: [
    { to: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', style: 'btn-teal', icon: <Truck className="w-3.5 h-3.5" /> },
  ],
  // NOTE: Direct 'Mark Delivered' is intentionally REMOVED!
  // Staff must either verify customer's OTP or report AWAITING_CONFIRMATION.
};

export const StaffDashboardPage: React.FC<{ initialTab?: 'orders' | 'menu' }> = ({ initialTab = 'orders' }) => {
  const { user } = useAuth();
  const { notify } = useToast();

  const [tab, setTab] = useState<'orders' | 'menu'>(initialTab);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [revenue, setRevenue] = useState(0);
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedAudit, setExpandedAudit] = useState<string | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});

  // Add/Edit Dish form state
  const [showNewDish, setShowNewDish] = useState(false);
  const [newDishName, setNewDishName] = useState('');
  const [newDishPrice, setNewDishPrice] = useState('180');
  const [newDishDiet, setNewDishDiet] = useState<'veg' | 'jain' | 'eggetarian' | 'non_veg'>('veg');
  const [newDishSpice, setNewDishSpice] = useState<'mild' | 'medium' | 'high'>('medium');
  const [newDishImage, setNewDishImage] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadAll = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const [dash, ordRes, menuRes] = await Promise.all([
          staffApi.getDashboard(),
          staffApi.listOrders(statusFilter ? { status: statusFilter } : undefined),
          staffApi.getMenu(),
        ]);
        setRestaurant(dash.restaurant);
        setCounts(dash.order_counts);
        setRevenue(dash.delivered_revenue);
        setOrders(ordRes.orders);
        setDishes(menuRes.dishes);
      } catch (err) {
        if (!silent) notify(extractErrorMessage(err, 'Could not load staff dashboard.'), 'error');
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, notify]
  );

  useEffect(() => {
    loadAll(false);
    const t = setInterval(() => loadAll(true), 8000);
    return () => clearInterval(t);
  }, [loadAll]);

  const handleToggleOpen = async () => {
    if (!restaurant) return;
    try {
      await staffApi.updateRestaurant({ is_open: !restaurant.is_open });
      notify(`Restaurant is now ${!restaurant.is_open ? 'OPEN' : 'CLOSED'}.`, 'success');
      loadAll(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to update restaurant status.'), 'error');
    }
  };

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    const note =
      nextStatus === 'REJECTED'
        ? window.prompt('Optional reason for rejecting this order:') || 'Unable to fulfill right now.'
        : '';
    setBusyId(orderId);
    try {
      await staffApi.updateOrderStatus(orderId, { status: nextStatus, note });
      notify(`Order ${orderId} updated to ${nextStatus.replace(/_/g, ' ')}.`, 'success');
      loadAll(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'Status update failed.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyOtp = async (orderId: string) => {
    const otp = (otpInputs[orderId] || '').trim();
    if (!otp) {
      notify('Enter the 6-digit OTP collected from the customer.', 'warning');
      return;
    }
    setBusyId(orderId);
    try {
      await staffApi.verifyDeliveryOtp(orderId, otp);
      setOtpInputs((prev) => ({ ...prev, [orderId]: '' }));
      notify(`OTP verified! Order ${orderId} is now DELIVERED.`, 'success');
      loadAll(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'OTP verification failed.'), 'error');
      loadAll(true);
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimDelivered = async (orderId: string) => {
    const note =
      window.prompt('Optional delivery note (order will remain AWAITING CONFIRMATION):') ||
      'Delivery completed; awaiting customer confirmation or OTP.';
    setBusyId(orderId);
    try {
      await staffApi.claimDelivered(orderId, note);
      notify(`Order ${orderId} set to AWAITING CONFIRMATION until customer confirms.`, 'info');
      loadAll(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not report delivery claim.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleDishAvailability = async (dish: Dish) => {
    try {
      await staffApi.updateDish(dish.id, { is_available: !dish.is_available });
      notify(`${dish.name} marked ${!dish.is_available ? 'available' : 'unavailable'}.`, 'success');
      loadAll(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not update dish availability.'), 'error');
    }
  };

  const handleQuickPriceEdit = async (dish: Dish) => {
    const next = window.prompt(`Update price (₹) for ${dish.name}:`, String(dish.price));
    if (!next) return;
    const price = Number(next);
    if (!price || price <= 0) {
      notify('Please enter a valid positive price.', 'warning');
      return;
    }
    try {
      await staffApi.updateDish(dish.id, { price });
      notify(`Updated ${dish.name} price to ₹${price.toFixed(2)}.`, 'success');
      loadAll(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not update dish price.'), 'error');
    }
  };

  const handleCreateDish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await staffApi.createDish({
        name: newDishName.trim(),
        price: Number(newDishPrice),
        dietary_type: newDishDiet,
        spice_level: newDishSpice,
        is_available: true,
        image_url: newDishImage.trim() || undefined,
      });
      setNewDishName('');
      setNewDishPrice('180');
      setNewDishImage('');
      setShowNewDish(false);
      notify('New dish added to your restaurant menu!', 'success');
      loadAll(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not create dish.'), 'error');
    }
  };

  const handleDeleteDish = async (dish: Dish) => {
    if (!window.confirm(`Delete '${dish.name}' (${dish.id}) from your menu?`)) return;
    try {
      await staffApi.deleteDish(dish.id);
      notify('Dish deleted.', 'info');
      loadAll(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not delete dish.'), 'error');
    }
  };

  const handleConfigureDelivery = async () => {
    if (!restaurant) return;
    const radInput = window.prompt(
      `Verified delivery radius in km for ${restaurant.name}:`,
      restaurant.delivery_radius_km ? String(restaurant.delivery_radius_km) : ''
    );
    if (radInput === null) return;
    const areaInput = window.prompt(
      'Verified serviceable towns/areas/pincodes (comma-separated):',
      (restaurant.serviceable_areas || []).join(', ')
    );
    if (areaInput === null) return;
    const payload: Record<string, unknown> = {
      serviceable_areas: areaInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    if (radInput.trim()) {
      const r = Number(radInput.trim());
      if (!r || r <= 0) {
        notify('Radius must be a positive number.', 'warning');
        return;
      }
      payload.delivery_radius_km = r;
    }
    try {
      await staffApi.updateRestaurant(payload);
      notify('Delivery coverage updated!', 'success');
      loadAll(true);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not update delivery coverage.'), 'error');
    }
  };

  if (loading && !restaurant) {
    return <div className="bg-white border border-cream-300 rounded-3xl h-64 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {/* Assigned Restaurant Header */}
      {restaurant && (
        <div className="surface-card overflow-hidden">
          <div className="relative h-44 bg-cream-200">
            <img
              src={getRestaurantImage(restaurant.image_url, restaurant.cuisines, restaurant.name, restaurant.id)}
              alt={restaurant.name}
              onError={(e) => {
                const img = e.currentTarget;
                const fallback = getCategoryPlaceholder(restaurant.cuisines?.[0], restaurant.name);
                if (img.src !== window.location.origin + fallback) img.src = fallback;
              }}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-forest-950/85 via-forest-950/35 to-transparent" />
            <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-end justify-between gap-4 text-white">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal-100 bg-teal/40 px-2.5 py-0.5 rounded-full mb-1.5">
                  <Store className="w-3 h-3" /> Restaurant Staff Portal · {restaurant.id}
                </span>
                <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white">
                  {restaurant.name}
                </h1>
                <p className="text-xs text-white/85 mt-0.5">
                  Signed in as {user?.email} · {restaurant.city} ·{' '}
                  <button
                    type="button"
                    onClick={handleConfigureDelivery}
                    className="underline font-semibold hover:text-teal-100"
                  >
                    {restaurant.delivery_radius_km || (restaurant.serviceable_areas && restaurant.serviceable_areas.length > 0)
                      ? `Delivery: ${restaurant.delivery_radius_km ? `${restaurant.delivery_radius_km} km` : ''}${restaurant.serviceable_areas?.length ? ` (${restaurant.serviceable_areas.join(', ')})` : ''}`
                      : 'Configure delivery coverage'}
                  </button>
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={handleToggleOpen}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition shadow-sm ${
                    restaurant.is_open
                      ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }`}
                >
                  {restaurant.is_open ? 'OPEN — Set Closed' : 'CLOSED — Set Open'}
                </button>
                <button
                  onClick={() => loadAll(true)}
                  className="p-2.5 rounded-xl bg-white/90 hover:bg-white text-forest shadow-sm"
                  title="Refresh queue"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 bg-cream-50">
            {[
              { label: 'New', val: counts.PLACED || 0, color: 'text-sky-700' },
              { label: 'Accepted', val: counts.ACCEPTED || 0, color: 'text-forest' },
              { label: 'Preparing', val: counts.PREPARING || 0, color: 'text-accent-700' },
              { label: 'Out for Del.', val: counts.OUT_FOR_DELIVERY || 0, color: 'text-teal' },
              { label: 'Awaiting Conf.', val: counts.AWAITING_CONFIRMATION || 0, color: 'text-amber-700' },
              { label: 'Disputed', val: counts.DISPUTED || 0, color: 'text-rose-700' },
              { label: 'Delivered', val: counts.DELIVERED || 0, color: 'text-emerald-700' },
              { label: 'Revenue', val: `₹${revenue.toFixed(0)}`, color: 'text-forest' },
            ].map((stat) => (
              <div key={stat.label} className="bg-white rounded-xl border border-cream-200 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-500">
                  {stat.label}
                </div>
                <div className={`text-xl font-display font-extrabold mt-0.5 ${stat.color}`}>
                  {stat.val}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-white border border-cream-300 shadow-soft">
        <button
          onClick={() => setTab('orders')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
            tab === 'orders' ? 'bg-forest text-white shadow-sm' : 'text-charcoal-600 hover:text-forest'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" /> Order Queue ({orders.length})
        </button>
        <button
          onClick={() => setTab('menu')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
            tab === 'menu' ? 'bg-forest text-white shadow-sm' : 'text-charcoal-600 hover:text-forest'
          }`}
        >
          <UtensilsCrossed className="w-3.5 h-3.5" /> Menu Management ({dishes.length})
        </button>
      </div>

      {tab === 'orders' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {['', 'PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'AWAITING_CONFIRMATION', 'DISPUTED', 'DELIVERED', 'REJECTED', 'CANCELLED'].map(
              (st) => (
                <button
                  key={st || 'all'}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    statusFilter === st
                      ? 'bg-teal text-white border-teal'
                      : 'bg-white border-cream-300 text-charcoal-600 hover:border-teal/40'
                  }`}
                >
                  {st ? st.replace(/_/g, ' ') : 'All Orders'}
                </button>
              )
            )}
          </div>

          {orders.length === 0 ? (
            <div className="surface-card p-10 text-center text-sm text-charcoal-500">
              No orders found for your restaurant in this filter.
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const actions = STATUS_ACTIONS[order.status] || [];
                const showAudit = expandedAudit === order.id;
                return (
                  <div key={order.id} className="surface-card p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <code className="text-sm font-bold text-forest bg-forest-50 px-2.5 py-0.5 rounded-lg">
                            {order.id}
                          </code>
                          <OrderStatusBadge status={order.status} />
                        </div>
                        <div className="text-xs text-charcoal-500 mt-1 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {new Date(order.created_at).toLocaleString()}
                          </span>
                          <span>·</span>
                          <span>Address: {order.delivery_address || 'Not provided'}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-display font-extrabold text-xl text-forest">
                          ₹{order.total_amount.toFixed(2)}
                        </div>
                        <div className="text-[11px] text-charcoal-500">
                          {order.items_snapshot.length} line item(s)
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-cream-50 border border-cream-200 p-3.5 space-y-1.5">
                      {order.items_snapshot.map((it, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs text-charcoal">
                          <span className="font-medium">
                            {it.quantity}× {it.dish_name}
                            {it.notes ? <em className="text-charcoal-500 ml-2">({it.notes})</em> : null}
                          </span>
                          <span className="font-semibold text-forest">₹{Number(it.line_total).toFixed(2)}</span>
                        </div>
                      ))}
                      {order.special_instructions && (
                        <p className="text-[11px] text-accent-700 pt-1.5 border-t border-cream-200">
                          Instructions: {order.special_instructions}
                        </p>
                      )}
                    </div>

                    {/* Two-Sided Delivery OTP Verification Panel */}
                    {['OUT_FOR_DELIVERY', 'AWAITING_CONFIRMATION'].includes(order.status) && (
                      <div className="rounded-2xl bg-teal-50 border border-teal/30 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-teal-900 inline-flex items-center gap-1.5">
                            <KeyRound className="w-4 h-4 text-teal" /> Verify Customer Delivery OTP to Complete
                          </span>
                          <span className="text-[11px] font-semibold text-charcoal-600">
                            {order.delivery_otp_locked
                              ? 'OTP LOCKED — Escalate to Admin'
                              : `Attempts: ${order.delivery_otp_attempts ?? 0}/5`}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            disabled={busyId === order.id || order.delivery_otp_locked}
                            value={otpInputs[order.id] || ''}
                            onChange={(e) =>
                              setOtpInputs((prev) => ({
                                ...prev,
                                [order.id]: e.target.value.replace(/\D/g, ''),
                              }))
                            }
                            placeholder="6-digit OTP from customer"
                            className="input-field py-2 text-sm font-mono font-bold tracking-widest w-52 bg-white"
                          />
                          <button
                            type="button"
                            disabled={busyId === order.id || order.delivery_otp_locked}
                            onClick={() => handleVerifyOtp(order.id)}
                            className="btn-forest py-2 px-4 text-xs"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verify OTP & Mark Delivered
                          </button>
                          {order.status === 'OUT_FOR_DELIVERY' && (
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() => handleClaimDelivered(order.id)}
                              className="btn-secondary py-2 px-3.5 text-xs"
                            >
                              <AlertTriangle className="w-3.5 h-3.5 text-accent" /> Report Delivered (Awaiting Customer)
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {order.status === 'DISPUTED' && (
                      <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800 font-semibold inline-flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-rose-600" />
                        Customer opened a delivery dispute — awaiting Admin resolution.
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {actions.map((act) => (
                          <button
                            key={act.to}
                            disabled={busyId === order.id}
                            onClick={() => handleStatusChange(order.id, act.to)}
                            className={`${act.style} py-2 px-4 text-xs`}
                          >
                            {act.icon} {act.label}
                          </button>
                        ))}
                        {actions.length === 0 && !['OUT_FOR_DELIVERY', 'AWAITING_CONFIRMATION', 'DISPUTED'].includes(order.status) && (
                          <span className="text-xs text-charcoal-400 italic">No further status transitions</span>
                        )}
                      </div>
                      <button
                        onClick={() => setExpandedAudit(showAudit ? null : order.id)}
                        className="btn-secondary py-1.5 px-3 text-xs"
                      >
                        <History className="w-3.5 h-3.5" /> Audit Log ({order.audit_logs?.length || 0})
                      </button>
                    </div>

                    {showAudit && (
                      <div className="rounded-xl bg-forest-50 border border-forest/15 p-3.5 space-y-1.5 text-xs">
                        {(order.audit_logs || []).length === 0 ? (
                          <p className="text-charcoal-500">No audit entries recorded yet.</p>
                        ) : (
                          order.audit_logs!.map((log) => (
                            <div key={log.id} className="flex flex-wrap items-center gap-2 text-charcoal-700">
                              <span className="font-bold text-forest">{log.action}</span>
                              <span>
                                ({log.from_status || 'NEW'} → {log.to_status})
                              </span>
                              <span className="text-charcoal-500">
                                by {log.actor_email} [{log.actor_role}]
                              </span>
                              {log.note && <span className="italic text-charcoal-600">· {log.note}</span>}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => setShowNewDish((v) => !v)} className="btn-primary py-2 px-4 text-xs">
              <Plus className="w-4 h-4" /> Add New Dish
            </button>
          </div>

          {showNewDish && (
            <form onSubmit={handleCreateDish} className="surface-card p-5 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                required
                placeholder="Dish name"
                value={newDishName}
                onChange={(e) => setNewDishName(e.target.value)}
                className="input-field lg:col-span-2"
              />
              <input
                required
                type="number"
                min="1"
                placeholder="Price (₹)"
                value={newDishPrice}
                onChange={(e) => setNewDishPrice(e.target.value)}
                className="input-field"
              />
              <select
                value={newDishDiet}
                onChange={(e) => setNewDishDiet(e.target.value as typeof newDishDiet)}
                className="input-field"
              >
                <option value="veg">Veg</option>
                <option value="jain">Jain</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_veg">Non-Veg</option>
              </select>
              <select
                value={newDishSpice}
                onChange={(e) => setNewDishSpice(e.target.value as typeof newDishSpice)}
                className="input-field"
              >
                <option value="mild">Mild</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
              <input
                placeholder="Image URL (optional)"
                value={newDishImage}
                onChange={(e) => setNewDishImage(e.target.value)}
                className="input-field lg:col-span-4"
              />
              <button type="submit" className="btn-forest py-2 text-xs">
                Save Dish
              </button>
            </form>
          )}

          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {dishes.map((dish) => (
              <div key={dish.id} className="surface-card overflow-hidden flex flex-col justify-between">
                <div className="flex items-start gap-3 p-4">
                  <img
                    src={getDishImage(dish.image_url, dish.name, dish.cuisine, dish.category)}
                    alt={dish.name}
                    onError={(e) => {
                      const img = e.currentTarget;
                      const fallback = getCategoryPlaceholder(dish.cuisine, dish.name);
                      if (img.src !== window.location.origin + fallback) img.src = fallback;
                    }}
                    className="w-16 h-16 rounded-xl object-cover shrink-0 bg-cream-200 border border-cream-200"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-bold text-charcoal text-sm truncate">{dish.name}</div>
                    <div className="text-[11px] text-charcoal-400">ID: {dish.id}</div>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <DietaryBadge type={dish.dietary_type} isJain={dish.is_jain_friendly} />
                      <span className="font-display font-extrabold text-forest text-sm ml-auto">
                        ₹{dish.price.toFixed(0)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="px-4 py-3 border-t border-cream-200 bg-cream-50 flex items-center justify-between gap-2">
                  <button
                    onClick={() => handleToggleDishAvailability(dish)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      dish.is_available
                        ? 'bg-forest-50 text-forest border-forest/20'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {dish.is_available ? 'In Stock' : 'Sold Out'}
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => handleQuickPriceEdit(dish)} className="btn-secondary py-1 px-2.5 text-[11px]">
                      Edit ₹
                    </button>
                    <button
                      onClick={() => handleDeleteDish(dish)}
                      className="p-1.5 rounded-lg text-charcoal-400 hover:text-rose-600 hover:bg-rose-50 transition"
                      aria-label="Delete dish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
