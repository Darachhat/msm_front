import { ArrowLeft, Calendar, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { fmtDate } from '@/lib/dates';

const openModals = new Set();

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  const titleId = useId();
  const [nested, setNested] = useState(false);

  useEffect(() => {
    if (!open) {
      setNested(false);
      return;
    }
    setNested(openModals.size > 0);
    openModals.add(titleId);
    return () => openModals.delete(titleId);
  }, [open, titleId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && Array.from(openModals).at(-1) === titleId && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, titleId]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;
  const width = { sm: 'sm:max-w-md', md: 'sm:max-w-[640px]', lg: 'sm:max-w-4xl', xl: 'sm:max-w-6xl' }[size];
  const CloseIcon = nested ? ArrowLeft : X;

  // Right-side drawer on desktop with cdcService's external floating close tab; bottom sheet on mobile.
  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-end sm:items-stretch">
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-[1px] motion-safe:animate-fade-in" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative flex max-h-[94dvh] w-full ${width} flex-col rounded-t-2xl bg-white shadow-2xl motion-safe:animate-sheet-in sm:h-full sm:max-h-full sm:rounded-none sm:motion-safe:animate-drawer-in`}
      >
        {/* Signature floating external close tab on desktop (mirrors cdcService dialogheader) */}
        <button
          type="button"
          onClick={onClose}
          aria-label={nested ? 'Back' : 'Close'}
          className="group absolute top-4 right-full hidden h-10 w-10 items-center justify-center rounded-l-full bg-white text-slate-500 shadow-[-4px_2px_12px_rgba(15,23,42,0.16)] transition hover:text-[#1D2971] sm:flex"
        >
          <CloseIcon className="h-5 w-5 transition-transform duration-150 group-hover:scale-110" />
        </button>

        <div className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 sm:h-14 sm:px-5">
          <h2 id={titleId} className="truncate text-base font-semibold text-slate-800 sm:text-lg">
            {title}
          </h2>
          <button type="button" className="btn-icon sm:hidden" onClick={onClose} aria-label={nested ? 'Back' : 'Close'}>
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4">{children}</div>
        {footer && (
          <div className="flex shrink-0 justify-end gap-2.5 border-t border-slate-200 bg-slate-50/80 px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Field({ label, required, children, hint, error, className = '' }) {
  return (
    <div className={`block ${className} ${error ? 'field-invalid' : ''}`}>
      {label && (
        <span className="label">
          {label} {required && <span className="text-rose-500">*</span>}
        </span>
      )}
      {children}
      {error ? (
        <span className="mt-1 block text-xs text-rose-600" role="alert">
          {error}
        </span>
      ) : (
        hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="no-print mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const BADGE = {
  green: 'text-emerald-700',
  amber: 'text-amber-700',
  red: 'text-rose-700',
  blue: 'text-sky-700',
  slate: 'text-slate-600',
  violet: 'text-indigo-700',
};
export function Badge({ color = 'slate', children }) {
  return <span className={`inline-flex items-center py-0.5 text-xs font-medium whitespace-nowrap ${BADGE[color]}`}>{children}</span>;
}

export function Spinner({ className = '' }) {
  return <Loader2 className={`h-5 w-5 animate-spin text-[#1D2971] ${className}`} />;
}

export function Loading() {
  return (
    <div className="flex justify-center py-16">
      <Spinner className="h-7 w-7" />
    </div>
  );
}

export function Empty({ children }) {
  const { tr } = useLang();
  return <div className="py-12 text-center text-sm text-slate-400">{children || tr('មិនមានទិន្នន័យ', 'No data')}</div>;
}

export function usePaged(rows, limit = 10, resetKeys = []) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), resetKeys); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = Math.max(1, Math.ceil(rows.length / limit));
  const current = Math.min(page, pages);
  return {
    pageRows: rows.slice((current - 1) * limit, current * limit),
    pager: { page: current, limit, total: rows.length, onChange: setPage },
  };
}

function pageList(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  if (page <= 3) [2, 3, 4].forEach((p) => set.add(p));
  if (page >= pages - 2) [pages - 3, pages - 2, pages - 1].forEach((p) => set.add(p));
  const sorted = [...set].sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });
  return out;
}

export function Pagination({ page, limit, total, onChange }) {
  const { tr } = useLang();
  if (!total) return null;
  const pages = Math.max(1, Math.ceil(total / limit));
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const arrow =
    'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-300 disabled:hover:bg-white';
  return (
    <div className="no-print flex flex-col items-center justify-between gap-2.5 border-t border-slate-200 px-3 py-3 text-xs text-slate-600 sm:flex-row sm:px-4 sm:text-sm">
      <span>
        {tr('បង្ហាញ', 'Showing')}{' '}
        <b className="font-semibold text-slate-900">
          {from}–{to}
        </b>{' '}
        {tr('នៃ', 'of')} <b className="font-semibold text-slate-900">{total}</b> {tr('លទ្ធផល', 'results')}
      </span>
      <nav className="flex items-center gap-1.5" aria-label="Pagination">
        <button type="button" className={arrow} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={tr('មុន', 'Previous')}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pageList(page, pages).map((p) =>
          typeof p === 'string' ? (
            <span key={p} className="px-1 text-slate-400">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onChange(p)}
              aria-current={p === page ? 'page' : undefined}
              className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 font-medium transition ${
                p === page ? 'bg-[#1D2971] text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {p}
            </button>
          ),
        )}
        <button type="button" className={arrow} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label={tr('បន្ទាប់', 'Next')}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </nav>
    </div>
  );
}

export function Tabs({ tabs, value, onChange, compact = false }) {
  return (
    <div
      className={`no-print mb-4 flex pb-2 shadow-[inset_0_-1px_0_var(--color-slate-200)] ${
        compact ? 'flex-wrap gap-1.5' : 'gap-1.5 overflow-x-auto overflow-y-hidden'
      }`}
    >
      {tabs.map((t) => {
        const active = value === t.value;
        return (
          <button
            key={t.value}
            type="button"
            className={`tab ${compact ? 'px-3.5 py-2 text-[0.9375rem]' : ''} ${active ? 'tab-active' : ''}`}
            onClick={() => onChange(t.value)}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={`ml-1.5 rounded-md px-1.5 text-xs ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function DateInput({ value, displayText, onChange, placeholder, title, ariaLabel, className = '', onClear, bare = false }) {
  const { tr } = useLang();
  const ref = useRef(null);
  const display = displayText || (value ? fmtDate(value) : placeholder || tr('ថ្ងៃ/ខែ/ឆ្នាំ', 'DD/MM/YYYY'));
  return (
    <div
      className={
        bare
          ? `relative inline-flex h-9 cursor-pointer items-center gap-2 px-3 text-sm transition hover:bg-slate-50/80 ${className}`
          : `input relative inline-flex w-auto min-w-[148px] cursor-pointer items-center gap-2 ${onClear && value ? 'pr-2.5' : ''} ${className}`
      }
      title={title}
      onClick={() => ref.current?.showPicker?.()}
    >
      <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      <span className={`whitespace-nowrap tabular-nums ${value || displayText ? 'font-medium text-slate-700' : 'text-slate-400'}`}>{display}</span>
      <input
        ref={ref}
        type="date"
        aria-label={ariaLabel || title || tr('ថ្ងៃ/ខែ/ឆ្នាំ', 'Date')}
        value={value || ''}
        onChange={(e) => onChange?.(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
      {value && onClear && (
        <button
          type="button"
          className="relative z-10 ml-auto text-slate-400 hover:text-slate-600"
          onClick={(e) => {
            e.stopPropagation();
            onClear();
          }}
          title={tr('សម្អាតកាលបរិច្ឆេទ', 'Clear date')}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function TableLayoutToggle({ className = '' }) {
  const { tr } = useLang();
  const { tableLayout, setTableLayout } = usePreferences();
  return (
    <div className={`hidden rounded-lg border border-slate-200 bg-white p-0.5 md:inline-flex ${className}`}>
      <button
        type="button"
        onClick={() => setTableLayout('classic')}
        className={`rounded-md px-2.5 py-1 text-xs transition ${
          tableLayout === 'classic' ? 'bg-[var(--app-primary,#1D2971)] font-medium text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        {tr('តារាងពេញ', 'Columns')}
      </button>
      <button
        type="button"
        onClick={() => setTableLayout('compact')}
        className={`rounded-md px-2.5 py-1 text-xs transition ${
          tableLayout === 'compact' ? 'bg-[var(--app-primary,#1D2971)] font-medium text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        {tr('សង្ខេប', 'Compact')}
      </button>
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, sub, tone = 'brand', onClick }) {
  const tones = {
    brand: 'bg-[var(--app-primary,#1D2971)] text-white shadow-xs',
    amber: 'bg-amber-500 text-white shadow-xs',
    red: 'bg-rose-600 text-white shadow-xs',
    blue: 'bg-sky-600 text-white shadow-xs',
    violet: 'bg-indigo-600 text-white shadow-xs',
  };
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={`card flex items-center gap-3.5 p-4 text-left ${onClick ? 'transition hover:border-brand-300 hover:shadow-md' : ''}`}>
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <div className="truncate text-xs font-medium text-slate-500">{label}</div>
        <div className="text-2xl font-bold text-slate-900 tabular-nums">{value}</div>
        {sub && <div className="truncate text-xs text-slate-400">{sub}</div>}
      </div>
    </Tag>
  );
}

export {
  AppShellSkeleton,
  CardGridSkeleton,
  DashboardSkeleton,
  DetailSkeleton,
  LoginSkeleton,
  PageSkeleton,
  ReportSheetSkeleton,
  Skeleton,
  TableSkeleton,
} from './Skeleton';
