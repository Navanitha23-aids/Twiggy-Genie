import React, { useMemo, useState } from 'react';
import { X, Plus, Minus, ShieldAlert, Check } from 'lucide-react';
import type { CustomizationOptionItem, CustomizationSelection, Dish } from '../types';
import { DietaryBadge, AllergenBadge, SpiceBadge } from './Badges';
import { getDishImage } from '../utils/foodImages';

interface CustomizationModalProps {
  dish: Dish;
  onClose: () => void;
  onConfirm: (payload: {
    dish_id: string;
    quantity: number;
    customization?: CustomizationSelection;
    notes?: string;
  }) => Promise<void>;
}

function normOption(entry: string | CustomizationOptionItem) {
  if (typeof entry === 'string') {
    return { label: entry, value: entry, priceDelta: 0 };
  }
  const value = String(entry.value ?? entry.name ?? entry.label ?? '');
  const label = String(entry.label ?? entry.name ?? entry.value ?? value);
  const priceDelta = Number(entry.price_delta ?? entry.price ?? 0) || 0;
  return { label, value, priceDelta };
}

export const CustomizationModal: React.FC<CustomizationModalProps> = ({
  dish,
  onClose,
  onConfirm,
}) => {
  const opts = dish.customization_options || {};
  const [quantity, setQuantity] = useState(1);
  const [spiceLevel, setSpiceLevel] = useState('');
  const [oilLevel, setOilLevel] = useState('');
  const [saltLevel, setSaltLevel] = useState('');
  const [portion, setPortion] = useState('');
  const [toppings, setToppings] = useState<string[]>([]);
  const [addOns, setAddOns] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const spiceOpts = (opts.spice_levels || []).map(normOption);
  const oilOpts = (opts.oil_levels || []).map(normOption);
  const saltOpts = (opts.salt_levels || []).map(normOption);
  const portionOpts = (opts.portions || []).map(normOption);
  const toppingOpts = (opts.toppings || []).map(normOption);
  const addOnOpts = (opts.add_ons || []).map(normOption);

  const hasAnyOptions =
    spiceOpts.length > 0 ||
    oilOpts.length > 0 ||
    saltOpts.length > 0 ||
    portionOpts.length > 0 ||
    toppingOpts.length > 0 ||
    addOnOpts.length > 0;

  const extraCost = useMemo(() => {
    let total = 0;
    const addSingle = (list: ReturnType<typeof normOption>[], val: string) => {
      const found = list.find((o) => o.value === val);
      if (found) total += found.priceDelta;
    };
    addSingle(spiceOpts, spiceLevel);
    addSingle(oilOpts, oilLevel);
    addSingle(saltOpts, saltLevel);
    addSingle(portionOpts, portion);
    toppingOpts.forEach((o) => {
      if (toppings.includes(o.value)) total += o.priceDelta;
    });
    addOnOpts.forEach((o) => {
      if (addOns.includes(o.value)) total += o.priceDelta;
    });
    return total;
  }, [spiceOpts, oilOpts, saltOpts, portionOpts, toppingOpts, addOnOpts, spiceLevel, oilLevel, saltLevel, portion, toppings, addOns]);

  const toggleMulti = (list: string[], val: string, setter: (next: string[]) => void) => {
    setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  const handleSubmit = async () => {
    const customization: CustomizationSelection = {};
    if (spiceLevel) customization.spice_level = spiceLevel;
    if (oilLevel) customization.oil_level = oilLevel;
    if (saltLevel) customization.salt_level = saltLevel;
    if (portion) customization.portion = portion;
    if (toppings.length) customization.toppings = toppings;
    if (addOns.length) customization.add_ons = addOns;

    setSubmitting(true);
    try {
      await onConfirm({
        dish_id: dish.id,
        quantity,
        customization: Object.keys(customization).length ? customization : undefined,
        notes: notes.trim() || undefined,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const unitTotal = dish.price + extraCost;
  const imgSrc = getDishImage(dish.image_url, dish.name, dish.cuisine, dish.category);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-forest-950/55 backdrop-blur-[2px]">
      <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] flex flex-col border border-cream-300 shadow-lift overflow-hidden">
        {/* Dish Header Image */}
        <div className="relative h-40 shrink-0 bg-cream-200 overflow-hidden">
          <img src={imgSrc} alt={dish.name} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-charcoal-900/70 via-charcoal-900/20 to-transparent" />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 hover:bg-white text-charcoal flex items-center justify-center shadow-sm transition"
            aria-label="Close customization modal"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-3 left-5 right-5 text-white">
            <h3 className="text-xl font-display font-extrabold leading-tight drop-shadow-sm text-white">
              {dish.name}
            </h3>
            <p className="text-xs text-white/90 mt-0.5">
              {dish.restaurant_name} · ID: <code className="font-semibold">{dish.id}</code>
            </p>
          </div>
        </div>

        {/* Badges Bar */}
        <div className="px-5 py-3 border-b border-cream-200 bg-cream-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <DietaryBadge type={dish.dietary_type} isJain={dish.is_jain_friendly} />
            <AllergenBadge status={dish.allergen_status} declared={dish.allergens_declared} />
            <SpiceBadge level={dish.spice_level} />
          </div>
          <span className="font-display font-extrabold text-forest text-base">
            ₹{Number(dish.price).toFixed(0)}
          </span>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {dish.description && (
            <p className="text-sm text-charcoal-600 leading-relaxed">{dish.description}</p>
          )}

          {dish.warnings && dish.warnings.length > 0 && (
            <div className="rounded-2xl bg-accent-50 border border-accent/30 p-3.5 space-y-1.5">
              {dish.warnings.map((w, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-accent-700">
                  <ShieldAlert className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {!hasAnyOptions && (
            <div className="rounded-2xl bg-cream-100 border border-cream-300 p-3.5 text-xs text-charcoal-600 leading-relaxed">
              This restaurant has not declared custom spice/oil/add-on options for this dish in the
              dataset. You can still add special kitchen notes below.
            </div>
          )}

          {[
            { title: 'Spice Level', list: spiceOpts, value: spiceLevel, setter: setSpiceLevel },
            { title: 'Oil Preference', list: oilOpts, value: oilLevel, setter: setOilLevel },
            { title: 'Salt Preference', list: saltOpts, value: saltLevel, setter: setSaltLevel },
            { title: 'Portion Size', list: portionOpts, value: portion, setter: setPortion },
          ].map(
            (group) =>
              group.list.length > 0 && (
                <div key={group.title}>
                  <label className="block text-xs font-bold uppercase tracking-wider text-forest mb-2">
                    {group.title}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {group.list.map((opt) => {
                      const active = group.value === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => group.setter(active ? '' : opt.value)}
                          className={`px-3.5 py-2.5 rounded-xl border text-left text-xs font-medium transition flex items-center justify-between ${
                            active
                              ? 'border-teal bg-teal-50 text-teal-900 ring-1 ring-teal/30'
                              : 'border-cream-300 bg-white text-charcoal-700 hover:bg-cream-50 hover:border-forest/25'
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          {opt.priceDelta > 0 && (
                            <span className="text-forest font-semibold ml-1">+₹{opt.priceDelta}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
          )}

          {[
            { title: 'Toppings', list: toppingOpts, selected: toppings, setter: setToppings },
            { title: 'Add-ons', list: addOnOpts, selected: addOns, setter: setAddOns },
          ].map(
            (group) =>
              group.list.length > 0 && (
                <div key={group.title}>
                  <label className="block text-xs font-bold uppercase tracking-wider text-forest mb-2">
                    {group.title}
                  </label>
                  <div className="space-y-1.5">
                    {group.list.map((opt) => {
                      const active = group.selected.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => toggleMulti(group.selected, opt.value, group.setter)}
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-xs font-medium transition flex items-center justify-between ${
                            active
                              ? 'border-teal bg-teal-50 text-teal-900'
                              : 'border-cream-300 bg-white text-charcoal-700 hover:bg-cream-50'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <span
                              className={`w-4 h-4 rounded-md flex items-center justify-center border transition ${
                                active ? 'bg-teal border-teal' : 'border-charcoal-300 bg-white'
                              }`}
                            >
                              {active && <Check className="w-3 h-3 text-white" />}
                            </span>
                            {opt.label}
                          </span>
                          {opt.priceDelta > 0 && (
                            <span className="text-forest font-semibold">+₹{opt.priceDelta}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-forest mb-2">
              Special Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Cutlery not needed, ring doorbell once..."
              rows={2}
              maxLength={300}
              className="input-field resize-none"
            />
          </div>
        </div>

        <div className="p-4 sm:p-5 border-t border-cream-200 bg-cream-50 flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 bg-white border border-cream-300 rounded-xl p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="p-1.5 rounded-lg hover:bg-cream-200 text-charcoal transition"
              aria-label="Decrease quantity"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-7 text-center text-sm font-bold text-charcoal">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              className="p-1.5 rounded-lg hover:bg-cream-200 text-charcoal transition"
              aria-label="Increase quantity"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            disabled={submitting || !dish.is_available || dish.allergen_status === 'unsafe'}
            onClick={handleSubmit}
            className="btn-primary flex-1 py-3"
          >
            {submitting
              ? 'Adding...'
              : `Add to Cart · ₹${(unitTotal * quantity).toFixed(2)}`}
          </button>
        </div>
      </div>
    </div>
  );
};
