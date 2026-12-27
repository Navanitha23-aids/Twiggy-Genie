import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  LayoutDashboard,
  Store,
  Wallet,
  ShoppingCart,
  PackageCheck,
  Gift,
  Star,
  User,
  LogOut,
  Menu,
  X,
  Mic,
  Leaf,
  UtensilsCrossed,
  ClipboardList,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

type NavItem = {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  highlight?: boolean;
};

const customerNavItems: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/genie', label: 'AI Genie', icon: Sparkles, highlight: true },
  { to: '/restaurants', label: 'Restaurants', icon: Store },
  { to: '/menu', label: 'Food Menu', icon: UtensilsCrossed },
  { to: '/budget', label: 'Budget Planner', icon: Wallet },
  { to: '/cart', label: 'Cart', icon: ShoppingCart },
  { to: '/orders', label: 'Orders', icon: PackageCheck },
  { to: '/rewards', label: 'Rewards', icon: Gift },
  { to: '/reviews', label: 'Reviews', icon: Star },
  { to: '/profile', label: 'Profile', icon: User },
];

const staffNavItems: NavItem[] = [
  { to: '/staff', label: 'Order Queue', icon: ClipboardList, end: true },
  { to: '/staff/menu', label: 'Manage Menu', icon: UtensilsCrossed },
  { to: '/profile', label: 'Profile', icon: User },
];

const adminNavItems: NavItem[] = [
  { to: '/admin', label: 'Admin Console', icon: ShieldCheck, end: true },
  { to: '/restaurants', label: 'Storefront', icon: Store },
  { to: '/profile', label: 'Profile', icon: User },
];

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const role = user?.is_admin || user?.role === 'admin' ? 'admin' : user?.role || 'customer';
  const navItems =
    role === 'admin'
      ? adminNavItems
      : role === 'restaurant_staff'
      ? staffNavItems
      : customerNavItems;

  const roleLabel =
    role === 'admin'
      ? 'Platform Admin'
      : role === 'restaurant_staff'
      ? `Staff · ${user?.assigned_restaurant_id || 'Unassigned'}`
      : 'Fresh Food-Tech';

  const cartCount = cart?.item_count ?? 0;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-cream text-charcoal">
      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-40 bg-forest text-white px-4 py-3 flex items-center justify-between shadow-forest">
        <NavLink
          to={role === 'admin' ? '/admin' : role === 'restaurant_staff' ? '/staff' : '/'}
          className="flex items-center gap-2.5"
        >
          <div className="w-8 h-8 rounded-xl bg-accent flex items-center justify-center shadow-sm">
            <Leaf className="w-4 h-4 text-white" />
          </div>
          <div className="leading-tight">
            <span className="font-display font-extrabold text-white tracking-tight block text-sm">
              Twiggy Genie
            </span>
            <span className="text-[10px] text-forest-100/80 block">{roleLabel}</span>
          </div>
        </NavLink>
        <div className="flex items-center gap-2">
          {role === 'customer' && (
            <>
              <NavLink
                to="/genie"
                className="p-2 rounded-xl bg-teal text-white shadow-sm"
                aria-label="Open AI Genie Voice Assistant"
              >
                <Mic className="w-4 h-4" />
              </NavLink>
              <NavLink
                to="/cart"
                className="relative p-2 rounded-xl bg-white/10 hover:bg-white/15 text-white transition"
                aria-label="View Cart"
              >
                <ShoppingCart className="w-4 h-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-[10px] font-bold flex items-center justify-center text-white shadow-sm">
                    {cartCount}
                  </span>
                )}
              </NavLink>
            </>
          )}
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-white transition"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Forest Green Sidebar */}
      <aside
        className={`${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 fixed lg:sticky top-0 left-0 z-40 h-screen w-[268px] shrink-0 bg-forest text-white flex flex-col transition-transform duration-200 shadow-forest`}
      >
        <div className="px-5 pt-6 pb-5 border-b border-white/10 flex items-center justify-between">
          <NavLink
            to={role === 'admin' ? '/admin' : role === 'restaurant_staff' ? '/staff' : '/'}
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-2xl bg-accent flex items-center justify-center shadow-sm shrink-0">
              <Leaf className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-display font-extrabold text-white text-lg leading-tight tracking-tight">
                Twiggy Genie
              </div>
              <div className="text-[11px] text-teal-100 font-medium tracking-wide">{roleLabel}</div>
            </div>
          </NavLink>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
            aria-label="Close Menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-1">
          <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-forest-100/60">
            {role === 'admin'
              ? 'Platform Management'
              : role === 'restaurant_staff'
              ? 'Restaurant Portal'
              : 'Explore & Order'}
          </div>
          {navItems.map(({ to, label, icon: Icon, end, highlight }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `group flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? highlight
                      ? 'bg-teal text-white shadow-teal'
                      : 'bg-white text-forest shadow-sm font-semibold'
                    : highlight
                    ? 'bg-teal/20 text-white hover:bg-teal/35 border border-teal/40'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`w-[18px] h-[18px] transition-colors ${
                        isActive
                          ? highlight
                            ? 'text-white'
                            : 'text-forest'
                          : highlight
                          ? 'text-teal-100'
                          : 'text-white/70 group-hover:text-white'
                      }`}
                    />
                    {label}
                  </span>
                  {highlight && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        isActive ? 'bg-white/20 text-white' : 'bg-teal text-white'
                      }`}
                    >
                      <Mic className="w-2.5 h-2.5" /> AI
                    </span>
                  )}
                  {to === '/cart' && cartCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-accent text-white">
                      {cartCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3 bg-forest-900/55">
          {user && (
            <NavLink
              to="/profile"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 transition"
            >
              <div className="w-9 h-9 rounded-full bg-teal flex items-center justify-center text-white font-display font-bold text-sm shrink-0">
                {user.full_name?.charAt(0)?.toUpperCase() || 'G'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-white truncate">{user.full_name}</div>
                <div className="flex items-center gap-1.5 text-[11px] text-teal-100 mt-0.5">
                  <span className="capitalize truncate">{role.replace('_', ' ')}</span>
                  {role === 'customer' && (
                    <>
                      <span>•</span>
                      <span className="font-semibold text-accent-400 shrink-0">{user.loyalty_points} pts</span>
                    </>
                  )}
                </div>
              </div>
            </NavLink>
          )}
          <button
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-white/80 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-forest-950/50 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="hidden lg:flex sticky top-0 z-30 h-16 px-8 items-center justify-between bg-cream/95 backdrop-blur-md border-b border-cream-300/80">
          <div className="flex items-center gap-2 text-sm text-charcoal-600">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-forest-50 text-forest text-xs font-semibold border border-forest/15">
              <span className="w-2 h-2 rounded-full bg-teal" />
              {role === 'admin'
                ? 'Admin Console'
                : role === 'restaurant_staff'
                ? `Restaurant Staff (${user?.assigned_restaurant_id || 'Unassigned'})`
                : 'Fresh & Personalized'}
            </span>
            <span className="text-charcoal-300">•</span>
            <span>
              Your Food. <strong className="text-forest font-semibold">Your Preferences.</strong> Your Genie.
            </span>
          </div>
          <div className="flex items-center gap-3">
            {role === 'customer' && (
              <>
                <NavLink to="/genie" className="btn-teal py-2 px-4 text-xs rounded-xl">
                  <Mic className="w-3.5 h-3.5" /> Ask Genie AI
                </NavLink>
                <NavLink
                  to="/cart"
                  className="relative inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-accent hover:bg-accent-600 transition shadow-cta"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  Cart
                  {cartCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-white text-accent-700 text-[10px] font-bold leading-none">
                      {cartCount}
                    </span>
                  )}
                </NavLink>
              </>
            )}
            {role === 'restaurant_staff' && (
              <NavLink to="/staff" className="btn-forest py-2 px-4 text-xs rounded-xl">
                <ClipboardList className="w-3.5 h-3.5" /> Live Orders
              </NavLink>
            )}
            {role === 'admin' && (
              <NavLink to="/admin" className="btn-forest py-2 px-4 text-xs rounded-xl">
                <ShieldCheck className="w-3.5 h-3.5" /> Manage Platform
              </NavLink>
            )}
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
