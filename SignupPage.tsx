import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Leaf } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const SignupPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    city: '',
    delivery_address: '',
    dietary_preference: 'veg',
    allergens: '',
    preferred_cuisines: '',
    spice_preference: 'medium',
    default_budget: '250',
    health_consent: false,
    health_sensitivities: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register({
        ...form,
        default_budget: Number(form.default_budget) || 250,
        allergens: form.allergens.split(',').map((s) => s.trim()).filter(Boolean),
        preferred_cuisines: form.preferred_cuisines.split(',').map((s) => s.trim()).filter(Boolean),
        health_sensitivities: form.health_consent
          ? form.health_sensitivities.split(',').map((s) => s.trim()).filter(Boolean)
          : [],
      });
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const set = (k: string, v: any) => setForm((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-4 py-10">
      <div className="surface-card w-full max-w-2xl p-6 sm:p-8 space-y-6 shadow-lift">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-forest flex items-center justify-center shadow-forest">
            <Leaf className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-charcoal">Create Your Genie Profile</h1>
            <p className="text-xs text-charcoal-500">Personalize dietary preferences, allergen safety & budget</p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Full Name *</label>
              <input required className="input-field" value={form.full_name} onChange={(e) => set('full_name', e.target.value)} placeholder="Aarav Sharma" />
            </div>
            <div>
              <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Email *</label>
              <input required type="email" className="input-field" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" />
            </div>
            <div>
              <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Password *</label>
              <input required minLength={6} type="password" className="input-field" value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="Min 6 characters" />
            </div>
            <div>
              <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">City</label>
              <input className="input-field" value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="Bengaluru" />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Delivery Address</label>
            <input className="input-field" value={form.delivery_address} onChange={(e) => set('delivery_address', e.target.value)} placeholder="Flat 402, Indiranagar..." />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Dietary Preference</label>
              <select className="input-field" value={form.dietary_preference} onChange={(e) => set('dietary_preference', e.target.value)}>
                <option value="veg">Vegetarian</option>
                <option value="jain">Jain</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_veg">Non-vegetarian</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Spice Preference</label>
              <select className="input-field" value={form.spice_preference} onChange={(e) => set('spice_preference', e.target.value)}>
                <option value="mild">Mild</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Default Budget (₹)</label>
              <input type="number" min="0" className="input-field" value={form.default_budget} onChange={(e) => set('default_budget', e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Allergens (comma-separated)</label>
              <input className="input-field" value={form.allergens} onChange={(e) => set('allergens', e.target.value)} placeholder="peanuts, shellfish, dairy" />
            </div>
            <div>
              <label className="text-xs font-semibold text-charcoal-700 mb-1.5 block">Preferred Cuisines</label>
              <input className="input-field" value={form.preferred_cuisines} onChange={(e) => set('preferred_cuisines', e.target.value)} placeholder="South Indian, North Indian, Chinese" />
            </div>
          </div>

          <div className="rounded-2xl bg-teal-50 border border-teal/20 p-4 space-y-2">
            <label className="flex items-start gap-2.5 text-xs text-charcoal-700 cursor-pointer">
              <input type="checkbox" className="mt-0.5 accent-teal" checked={form.health_consent} onChange={(e) => set('health_consent', e.target.checked)} />
              <span>
                <strong>Optional:</strong> I consent to saving food-related sensitivity preferences (kept private, used only for gentle non-medical warnings like high-spice reminders).
              </span>
            </label>
            {form.health_consent && (
              <input
                className="input-field mt-2"
                value={form.health_sensitivities}
                onChange={(e) => set('health_sensitivities', e.target.value)}
                placeholder="e.g., spicy_sensitivity, ulcer_sensitivity, low_oil_preference"
              />
            )}
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? 'Creating Account...' : 'Create Account & Launch Genie'}
          </button>
        </form>

        <p className="text-center text-sm text-charcoal-500">
          Already have an account?{' '}
          <Link to="/login" className="text-teal hover:text-teal-800 font-semibold">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};
