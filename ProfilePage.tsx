import React, { useState } from 'react';
import { Save, ShieldCheck, Navigation, MapPin } from 'lucide-react';
import { extractErrorMessage, userApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const COMMON_ALLERGENS = ['peanuts', 'tree nuts', 'dairy', 'gluten', 'soy', 'shellfish', 'eggs', 'sesame'];
const COMMON_CUISINES = ['North Indian', 'South Indian', 'Chinese', 'Italian', 'Mexican', 'Street Food', 'Biryani', 'Healthy'];
const SENSITIVITIES = [
  { value: 'spicy_sensitivity', label: 'Prefer less spicy' },
  { value: 'acidity_sensitivity', label: 'Acidity sensitivity' },
  { value: 'low_oil_preference', label: 'Low oil preference' },
  { value: 'low_salt_preference', label: 'Low salt preference' },
];

export const ProfilePage: React.FC = () => {
  const { user, setUser } = useAuth();
  const { notify } = useToast();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [city, setCity] = useState(user?.city || '');
  const [address, setAddress] = useState(user?.delivery_address || '');
  const [latitude, setLatitude] = useState<number | null>(user?.latitude ?? null);
  const [longitude, setLongitude] = useState<number | null>(user?.longitude ?? null);
  const [locating, setLocating] = useState(false);
  const [dietary, setDietary] = useState(user?.dietary_preference || 'veg');
  const [spice, setSpice] = useState(user?.spice_preference || 'medium');
  const [budget, setBudget] = useState(String(user?.default_budget ?? 300));
  const [allergens, setAllergens] = useState<string[]>(user?.allergens || []);
  const [cuisines, setCuisines] = useState<string[]>(user?.preferred_cuisines || []);
  const [healthConsent, setHealthConsent] = useState(user?.health_consent || false);
  const [sensitivities, setSensitivities] = useState<string[]>(user?.health_sensitivities || []);
  const [saving, setSaving] = useState(false);

  const toggle = (list: string[], val: string, setter: (v: string[]) => void) => {
    setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      notify('Geolocation is not supported by your browser. Enter your city and address manually.', 'warning');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setLocating(false);
        notify('GPS coordinates captured. Click "Save Preferences" to apply.', 'success');
      },
      (err) => {
        setLocating(false);
        notify(
          err.code === 1
            ? 'Location permission denied. You can still type your city and delivery address manually.'
            : 'Unable to fetch GPS location. Please enter your delivery address manually.',
          'warning'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await userApi.updateProfile({
        full_name: fullName,
        city,
        delivery_address: address,
        latitude,
        longitude,
        dietary_preference: dietary,
        spice_preference: spice,
        default_budget: budget ? Number(budget) : null,
        allergens,
        preferred_cuisines: cuisines,
        health_consent: healthConsent,
        health_sensitivities: healthConsent ? sensitivities : [],
      });
      setUser(updated);
      notify('Profile & preferences saved!', 'success');
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not update profile.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const roleLabel =
    user?.is_admin || user?.role === 'admin'
      ? 'Admin'
      : user?.role === 'restaurant_staff'
      ? `Restaurant Staff (${user.assigned_restaurant_id || 'Unassigned'})`
      : 'Customer';

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Profile Header Card */}
      <div className="surface-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-forest text-white flex items-center justify-center font-display font-extrabold text-2xl shadow-forest">
            {(user?.full_name || 'G').charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-display font-extrabold text-charcoal">
              {user?.full_name || 'Profile & Preferences'}
            </h1>
            <p className="text-sm text-charcoal-500">{user?.email}</p>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className="badge bg-forest text-white font-semibold">{roleLabel}</span>
              <span className="badge bg-forest-50 text-forest border border-forest/20 capitalize font-semibold">
                {(user?.dietary_preference || 'veg').replace('_', '-')}
              </span>
              <span className="badge bg-teal-50 text-teal-800 border border-teal/20 font-semibold">
                <ShieldCheck className="w-3 h-3 text-teal" /> {user?.loyalty_points ?? 0} pts
              </span>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="surface-card p-6 sm:p-7 space-y-5">
        <div>
          <h2 className="font-display font-bold text-charcoal text-lg">Personal & Dietary Settings</h2>
          <p className="text-xs text-charcoal-500 mt-0.5">
            Your dietary rules, allergens, spice level, and budget guide every recommendation and checkout guardrail.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">Full Name</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">City</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} className="input-field" />
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block text-xs font-semibold text-charcoal-700">
              Default Delivery Address
            </label>
            <div className="flex items-center gap-2">
              {latitude !== null && longitude !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setLatitude(null);
                    setLongitude(null);
                  }}
                  className="text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  Clear GPS
                </button>
              )}
              <button
                type="button"
                onClick={handleUseGps}
                disabled={locating}
                className="btn-teal py-1 px-2.5 text-[11px]"
              >
                <Navigation className="w-3 h-3" />
                {locating ? 'Locating...' : 'Use Current Location'}
              </button>
            </div>
          </div>
          <input value={address} onChange={(e) => setAddress(e.target.value)} className="input-field" placeholder="Street, area, landmark, pincode" />
          {latitude !== null && longitude !== null && (
            <p className="text-[11px] text-teal-800 inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 text-teal" /> GPS pin saved: {latitude.toFixed(4)}, {longitude.toFixed(4)}
            </p>
          )}
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">
              Dietary Preference
            </label>
            <select value={dietary} onChange={(e) => setDietary(e.target.value)} className="input-field">
              <option value="veg">Vegetarian</option>
              <option value="jain">Jain</option>
              <option value="eggetarian">Eggetarian</option>
              <option value="non_veg">Non-Vegetarian</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">
              Spice Preference
            </label>
            <select value={spice} onChange={(e) => setSpice(e.target.value)} className="input-field">
              <option value="mild">Mild</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-charcoal-700 mb-1.5">
              Default Budget (₹)
            </label>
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
          <label className="block text-xs font-semibold text-charcoal-700 mb-2">Allergens</label>
          <div className="flex flex-wrap gap-2">
            {COMMON_ALLERGENS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => toggle(allergens, a, setAllergens)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border capitalize transition ${
                  allergens.includes(a)
                    ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                    : 'bg-cream-50 border-cream-300 text-charcoal-600 hover:border-rose-300'
                }`}
              >
                {a}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-charcoal-700 mb-2">
            Preferred Cuisines
          </label>
          <div className="flex flex-wrap gap-2">
            {COMMON_CUISINES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => toggle(cuisines, c, setCuisines)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                  cuisines.includes(c)
                    ? 'bg-forest border-forest text-white shadow-sm'
                    : 'bg-cream-50 border-cream-300 text-charcoal-600 hover:border-forest/40'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-teal-50 border border-teal/20 p-4 space-y-2.5">
          <label className="flex items-start gap-2.5 text-xs text-charcoal-700 cursor-pointer leading-relaxed">
            <input
              type="checkbox"
              checked={healthConsent}
              onChange={(e) => setHealthConsent(e.target.checked)}
              className="mt-0.5 accent-teal"
            />
            <span>Consent to private non-medical food sensitivity reminders (never blocks ordering).</span>
          </label>
          {healthConsent && (
            <div className="flex flex-wrap gap-1.5 pl-6">
              {SENSITIVITIES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => toggle(sensitivities, s.value, setSensitivities)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                    sensitivities.includes(s.value)
                      ? 'bg-teal border-teal text-white'
                      : 'bg-white border-teal/25 text-teal-800 hover:bg-teal-100/60'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <button type="submit" disabled={saving} className="btn-primary py-3 px-6">
          <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>
    </div>
  );
};
