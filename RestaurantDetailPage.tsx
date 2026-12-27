import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Loader2, MapPin, ShieldAlert, Star } from 'lucide-react';
import { api } from '../services/api';
import { Dish, Restaurant, Review } from '../types';
import { DishCard } from '../components/DishCard';
import { getRestaurantImage } from '../utils/foodImages';

export const RestaurantDetailPage: React.FC = () => {
  const { id } = useParams();
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menu, setMenu] = useState<Dish[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      api.get(`/api/restaurants/${encodeURIComponent(id)}/menu`),
      api.get(`/api/reviews/restaurant/${encodeURIComponent(id)}`),
    ])
      .then(([mRes, rRes]) => {
        setRestaurant(mRes.data.restaurant);
        setMenu(mRes.data.menu || []);
        setReviews(rRes.data.reviews || []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading)
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-teal" />
      </div>
    );
  if (error || !restaurant)
    return <div className="surface-card p-6 text-rose-700 border-rose-200">{error || 'Restaurant not found.'}</div>;

  const restHero = getRestaurantImage(restaurant.image_url, restaurant.cuisines, restaurant.name);

  return (
    <div className="space-y-6">
      <Link to="/restaurants" className="btn-secondary py-2 px-3.5 text-xs">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Restaurants
      </Link>

      <div className="surface-card overflow-hidden">
        <div className="relative h-52 bg-cream-200">
          <img src={restHero} alt={restaurant.name} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-forest-950/85 via-forest-950/25 to-transparent" />
          <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-3 text-white">
            <div>
              <h1 className="font-display text-3xl font-extrabold text-white">{restaurant.name}</h1>
              <p className="text-sm text-white/85 mt-1">{restaurant.cuisines.join(' • ')}</p>
            </div>
            <span
              className={`badge text-xs px-3 py-1 font-semibold ${
                restaurant.is_open ? 'bg-teal text-white' : 'bg-rose-600 text-white'
              }`}
            >
              {restaurant.is_open ? 'Open for Orders' : 'Currently Closed'}
            </span>
          </div>
        </div>
        <div className="p-6 space-y-3">
          {restaurant.description && <p className="text-sm text-charcoal-600">{restaurant.description}</p>}
          {restaurant.injection_flagged && (
            <div className="rounded-xl bg-accent-50 border border-accent/30 p-3 text-xs text-accent-700 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-accent" /> Security guardrail sanitized suspicious text in this listing.
            </div>
          )}
          <div className="flex flex-wrap gap-4 text-xs text-charcoal-600 pt-1">
            {restaurant.rating !== null && (
              <span className="flex items-center gap-1 font-semibold text-charcoal">
                <Star className="w-4 h-4 fill-accent text-accent" /> {restaurant.rating} ({restaurant.review_count} reviews)
              </span>
            )}
            {restaurant.avg_prep_time_min && (
              <span className="flex items-center gap-1">
                <Clock className="w-4 h-4 text-teal" /> Prep: {restaurant.avg_prep_time_min}m
              </span>
            )}
            {restaurant.avg_delivery_time_min && (
              <span className="flex items-center gap-1">
                <Clock className="w-4 h-4 text-accent" /> Delivery: {restaurant.avg_delivery_time_min}m
              </span>
            )}
            {restaurant.city && (
              <span className="flex items-center gap-1">
                <MapPin className="w-4 h-4 text-forest" /> {restaurant.address || restaurant.city}
              </span>
            )}
          </div>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-extrabold text-charcoal">Menu ({menu.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {menu.map((d) => (
            <DishCard key={d.id} dish={d} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-extrabold text-charcoal">Customer Reviews ({reviews.length})</h2>
        {reviews.length === 0 ? (
          <div className="surface-card p-6 text-sm text-charcoal-500">No reviews submitted yet.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((rev) => (
              <div key={rev.id} className="surface-card p-5 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="font-display font-bold text-charcoal text-sm">{rev.reviewer_name}</span>
                  <span className="badge bg-accent-50 text-accent-700 border border-accent/25 font-bold">
                    ★ {rev.overall_rating}
                  </span>
                </div>
                <p className="text-charcoal-600 leading-relaxed">{rev.feedback_text}</p>
                <div className="flex flex-wrap gap-3 text-charcoal-500 pt-1">
                  <span>Taste: {rev.taste_rating}</span>
                  <span>Qty: {rev.quantity_rating}</span>
                  <span>Pack: {rev.packaging_rating}</span>
                  <span>Accuracy: {rev.customization_accuracy_rating}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
