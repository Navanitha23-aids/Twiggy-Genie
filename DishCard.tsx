import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Star, Clock, Plus, Sparkles, AlertTriangle } from 'lucide-react';
import type { Dish } from '../types';
import { AllergenBadge, DietaryBadge, SpiceBadge } from './Badges';
import { getCategoryPlaceholder, getDishImage } from '../utils/foodImages';

interface DishCardProps {
  dish: Dish;
  onAdd?: (dish: Dish) => void;
  compact?: boolean;
}

export const DishCard: React.FC<DishCardProps> = ({ dish, onAdd, compact }) => {
  const navigate = useNavigate();
  const blocked = dish.allergen_status === 'unsafe' || !dish.is_available;
  const imgSrc = getDishImage(dish.image_url, dish.name, dish.cuisine, dish.category);

  const handleAddClick = () => {
    if (onAdd) onAdd(dish);
    else navigate(`/customize/${encodeURIComponent(dish.id)}`);
  };

  return (
    <article className="surface-card-hover overflow-hidden flex flex-col justify-between group">
      <div>
        {/* Food Photography */}
        <div className={`relative overflow-hidden bg-cream-200 ${compact ? 'h-32' : 'h-44'}`}>
          <img
            src={imgSrc}
            alt={dish.name}
            loading="lazy"
            onError={(e) => {
              const img = e.currentTarget;
              const fallback = getCategoryPlaceholder(dish.cuisine, dish.name);
              if (img.src !== window.location.origin + fallback) {
                img.src = fallback;
              }
            }}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-charcoal-900/45 via-transparent to-transparent" />

          {/* Top Left Match Badge */}
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
            {dish.match_score !== undefined && dish.match_score > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal text-white text-[11px] font-semibold shadow-sm">
                <Sparkles className="w-3 h-3" /> {Math.min(99, Math.round(dish.match_score))}% match
              </span>
            )}
          </div>

          {/* Top Right Rating Pill */}
          {dish.rating !== null && dish.rating !== undefined && (
            <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/95 text-charcoal text-[11px] font-bold shadow-sm">
              <Star className="w-3 h-3 fill-accent text-accent" /> {dish.rating.toFixed(1)}
            </span>
          )}

          {/* Bottom Time Pill */}
          {(dish.prep_time_min || dish.delivery_time_min) && (
            <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-forest/90 text-white text-[11px] font-medium">
              <Clock className="w-3 h-3" /> {dish.delivery_time_min ?? dish.prep_time_min} min
            </span>
          )}
        </div>

        {/* Body */}
        <div className={compact ? 'p-3.5' : 'p-5 pb-3'}>
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <h4 className="font-display font-bold text-charcoal truncate text-[15px] leading-snug">
                {dish.name}
              </h4>
              <p className="text-xs text-charcoal-500 truncate mt-0.5">
                {dish.restaurant_name || dish.restaurant_id}
                {dish.category ? ` · ${dish.category}` : ''}
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="font-display font-extrabold text-lg text-forest leading-tight">
                ₹{Number(dish.price).toFixed(0)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mt-3">
            <DietaryBadge type={dish.dietary_type} isJain={dish.is_jain_friendly} />
            <AllergenBadge status={dish.allergen_status} declared={dish.allergens_declared} />
            <SpiceBadge level={dish.spice_level} />
          </div>

          {!compact && dish.description && (
            <p className="text-xs text-charcoal-600 mt-3 line-clamp-2 leading-relaxed">
              {dish.description}
            </p>
          )}

          {!compact && dish.explanation && (
            <div className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-teal-50 border border-teal/15 px-2.5 py-2 text-[11px] text-teal-900 leading-relaxed">
              <Sparkles className="w-3.5 h-3.5 text-teal shrink-0 mt-0.5" />
              <span>{dish.explanation}</span>
            </div>
          )}

          {dish.warnings && dish.warnings.length > 0 && (
            <div className="mt-2.5 flex items-start gap-1.5 text-[11px] text-accent-700 bg-accent-50 border border-accent/25 rounded-xl px-2.5 py-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-accent" />
              <span className="line-clamp-2">{dish.warnings[0]}</span>
            </div>
          )}
        </div>
      </div>

      {/* Footer CTA */}
      <div
        className={`flex items-center justify-between gap-2 border-t border-cream-200 ${
          compact ? 'px-3.5 py-2.5' : 'px-5 py-3.5'
        }`}
      >
        <span className="text-[11px] text-charcoal-400 truncate">
          ID: <code className="text-charcoal-600 font-medium">{dish.id}</code>
        </span>
        <button
          onClick={handleAddClick}
          disabled={blocked}
          className="btn-primary py-2 px-3.5 text-xs shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          {!dish.is_available
            ? 'Unavailable'
            : dish.allergen_status === 'unsafe'
            ? 'Blocked'
            : 'Add to Cart'}
        </button>
      </div>
    </article>
  );
};
