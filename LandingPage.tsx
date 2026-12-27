import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Bot, Leaf, Mic, ShieldCheck, SlidersHorizontal, Wallet, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { HERO_FOOD_IMAGE } from '../utils/foodImages';

const features = [
  { icon: Bot, title: 'AI Genie Chat & Voice', desc: 'Order naturally by text or microphone with multi-turn memory and streaming food cards.' },
  { icon: ShieldCheck, title: 'Dietary & Allergen Guardrails', desc: 'Hard backend enforcement for Veg, Jain, Egg & declared allergens — unknown is never assumed safe.' },
  { icon: SlidersHorizontal, title: 'Smart Customization', desc: 'Adjust spice, oil, salt, portions, toppings, and add-ons with transparent dynamic pricing.' },
  { icon: Wallet, title: 'Budget Meal Planner', desc: 'Enter a budget like ₹200 and get complete meals strictly within budget including delivery and tax.' },
  { icon: Zap, title: 'Secure MCP Execution', desc: 'Official Python MCP server at /mcp with 8 authenticated tools and single-use confirmation IDs.' },
  { icon: Award, title: 'Loyalty & Wellness', desc: 'Milestone coupons, loyalty points on delivered orders, 5-axis reviews, and gentle after-meal reminders.' },
];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-cream text-charcoal">
      <header className="px-6 lg:px-14 py-4 flex items-center justify-between border-b border-cream-300 bg-white/90 backdrop-blur-md sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-forest flex items-center justify-center shadow-sm">
            <Leaf className="w-5 h-5 text-white" />
          </div>
          <span className="font-display font-extrabold text-xl tracking-tight text-forest">Twiggy Genie</span>
        </div>
        <div className="flex items-center gap-3">
          {user ? (
            <Link to="/" className="btn-primary">
              Go to Dashboard <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn-secondary">Log In</Link>
              <Link to="/register" className="btn-primary">Get Started</Link>
            </>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto px-6 py-16 lg:py-24 w-full space-y-16">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-teal-50 border border-teal/25 text-teal-800 text-xs font-semibold">
              <Mic className="w-3.5 h-3.5 text-teal" /> Fresh Premium + Modern Food-Tech
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] text-charcoal">
              Your Food.{' '}
              <span className="text-forest">Your Preferences.</span>{' '}
              <span className="text-teal">Your Genie.</span>
            </h1>
            <p className="text-base text-charcoal-600 leading-relaxed">
              Discover curated restaurants, customize dishes, stay within budget, protect against allergens,
              and place verified orders through natural voice or chat — backed by real MCP tools.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to={user ? '/genie' : '/register'} className="btn-primary px-7 py-3.5 text-sm">
                Order Now <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/genie" className="btn-teal px-6 py-3.5 text-sm">
                <Mic className="w-4 h-4" /> Try AI Genie
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-3xl overflow-hidden shadow-lift border border-cream-300 bg-white">
              <img src={HERO_FOOD_IMAGE} alt="Fresh curated meals" className="w-full h-80 sm:h-96 object-cover" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="surface-card-hover p-6 space-y-3">
              <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal/20 flex items-center justify-center">
                <Icon className="w-5 h-5 text-teal" />
              </div>
              <h3 className="font-display font-bold text-lg text-charcoal">{title}</h3>
              <p className="text-sm text-charcoal-600 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="border-t border-cream-300 bg-white py-6 text-center text-xs text-charcoal-500">
        Twiggy Genie • Fresh, Intelligent Food Ordering Platform • Zero fabricated menu data
      </footer>
    </div>
  );
};
