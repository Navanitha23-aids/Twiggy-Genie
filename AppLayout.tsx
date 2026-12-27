import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  Compass,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Mic,
  Package,
  ShoppingCart,
  Sparkles,
  Star,
  User,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/genie', label: 'Ask Genie AI', icon: Sparkles },
  { to: '/restaurants', label: 'Restaurants', icon: Compass },
  { to: '/menu', label: 'Food Menu', icon: UtensilsCrossed },
  { to: '/cart', label: 'Cart', icon: ShoppingCart },
  { to: '/orders', label: 'Orders', icon: Package },
  { to: '/rewards', label: 'Rewards', icon: Award },
  { to: '/reviews', label: 'Reviews', icon: Star },
  { to: '/profile', label: 'Profile', icon: User },
];

export const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-cream text-charcoal">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-forest text-white shadow-forest transform transition-transform duration-200 lg:translate-x-0 lg:static ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full p-5">
          <div className="flex items-center justify-between mb-8">
            <Link to="/dashboard" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center shadow-sm">
                <Leaf className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-display font-extrabold text-white leading-tight">Twiggy Genie</p>
                <p className="text-[11px] text-teal-100">Fresh Food-Tech</p>
              </div>
            </Link>
            <button onClick={() => setOpen(false)} className="lg:hidden text-white/70 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1.5 flex-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-white text-forest shadow-sm font-semibold'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  {label}
                </span>
                {to === '/cart' && (cart?.item_count || 0) > 0 && (
                  <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-accent text-white">
                    {cart?.item_count}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          {user && (
            <div className="pt-4 mt-4 border-t border-white/10 space-y-3">
              <div className="rounded-xl bg-white/10 p-3">
                <p className="text-sm font-semibold text-white truncate">{user.full_name}</p>
                <p className="text-xs text-teal-100 truncate">
                  {user.dietary_preference.replace('_', '-').toUpperCase()} • {user.loyalty_points} pts
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-white/85 bg-white/10 hover:bg-white/15 border border-white/10 transition"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-8 flex items-center justify-between bg-cream/95 backdrop-blur-md border-b border-cream-300">
          <div className="flex items-center gap-3">
            <button onClick={() => setOpen(true)} className="lg:hidden btn-secondary p-2">
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-xs sm:text-sm text-charcoal-600">
              Your Food. <span className="text-forest font-semibold">Your Preferences.</span> Your Genie.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link to="/genie" className="btn-teal py-2 px-3.5 text-xs">
              <Mic className="w-3.5 h-3.5" /> Ask Genie
            </Link>
            <Link to="/cart" className="btn-primary py-2 px-3 text-xs relative">
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              {(cart?.item_count || 0) > 0 && (
                <span className="ml-1 px-1.5 rounded-full bg-white text-accent-700 text-[11px] font-bold">
                  {cart?.item_count}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {open && <div onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-forest-950/50 lg:hidden" />}
    </div>
  );
};
