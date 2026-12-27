import React, { useEffect, useState } from 'react';
import { Gift, Award, Tag, Sparkles } from 'lucide-react';
import { extractErrorMessage, rewardsApi } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { RewardsSummary } from '../types';

export const RewardsPage: React.FC = () => {
  const { notify } = useToast();
  const [data, setData] = useState<RewardsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    rewardsApi
      .getSummary()
      .then(setData)
      .catch((err) => notify(extractErrorMessage(err, 'Could not load rewards.'), 'error'))
      .finally(() => setLoading(false));
  }, [notify]);

  if (loading) {
    return <div className="bg-white border border-cream-300 rounded-2xl h-52 animate-pulse" />;
  }
  if (!data) return null;

  const pct =
    data.milestone_target > 0
      ? Math.round((data.milestone_progress / data.milestone_target) * 100)
      : 0;

  return (
    <div className="space-y-7">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-teal">
          Loyalty & Perks
        </span>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-charcoal mt-0.5">
          Rewards & Coupons
        </h1>
        <p className="text-sm text-charcoal-500 mt-1">
          Points and milestone coupons are awarded automatically when orders reach DELIVERED.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        <div className="rounded-3xl bg-forest text-white p-6 shadow-forest flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-forest-100">
            <span className="font-semibold uppercase tracking-wider">Loyalty Balance</span>
            <Sparkles className="w-4 h-4 text-accent-400" />
          </div>
          <div className="mt-4">
            <div className="text-4xl font-display font-extrabold text-white">
              {data.loyalty_points} <span className="text-sm font-medium text-teal-100">pts</span>
            </div>
            <div className="text-xs text-forest-100/80 mt-1.5">
              {data.completed_orders_count} delivered order(s)
            </div>
          </div>
        </div>

        <div className="md:col-span-2 surface-card p-6 space-y-4 flex flex-col justify-center">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display font-bold text-charcoal text-lg">
              <span className="w-9 h-9 rounded-xl bg-accent-50 flex items-center justify-center text-accent">
                <Award className="w-5 h-5" />
              </span>
              Next Milestone Coupon (₹{data.milestone_coupon_value})
            </div>
            <span className="badge bg-teal-50 text-teal-800 border border-teal/25 font-bold px-3 py-1">
              {data.milestone_progress} / {data.milestone_target}
            </span>
          </div>
          <div className="h-3 rounded-full bg-cream-200 overflow-hidden">
            <div
              className="h-full bg-teal rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, pct)}%` }}
            />
          </div>
          <p className="text-xs text-charcoal-600 leading-relaxed">
            Complete <strong className="text-forest">{data.orders_until_next_coupon}</strong> more order(s)
            to unlock a personal <strong className="text-accent-700">₹{data.milestone_coupon_value}</strong>{' '}
            reward coupon + 50 bonus points!
          </p>
        </div>
      </div>

      {/* Coupons */}
      <section className="space-y-4">
        <h2 className="text-xl font-display font-extrabold text-charcoal flex items-center gap-2">
          <Tag className="w-5 h-5 text-accent" /> Available Coupons
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.coupons.map((c) => (
            <div
              key={c.code}
              className={`surface-card p-5 space-y-2.5 border-l-4 ${
                c.is_personal_reward ? 'border-l-accent bg-accent-50/40' : 'border-l-teal'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <code className="text-sm font-bold text-accent-700 bg-accent-50 px-2.5 py-1 rounded-lg border border-accent/25">
                  {c.code}
                </code>
                <span
                  className={`badge border ${
                    c.eligible
                      ? 'bg-forest-50 text-forest border-forest/20 font-semibold'
                      : 'bg-cream-200 text-charcoal-500 border-cream-300'
                  }`}
                >
                  {c.eligible ? 'Eligible' : 'Not Eligible'}
                </span>
              </div>
              <div className="font-display font-bold text-charcoal text-sm">{c.title}</div>
              <p className="text-xs text-charcoal-600 leading-relaxed">{c.description}</p>
              <div className="text-[11px] text-charcoal-500 pt-1.5 border-t border-cream-200">
                Min order: ₹{c.min_order_amount} · {c.reason}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* History */}
      <section className="space-y-4">
        <h2 className="text-xl font-display font-extrabold text-charcoal flex items-center gap-2">
          <Gift className="w-5 h-5 text-forest" /> Reward History
        </h2>
        {data.history.length === 0 ? (
          <div className="surface-card p-8 text-sm text-charcoal-500 text-center">
            No reward transactions yet. Deliver your first order to earn points!
          </div>
        ) : (
          <div className="surface-card divide-y divide-cream-200 overflow-hidden">
            {data.history.map((tx) => (
              <div key={tx.id} className="p-4 sm:p-5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm text-charcoal font-semibold">{tx.reason}</div>
                  <div className="text-[11px] text-charcoal-500 mt-0.5">
                    {new Date(tx.created_at).toLocaleString()} · {tx.transaction_type}
                  </div>
                </div>
                <span
                  className={`font-display font-extrabold text-sm ${
                    tx.points_delta >= 0 ? 'text-forest' : 'text-rose-600'
                  }`}
                >
                  {tx.points_delta >= 0 ? `+${tx.points_delta}` : tx.points_delta} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
