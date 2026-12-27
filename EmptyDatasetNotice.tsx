import React, { useState } from 'react';
import { Database, RefreshCw, FolderOpen } from 'lucide-react';
import { adminApi, extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';

interface EmptyDatasetNoticeProps {
  onImported?: () => void;
  compact?: boolean;
}

export const EmptyDatasetNotice: React.FC<EmptyDatasetNoticeProps> = ({ onImported, compact }) => {
  const { notify } = useToast();
  const [importing, setImporting] = useState(false);

  const handleImport = async () => {
    setImporting(true);
    try {
      const res = await adminApi.importDataset(false);
      const rests = Number(res.total_restaurants_in_db ?? 0);
      const dishes = Number(res.total_dishes_in_db ?? 0);
      if (res.status === 'no_dataset_files_found') {
        notify('No JSON/JSONL/CSV dataset files found in dataset/ yet.', 'warning');
      } else {
        notify(`Import finished: ${rests} restaurant(s), ${dishes} dish(es) in DB.`, 'success');
      }
      onImported?.();
    } catch (err) {
      notify(extractErrorMessage(err, 'Dataset import failed.'), 'error');
    } finally {
      setImporting(false);
    }
  };

  if (compact) {
    return (
      <div className="rounded-2xl bg-accent-50 border border-accent/30 p-4 flex flex-wrap items-center justify-between gap-3 shadow-soft">
        <div className="flex items-center gap-3 text-sm text-charcoal">
          <Database className="w-5 h-5 text-accent shrink-0" />
          <span>
            No restaurant/dish dataset loaded yet. Place your files inside{' '}
            <code className="text-accent-700 bg-white border border-accent/20 px-1.5 py-0.5 rounded font-semibold text-xs">dataset/</code>{' '}
            and click Import.
          </span>
        </div>
        <button onClick={handleImport} disabled={importing} className="btn-secondary py-1.5 px-3 text-xs">
          <RefreshCw className={`w-3.5 h-3.5 ${importing ? 'animate-spin' : ''}`} />
          {importing ? 'Scanning...' : 'Scan & Import'}
        </button>
      </div>
    );
  }

  return (
    <div className="surface-card p-8 text-center border-accent/30 max-w-2xl mx-auto">
      <div className="w-14 h-14 rounded-2xl bg-accent-50 border border-accent/25 flex items-center justify-center mx-auto mb-4">
        <FolderOpen className="w-7 h-7 text-accent" />
      </div>
      <h3 className="text-lg font-display font-bold text-charcoal mb-2">
        No Dataset Files Imported Yet
      </h3>
      <p className="text-sm text-charcoal-600 leading-relaxed mb-5">
        Twiggy Genie never shows fabricated restaurants or mock dishes. Place your restaurant, dish,
        and sample intents files (<code className="text-teal font-semibold">.json</code>,{' '}
        <code className="text-teal font-semibold">.jsonl</code>, or <code className="text-teal font-semibold">.csv</code>)
        inside the project&apos;s{' '}
        <code className="text-accent-700 bg-accent-50 border border-accent/20 px-1.5 py-0.5 rounded font-semibold">dataset/</code>{' '}
        folder, then scan and import them while preserving exact original IDs.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button onClick={handleImport} disabled={importing} className="btn-primary">
          <RefreshCw className={`w-4 h-4 ${importing ? 'animate-spin' : ''}`} />
          {importing ? 'Scanning dataset/...' : 'Import Dataset Now'}
        </button>
        <code className="text-xs text-charcoal-700 bg-cream-100 border border-cream-300 px-3 py-2 rounded-xl font-medium">
          python backend/import_dataset.py
        </code>
      </div>
    </div>
  );
};
