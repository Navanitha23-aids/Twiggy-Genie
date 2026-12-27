import React, { useEffect, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { api } from '../services/api';
import { Dish } from '../types';
import { DishCard } from '../components/DishCard';
import { DatasetBanner } from '../components/DatasetBanner';

export const MenuPage: React.FC = () => {
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(true);
  const [query, setQuery] = useState('');
  const [dietary, setDietary] = useState('');
  const [spice, setSpice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [safeOnly, setSafeOnly] = useState(true);

  const search = async () => {
    setLoading(true);
    try {
      const [statusRes, dishRes] = await Promise.all([
        api.get('/api/dataset-status'),
        api.get('/api/dishes', {
          params: {
            query: query || undefined,
            dietary: dietary || undefined,
            spice_level: spice || undefined,
            max_price: maxPrice || undefined,
            safe_only: safeOnly,
          },
        }),
      ]);
      setLoaded(statusRes.data.loaded);
      setDishes(dishRes.data.dishes || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    search();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-teal">Fresh Menus</span>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-charcoal mt-0.5">
          Food Menu Explorer
        </h1>
        <p className="text-sm text-charcoal-500 mt-1">
          Browse dishes across all restaurants with real-time dietary & allergen checks.
        </p>
      </div>

      <DatasetBanner loaded={loaded} />

      <div className="surface-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-charcoal-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            className="input-field pl-10"
            placeholder="Search dishes..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="input-field" value={dietary} onChange={(e) => setDietary(e.target.value)}>
          <option value="">All Dietary</option>
          <option value="veg">Veg</option>
          <option value="jain">Jain</option>
          <option value="eggetarian">Eggetarian</option>
          <option value="non_veg">Non-Veg</option>
        </select>
        <select className="input-field" value={spice} onChange={(e) => setSpice(e.target.value)}>
          <option value="">Any Spice</option>
          <option value="mild">Mild</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <input
          type="number"
          className="input-field"
          placeholder="Max ₹"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
        />
        <button onClick={search} className="btn-forest py-2.5">
          Search
        </button>
        <label className="lg:col-span-6 flex items-center gap-2 text-xs text-charcoal-600 cursor-pointer pt-1">
          <input
            type="checkbox"
            className="accent-teal"
            checked={safeOnly}
            onChange={(e) => setSafeOnly(e.target.checked)}
          />
          Hide dishes incompatible with my dietary profile or declared allergens
        </label>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-teal" />
        </div>
      ) : dishes.length === 0 ? (
        <div className="surface-card p-10 text-center text-sm text-charcoal-500">
          No dishes found matching your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {dishes.map((d) => (
            <DishCard key={d.id} dish={d} />
          ))}
        </div>
      )}
    </div>
  );
};
