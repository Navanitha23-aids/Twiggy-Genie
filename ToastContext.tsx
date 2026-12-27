import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  notify: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

let nextId = 1;

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, kind: ToastKind = 'info') => {
      const id = nextId++;
      setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  const iconFor = (kind: ToastKind) => {
    switch (kind) {
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-forest shrink-0 mt-0.5" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />;
      default:
        return <Info className="w-4 h-4 text-teal shrink-0 mt-0.5" />;
    }
  };

  const styleFor = (kind: ToastKind) => {
    switch (kind) {
      case 'success':
        return 'border-forest/25 bg-white border-l-4 border-l-forest';
      case 'error':
        return 'border-rose-200 bg-white border-l-4 border-l-rose-500';
      case 'warning':
        return 'border-accent/35 bg-white border-l-4 border-l-accent';
      default:
        return 'border-teal/30 bg-white border-l-4 border-l-teal';
    }
  };

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3.5 rounded-2xl border shadow-lift text-sm text-charcoal ${styleFor(
              t.kind
            )}`}
          >
            {iconFor(t.kind)}
            <p className="flex-1 leading-snug font-medium">{t.message}</p>
            <button
              onClick={() => dismiss(t.id)}
              className="text-charcoal-400 hover:text-charcoal transition"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
