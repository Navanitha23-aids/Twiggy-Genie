import React, { useCallback, useEffect, useState } from 'react';
import {
  Database,
  History,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Store,
  Users,
  Plus,
} from 'lucide-react';
import { adminApi, catalogApi, extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { DatasetStatus, DeliveryDispute, Order, Restaurant, User } from '../types';
import { OrderStatusBadge } from '../components/Badges';

type AdminTab = 'overview' | 'disputes' | 'users' | 'restaurants' | 'orders' | 'dataset';

export const AdminDashboardPage: React.FC = () => {
  const { notify } = useToast();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [totalValue, setTotalValue] = useState(0);
  const [audits, setAudits] = useState<Array<Record<string, unknown>>>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [restaurants, setRestaurants] = useState<Array<Restaurant & { is_active: boolean; order_count: number; staff_count: number }>>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [disputes, setDisputes] = useState<DeliveryDispute[]>([]);
  const [datasetStatus, setDatasetStatus] = useState<DatasetStatus | null>(null);
  const [importLogs, setImportLogs] = useState<Array<Record<string, unknown>>>([]);
  const [importing, setImporting] = useState(false);

  // Create Staff/Admin user form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'customer' | 'restaurant_staff' | 'admin'>('restaurant_staff');
  const [newRestId, setNewRestId] = useState('R001');

  const loadOverview = useCallback(async () => {
    try {
      const ov = await adminApi.getOverview();
      setCounts(ov.counts);
      setTotalValue(ov.total_order_value);
      setAudits(ov.recent_audit_logs);
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not load admin overview.'), 'error');
    }
  }, [notify]);

  const loadUsers = useCallback(async () => {
    const res = await adminApi.listUsers();
    setUsers(res.users);
  }, []);

  const loadRestaurants = useCallback(async () => {
    const res = await adminApi.listRestaurants();
    setRestaurants(res.restaurants);
  }, []);

  const loadOrders = useCallback(async () => {
    const res = await adminApi.listOrders();
    setOrders(res.orders);
  }, []);

  const loadDisputes = useCallback(async () => {
    const res = await adminApi.listDisputes();
    setDisputes(res.disputes);
  }, []);

  const loadDataset = useCallback(async () => {
    const [status, logs] = await Promise.all([catalogApi.getDatasetStatus(), adminApi.getImportLogs()]);
    setDatasetStatus(status);
    setImportLogs(logs.logs);
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (tab === 'users') loadUsers().catch((e) => notify(extractErrorMessage(e), 'error'));
    if (tab === 'restaurants') loadRestaurants().catch((e) => notify(extractErrorMessage(e), 'error'));
    if (tab === 'orders') loadOrders().catch((e) => notify(extractErrorMessage(e), 'error'));
    if (tab === 'disputes') loadDisputes().catch((e) => notify(extractErrorMessage(e), 'error'));
    if (tab === 'dataset') loadDataset().catch((e) => notify(extractErrorMessage(e), 'error'));
  }, [tab, loadUsers, loadRestaurants, loadOrders, loadDisputes, loadDataset, notify]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createUser({
        full_name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
        assigned_restaurant_id: newRole === 'restaurant_staff' ? newRestId : null,
      });
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      notify('Account created!', 'success');
      loadUsers();
      loadOverview();
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not create user.'), 'error');
    }
  };

  const handleRoleUpdate = async (u: User, role: string) => {
    let assigned_restaurant_id: string | null = null;
    if (role === 'restaurant_staff') {
      assigned_restaurant_id = window.prompt(
        `Assign restaurant ID for ${u.email} (e.g., R001):`,
        u.assigned_restaurant_id || 'R001'
      );
      if (!assigned_restaurant_id) return;
    }
    try {
      await adminApi.updateUserRole(u.id, { role, assigned_restaurant_id });
      notify(`Updated ${u.email} role to ${role}.`, 'success');
      loadUsers();
      loadOverview();
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not update role.'), 'error');
    }
  };

  const handleToggleRestOpen = async (r: Restaurant & { is_active: boolean }) => {
    try {
      await adminApi.updateRestaurant(r.id, { is_open: !r.is_open });
      notify(`${r.name} marked ${!r.is_open ? 'OPEN' : 'CLOSED'}.`, 'success');
      loadRestaurants();
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleEditDeliveryCoverage = async (r: Restaurant) => {
    const radInput = window.prompt(
      `Verified delivery radius (km) for ${r.name} (leave empty to keep unconfigured):`,
      r.delivery_radius_km ? String(r.delivery_radius_km) : ''
    );
    if (radInput === null) return;
    const areaInput = window.prompt(
      `Verified serviceable towns/areas/pincodes (comma-separated, e.g. Vellakovil, Kangayam, 638111):`,
      (r.serviceable_areas || []).join(', ')
    );
    if (areaInput === null) return;
    const payload: Record<string, unknown> = {
      serviceable_areas: areaInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    const trimmedRad = radInput.trim();
    if (trimmedRad) {
      const parsedRad = Number(trimmedRad);
      if (!parsedRad || parsedRad <= 0) {
        notify('Delivery radius must be a positive number.', 'warning');
        return;
      }
      payload.delivery_radius_km = parsedRad;
    }
    try {
      await adminApi.updateRestaurant(r.id, payload);
      notify(`Updated verified delivery coverage for ${r.name}.`, 'success');
      loadRestaurants();
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not update delivery coverage.'), 'error');
    }
  };

  const handleAdminOrderStatus = async (orderId: string, status: string) => {
    try {
      await adminApi.updateOrderStatus(orderId, { status, note: 'Updated by Admin Console' });
      notify(`Order ${orderId} moved to ${status}.`, 'success');
      loadOrders();
      loadOverview();
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleResolveDispute = async (
    disputeId: number,
    resolution: 'UNDER_REVIEW' | 'RESOLVED_DELIVERED' | 'RESOLVED_REFUNDED' | 'RESOLVED_CANCELLED'
  ) => {
    const note = window.prompt(`Enter resolution note for Dispute #${disputeId}:`);
    if (!note || note.trim().length < 3) {
      notify('A resolution note (min 3 characters) is required.', 'warning');
      return;
    }
    try {
      await adminApi.resolveDispute(disputeId, { resolution, admin_note: note.trim() });
      notify(`Dispute #${disputeId} updated to ${resolution}.`, 'success');
      loadDisputes();
      loadOverview();
    } catch (err) {
      notify(extractErrorMessage(err), 'error');
    }
  };

  const handleImport = async (updateExisting: boolean) => {
    setImporting(true);
    try {
      const res = await adminApi.importDataset(updateExisting);
      notify(
        `Import finished: ${res.total_restaurants_in_db} restaurants, ${res.total_dishes_in_db} dishes.`,
        'success'
      );
      loadDataset();
      loadOverview();
    } catch (err) {
      notify(extractErrorMessage(err, 'Dataset import failed.'), 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-3xl bg-forest text-white p-7 shadow-forest flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-100 bg-teal/35 border border-teal/40 px-3 py-1 rounded-full mb-2">
            <ShieldCheck className="w-3.5 h-3.5" /> Admin Console
          </span>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white">
            Platform Management & Audit
          </h1>
          <p className="text-sm text-forest-100/90 mt-1">
            Manage users, roles, restaurant staff, menus, live orders, and dataset imports.
          </p>
        </div>
        <button onClick={loadOverview} className="btn-teal py-2.5 px-4 text-xs">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Stats
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Users', val: counts.users ?? 0, sub: `${counts.customers ?? 0} cust · ${counts.staff ?? 0} staff · ${counts.admins ?? 0} admin` },
          { label: 'Restaurants', val: counts.restaurants ?? 0, sub: `${counts.dishes ?? 0} indexed dishes` },
          { label: 'Platform Orders', val: counts.orders ?? 0, sub: `${counts.open_disputes ?? 0} open disputes · ${counts.reviews ?? 0} reviews` },
          { label: 'Gross Order Value', val: `₹${totalValue.toFixed(0)}`, sub: 'Excluding cancelled/rejected' },
        ].map((kpi) => (
          <div key={kpi.label} className="surface-card p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
              {kpi.label}
            </div>
            <div className="text-3xl font-display font-extrabold text-forest mt-2 leading-none">
              {kpi.val}
            </div>
            <div className="text-xs text-charcoal-500 mt-1.5">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview', label: 'Audit Logs', icon: History },
          { id: 'disputes', label: `Disputes${counts.open_disputes ? ` (${counts.open_disputes})` : ''}`, icon: ShieldAlert },
          { id: 'users', label: 'Users & Roles', icon: Users },
          { id: 'restaurants', label: 'Restaurants', icon: Store },
          { id: 'orders', label: 'All Orders', icon: PackageCheck },
          { id: 'dataset', label: 'Dataset Import', icon: Database },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id as AdminTab)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition ${
              tab === id
                ? 'bg-forest text-white border-forest shadow-sm'
                : 'bg-white border-cream-300 text-charcoal-700 hover:border-forest/30'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="surface-card p-6 space-y-4">
          <h2 className="font-display font-bold text-charcoal text-lg">Recent Order Audit Trail</h2>
          {audits.length === 0 ? (
            <p className="text-sm text-charcoal-500">No audit log events recorded yet.</p>
          ) : (
            <div className="divide-y divide-cream-200">
              {audits.map((l) => (
                <div key={String(l.id)} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="font-bold text-forest">{String(l.order_id)}</code>
                      <span className="badge bg-teal-50 text-teal-800 border border-teal/20 font-semibold">
                        {String(l.action)}
                      </span>
                      <span className="text-charcoal-600">
                        {String(l.from_status || 'NEW')} → <strong>{String(l.to_status)}</strong>
                      </span>
                    </div>
                    <div className="text-charcoal-500">
                      By {String(l.actor_email)} [{String(l.actor_role)}] — {String(l.note || '')}
                    </div>
                  </div>
                  <span className="text-[11px] text-charcoal-400">
                    {new Date(String(l.created_at)).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateUser} className="surface-card p-5 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <input required placeholder="Full name" value={newName} onChange={(e) => setNewName(e.target.value)} className="input-field" />
            <input required type="email" placeholder="Email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className="input-field" />
            <input required type="password" minLength={6} placeholder="Password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input-field" />
            <select value={newRole} onChange={(e) => setNewRole(e.target.value as typeof newRole)} className="input-field">
              <option value="restaurant_staff">Restaurant Staff</option>
              <option value="admin">Admin</option>
              <option value="customer">Customer</option>
            </select>
            <input
              placeholder="Restaurant ID"
              value={newRestId}
              disabled={newRole !== 'restaurant_staff'}
              onChange={(e) => setNewRestId(e.target.value)}
              className="input-field disabled:opacity-50"
            />
            <button type="submit" className="btn-primary py-2 text-xs">
              <Plus className="w-3.5 h-3.5" /> Add User
            </button>
          </form>

          <div className="surface-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-cream-50 border-b border-cream-200 text-charcoal-500 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-3.5">ID</th>
                  <th className="p-3.5">Name</th>
                  <th className="p-3.5">Email</th>
                  <th className="p-3.5">Role</th>
                  <th className="p-3.5">Assigned Rest.</th>
                  <th className="p-3.5">Change Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-cream-50/70">
                    <td className="p-3.5 font-mono text-charcoal-500">{u.id}</td>
                    <td className="p-3.5 font-semibold text-charcoal">{u.full_name}</td>
                    <td className="p-3.5 text-charcoal-600">{u.email}</td>
                    <td className="p-3.5">
                      <span
                        className={`badge font-semibold ${
                          u.role === 'admin'
                            ? 'bg-forest text-white'
                            : u.role === 'restaurant_staff'
                            ? 'bg-teal-50 text-teal-800 border border-teal/25'
                            : 'bg-cream-200 text-charcoal-700'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono text-forest">{u.assigned_restaurant_id || '—'}</td>
                    <td className="p-3.5">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleUpdate(u, e.target.value)}
                        className="input-field py-1 px-2 text-xs w-40"
                      >
                        <option value="customer">customer</option>
                        <option value="restaurant_staff">restaurant_staff</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'restaurants' && (
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cream-50 border-b border-cream-200 text-charcoal-500 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3.5">ID</th>
                <th className="p-3.5">Restaurant</th>
                <th className="p-3.5">City</th>
                <th className="p-3.5">Delivery Coverage</th>
                <th className="p-3.5">Dishes</th>
                <th className="p-3.5">Orders</th>
                <th className="p-3.5">Staff</th>
                <th className="p-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-200">
              {restaurants.map((r) => (
                <tr key={r.id} className="hover:bg-cream-50/70">
                  <td className="p-3.5 font-mono font-bold text-forest">{r.id}</td>
                  <td className="p-3.5 font-semibold text-charcoal">{r.name}</td>
                  <td className="p-3.5 text-charcoal-600">{r.city}</td>
                  <td className="p-3.5">
                    <button
                      type="button"
                      onClick={() => handleEditDeliveryCoverage(r)}
                      className="text-left text-[11px] hover:underline"
                      title="Configure verified delivery radius & serviceable areas"
                    >
                      {r.delivery_radius_km || (r.serviceable_areas && r.serviceable_areas.length > 0) ? (
                        <span className="text-forest font-semibold">
                          {r.delivery_radius_km ? `${r.delivery_radius_km} km` : 'No radius'}
                          {r.serviceable_areas && r.serviceable_areas.length > 0
                            ? ` · ${r.serviceable_areas.join(', ')}`
                            : ''}
                        </span>
                      ) : (
                        <span className="text-amber-700 font-semibold">Unverified · Configure</span>
                      )}
                    </button>
                  </td>
                  <td className="p-3.5">{r.dish_count}</td>
                  <td className="p-3.5">{r.order_count}</td>
                  <td className="p-3.5">{r.staff_count}</td>
                  <td className="p-3.5">
                    <button
                      onClick={() => handleToggleRestOpen(r)}
                      className={`badge font-semibold ${
                        r.is_open ? 'bg-forest-50 text-forest border border-forest/20' : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {r.is_open ? 'Open' : 'Closed'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'disputes' && (
        <div className="space-y-4">
          {disputes.length === 0 ? (
            <div className="surface-card p-10 text-center text-sm text-charcoal-500">
              No delivery disputes reported.
            </div>
          ) : (
            disputes.map((d) => (
              <div key={d.id} className="surface-card p-5 space-y-3 border-l-4 border-l-rose-500">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="font-bold text-forest">{d.order_id}</code>
                      <span className="badge bg-rose-50 text-rose-800 border border-rose-200 font-semibold">
                        {d.dispute_type.replace(/_/g, ' ')}
                      </span>
                      <span className="badge bg-cream-200 text-charcoal font-bold">
                        {d.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-charcoal-500 mt-1">
                      {d.restaurant_name} · Customer: {d.customer_email || `#${d.user_id}`} ·{' '}
                      {new Date(d.created_at).toLocaleString()}
                    </p>
                  </div>
                  <span className="font-display font-bold text-forest">
                    {d.order_total ? `₹${d.order_total.toFixed(2)}` : ''}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-3">
                    <div className="font-bold text-rose-800 mb-1">Customer Report</div>
                    <p className="text-charcoal-700">{d.customer_report}</p>
                  </div>
                  <div className="rounded-xl bg-cream-50 border border-cream-200 p-3">
                    <div className="font-bold text-forest mb-1">Staff Delivery Claim</div>
                    <p className="text-charcoal-700">{d.staff_delivery_claim}</p>
                  </div>
                </div>

                {d.admin_resolution_note && (
                  <p className="text-xs text-teal-800 font-medium bg-teal-50 border border-teal/20 rounded-xl px-3 py-2">
                    Admin Note: {d.admin_resolution_note}
                  </p>
                )}

                {['OPEN', 'UNDER_REVIEW'].includes(d.status) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {d.status === 'OPEN' && (
                      <button onClick={() => handleResolveDispute(d.id, 'UNDER_REVIEW')} className="btn-secondary py-1.5 px-3 text-xs">
                        Mark Under Review
                      </button>
                    )}
                    <button onClick={() => handleResolveDispute(d.id, 'RESOLVED_DELIVERED')} className="btn-forest py-1.5 px-3 text-xs">
                      Resolve as Delivered
                    </button>
                    <button onClick={() => handleResolveDispute(d.id, 'RESOLVED_REFUNDED')} className="btn-danger py-1.5 px-3 text-xs">
                      Resolve & Refund
                    </button>
                    <button onClick={() => handleResolveDispute(d.id, 'RESOLVED_CANCELLED')} className="btn-danger py-1.5 px-3 text-xs">
                      Cancel Order
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="surface-card p-8 text-center text-sm text-charcoal-500">No orders yet.</div>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="surface-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <code className="font-bold text-forest">{o.id}</code>
                    <OrderStatusBadge status={o.status} />
                  </div>
                  <div className="text-xs text-charcoal-600 mt-1">
                    {o.restaurant_name} ({o.restaurant_id}) · User #{o.user_id} · ₹{o.total_amount.toFixed(2)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {o.status === 'PLACED' && (
                    <>
                      <button onClick={() => handleAdminOrderStatus(o.id, 'ACCEPTED')} className="btn-forest py-1.5 px-3 text-xs">
                        Accept
                      </button>
                      <button onClick={() => handleAdminOrderStatus(o.id, 'REJECTED')} className="btn-danger py-1.5 px-3 text-xs">
                        Reject
                      </button>
                    </>
                  )}
                  {o.status === 'ACCEPTED' && (
                    <button onClick={() => handleAdminOrderStatus(o.id, 'PREPARING')} className="btn-primary py-1.5 px-3 text-xs">
                      Preparing
                    </button>
                  )}
                  {o.status === 'PREPARING' && (
                    <button onClick={() => handleAdminOrderStatus(o.id, 'OUT_FOR_DELIVERY')} className="btn-teal py-1.5 px-3 text-xs">
                      Out for Delivery
                    </button>
                  )}
                  {o.status === 'OUT_FOR_DELIVERY' && (
                    <span className="text-[11px] font-semibold text-teal bg-teal-50 border border-teal/20 px-2.5 py-1 rounded-full">
                      Requires OTP verification
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'dataset' && (
        <div className="surface-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-charcoal flex items-center gap-2">
                <Database className="w-5 h-5 text-teal" /> Dataset Management (Admin Only)
              </h2>
              <p className="text-xs text-charcoal-500 mt-0.5">
                {datasetStatus?.message || 'Checking dataset status...'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => handleImport(false)} disabled={importing} className="btn-forest py-2 px-4 text-xs">
                <RefreshCw className={`w-3.5 h-3.5 ${importing ? 'animate-spin' : ''}`} /> Import New Files
              </button>
              <button onClick={() => handleImport(true)} disabled={importing} className="btn-secondary py-2 px-4 text-xs">
                Re-sync Existing
              </button>
            </div>
          </div>
          {importLogs.length > 0 && (
            <div className="space-y-2 border-t border-cream-200 pt-4">
              {importLogs.slice(0, 8).map((log) => (
                <div
                  key={String(log.id)}
                  className="text-xs text-charcoal-600 bg-cream-50 rounded-xl p-3 border border-cream-200"
                >
                  <span className="font-semibold text-forest">{String(log.file_name)}</span> ·{' '}
                  {String(log.imported_restaurants)} restaurants, {String(log.imported_dishes)} dishes,{' '}
                  {String(log.skipped_duplicates)} duplicates, {String(log.failed_records)} failed
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
