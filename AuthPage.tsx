import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ChefHat,
  HeartHandshake,
  Leaf,
  Lock,
  Mic,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../api/client';
import type { User, UserRole } from '../types';
import { HERO_FOOD_IMAGE } from '../utils/foodImages';

const COMMON_ALLERGENS = ['peanuts', 'tree nuts', 'dairy', 'gluten', 'soy', 'shellfish', 'eggs', 'sesame'];
const COMMON_CUISINES = ['North Indian', 'South Indian', 'Chinese', 'Italian', 'Mexican', 'Street Food', 'Biryani', 'Healthy'];
const SENSITIVITY_OPTIONS = [
  { value: 'spicy_sensitivity', label: 'Prefer less spicy' },
  { value: 'acidity_sensitivity', label: 'Acidity sensitivity' },
  { value: 'low_oil_preference', label: 'Low oil preference' },
  { value: 'low_salt_preference', label: 'Low salt preference' },
];

type RoleCardConfig = {
  role: UserRole;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  badge: string;
  iconBg: string;
  ringHover: string;
  ctaText: string;
};

const ROLE_CARDS: RoleCardConfig[] = [
  {
    role: 'customer',
    title: 'Customer',
    description: 'Order delicious food.',
    icon: ShoppingBag,
    badge: 'Login or Register',
    iconBg: 'bg-accent text-white shadow-cta',
    ringHover: 'hover:border-accent/50 hover:shadow-lift',
    ctaText: 'Continue as Customer',
  },
  {
    role: 'restaurant_staff',
    title: 'Restaurant Staff',
    description: 'Manage restaurant orders and menus.',
    icon: ChefHat,
    badge: 'Authorized Staff Only',
    iconBg: 'bg-teal text-white shadow-teal',
    ringHover: 'hover:border-teal/50 hover:shadow-lift',
    ctaText: 'Staff Sign In',
  },
  {
    role: 'admin',
    title: 'Manager/Admin',
    description: 'Manage the entire platform.',
    icon: ShieldCheck,
    badge: 'Admin Access Only',
    iconBg: 'bg-forest text-white shadow-forest',
    ringHover: 'hover:border-forest/50 hover:shadow-lift',
    ctaText: 'Admin Sign In',
  },
];

function homeRouteForVerifiedUser(user: User): string {
  // Always redirect based strictly on the authenticated user's REAL backend role
  if (user.is_admin || user.role === 'admin') return '/admin';
  if (user.role === 'restaurant_staff') return '/staff';
  return '/';
}

export const AuthPage: React.FC<{ mode: 'login' | 'register' }> = ({ mode }) => {
  const { login, register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  // Direct /register route opens Customer Registration; /login starts at Role Selection screen
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(
    mode === 'register' ? 'customer' : null
  );
  const [customerMode, setCustomerMode] = useState<'login' | 'register'>(mode);

  // Shared credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [restaurantId, setRestaurantId] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Customer registration profile fields
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [dietary, setDietary] = useState<'veg' | 'jain' | 'eggetarian' | 'non_veg'>('veg');
  const [spice, setSpice] = useState<'mild' | 'medium' | 'high'>('medium');
  const [budget, setBudget] = useState('350');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [customAllergen, setCustomAllergen] = useState('');
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [healthConsent, setHealthConsent] = useState(false);
  const [sensitivities, setSensitivities] = useState<string[]>([]);

  const toggleItem = (list: string[], item: string, setter: (v: string[]) => void) => {
    setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const handleChooseRole = (role: UserRole) => {
    setSelectedRole(role);
    setCustomerMode('login');
    setFormError('');
    setPassword('');
    if (role !== 'restaurant_staff') {
      setRestaurantId('');
    }
  };

  const handleBackToRoles = () => {
    setSelectedRole(null);
    setFormError('');
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) return;
    setFormError('');

    // Client-side validation for quick feedback (backend also enforces strictly)
    if (!email.trim()) {
      setFormError('Please enter your email address.');
      return;
    }
    if (!password) {
      setFormError('Please enter your password.');
      return;
    }
    if (selectedRole === 'restaurant_staff' && !restaurantId.trim()) {
      setFormError('Please enter your assigned Restaurant ID (for example, R001).');
      return;
    }

    setSubmitting(true);
    try {
      let authenticatedUser: User;

      if (selectedRole === 'customer' && customerMode === 'register') {
        if (fullName.trim().length < 2) {
          setFormError('Please enter your full name (at least 2 characters).');
          setSubmitting(false);
          return;
        }
        const extra = customAllergen
          .split(',')
          .map((x) => x.trim().toLowerCase())
          .filter(Boolean);
        // Registration ALWAYS creates a Customer account (enforced on backend as well)
        authenticatedUser = await register({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          city: city.trim(),
          delivery_address: address.trim(),
          dietary_preference: dietary,
          spice_preference: spice,
          default_budget: budget ? Number(budget) : null,
          allergens: Array.from(new Set([...allergens, ...extra])),
          preferred_cuisines: cuisines,
          health_consent: healthConsent,
          health_sensitivities: healthConsent ? sensitivities : [],
        });
        notify('Account created! Welcome to Twiggy Genie.', 'success');
      } else {
        authenticatedUser = await login(email.trim(), password, {
          expected_role: selectedRole,
          ...(selectedRole === 'restaurant_staff' ? { restaurant_id: restaurantId.trim() } : {}),
        });
        notify(`Welcome back, ${authenticatedUser.full_name.split(' ')[0]}!`, 'success');
      }

      navigate(homeRouteForVerifiedUser(authenticatedUser), { replace: true });
    } catch (err) {
      const msg = extractErrorMessage(err, 'Authentication failed. Please check your credentials.');
      setFormError(msg);
      notify(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // ---- Screen 1: Role Selection Welcome Screen ----
  if (!selectedRole) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-6xl space-y-8">
          {/* Editorial Hero Welcome Header */}
          <div className="bg-forest text-white rounded-3xl overflow-hidden shadow-lift grid lg:grid-cols-12">
            <div className="lg:col-span-7 p-8 sm:p-11 flex flex-col justify-center gap-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 text-white text-xs font-bold w-fit">
                <Leaf className="w-4 h-4 text-accent-400" />
                Twiggy Genie
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-display font-extrabold text-white leading-[1.12] tracking-tight">
                Welcome to Twiggy Genie!
                <span className="block text-teal-100 mt-1.5 text-2xl sm:text-3xl font-bold">
                  How would you like to continue?
                </span>
              </h1>
              <p className="text-sm sm:text-base text-forest-100/90 leading-relaxed max-w-xl">
                Choose your portal below to sign in securely. Your access and dashboard are always
                verified against your authorized backend account role.
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-forest-100">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-teal-100" /> Role-Verified Auth
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mic className="w-4 h-4 text-teal-100" /> Smart Voice & Search
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <HeartHandshake className="w-4 h-4 text-accent-100" /> Allergen & Diet Safe
                </span>
              </div>
            </div>
            <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full overflow-hidden">
              <img
                src={HERO_FOOD_IMAGE}
                alt="Fresh curated dishes served on warm linen"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-forest/75 via-forest/15 to-transparent hidden lg:block" />
              <div className="absolute inset-0 bg-gradient-to-t from-forest/65 via-transparent to-transparent lg:hidden" />
            </div>
          </div>

          {/* Three Separate Role Cards */}
          <div className="grid md:grid-cols-3 gap-6">
            {ROLE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.role}
                  type="button"
                  onClick={() => handleChooseRole(card.role)}
                  className={`group bg-white rounded-3xl border-2 border-cream-300 p-7 text-left flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 shadow-soft ${card.ringHover}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-5">
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${card.iconBg}`}>
                        <Icon className="w-7 h-7" />
                      </div>
                      <span className="badge bg-cream-100 text-charcoal-600 border border-cream-300 font-semibold text-[11px]">
                        {card.badge}
                      </span>
                    </div>
                    <h2 className="text-xl font-display font-extrabold text-charcoal group-hover:text-forest transition-colors">
                      {card.title}
                    </h2>
                    <p className="text-sm text-charcoal-500 mt-1.5 leading-relaxed">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-7 pt-4 border-t border-cream-200 flex items-center justify-between text-sm font-bold text-forest">
                    <span>{card.ctaText}</span>
                    <span className="w-8 h-8 rounded-full bg-cream-100 group-hover:bg-forest group-hover:text-white flex items-center justify-center transition-colors">
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <p className="text-center text-xs text-charcoal-500">
            New customers can create an account inside the Customer portal. Restaurant Staff and
            Manager/Admin accounts are provisioned strictly by platform administrators.
          </p>
        </div>
      </div>
    );
  }

  // ---- Screen 2: Role-Specific Sign In / Registration Form ----
  const activeCard = ROLE_CARDS.find((c) => c.role === selectedRole)!;
  const ActiveIcon = activeCard.icon;
  const isCustomer = selectedRole === 'customer';
  const isCustomerRegister = isCustomer && customerMode === 'register';

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-6xl bg-white rounded-3xl border border-cream-300 shadow-lift overflow-hidden grid lg:grid-cols-12">
        {/* Brand Side Panel */}
        <div className="lg:col-span-5 bg-forest text-white flex flex-col justify-between relative overflow-hidden">
          <div className="relative h-52 lg:h-60 shrink-0 overflow-hidden">
            <img
              src={HERO_FOOD_IMAGE}
              alt="Fresh curated Indian and healthy meals on cream linen"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/25 to-transparent" />
            <div className="absolute top-5 left-5 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 text-forest text-xs font-bold shadow-sm">
              <Leaf className="w-3.5 h-3.5 text-forest" />
              Twiggy Genie
            </div>
          </div>

          <div className="p-7 sm:p-9 pt-4 flex-1 flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-teal-100 bg-teal/30 border border-teal/40 px-3 py-1 rounded-full mb-4">
                <Sparkles className="w-3 h-3" /> {activeCard.title} Portal
              </div>
              <h1 className="text-3xl font-display font-extrabold text-white tracking-tight leading-tight">
                {selectedRole === 'customer'
                  ? 'Fresh food, tailored to your every preference.'
                  : selectedRole === 'restaurant_staff'
                  ? 'Keep your kitchen and live orders moving smoothly.'
                  : 'Full platform visibility, roles, and audit control.'}
              </h1>
              <p className="text-forest-100/90 text-sm mt-3 leading-relaxed">
                {selectedRole === 'customer'
                  ? 'Discover curated menus with strict allergen protection, budget combos, and smart voice search.'
                  : selectedRole === 'restaurant_staff'
                  ? 'Sign in with your authorized staff account and assigned Restaurant ID to accept orders and manage your menu.'
                  : 'Sign in with your administrator credentials to manage users, staff assignments, restaurants, and orders.'}
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-white/15 space-y-3 text-xs text-forest-100">
              <div className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-xl bg-teal/30 border border-teal/40 flex items-center justify-center shrink-0 mt-0.5">
                  <Lock className="w-3.5 h-3.5 text-teal-100" />
                </span>
                <span className="leading-relaxed">
                  Server-verified authentication: your actual database role determines access and destination.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Form Side */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleBackToRoles}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-600 hover:text-forest px-3 py-1.5 rounded-full bg-cream-100 hover:bg-cream-200 border border-cream-300 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to role selection
            </button>

            {isCustomer && (
              <button
                type="button"
                onClick={() => {
                  setCustomerMode((m) => (m === 'login' ? 'register' : 'login'));
                  setFormError('');
                }}
                className="text-xs font-semibold text-teal hover:text-teal-800 px-3 py-1.5 rounded-full bg-teal-50 border border-teal/20 transition"
              >
                {customerMode === 'login' ? 'New customer? Register' : 'Already registered? Login'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-3.5 mb-6">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${activeCard.iconBg}`}>
              <ActiveIcon className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-charcoal leading-tight">
                {selectedRole === 'customer'
                  ? customerMode === 'login'
                    ? 'Customer Sign In'
                    : 'Customer Registration'
                  : selectedRole === 'restaurant_staff'
                  ? 'Restaurant Staff Sign In'
                  : 'Manager / Admin Sign In'}
              </h2>
              <p className="text-xs sm:text-sm text-charcoal-500 mt-0.5">
                {selectedRole === 'customer'
                  ? customerMode === 'login'
                    ? 'Access your personalized menus, cart, and live order tracking.'
                    : 'Create a customer account with your dietary & allergen preferences.'
                  : selectedRole === 'restaurant_staff'
                  ? 'Enter your authorized staff credentials and assigned Restaurant ID.'
                  : 'Authorized platform administrator access only.'}
              </p>
            </div>
          </div>

          {!isCustomer && (
            <div className="mb-5 rounded-2xl bg-cream-100 border border-cream-300 px-4 py-3 text-xs text-charcoal-600 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-forest shrink-0 mt-0.5" />
              <span>
                {selectedRole === 'restaurant_staff'
                  ? 'Self-registration is disabled for Restaurant Staff. Accounts must be created and assigned to a restaurant by an Admin.'
                  : 'Self-registration is disabled for Manager/Admin accounts. Contact platform administration for authorized access.'}
              </span>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="mb-5 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-700 flex items-start gap-2.5 font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isCustomerRegister && (
              <div>
                <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">Full Name</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="input-field"
                />
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">
                  {selectedRole === 'restaurant_staff'
                    ? 'Staff Email'
                    : selectedRole === 'admin'
                    ? 'Admin Email'
                    : 'Email Address'}
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    selectedRole === 'restaurant_staff'
                      ? 'staff.r001@twiggygenie.com'
                      : selectedRole === 'admin'
                      ? 'admin@twiggygenie.com'
                      : 'you@example.com'
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">Password</label>
                <input
                  required
                  type="password"
                  minLength={isCustomerRegister ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isCustomerRegister ? 'Min 6 characters' : 'Your password'}
                  className="input-field"
                />
              </div>
            </div>

            {selectedRole === 'restaurant_staff' && (
              <div>
                <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">
                  Assigned Restaurant ID
                </label>
                <div className="relative">
                  <Store className="w-4 h-4 text-teal absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    value={restaurantId}
                    onChange={(e) => setRestaurantId(e.target.value.toUpperCase())}
                    placeholder="e.g., R001"
                    className="input-field pl-10 uppercase font-mono font-semibold"
                  />
                </div>
                <p className="text-[11px] text-charcoal-500 mt-1">
                  Must match the Restaurant ID assigned to your staff account in the database.
                </p>
              </div>
            )}

            {isCustomerRegister && (
              <>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">City</label>
                    <input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g., Bengaluru"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">Default Budget (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      className="input-field"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">Delivery Address</label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, area, landmark"
                    className="input-field"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">Dietary Preference</label>
                    <select
                      value={dietary}
                      onChange={(e) => setDietary(e.target.value as typeof dietary)}
                      className="input-field"
                    >
                      <option value="veg">Vegetarian</option>
                      <option value="jain">Jain</option>
                      <option value="eggetarian">Eggetarian</option>
                      <option value="non_veg">Non-Vegetarian</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">Spice Preference</label>
                    <select
                      value={spice}
                      onChange={(e) => setSpice(e.target.value as typeof spice)}
                      className="input-field"
                    >
                      <option value="mild">Mild</option>
                      <option value="medium">Medium</option>
                      <option value="high">High / Spicy</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal-700 mb-2">Allergens to Exclude</label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {COMMON_ALLERGENS.map((a) => {
                      const active = allergens.includes(a);
                      return (
                        <button
                          key={a}
                          type="button"
                          onClick={() => toggleItem(allergens, a, setAllergens)}
                          className={`px-3 py-1 rounded-full text-xs font-medium border capitalize transition ${
                            active
                              ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                              : 'bg-cream-50 border-cream-300 text-charcoal-600 hover:border-rose-300'
                          }`}
                        >
                          {a}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    value={customAllergen}
                    onChange={(e) => setCustomAllergen(e.target.value)}
                    placeholder="Other allergens (comma-separated)"
                    className="input-field text-xs py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal-700 mb-2">Preferred Cuisines</label>
                  <div className="flex flex-wrap gap-1.5">
                    {COMMON_CUISINES.map((c) => {
                      const active = cuisines.includes(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => toggleItem(cuisines, c, setCuisines)}
                          className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                            active
                              ? 'bg-forest border-forest text-white shadow-sm'
                              : 'bg-cream-50 border-cream-300 text-charcoal-600 hover:border-forest/40'
                          }`}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl bg-teal-50 border border-teal/20 p-4 space-y-2.5">
                  <label className="flex items-start gap-2.5 text-xs text-charcoal-700 cursor-pointer leading-relaxed">
                    <input
                      type="checkbox"
                      checked={healthConsent}
                      onChange={(e) => setHealthConsent(e.target.checked)}
                      className="mt-0.5 rounded accent-teal"
                    />
                    <span>
                      Optional: I consent to save gentle non-medical food sensitivity reminders
                      (e.g., spice/oil reminders) privately in my profile.
                    </span>
                  </label>
                  {healthConsent && (
                    <div className="flex flex-wrap gap-1.5 pl-6">
                      {SENSITIVITY_OPTIONS.map((s) => {
                        const active = sensitivities.includes(s.value);
                        return (
                          <button
                            key={s.value}
                            type="button"
                            onClick={() => toggleItem(sensitivities, s.value, setSensitivities)}
                            className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                              active
                                ? 'bg-teal border-teal text-white'
                                : 'bg-white border-teal/25 text-teal-800 hover:bg-teal-100/60'
                            }`}
                          >
                            {s.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`w-full py-3.5 text-sm mt-2 ${
                selectedRole === 'restaurant_staff'
                  ? 'btn-teal'
                  : selectedRole === 'admin'
                  ? 'btn-forest'
                  : 'btn-primary'
              }`}
            >
              {submitting
                ? 'Verifying credentials...'
                : isCustomerRegister
                ? 'Create Customer Account'
                : selectedRole === 'restaurant_staff'
                ? 'Sign In to Staff Portal'
                : selectedRole === 'admin'
                ? 'Sign In to Admin Console'
                : 'Sign In to Twiggy Genie'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
