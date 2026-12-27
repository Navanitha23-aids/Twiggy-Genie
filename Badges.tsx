import React from 'react';
import { ShieldAlert, ShieldCheck, ShieldQuestion, Flame, Leaf } from 'lucide-react';

export const DietaryBadge: React.FC<{ type: string; isJain?: boolean }> = ({ type, isJain }) => {
  const t = (type || 'unknown').toLowerCase();
  if (t === 'jain' || isJain) {
    return (
      <span className="badge bg-forest-50 text-forest border border-forest/20">
        <Leaf className="w-3 h-3" /> Jain
      </span>
    );
  }
  if (t === 'veg') {
    return (
      <span className="badge bg-emerald-50 text-emerald-800 border border-emerald-200">
        <span className="w-2 h-2 rounded-full bg-emerald-600" /> Veg
      </span>
    );
  }
  if (t === 'eggetarian') {
    return (
      <span className="badge bg-amber-50 text-amber-800 border border-amber-200">
        <span className="w-2 h-2 rounded-full bg-amber-500" /> Egg
      </span>
    );
  }
  if (t === 'non_veg' || t === 'non-veg' || t === 'nonveg') {
    return (
      <span className="badge bg-rose-50 text-rose-800 border border-rose-200">
        <span className="w-2 h-2 rounded-full bg-rose-600" /> Non-Veg
      </span>
    );
  }
  return (
    <span className="badge bg-charcoal-100 text-charcoal-600 border border-charcoal-200">
      Diet Unknown
    </span>
  );
};

export const AllergenBadge: React.FC<{
  status?: 'safe' | 'unsafe' | 'unknown';
  declared?: boolean;
}> = ({ status, declared }) => {
  if (status === 'unsafe') {
    return (
      <span className="badge bg-rose-50 text-rose-700 border border-rose-200">
        <ShieldAlert className="w-3 h-3" /> Allergen Conflict
      </span>
    );
  }
  if (status === 'safe' || (declared && !status)) {
    return (
      <span className="badge bg-teal-50 text-teal-800 border border-teal/25">
        <ShieldCheck className="w-3 h-3 text-teal" /> Safe
      </span>
    );
  }
  return (
    <span className="badge bg-accent-50 text-accent-700 border border-accent/25">
      <ShieldQuestion className="w-3 h-3 text-accent" /> Allergens Unknown
    </span>
  );
};

export const SpiceBadge: React.FC<{ level?: string }> = ({ level }) => {
  const l = (level || 'unknown').toLowerCase();
  if (l === 'unknown' || l === '') return null;
  const color =
    l === 'high' || l === 'hot' || l === 'extra_hot'
      ? 'bg-orange-50 text-orange-800 border-orange-200'
      : l === 'medium'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : 'bg-teal-50 text-teal-800 border-teal/20';
  return (
    <span className={`badge border ${color} capitalize`}>
      <Flame className="w-3 h-3" /> {l.replace('_', ' ')}
    </span>
  );
};

export const OrderStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const map: Record<string, string> = {
    PLACED: 'bg-sky-50 text-sky-800 border-sky-200',
    ACCEPTED: 'bg-forest-50 text-forest border-forest/20',
    PREPARING: 'bg-accent-50 text-accent-700 border-accent/30',
    OUT_FOR_DELIVERY: 'bg-teal-50 text-teal-800 border-teal/30',
    AWAITING_CONFIRMATION: 'bg-amber-50 text-amber-800 border-amber-300',
    DISPUTED: 'bg-rose-100 text-rose-800 border-rose-300',
    DELIVERED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
    REJECTED: 'bg-rose-100 text-rose-800 border-rose-300',
  };
  const cls = map[status] || 'bg-charcoal-100 text-charcoal-700 border-charcoal-200';
  return <span className={`badge border font-semibold ${cls}`}>{status.replace(/_/g, ' ')}</span>;
};
