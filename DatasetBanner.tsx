import React from 'react';
import { AlertTriangle, Database } from 'lucide-react';

export const DatasetBanner: React.FC<{ loaded: boolean; restaurantCount?: number; dishCount?: number }> = ({
  loaded,
  restaurantCount = 0,
  dishCount = 0,
}) => {
  if (loaded) return null;
  return (
    <div className="rounded-2xl border border-accent/35 bg-accent-50 p-4 mb-6 flex items-start gap-3 shadow-soft">
      <AlertTriangle className="w-5 h-5 text-accent shrink-0 mt-0.5" />
      <div className="text-sm">
        <p className="font-semibold text-charcoal flex items-center gap-2">
          <Database className="w-4 h-4 text-accent" /> Dataset Not Yet Loaded ({restaurantCount} restaurants, {dishCount} dishes)
        </p>
        <p className="text-charcoal-600 mt-1 leading-relaxed">
          No fabricated restaurant data is used. Place your provided JSON/CSV files into{' '}
          <code className="px-1.5 py-0.5 rounded-md bg-white border border-accent/20 text-accent-700 text-xs font-semibold">dataset/</code>{' '}
          and run{' '}
          <code className="px-1.5 py-0.5 rounded-md bg-white border border-accent/20 text-accent-700 text-xs font-semibold">
            python backend/import_dataset.py
          </code>.
        </p>
      </div>
    </div>
  );
};
