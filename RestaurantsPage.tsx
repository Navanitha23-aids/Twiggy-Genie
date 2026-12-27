import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Star,
  Clock,
  ArrowLeft,
  SlidersHorizontal,
  MapPin,
  Plus,
  ChevronRight,
  Store,
  Mic,
  MicOff,
  Navigation,
  AlertCircle,
} from 'lucide-react';
import { catalogApi, extractErrorMessage, userApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useVoiceSearch } from '../hooks/useVoiceSearch';
import type { CustomizationSelection, DeliveryFilterInfo, Dish, Restaurant } from '../types';
import { DishCard } from '../components/DishCard';
import { CustomizationModal } from '../components/CustomizationModal';
import { EmptyDatasetNotice } from '../components/EmptyDatasetNotice';
import { DietaryBadge, AllergenBadge } from '../components/Badges';
import { getCategoryPlaceholder, getDishImage, getRestaurantImage } from '../utils/foodImages';

type SortKey = 'price' | 'rating' | 'delivery' | 'matches';

export const RestaurantsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeRestId = searchParams.get('id');
  const { user, setUser } = useAuth();
  const { addItem } = useCart();
  const { notify } = useToast();

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [activeRestaurant, setActiveRestaurant] = useState<Restaurant | null>(null);
  const [menu, setMenu] = useState<Dish[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [matchedDishTotal, setMatchedDishTotal] = useState<number>(0);
  const [deliveryFilter, setDeliveryFilter] = useState<DeliveryFilterInfo | null>(null);
  const [viewMode, setViewMode] = useState<'restaurants' | 'dishes'>('restaurants');
  const [sortBy, setSortBy] = useState<SortKey>('price');
  const [loading, setLoading] = useState(true);
  const [datasetLoaded, setDatasetLoaded] = useState(true);
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [expandedRestaurants, setExpandedRestaurants] = useState<Record<string, boolean>>({});

  // Delivery address editing & GPS
  const [editingLocation, setEditingLocation] = useState(false);
  const [knownCities, setKnownCities] = useState<string[]>([]);
  const [locCityInput, setLocCityInput] = useState(user?.city || '');
  const [locAddressInput, setLocAddressInput] = useState(user?.delivery_address || '');
  const [locatingGps, setLocatingGps] = useState(false);

  // Filters
  const [query, setQuery] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [city, setCity] = useState('');
  const [dietary, setDietary] = useState('');
  const [spiceLevel, setSpiceLevel] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');
  const [openOnly, setOpenOnly] = useState(true);
  const [vegOnly, setVegOnly] = useState(false);
  const [jainOnly, setJainOnly] = useState(false);

  const voice = useVoiceSearch({
    defaultMode: 'auto',
    onTranscript: (text) => setQuery(text),
    onError: (msg, severity) => notify(msg, severity || 'error'),
  });

  useEffect(() => {
    setLocCityInput(user?.city || '');
    setLocAddressInput(user?.delivery_address || '');
  }, [user?.city, user?.delivery_address]);

  useEffect(() => {
    catalogApi
      .getProfileCities()
      .then((res) => setKnownCities(res.cities || []))
      .catch(() => setKnownCities([]));
  }, []);

  const handleSaveLocation = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      const updated = await userApi.updateProfile({
        city: locCityInput.trim(),
        delivery_address: locAddressInput.trim(),
        latitude: null,
        longitude: null,
      });
      setUser(updated);
      setEditingLocation(false);
      notify(`Delivery location updated to ${updated.city || updated.delivery_address}.`, 'success');
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not update delivery location.'), 'error');
    }
  };

  const handleUseGpsLocation = () => {
    if (!navigator.geolocation) {
      notify('Geolocation is not supported in this browser. Enter your delivery address manually.', 'warning');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const updated = await userApi.updateProfile({
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
          });
          setUser(updated);
          setEditingLocation(false);
          notify('GPS location saved! Showing only verified nearby restaurants.', 'success');
        } catch (err) {
          notify(extractErrorMessage(err, 'Could not save GPS location.'), 'error');
        } finally {
          setLocatingGps(false);
        }
      },
      (err) => {
        setLocatingGps(false);
        notify(
          err.code === 1
            ? 'Location permission denied. Please enter your city and delivery address manually.'
            : 'Unable to determine your location. Please enter your address manually.',
          'warning'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const isDishSearchActive = Boolean(query.trim() || maxPrice || dietary || spiceLevel);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const status = await catalogApi.getDatasetStatus();
      setDatasetLoaded(status.loaded);

      if (activeRestId) {
        const res = await catalogApi.getRestaurantMenu(activeRestId, {
          dietary: dietary || undefined,
          max_price: maxPrice ? Number(maxPrice) : undefined,
          spice_level: spiceLevel || undefined,
        });
        setActiveRestaurant(res.restaurant);
        setMenu(res.menu);
      } else {
        setActiveRestaurant(null);
        if (viewMode === 'restaurants') {
          if (isDishSearchActive) {
            // Dish-first, restaurant-second grouped search returning ALL matching unique restaurants
            const res = await catalogApi.searchGrouped({
              query: query.trim() || undefined,
              cuisine: cuisine.trim() || undefined,
              city: city.trim() || undefined,
              dietary: dietary || undefined,
              spice_level: spiceLevel || undefined,
              veg_only: vegOnly || undefined,
              jain_friendly: jainOnly || undefined,
              min_rating: minRating ? Number(minRating) : undefined,
              max_price: maxPrice ? Number(maxPrice) : undefined,
              open_only: openOnly,
              safe_only: true,
            });
            setRestaurants(res.restaurants);
            setMatchedDishTotal(res.dish_count);
            setDeliveryFilter(res.delivery_filter || null);
          } else {
            const res = await catalogApi.listRestaurants({
              cuisine: cuisine.trim() || undefined,
              city: city.trim() || undefined,
              veg_only: vegOnly || undefined,
              jain_friendly: jainOnly || undefined,
              min_rating: minRating ? Number(minRating) : undefined,
              open_only: openOnly || undefined,
            });
            setRestaurants(res.restaurants);
            setMatchedDishTotal(0);
            setDeliveryFilter(res.delivery_filter || null);
          }
        } else {
          const res = await catalogApi.searchDishes({
            query: query.trim() || undefined,
            cuisine: cuisine.trim() || undefined,
            dietary: dietary || undefined,
            spice_level: spiceLevel || undefined,
            max_price: maxPrice ? Number(maxPrice) : undefined,
            safe_only: true,
          });
          setDishes(res.dishes);
          setMatchedDishTotal(res.count);
        }
      }
    } catch (err) {
      notify(extractErrorMessage(err, 'Failed to load catalog.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [
    activeRestId,
    viewMode,
    isDishSearchActive,
    query,
    cuisine,
    city,
    dietary,
    spiceLevel,
    maxPrice,
    minRating,
    openOnly,
    vegOnly,
    jainOnly,
    user?.city,
    user?.delivery_address,
    user?.latitude,
    user?.longitude,
    notify,
  ]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadCatalog();
    }, 200);
    return () => clearTimeout(t);
  }, [loadCatalog]);

  const sortedRestaurants = useMemo(() => {
    const list = [...restaurants];
    list.sort((a, b) => {
      if (a.is_open !== b.is_open) return a.is_open ? -1 : 1;
      if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
      if (sortBy === 'delivery') {
        return (a.avg_delivery_time_min ?? 999) - (b.avg_delivery_time_min ?? 999);
      }
      if (sortBy === 'matches') {
        return (b.matching_dish_count ?? 0) - (a.matching_dish_count ?? 0);
      }
      // Default: lowest matching price when dish search active, else highest rating
      if (a.min_matching_price !== undefined && b.min_matching_price !== undefined) {
        return a.min_matching_price - b.min_matching_price;
      }
      return (b.rating || 0) - (a.rating || 0);
    });
    return list;
  }, [restaurants, sortBy]);

  const handleAddToCart = async (payload: {
    dish_id: string;
    quantity: number;
    customization?: CustomizationSelection;
    notes?: string;
  }) => {
    try {
      await addItem(payload);
      notify('Added to cart!', 'success');
    } catch (err: unknown) {
      const msg = extractErrorMessage(err, 'Could not add dish.');
      if (msg.toLowerCase().includes('already contains items')) {
        const replace = window.confirm(
          `${msg}\n\nReplace your existing cart with items from this restaurant?`
        );
        if (replace) {
          try {
            await addItem({ ...payload, replace_cart_if_different_restaurant: true });
            notify('Cart replaced and item added!', 'success');
          } catch (e2) {
            notify(extractErrorMessage(e2, 'Could not replace cart.'), 'error');
          }
        }
      } else {
        notify(msg, 'error');
      }
    }
  };

  // ---- Complete Restaurant Menu View ----
  if (activeRestId && activeRestaurant) {
    const restHero = getRestaurantImage(
      activeRestaurant.image_url,
      activeRestaurant.cuisines,
      activeRestaurant.name,
      activeRestaurant.id
    );
    return (
      <div className="space-y-6">
        <button onClick={() => setSearchParams({})} className="btn-secondary py-2 px-3.5 text-xs">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Search Results
        </button>

        <div className="surface-card overflow-hidden">
          <div className="relative h-48 sm:h-56 bg-cream-200">
            <img
              src={restHero}
              alt={activeRestaurant.name}
              onError={(e) => {
                const img = e.currentTarget;
                const fallback = getCategoryPlaceholder(activeRestaurant.cuisines?.[0], activeRestaurant.name);
                if (img.src !== window.location.origin + fallback) img.src = fallback;
              }}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-forest-950/85 via-forest-950/30 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-4 text-white">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      activeRestaurant.is_open ? 'bg-teal text-white' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {activeRestaurant.is_open ? 'Open Now' : 'Closed'}
                  </span>
                  {activeRestaurant.is_veg_only && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-600 text-white">
                      Pure Veg
                    </span>
                  )}
                  {activeRestaurant.is_jain_friendly && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/90 text-forest">
                      Jain Friendly
                    </span>
                  )}
                </div>
                <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white">
                  {activeRestaurant.name}
                </h1>
                {activeRestaurant.description && (
                  <p className="text-sm text-white/85 mt-1 max-w-2xl">{activeRestaurant.description}</p>
                )}
              </div>
              {activeRestaurant.rating !== null && (
                <div className="bg-white/95 text-charcoal px-3.5 py-2 rounded-2xl shadow-sm flex items-center gap-1.5">
                  <Star className="w-4 h-4 fill-accent text-accent" />
                  <span className="font-display font-extrabold text-base">
                    {activeRestaurant.rating.toFixed(1)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="p-5 flex flex-wrap items-center justify-between gap-4 bg-white">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-charcoal-600">
              <span>
                ID:{' '}
                <code className="text-forest font-semibold bg-forest-50 px-1.5 py-0.5 rounded">
                  {activeRestaurant.id}
                </code>
              </span>
              {activeRestaurant.city && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-teal" /> {activeRestaurant.city}
                </span>
              )}
              {activeRestaurant.cuisines.length > 0 && (
                <span className="font-medium text-charcoal">{activeRestaurant.cuisines.join(', ')}</span>
              )}
              {activeRestaurant.avg_delivery_time_min !== null && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-accent" /> {activeRestaurant.avg_delivery_time_min} mins
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2.5">
              <select
                value={dietary}
                onChange={(e) => setDietary(e.target.value)}
                className="input-field py-2 text-xs w-36"
              >
                <option value="">All Dietary</option>
                <option value="veg">Veg</option>
                <option value="jain">Jain</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_veg">Non-Veg</option>
              </select>
              <input
                type="number"
                placeholder="Max ₹"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="input-field py-2 text-xs w-28"
              />
            </div>
          </div>
        </div>

        <h2 className="text-lg font-display font-bold text-charcoal">
          Complete Menu <span className="text-charcoal-400 font-medium text-sm">({menu.length})</span>
        </h2>

        {loading ? (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white border border-cream-300 rounded-2xl h-72 animate-pulse" />
            ))}
          </div>
        ) : menu.length === 0 ? (
          <div className="surface-card p-10 text-center text-sm text-charcoal-500">
            No menu items match the selected filters.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
            {menu.map((dish) => (
              <DishCard key={dish.id} dish={dish} onAdd={setSelectedDish} />
            ))}
          </div>
        )}

        {selectedDish && (
          <CustomizationModal
            dish={selectedDish}
            onClose={() => setSelectedDish(null)}
            onConfirm={handleAddToCart}
          />
        )}
      </div>
    );
  }

  // ---- Dish-First Grouped Search & Restaurant Directory ----
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-teal">
            Dish-First Restaurant Discovery
          </span>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-charcoal mt-0.5">
            Explore Restaurants & Dishes
          </h1>
          <p className="text-sm text-charcoal-500 mt-1">
            Search any dish (e.g., <em>Dosa under ₹200</em> or <em>dosai 200 kulla</em>) to compare every matching restaurant.
          </p>
        </div>
        <div className="inline-flex p-1 rounded-xl bg-white border border-cream-300 shadow-soft shrink-0">
          <button
            onClick={() => setViewMode('restaurants')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              viewMode === 'restaurants'
                ? 'bg-forest text-white shadow-sm'
                : 'text-charcoal-600 hover:text-forest'
            }`}
          >
            By Restaurant
          </button>
          <button
            onClick={() => setViewMode('dishes')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              viewMode === 'dishes'
                ? 'bg-forest text-white shadow-sm'
                : 'text-charcoal-600 hover:text-forest'
            }`}
          >
            All Dishes
          </button>
        </div>
      </div>

      {!datasetLoaded && <EmptyDatasetNotice onImported={loadCatalog} />}

      {/* Customer Delivery Location Verification Bar */}
      {user && (
        <div className="surface-card p-4 border-l-4 border-l-teal space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <MapPin className="w-4 h-4 text-teal shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-charcoal">
                  Delivering to:{' '}
                  <span className="text-forest">
                    {user.delivery_address || user.city
                      ? `${user.delivery_address ? `${user.delivery_address}, ` : ''}${user.city || ''}`
                      : 'Location not set'}
                  </span>
                </div>
                <p className="text-[11px] text-charcoal-500 mt-0.5">
                  {user.latitude != null && user.longitude != null
                    ? `GPS verified (${user.latitude.toFixed(4)}, ${user.longitude.toFixed(4)})`
                    : deliveryFilter?.location?.source === 'city_center_approx'
                    ? `Using town-center reference for ${deliveryFilter.location.label} — enable GPS for exact distance`
                    : 'Enter your city/address or enable GPS so only restaurants that genuinely deliver to you appear'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleUseGpsLocation}
                disabled={locatingGps}
                className="btn-teal py-1.5 px-3 text-xs"
              >
                <Navigation className="w-3.5 h-3.5" />
                {locatingGps ? 'Locating...' : 'Use GPS'}
              </button>
              <button
                type="button"
                onClick={() => setEditingLocation((v) => !v)}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                {editingLocation ? 'Cancel' : 'Change Address'}
              </button>
            </div>
          </div>

          {editingLocation && (
            <form onSubmit={handleSaveLocation} className="grid sm:grid-cols-5 gap-2.5 pt-2 border-t border-cream-200">
              <input
                value={locAddressInput}
                onChange={(e) => setLocAddressInput(e.target.value)}
                placeholder="Street / area / pincode"
                className="input-field py-2 text-xs sm:col-span-3"
              />
              <input
                value={locCityInput}
                onChange={(e) => setLocCityInput(e.target.value)}
                list="twiggy-profile-cities"
                placeholder="Town / City"
                className="input-field py-2 text-xs sm:col-span-1"
              />
              {knownCities.length > 0 && (
                <datalist id="twiggy-profile-cities">
                  {knownCities.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              )}
              <button type="submit" className="btn-primary py-2 text-xs">
                Save Location
              </button>
            </form>
          )}
        </div>
      )}

      {/* Search & Filters */}
      <div className="surface-card p-5 space-y-4">
        <div className="grid md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative flex items-center">
            <Search className="w-4 h-4 text-charcoal-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search in Tamil, Tanglish or English (e.g. Enakku dosa venum)..."
              className="input-field pl-10 pr-12 py-2.5 w-full"
            />
            <button
              type="button"
              onClick={voice.toggle}
              title={voice.supported ? 'Voice search (Tamil, Tanglish & English)' : 'Voice search unavailable'}
              className={`absolute right-2 p-1.5 rounded-lg transition ${
                voice.listening
                  ? 'bg-accent text-white mic-pulse'
                  : 'bg-teal-50 text-teal hover:bg-teal hover:text-white'
              }`}
              aria-label="Voice search"
            >
              {voice.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>
          <input
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
            placeholder="Cuisine (e.g. South Indian)"
            className="input-field py-2.5"
          />
          <input
            type="number"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max price (₹)"
            className="input-field py-2.5"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-charcoal-700 pt-2 border-t border-cream-200">
          <span className="inline-flex items-center gap-1.5 text-forest font-semibold">
            <SlidersHorizontal className="w-3.5 h-3.5" /> Filters:
          </span>
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City"
            className="input-field py-1.5 text-xs w-32"
          />
          <select
            value={dietary}
            onChange={(e) => setDietary(e.target.value)}
            className="input-field py-1.5 text-xs w-36"
          >
            <option value="">All Dietary</option>
            <option value="veg">Veg</option>
            <option value="jain">Jain</option>
            <option value="eggetarian">Eggetarian</option>
            <option value="non_veg">Non-Veg</option>
          </select>
          <select
            value={spiceLevel}
            onChange={(e) => setSpiceLevel(e.target.value)}
            className="input-field py-1.5 text-xs w-32"
          >
            <option value="">Any Spice</option>
            <option value="mild">Mild</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
          <input
            type="number"
            step="0.5"
            min="0"
            max="5"
            value={minRating}
            onChange={(e) => setMinRating(e.target.value)}
            placeholder="Min rating"
            className="input-field py-1.5 text-xs w-28"
          />
          <label className="inline-flex items-center gap-1.5 cursor-pointer px-2.5 py-1.5 rounded-lg bg-cream-50 border border-cream-300">
            <input
              type="checkbox"
              checked={vegOnly}
              onChange={(e) => setVegOnly(e.target.checked)}
              className="accent-forest"
            />
            Veg Only
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer px-2.5 py-1.5 rounded-lg bg-cream-50 border border-cream-300">
            <input
              type="checkbox"
              checked={jainOnly}
              onChange={(e) => setJainOnly(e.target.checked)}
              className="accent-forest"
            />
            Jain Friendly
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer px-2.5 py-1.5 rounded-lg bg-cream-50 border border-cream-300">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => setOpenOnly(e.target.checked)}
              className="accent-teal"
            />
            Open Now
          </label>
        </div>
      </div>

      {/* Unverified Discovery Notice (transparent, honest — never claims delivery is confirmed) */}
      {!loading &&
        deliveryFilter &&
        (deliveryFilter.unverified_city_count ?? 0) > 0 &&
        viewMode === 'restaurants' && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Showing <strong>{deliveryFilter.unverified_city_count}</strong> restaurant(s) in{' '}
              <strong>{deliveryFilter.location.label || user?.city}</strong> with{' '}
              <strong>unverified delivery coverage</strong> (delivery radius or serviceable areas not yet configured).
              Delivery eligibility will be strictly verified again before checkout.
            </span>
          </div>
        )}

      {/* Results Summary & Sort Bar */}
      {!loading && viewMode === 'restaurants' && datasetLoaded && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="text-sm text-charcoal-600 flex items-center gap-2">
            <Store className="w-4 h-4 text-forest" />
            <span>
              Showing <strong className="text-forest">{sortedRestaurants.length}</strong> unique restaurant(s)
              {isDishSearchActive && (
                <>
                  {' '}with <strong className="text-teal">{matchedDishTotal}</strong> matching dish(es)
                </>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-charcoal-500 font-medium">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="input-field py-1.5 px-3 text-xs w-40"
            >
              <option value="price">Lowest Price</option>
              <option value="rating">Highest Rated</option>
              <option value="delivery">Fastest Delivery</option>
              <option value="matches">Most Matches</option>
            </select>
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white border border-cream-300 rounded-2xl h-64 animate-pulse" />
          ))}
        </div>
      ) : viewMode === 'restaurants' ? (
        sortedRestaurants.length === 0 ? (
          datasetLoaded && (
            <div className="surface-card p-10 text-center space-y-3 max-w-2xl mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6 text-amber-600" />
              </div>
              <p className="font-display font-bold text-charcoal text-lg">
                {deliveryFilter?.message
                  ? `No restaurants currently deliver to ${deliveryFilter.location.label || 'your location'}`
                  : 'No matching restaurants found'}
              </p>
              <p className="text-sm text-charcoal-500 leading-relaxed">
                {deliveryFilter?.message ||
                  'Try increasing your price limit, turning off "Open Now", or searching another dish.'}
              </p>
              {deliveryFilter &&
                (deliveryFilter.excluded_out_of_range > 0 || deliveryFilter.excluded_unverified > 0) && (
                  <p className="text-xs text-charcoal-500 bg-cream-50 border border-cream-200 rounded-xl px-4 py-2 inline-block">
                    Hidden for accuracy: <strong>{deliveryFilter.excluded_out_of_range}</strong> out-of-range
                    restaurant(s) and <strong>{deliveryFilter.excluded_unverified}</strong> restaurant(s)
                    without verified delivery coverage configured yet.
                  </p>
                )}
              {user && (
                <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                  <button type="button" onClick={() => setEditingLocation(true)} className="btn-primary py-2 px-4 text-xs">
                    <MapPin className="w-3.5 h-3.5" /> Update Delivery Address
                  </button>
                  <button type="button" onClick={handleUseGpsLocation} className="btn-teal py-2 px-4 text-xs">
                    <Navigation className="w-3.5 h-3.5" /> Use GPS Location
                  </button>
                </div>
              )}
            </div>
          )
        ) : isDishSearchActive ? (
          /* Grouped Dish-First Comparison Cards */
          <div className="grid lg:grid-cols-2 gap-5">
            {sortedRestaurants.map((r) => {
              const matchingDishes = r.matching_dishes || [];
              const expanded = Boolean(expandedRestaurants[r.id]);
              const visibleDishes = expanded ? matchingDishes : matchingDishes.slice(0, 3);
              return (
                <div key={r.id} className="surface-card overflow-hidden flex flex-col justify-between">
                  <div>
                    <button
                      type="button"
                      onClick={() => setSearchParams({ id: r.id })}
                      className="w-full text-left flex items-stretch gap-4 p-4 border-b border-cream-200 hover:bg-cream-50/70 transition group"
                    >
                      <div className="relative w-28 h-24 rounded-2xl overflow-hidden shrink-0 bg-cream-200">
                        <img
                          src={getRestaurantImage(r.image_url, r.cuisines, r.name, r.id)}
                          alt={r.name}
                          loading="lazy"
                          onError={(e) => {
                            const img = e.currentTarget;
                            const fallback = getCategoryPlaceholder(r.cuisines?.[0], r.name);
                            if (img.src !== window.location.origin + fallback) img.src = fallback;
                          }}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <span
                          className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.is_open ? 'bg-forest text-white' : 'bg-white/95 text-rose-700'
                          }`}
                        >
                          {r.is_open ? 'Open' : 'Closed'}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display font-extrabold text-charcoal text-base truncate group-hover:text-forest">
                              {r.name}
                            </h3>
                            {r.rating !== null && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent-50 border border-accent/25 text-accent-700 text-[11px] font-bold shrink-0">
                                <Star className="w-3 h-3 fill-accent text-accent" /> {r.rating.toFixed(1)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-teal font-medium mt-0.5 truncate">
                            {r.cuisines.join(', ') || 'Restaurant'} · <span className="text-charcoal-500 font-normal">{r.city}</span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-charcoal-500 mt-2">
                          <span className="font-bold text-forest">
                            {matchingDishes.length} matching dish(es)
                          </span>
                          {r.min_matching_price !== undefined && (
                            <span className="font-semibold text-charcoal">
                              From ₹{r.min_matching_price.toFixed(0)}
                            </span>
                          )}
                          {r.avg_delivery_time_min !== null && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3 text-accent" /> {r.avg_delivery_time_min} min
                            </span>
                          )}
                          {r.delivery_status === 'verified_available' && (
                            <span className="badge bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold">
                              Delivery verified
                            </span>
                          )}
                          {r.delivery_status === 'unverified' && (
                            <span className="badge bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                              Delivery unverified
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    {/* Inline Matching Dishes List */}
                    <div className="divide-y divide-cream-200 px-4">
                      {visibleDishes.map((dish) => {
                        const blocked = dish.allergen_status === 'unsafe' || !dish.is_available || !r.is_open;
                        return (
                          <div key={dish.id} className="py-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={getDishImage(dish.image_url, dish.name, dish.cuisine, dish.category)}
                                alt={dish.name}
                                loading="lazy"
                                onError={(e) => {
                                  const img = e.currentTarget;
                                  const fallback = getCategoryPlaceholder(dish.cuisine, dish.name);
                                  if (img.src !== window.location.origin + fallback) img.src = fallback;
                                }}
                                className="w-12 h-12 rounded-xl object-cover shrink-0 bg-cream-200 border border-cream-200"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-charcoal truncate">{dish.name}</div>
                                <div className="flex flex-wrap items-center gap-1 mt-1">
                                  <DietaryBadge type={dish.dietary_type} isJain={dish.is_jain_friendly} />
                                  <AllergenBadge status={dish.allergen_status} declared={dish.allergens_declared} />
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="font-display font-extrabold text-forest text-sm">
                                ₹{dish.price.toFixed(0)}
                              </span>
                              <button
                                type="button"
                                disabled={blocked}
                                onClick={() => setSelectedDish(dish)}
                                className="btn-primary py-1.5 px-3 text-[11px]"
                              >
                                <Plus className="w-3 h-3" /> Add
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-cream-200 bg-cream-50 flex items-center justify-between gap-2 text-xs">
                    {matchingDishes.length > 3 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedRestaurants((prev) => ({ ...prev, [r.id]: !expanded }))
                        }
                        className="font-semibold text-teal hover:underline"
                      >
                        {expanded
                          ? 'Show fewer'
                          : `+ ${matchingDishes.length - 3} more matching dish(es)`}
                      </button>
                    ) : (
                      <span className="text-charcoal-400">ID: {r.id}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setSearchParams({ id: r.id })}
                      className="inline-flex items-center gap-1 font-bold text-forest hover:text-forest-600"
                    >
                      View full menu ({r.dish_count}) <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Standard All-Restaurants Grid */
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
            {sortedRestaurants.map((r) => (
              <button
                key={r.id}
                onClick={() => setSearchParams({ id: r.id })}
                className="surface-card-hover overflow-hidden text-left flex flex-col justify-between group"
              >
                <div className="w-full">
                  <div className="relative h-40 bg-cream-200 overflow-hidden">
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
                      className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shadow-sm ${
                        r.is_open ? 'bg-forest text-white' : 'bg-white/95 text-rose-700'
                      }`}
                    >
                      {r.is_open ? 'Open Now' : 'Closed'}
                    </span>
                    {r.rating !== null && (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/95 text-charcoal text-[11px] font-bold shadow-sm">
                        <Star className="w-3 h-3 fill-accent text-accent" /> {r.rating.toFixed(1)}
                      </span>
                    )}
                    {r.avg_delivery_time_min !== null && (
                      <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 text-charcoal text-[11px] font-semibold">
                        <Clock className="w-3 h-3 text-accent" /> {r.avg_delivery_time_min} min
                      </span>
                    )}
                  </div>
                  <div className="p-5 pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display font-bold text-charcoal truncate text-base">
                        {r.name}
                      </h3>
                      {r.delivery_status === 'verified_available' && (
                        <span className="badge bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold shrink-0">
                          Verified
                        </span>
                      )}
                      {r.delivery_status === 'unverified' && (
                        <span className="badge bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold shrink-0">
                          Unverified
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-teal font-medium mt-0.5 truncate">
                      {r.cuisines.join(', ') || r.city || 'Restaurant'}
                    </p>
                    {r.description && (
                      <p className="text-xs text-charcoal-500 mt-2 line-clamp-2 leading-relaxed">
                        {r.description}
                      </p>
                    )}
                  </div>
                </div>
                <div className="w-full px-5 py-3 border-t border-cream-200 flex items-center justify-between text-xs text-charcoal-500">
                  <span className="font-semibold text-forest">{r.dish_count} dishes</span>
                  {r.city && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {r.city}
                      {r.distance_km !== null && r.distance_km !== undefined
                        ? ` · ${r.distance_source === 'city_center_approx' ? '~' : ''}${r.distance_km.toFixed(1)} km`
                        : ''}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )
      ) : dishes.length === 0 ? (
        datasetLoaded && (
          <div className="surface-card p-10 text-center text-sm text-charcoal-500">
            No dishes matched your filters.
          </div>
        )
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {dishes.map((d) => (
            <DishCard key={d.id} dish={d} onAdd={setSelectedDish} />
          ))}
        </div>
      )}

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
