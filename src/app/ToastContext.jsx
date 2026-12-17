import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useLang } from '@/app/LangContext';

const ToastContext = createContext(null);
let nextId = 1;

const TOAST_STYLES = {
  success: {
    Icon: CheckCircle2,
    border: 'border-l-emerald-600',
    icon: 'text-emerald-600',
    titleKm: 'ជោគជ័យ',
    titleEn: 'Success',
    duration: 3200,
  },
  error: {
    Icon: XCircle,
    border: 'border-l-rose-600',
    icon: 'text-rose-600',
    titleKm: 'បរាជ័យ',
    titleEn: 'Error',
    duration: 6000,
  },
  warning: {
    Icon: AlertTriangle,
    border: 'border-l-amber-500',
    icon: 'text-amber-600',
    titleKm: 'ការព្រមាន',
    titleEn: 'Warning',
    duration: 4500,
  },
  info: {
    Icon: Info,
    border: 'border-l-sky-600',
    icon: 'text-sky-600',
    titleKm: 'ព័ត៌មាន',
    titleEn: 'Info',
    duration: 3500,
  },
};

export function ToastProvider({ children }) {
  const { tr } = useLang();
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const push = useCallback(
    (message, type = 'success') => {
      if (!message) return;
      const id = nextId++;
      const cfg = TOAST_STYLES[type] || TOAST_STYLES.success;
      setToasts((t) => [...t.slice(-4), { id, message, type }]);
      setTimeout(() => dismiss(id), cfg.duration);
    },
    [dismiss],
  );

  const toast = useMemo(() => {
    const fn = (m) => push(m, 'success');
    fn.success = (m) => push(m, 'success');
    fn.error = (m) => push(m, 'error');
    fn.warning = (m) => push(m, 'warning');
    fn.info = (m) => push(m, 'info');
    return fn;
  }, [push]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        role="region"
        aria-live="polite"
        className="no-print pointer-events-none fixed right-4 bottom-4 z-[100] flex w-[min(400px,calc(100vw-2rem))] flex-col gap-2.5"
      >
        {toasts.map((t) => {
          const cfg = TOAST_STYLES[t.type] || TOAST_STYLES.success;
          const Icon = cfg.Icon;
          return (
            <div
              key={t.id}
              role={t.type === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 border-l-4 ${cfg.border} bg-white px-4 py-3 text-sm text-slate-800 shadow-lg motion-safe:animate-pop-in dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100`}
            >
              <Icon className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${cfg.icon}`} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{tr(cfg.titleKm, cfg.titleEn)}</div>
                <div className="mt-0.5 leading-snug text-slate-800 dark:text-slate-100">{t.message}</div>
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label={tr('បិទ', 'Close')}
                className="-mt-0.5 -mr-1 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
