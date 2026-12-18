import { Check, CheckCircle2, ChevronDown, ChevronRight, Copy, FileSpreadsheet, Plus, Printer, RotateCcw, Search } from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { categoryColor, categoryLabelPair, medicineCategories, notifyActivity, paymentMethod, paymentMethods, reportTypeConfig, shiftLabelPair, shifts, usage as usageApi } from '@/lib/backend';
import { medLabel, PeriodPicker } from '@/components/pickers';
import { Empty, PageHeader, Pagination, TableLayoutToggle, TableSkeleton } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import Select from '@/components/ui/Select';
import { useConfirm } from '@/app/ConfirmContext';
import { PAYMENT_LABELS, useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { useToast } from '@/app/ToastContext';
import { fmtDate, fmtDateTime, fmtTime, periodRange, todayStr } from '@/lib/dates';
import { exportTableToExcel } from '@/lib/exportExcel';
import { ReportHeader, Signatures } from '@/features/reports/ReportParts';
import EditUsageItemModal from './EditUsageItemModal';
import UsageForm from './UsageForm';

export const CAT_BADGE = { INJECTION: 'blue', TABLET: 'amber', NARCOTIC: 'violet' };
const PILL = {
  green: 'text-emerald-700',
  blue: 'text-sky-700',
  amber: 'text-amber-700',
  red: 'text-rose-700',
  violet: 'text-violet-700',
  slate: 'text-slate-600',
};

function fitListWithOverflow(items, maxChars = 28) {
  if (!items || items.length === 0) return { text: '', overflow: 0 };
  const full = items.join(', ');
  if (full.length <= maxChars) return { text: full, overflow: 0 };
  const shown = [items[0]];
  let len = items[0].length;
  for (let i = 1; i < items.length; i += 1) {
    const nextLen = len + 2 + items[i].length;
    const remAfter = items.length - (i + 1);
    const reserve = remAfter > 0 ? 4 : 0;
    if (nextLen + reserve <= maxChars) {
      shown.push(items[i]);
      len = nextLen;
    } else {
      break;
    }
  }
  return { text: shown.join(', '), overflow: items.length - shown.length };
}

export default function Usage() {
  const { tr } = useLang();
  const { user, can } = useAuth();
  const isSuperAdmin = user?.role?.id === 'SUPER_ADMIN';
  const toast = useToast();
  const confirm = useConfirm();
  const [searchParams] = useSearchParams();
  const [pp, setPp] = useState(() => ({
    period: searchParams.get('period') || 'daily',
    date: searchParams.get('date') || todayStr(),
  }));
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [category, setCategory] = useState('');
  const [shift, setShift] = useState('');
  const [payment, setPayment] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, limit: 50 });
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [formPatient, setFormPatient] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [exportRows, setExportRows] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState(() => new Set());
  const [autoStatus, setAutoStatus] = useState(null);
  const [copyingYesterday, setCopyingYesterday] = useState(false);
  const [confirmingAuto, setConfirmingAuto] = useState(false);
  const { tableLayout } = usePreferences();
  const isClassic = tableLayout === 'classic';
  const printTableRef = useRef(null);

  const range = useMemo(() => periodRange(pp.period, pp.date), [pp]);

  const load = useCallback(
    ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      usageApi
        .listVisits({
          from: range.from,
          to: range.to,
          categories: category || undefined,
          shift: shift || undefined,
          payment: payment || undefined,
          page,
          limit: 50,
        })
        .then(setData)
        .catch((e) => toast.error(errMsg(e)))
        .finally(() => {
          if (!silent) setLoading(false);
        });
    },
    [range, category, shift, payment, page, toast],
  );
  useEffect(() => {
    load();
  }, [load]);

  const loadAutoStatus = useCallback(() => {
    if (pp.period !== 'daily') {
      setAutoStatus(null);
      return;
    }
    usageApi
      .autoAssignStatus(pp.date)
      .then(setAutoStatus)
      .catch(() => setAutoStatus(null));
  }, [pp.period, pp.date]);

  useEffect(() => {
    loadAutoStatus();
  }, [loadAutoStatus]);

  const handleCopyYesterday = async () => {
    setCopyingYesterday(true);
    let preview = null;
    try {
      preview = await usageApi.autoAssignStatus(pp.date);
      setAutoStatus(preview);
    } catch (e) {
      setCopyingYesterday(false);
      toast.error(errMsg(e));
      return;
    }

    const eligiblePts = Number(preview?.eligible_patient_count || 0);
    const eligibleItems = Number(preview?.eligible_item_count || 0);
    const alreadyCount = Number(preview?.already_recorded_count || 0);
    const srcDate = preview?.source_date ? fmtDate(preview.source_date) : '';
    const dstDate = preview?.target_date ? fmtDate(preview.target_date) : fmtDate(pp.date);

    if (eligiblePts <= 0) {
      setCopyingYesterday(false);
      if (alreadyCount > 0) {
        toast.info(
          tr(
            `អ្នកជំងឺកំពុងសម្រាកព្យាបាលទាំងអស់ (${alreadyCount} នាក់) មានកំណត់ត្រាថ្ងៃ ${dstDate} រួចហើយ — មិនមានអ្វីត្រូវចម្លងទេ`,
            `All ${alreadyCount} admitted patient(s) already have usage recorded for ${dstDate} — nothing to copy`,
          ),
        );
      } else {
        toast.info(
          tr(
            `មិនមានទិន្នន័យការប្រើប្រាស់ពីថ្ងៃ ${srcDate} ដែលត្រូវចម្លងទេ`,
            `No eligible usage from ${srcDate} to copy`,
          ),
        );
      }
      return;
    }

    const sampleNames = (preview?.eligible_patients || [])
      .slice(0, 5)
      .map((p) => `${p.patient_name} (${p.item_count} ${tr('មុខ', 'items')})`)
      .join(', ');
    const moreCount = Math.max(0, (preview?.eligible_patients?.length || 0) - 5);
    const skipNote =
      alreadyCount > 0
        ? tr(
            ` រំលងអ្នកជំងឺ ${alreadyCount} នាក់ដែលមានកំណត់ត្រារួចហើយ។`,
            ` Skipping ${alreadyCount} patient(s) who already have usage today.`,
          )
        : '';
    const namesLine = sampleNames ? `\n• ${sampleNames}${moreCount > 0 ? ` (+${moreCount})` : ''}` : '';

    setCopyingYesterday(false);
    const ok = await confirm({
      title: tr(`ចម្លងពីថ្ងៃ ${srcDate} → ${dstDate}`, `Copy ${srcDate} → ${dstDate}`),
      message: `${tr(
        `នឹងចម្លងសម្រាប់អ្នកជំងឺ ${eligiblePts} នាក់ (ឱសថ ${eligibleItems} មុខ)។`,
        `Will copy for ${eligiblePts} patient(s) (${eligibleItems} medicine item(s)).`,
      )}${skipNote}${namesLine}`,
      tone: 'info',
      icon: Copy,
      confirmLabel: tr(`ចម្លង (${eligiblePts} នាក់)`, `Copy (${eligiblePts})`),
    });
    if (!ok) return;

    setCopyingYesterday(true);
    try {
      const res = await usageApi.autoAssign(pp.date);
      if (res?.created_count > 0) {
        toast.success(
          tr(
            `បានចម្លងឱសថ ${res.created_count} មុខ សម្រាប់អ្នកជំងឺ ${res.patient_count} នាក់`,
            `Copied ${res.created_count} item(s) for ${res.patient_count} patient(s)`,
          ),
        );
        load({ silent: true });
        notifyActivity();
      } else {
        toast.info(tr('មិនមានអ្នកជំងឺដែលត្រូវចម្លងបន្ថែមទេ', 'No eligible patients to copy from yesterday'));
      }
      setAutoStatus(res);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setCopyingYesterday(false);
    }
  };

  const handleConfirmAllAuto = async () => {
    setConfirmingAuto(true);
    try {
      const res = await usageApi.confirmAutoAssigned({ confirmAll: true, targetDate: pp.date });
      if (res?.confirmed > 0) {
        toast.success(tr(`បានបញ្ជាក់ ${res.confirmed} កំណត់ត្រា`, `Confirmed ${res.confirmed} record(s)`));
      }
      load({ silent: true });
      loadAutoStatus();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setConfirmingAuto(false);
    }
  };

  const shiftText = (code) => {
    if (!code) return '';
    if (code === 'DAY') return tr('ថ្ងៃ', 'Day');
    return tr(...shiftLabelPair(code));
  };

  const fetchAllMatching = async () => {
    if (data.total <= data.items.length) return data.items;
    const all = [];
    let p = 1;
    while (all.length < data.total) {
      const res = await usageApi.list({
        from: range.from,
        to: range.to,
        categories: category || undefined,
        shift: shift || undefined,
        payment: payment || undefined,
        page: p,
        limit: 500,
      });
      all.push(...res.items);
      if (!res.items.length || res.items.length < 500) break;
      p += 1;
    }
    return all;
  };

  const handlePrint = async () => {
    setExporting(true);
    try {
      const rows = await fetchAllMatching();
      setExportRows(rows);
      const prev = document.title;
      const periodText = range.from === range.to ? range.from : `${range.from}_${range.to}`;
      document.title = `usage-report-${periodText}`;
      const restore = () => {
        document.title = prev;
        window.removeEventListener('afterprint', restore);
      };
      window.addEventListener('afterprint', restore);
      setTimeout(() => {
        window.print();
        setTimeout(restore, 1000);
      }, 60);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setExporting(false);
    }
  };

  const handleExcel = async () => {
    setExporting(true);
    try {
      const rows = await fetchAllMatching();
      setExportRows(rows);
      const periodText = range.from === range.to ? range.from : `${range.from}_${range.to}`;
      setTimeout(() => {
        exportTableToExcel(printTableRef.current, `usage-report-${periodText}`);
      }, 60);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setExporting(false);
    }
  };

  const remove = async (u) => {
    const ok = await confirm({
      title: tr('លុបកំណត់ត្រា', 'Delete record'),
      message: tr('លុបកំណត់ត្រានេះ? ចំនួនឱសថនឹងត្រូវបញ្ចូលទៅស្តុកវិញ។', 'Delete this record? The quantity will be returned to stock.'),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await usageApi.remove(u._id);
      toast(tr('បានលុប', 'Deleted'));
      notifyActivity();
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('');
    setShift('');
    setPayment('');
    setPage(1);
  };

  const flatItems = useMemo(() => {
    const items = data.items.flatMap((v) => v.items || []);
    if (!category) return items;
    return items.filter((u) => u.medicine?.category === category);
  }, [data.items, category]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return flatItems;
    return flatItems.filter(
      (u) =>
        (u.patient?.name || '').toLowerCase().includes(q) ||
        (u.medicine?.name || '').toLowerCase().includes(q) ||
        (u.doctor || '').toLowerCase().includes(q),
    );
  }, [flatItems, search]);

  const groupedRows = useMemo(() => {
    const map = new Map();
    for (const u of filteredItems) {
      const key = u.patient?._id || u._id;
      let g = map.get(key);
      if (!g) {
        g = {
          key,
          patient: u.patient,
          date: u.date,
          shifts: [],
          payments: [],
          doctors: [],
          items: [],
        };
        map.set(key, g);
      }
      if (u.date && (!g.date || u.date > g.date)) g.date = u.date;
      if (u.shift && !g.shifts.includes(u.shift)) g.shifts.push(u.shift);
      if (u.payment && !g.payments.includes(u.payment)) g.payments.push(u.payment);
      if (u.doctor && !g.doctors.includes(u.doctor)) g.doctors.push(u.doctor);
      g.items.push(u);
    }
    return Array.from(map.values());
  }, [filteredItems]);

  const multiRowKeys = useMemo(() => groupedRows.filter((g) => g.items.length > 1).map((g) => g.key), [groupedRows]);
  const allExpanded = multiRowKeys.length > 0 && multiRowKeys.every((k) => expandedKeys.has(k));
  const toggleExpand = (key) =>
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const toggleExpandAll = () => setExpandedKeys(allExpanded ? new Set() : new Set(multiRowKeys));

  const hasFilters = !!(search || category || shift || payment);
  const usageReportCfg = reportTypeConfig('USAGE_LIST');
  const allowPrint = usageReportCfg?.allow_print !== false;
  const allowExcel = usageReportCfg?.allow_excel !== false;
  const shownQty = useMemo(() => filteredItems.reduce((sum, u) => sum + Number(u.quantity || 0), 0), [filteredItems]);
  const printRows = exportRows ?? filteredItems;
  const printTotalQty = useMemo(() => printRows.reduce((sum, u) => sum + Number(u.quantity || 0), 0), [printRows]);

  const paymentBadgeInfo = (code) => {
    const pm = paymentMethod(code);
    if (pm) return { label: tr(pm.name_kh, pm.name), badge: pm.badge_color || 'slate' };
    if (PAYMENT_LABELS[code]) return { label: tr(...PAYMENT_LABELS[code].short), badge: PAYMENT_LABELS[code].badge };
    return code ? { label: code, badge: 'slate' } : null;
  };
  const paymentOptionList = paymentMethods().length
    ? paymentMethods().map((p) => ({ value: p.code, label: tr(p.name_kh, p.name) }))
    : Object.entries(PAYMENT_LABELS).map(([p, l]) => ({ value: p, label: tr(...l.label) }));

  const periodLabel = range.from === range.to ? fmtDate(range.from) : `${fmtDate(range.from)} — ${fmtDate(range.to)}`;
  const filterSubtitle = [
    `${tr('កាលបរិច្ឆេទ', 'Date')}: ${periodLabel}`,
    category && `${tr('ប្រភេទ', 'Category')}: ${tr(...categoryLabelPair(category))}`,
    shift && `${tr('វេន', 'Shift')}: ${shiftText(shift)}`,
    payment && paymentBadgeInfo(payment) && `${tr('ការបង់ប្រាក់', 'Payment')}: ${paymentBadgeInfo(payment).label}`,
  ]
    .filter(Boolean)
    .join('   •   ');

  return (
    <div>
      <div className="no-print space-y-4">
        <PageHeader
          title={tr('ឱសថប្រើប្រាស់', 'Usage')}
          subtitle={tr('កត់ត្រាឱសថដែលបានផ្តល់ឱ្យអ្នកជំងឺ', 'Medicines given to patients')}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {isSuperAdmin && pp.period === 'daily' && (
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={copyingYesterday}
                  onClick={handleCopyYesterday}
                >
                  <Copy className="h-4 w-4" />
                  {copyingYesterday
                    ? tr('កំពុងពិនិត្យ...', 'Checking...')
                    : autoStatus?.eligible_patient_count > 0
                      ? `${tr('ចម្លងពីម្សិលមិញ', 'Copy yesterday')} (${autoStatus.eligible_patient_count})`
                      : tr('ចម្លងពីម្សិលមិញ', 'Copy yesterday')}
                </button>
              )}
              {allowExcel && (
                <button type="button" className="btn-secondary" disabled={exporting || !data.items.length} onClick={handleExcel}>
                  <FileSpreadsheet className="h-4 w-4" /> Excel
                </button>
              )}
              {allowPrint && (
                <button type="button" className="btn-secondary" disabled={exporting || !data.items.length} onClick={handlePrint}>
                  <Printer className="h-4 w-4" /> {tr('បោះពុម្ពរបាយការណ៍', 'Print report')}
                </button>
              )}
              {can('usage', 'create') && (
                <button
                  className="btn-primary"
                  onClick={() => {
                    setFormPatient(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" /> {tr('កត់ត្រាការប្រើប្រាស់', 'Record usage')}
                </button>
              )}
            </div>
          }
        />

        {autoStatus?.pending_review_count > 0 && pp.period === 'daily' && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 border-l-4 border-l-amber-500 bg-white px-4 py-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-amber-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">
                  {tr(
                    `មានកំណត់ត្រាចម្លងស្វ័យប្រវត្តិ ${autoStatus.pending_review_count} កំណត់ត្រា រង់ចាំការពិនិត្យ`,
                    `${autoStatus.pending_review_count} auto-assigned record(s) pending review`,
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {tr(
                    'សូមពិនិត្យ ឬកែប្រែចំនួនឱសថ បន្ទាប់មកចុចបញ្ជាក់ទាំងអស់ប្រសិនបើត្រឹមត្រូវ។',
                    'Review or edit any item quantity, then confirm all when ready.',
                  )}
                </p>
              </div>
            </div>
            {can('usage', 'update') && (
              <button
                type="button"
                className="btn-primary shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold"
                disabled={confirmingAuto}
                onClick={handleConfirmAllAuto}
              >
                <Check className="h-4 w-4" />
                {confirmingAuto ? tr('កំពុងបញ្ជាក់...', 'Confirming...') : tr('បញ្ជាក់ទាំងអស់', 'Confirm all')}
              </button>
            )}
          </div>
        )}

        <div className="card">
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">
              <div className="relative w-full sm:w-auto sm:min-w-[200px]">
                <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  className="input pl-9"
                  placeholder={tr('ស្វែងរកអ្នកជំងឺ ឬឱសថ...', 'Search patient or medicine...')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <PeriodPicker
                period={pp.period}
                date={pp.date}
                onChange={(v) => {
                  setPp(v);
                  setPage(1);
                }}
              />
              <Select
                className="w-auto min-w-40"
                value={category}
                onChange={(v) => {
                  setCategory(v);
                  setPage(1);
                }}
                menuWidth={240}
                options={[
                  { value: '', label: tr('គ្រប់ប្រភេទ', 'All categories') },
                  ...medicineCategories().map((c) => ({ value: c.code, label: tr(c.name_kh, c.name), dot: categoryColor(c.code) })),
                ]}
              />
              <Select
                className="w-auto min-w-36"
                value={shift}
                onChange={(v) => {
                  setShift(v);
                  setPage(1);
                }}
                menuWidth={180}
                options={[
                  { value: '', label: tr('គ្រប់វេន', 'All shifts') },
                  ...shifts().map((s) => ({ value: s.code, label: tr(s.name_kh, s.name) })),
                ]}
              />
              <Select
                className="w-auto min-w-44"
                value={payment}
                onChange={(v) => {
                  setPayment(v);
                  setPage(1);
                }}
                menuWidth={300}
                options={[
                  { value: '', label: tr('គ្រប់ការបង់ប្រាក់', 'All payments') },
                  ...paymentOptionList,
                ]}
              />
              {hasFilters && (
                <button type="button" className="btn-secondary" onClick={resetFilters}>
                  <RotateCcw className="h-3.5 w-3.5" /> {tr('សម្អាត', 'Reset')}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>
                {tr('កំណត់ត្រា', 'Records')}: <strong className="text-slate-800 tabular-nums">{filteredItems.length}</strong>
              </span>
              <span>
                {tr('ចំនួនសរុប', 'Total qty')}: <strong className="text-slate-800 tabular-nums">{shownQty}</strong>
              </span>
              {multiRowKeys.length > 0 && (
                <button type="button" className="font-medium text-[#1D2971] hover:underline" onClick={toggleExpandAll}>
                  {allExpanded ? tr('បង្រួមទាំងអស់', 'Collapse all') : tr('ពង្រីកទាំងអស់', 'Expand all')}
                </button>
              )}
              <TableLayoutToggle className="hidden md:inline-flex" />
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={7} cols={8} className="border-0 shadow-none" />
          ) : !filteredItems.length ? (
            <Empty />
          ) : (
            <>
            {/* Mobile card view (< md) */}
            <div className="divide-y divide-slate-200 md:hidden">
              {groupedRows.map((g) => {
                const isMulti = g.items.length > 1;
                const isExpanded = isMulti && expandedKeys.has(g.key);
                const totalQty = g.items.reduce((s, x) => s + Number(x.quantity || 0), 0);
                const single = !isMulti ? g.items[0] : null;
                const paymentBadges = g.payments.map(paymentBadgeInfo).filter(Boolean);
                return (
                  <div key={g.key} className="p-3.5">
                    <div
                      className="flex items-start justify-between gap-2"
                      onClick={() => (isMulti ? toggleExpand(g.key) : setEditingItem(single))}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-slate-900">{g.patient?.name || '—'}</span>
                          {paymentBadges.map((pm) => (
                            <span key={pm.label} className={`text-[11px] font-medium ${PILL[pm.badge] || PILL.slate}`}>
                              {pm.label}
                            </span>
                          ))}
                        </div>
                        <div className="mt-1 text-xs text-slate-600">
                          {isMulti ? (
                            <>
                              <span className="font-semibold text-[#1D2971] tabular-nums">
                                {g.items.length} {tr('មុខ', 'items')}
                              </span>
                              <span className="text-slate-500"> · {g.items.slice(0, 2).map((x) => medLabel(x.medicine)).join(', ')}</span>
                            </>
                          ) : (
                            <span>
                              {medLabel(single.medicine)}{' '}
                              {single.medicine?.form && <span className="text-slate-400">{single.medicine.form}</span>}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 tabular-nums">
                          <span>{fmtDateTime(g.date)}</span>
                          {g.shifts.length > 0 && <span>· {g.shifts.map(shiftText).join(', ')}</span>}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="text-base font-bold text-[#1D2971] tabular-nums">{totalQty}</span>
                        {can('usage', 'create') && g.patient?._id && !g.patient?.isDischarged && (
                          <button
                            type="button"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:text-[#1D2971]"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFormPatient(g.patient);
                              setFormOpen(true);
                            }}
                            aria-label={tr('បន្ថែមឱសថ', 'Add medicine')}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {isMulti ? (
                          <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180 text-[#1D2971]' : ''}`} />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2">
                        {g.items.map((u) => (
                          <button
                            key={u._id}
                            type="button"
                            onClick={() => setEditingItem(u)}
                            className="flex w-full items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-left text-xs hover:bg-slate-100"
                          >
                            <span className="truncate font-medium text-slate-800">{medLabel(u.medicine)}</span>
                            <span className="shrink-0 font-semibold text-[#1D2971] tabular-nums">×{u.quantity}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop table view (md+) */}
            <div className="table-scroll hidden md:block">
              <table className="table">
                <thead>
                  {isClassic ? (
                    <tr>
                      <th className="w-12">{tr('ល.រ', 'No.')}</th>
                      <th>{tr('អ្នកជំងឺ', 'Patient')}</th>
                      <th>{tr('ការបង់ប្រាក់', 'Payment')}</th>
                      <th>{tr('គ្រូពេទ្យ', 'Doctor')}</th>
                      <th>{tr('ឱសថ', 'Medicine')}</th>
                      <th>{tr('ប្រភេទ', 'Category')}</th>
                      <th className="text-right">{tr('ចំនួន', 'Qty')}</th>
                      <th>{tr('កាលបរិច្ឆេទ', 'Date')}</th>
                      <th>{tr('វេន', 'Shift')}</th>
                      <th className="w-10"></th>
                    </tr>
                  ) : (
                    <tr>
                      <th className="w-12">{tr('ល.រ', 'No.')}</th>
                      <th>{tr('អ្នកជំងឺ', 'Patient')}</th>
                      <th>{tr('ចំនួន / ឱសថ', 'Qty / Medicine')}</th>
                      <th>{tr('កាលបរិច្ឆេទ', 'Date')}</th>
                      <th className="w-10"></th>
                    </tr>
                  )}
                </thead>
                <tbody>
                  {isClassic
                    ? groupedRows.map((g, idx) => {
                        const paymentBadges = g.payments.map(paymentBadgeInfo).filter(Boolean);
                        const rowNo = (page - 1) * (data.limit || 50) + idx + 1;
                        const distinctDays = new Set(g.items.map((x) => fmtDate(x.date)).filter(Boolean));
                        const isMulti = g.items.length > 1;
                        const isExpanded = isMulti && expandedKeys.has(g.key);
                        const totalQty = g.items.reduce((s, x) => s + Number(x.quantity || 0), 0);
                        const single = !isMulti ? g.items[0] : null;
                        const cleanCat = (code) => tr(...categoryLabelPair(code)).replace(/\s*\([^)]*\)\s*$/, '').trim();
                        const categoryList = [...new Set(g.items.map((x) => cleanCat(x.medicine?.category)).filter(Boolean))];
                        const categoriesText = [...new Set(g.items.map((x) => tr(...categoryLabelPair(x.medicine?.category))).filter(Boolean))].join(', ');
                        const catDisplay = fitListWithOverflow(categoryList, 32);
                        const doctorDisplay = fitListWithOverflow(g.doctors, 26);
                        const allItemsTooltip = g.items
                          .map((x) => `${medLabel(x.medicine)} (${x.quantity})`)
                          .join(', ');
                        const previewItems = g.items
                          .slice(0, 2)
                          .map((x) => medLabel(x.medicine))
                          .join(', ');
                        const doctorsTooltip = g.doctors.join(', ');
                        return (
                          <Fragment key={g.key}>
                            <tr
                              onClick={() => (isMulti ? toggleExpand(g.key) : setEditingItem(single))}
                              className="cursor-pointer"
                            >
                              <td className="text-xs text-slate-500 tabular-nums">{rowNo}</td>
                              <td className="max-w-[160px] truncate whitespace-nowrap" title={g.patient?.name || ''}>
                                <span className="text-sm font-medium text-slate-900">{g.patient?.name || '—'}</span>
                              </td>
                              <td className="whitespace-nowrap text-xs">
                                {paymentBadges.length ? (
                                  <span className="inline-flex items-center gap-1">
                                    {paymentBadges.map((pm, i) => (
                                      <span key={pm.label} className={`font-medium ${PILL[pm.badge] || PILL.slate}`}>
                                        {pm.label}
                                        {i < paymentBadges.length - 1 ? ',' : ''}
                                      </span>
                                    ))}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="max-w-[185px] whitespace-nowrap text-xs text-slate-600" title={doctorsTooltip}>
                                {!doctorDisplay.text ? (
                                  '—'
                                ) : doctorDisplay.overflow === 0 ? (
                                  <span className="block truncate">{doctorDisplay.text}</span>
                                ) : (
                                  <span className="flex items-center gap-1">
                                    <span className="truncate">{doctorDisplay.text}</span>
                                    <span className="shrink-0 text-xs font-bold text-[#1D2971] tabular-nums">+{doctorDisplay.overflow}</span>
                                  </span>
                                )}
                              </td>
                              <td className="max-w-[260px] whitespace-nowrap text-sm font-medium text-slate-900" title={allItemsTooltip}>
                                {isMulti ? (
                                  <div className="flex items-center gap-1.5">
                                    <span className="shrink-0 font-semibold text-[#1D2971] tabular-nums">
                                      {g.items.length} {tr('មុខ', 'items')}
                                    </span>
                                    <span className="truncate text-xs font-normal text-slate-500">
                                      · {previewItems}
                                      {g.items.length > 2 ? ` +${g.items.length - 2}` : ''}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="block truncate">
                                    {medLabel(single.medicine)}{' '}
                                    {single.medicine?.form && <span className="text-xs font-normal text-slate-500">{single.medicine.form}</span>}
                                  </span>
                                )}
                              </td>
                              <td className="max-w-[200px] whitespace-nowrap text-xs text-slate-600" title={categoriesText}>
                                {!catDisplay.text ? (
                                  '—'
                                ) : catDisplay.overflow === 0 ? (
                                  <span className="block truncate">{catDisplay.text}</span>
                                ) : (
                                  <span className="flex items-center gap-1">
                                    <span className="truncate">{catDisplay.text}</span>
                                    <span className="shrink-0 text-xs font-bold text-[#1D2971] tabular-nums">+{catDisplay.overflow}</span>
                                  </span>
                                )}
                              </td>
                              <td className="whitespace-nowrap text-right text-sm font-semibold text-[#1D2971] tabular-nums">{totalQty}</td>
                              <td className="whitespace-nowrap text-xs text-slate-700 tabular-nums">{fmtDateTime(g.date)}</td>
                              <td className="whitespace-nowrap text-xs text-slate-600">
                                {g.shifts.length ? g.shifts.map(shiftText).join(', ') : '—'}
                              </td>
                              <td className="whitespace-nowrap text-right text-slate-400">
                                <div className="flex items-center justify-end gap-1">
                                  {can('usage', 'create') && g.patient?._id && !g.patient?.isDischarged && (
                                    <button
                                      type="button"
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-[#1D2971]"
                                      title={tr('បន្ថែមឱសថសម្រាប់អ្នកជំងឺនេះ', 'Add medicine for this patient')}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setFormPatient(g.patient);
                                        setFormOpen(true);
                                      }}
                                    >
                                      <Plus className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  {isMulti ? (
                                    <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180 text-[#1D2971]' : ''}`} />
                                  ) : (
                                    <ChevronRight className="h-4 w-4" />
                                  )}
                                </div>
                              </td>
                            </tr>
                            {isExpanded &&
                              g.items.map((u) => {
                                const itemPm = paymentBadgeInfo(u.payment);
                                return (
                                  <tr
                                    key={u._id}
                                    onClick={() => setEditingItem(u)}
                                    className="cursor-pointer bg-slate-50/70 hover:bg-slate-100/80"
                                  >
                                    <td></td>
                                    <td></td>
                                    <td className="whitespace-nowrap text-xs">
                                      {itemPm ? <span className={`font-medium ${PILL[itemPm.badge] || PILL.slate}`}>{itemPm.label}</span> : '—'}
                                    </td>
                                    <td className="max-w-[170px] truncate whitespace-nowrap text-xs text-slate-600" title={u.doctor || ''}>
                                      {u.doctor || '—'}
                                    </td>
                                    <td className="max-w-[260px] truncate whitespace-nowrap text-sm font-medium text-slate-900" title={medLabel(u.medicine)}>
                                      {medLabel(u.medicine)}{' '}
                                      {u.medicine?.form && <span className="text-xs font-normal text-slate-500">{u.medicine.form}</span>}
                                    </td>
                                    <td className="max-w-[180px] truncate whitespace-nowrap text-xs text-slate-600" title={tr(...categoryLabelPair(u.medicine?.category))}>
                                      {cleanCat(u.medicine?.category)}
                                    </td>
                                    <td className="whitespace-nowrap text-right text-sm font-semibold text-[#1D2971] tabular-nums">{u.quantity}</td>
                                    <td className="whitespace-nowrap text-xs text-slate-500 tabular-nums">
                                      {distinctDays.size > 1 ? fmtDateTime(u.date) : fmtTime(u.date)}
                                    </td>
                                    <td className="whitespace-nowrap text-xs text-slate-600">{u.shift ? shiftText(u.shift) : '—'}</td>
                                    <td className="whitespace-nowrap text-right text-slate-400">
                                      <ChevronRight className="ml-auto h-4 w-4" />
                                    </td>
                                  </tr>
                                );
                              })}
                          </Fragment>
                        );
                      })
                    : groupedRows.map((g, idx) => {
                    const paymentBadges = g.payments.map(paymentBadgeInfo).filter(Boolean);
                    const rowNo = (page - 1) * (data.limit || 50) + idx + 1;
                    const doctorText = g.doctors.length ? `${tr('គ្រូពេទ្យ', 'Dr.')}: ${g.doctors.join(', ')}` : '';
                    const distinctDays = new Set(g.items.map((x) => fmtDate(x.date)).filter(Boolean));
                    const isMulti = g.items.length > 1;
                    const isExpanded = isMulti && expandedKeys.has(g.key);
                    const totalQty = g.items.reduce((s, x) => s + Number(x.quantity || 0), 0);
                    const single = !isMulti ? g.items[0] : null;
                    const singleSub = single ? [tr(...categoryLabelPair(single.medicine?.category)), single.note].filter(Boolean).join(' · ') : '';
                    const previewItems = g.items
                      .slice(0, 3)
                      .map((x) => `${medLabel(x.medicine)} (${x.quantity})`)
                      .join(', ');
                    return (
                      <Fragment key={g.key}>
                        <tr
                          onClick={() => (isMulti ? toggleExpand(g.key) : setEditingItem(single))}
                          className="cursor-pointer"
                        >
                          <td className="text-xs text-slate-500 tabular-nums">{rowNo}</td>
                          <td className="whitespace-nowrap">
                            {g.patient ? <span className="text-sm font-medium text-slate-900">{g.patient.name}</span> : null}
                            {(paymentBadges.length > 0 || doctorText) && (
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                {paymentBadges.map((pm, pIdx) => (
                                  <Fragment key={pm.label}>
                                    {pIdx > 0 && <span>·</span>}
                                    <span className={`inline-flex items-center font-medium ${PILL[pm.badge] || PILL.slate}`}>
                                      {pm.label}
                                    </span>
                                  </Fragment>
                                ))}
                                {paymentBadges.length > 0 && doctorText && <span>·</span>}
                                {doctorText && <span>{doctorText}</span>}
                              </div>
                            )}
                          </td>
                          <td>
                            {isMulti ? (
                              <>
                                <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-900">
                                  <span className="font-semibold text-[#1D2971] tabular-nums">
                                    {g.items.length} {tr('មុខ', 'items')}
                                  </span>
                                  <span className="font-normal text-slate-400">·</span>
                                  <span className="text-slate-700">
                                    {tr('សរុប', 'Total')} <span className="font-semibold tabular-nums">{totalQty}</span>
                                  </span>
                                </div>
                                <div className="mt-0.5 text-xs text-slate-500">
                                  {previewItems}
                                  {g.items.length > 3 && ` +${g.items.length - 3} ${tr('ទៀត', 'more')}`}
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="text-sm font-medium text-slate-900">
                                  <span className="font-semibold text-[#1D2971] tabular-nums">{single.quantity}</span>{' '}
                                  <span className="font-normal text-slate-400">/</span>{' '}
                                  {medLabel(single.medicine)}{' '}
                                  {single.medicine?.form && <span className="text-xs font-normal text-slate-500">{single.medicine.form}</span>}
                                </div>
                                {singleSub && (
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                    <span>{singleSub}</span>
                                  </div>
                                )}
                              </>
                            )}
                          </td>
                          <td className="whitespace-nowrap">
                            <div className="text-sm text-slate-700 tabular-nums">{fmtDateTime(g.date)}</div>
                            {g.shifts.length > 0 && (
                              <div className="mt-0.5 text-xs text-slate-500">{g.shifts.map(shiftText).join(' · ')}</div>
                            )}
                          </td>
                          <td className="text-right text-slate-400">
                            <div className="flex items-center justify-end gap-1">
                              {can('usage', 'create') && g.patient?._id && !g.patient?.isDischarged && (
                                <button
                                  type="button"
                                  className="btn-icon hover:text-[#1D2971]"
                                  title={tr('បន្ថែមឱសថសម្រាប់អ្នកជំងឺនេះ', 'Add medicine for this patient')}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFormPatient(g.patient);
                                    setFormOpen(true);
                                  }}
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {isMulti ? (
                                <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180 text-[#1D2971]' : ''}`} />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </div>
                          </td>
                        </tr>
                        {isExpanded &&
                          g.items.map((u) => {
                            const itemPm = g.payments.length > 1 ? paymentBadgeInfo(u.payment) : null;
                            const medSub = [
                              tr(...categoryLabelPair(u.medicine?.category)),
                              u.note,
                            ]
                              .filter(Boolean)
                              .join(' · ');
                            return (
                              <tr
                                key={u._id}
                                onClick={() => setEditingItem(u)}
                                className="cursor-pointer bg-slate-50/70 hover:bg-slate-100/80"
                              >
                                <td></td>
                                <td></td>
                                <td>
                                  <div className="text-sm font-medium text-slate-900">
                                    <span className="font-semibold text-[#1D2971] tabular-nums">{u.quantity}</span>{' '}
                                    <span className="font-normal text-slate-400">/</span>{' '}
                                    {medLabel(u.medicine)}{' '}
                                    {u.medicine?.form && <span className="text-xs font-normal text-slate-500">{u.medicine.form}</span>}
                                  </div>
                                  {(itemPm || medSub) && (
                                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                      {itemPm && (
                                        <span className={`inline-flex items-center font-medium ${PILL[itemPm.badge] || PILL.slate}`}>
                                          {itemPm.label}
                                        </span>
                                      )}
                                      {itemPm && medSub && <span>·</span>}
                                      {medSub && <span>{medSub}</span>}
                                    </div>
                                  )}
                                </td>
                                <td className="whitespace-nowrap">
                                  <div className="text-xs font-medium text-slate-600 tabular-nums">
                                    {distinctDays.size > 1 ? fmtDateTime(u.date) : fmtTime(u.date)}
                                  </div>
                                  {u.shift && <div className="mt-0.5 text-[11px] text-slate-400">{shiftText(u.shift)}</div>}
                                </td>
                                <td className="text-right text-slate-400">
                                  <ChevronRight className="ml-auto h-4 w-4" />
                                </td>
                              </tr>
                            );
                          })}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
          <Pagination page={data.page || page} limit={data.limit} total={data.total} onChange={setPage} />
        </div>

        <EditUsageItemModal
          item={editingItem}
          canEdit={can('usage', 'update')}
          canDelete={can('usage', 'delete')}
          canAdd={can('usage', 'create')}
          onAddMedicine={(patient) => {
            setFormPatient(patient);
            setFormOpen(true);
          }}
          onClose={() => setEditingItem(null)}
          onRemove={async (u) => {
            setEditingItem(null);
            await remove(u);
          }}
          onSaved={() => {
            notifyActivity();
            load({ silent: true });
          }}
        />
        <UsageForm
          open={formOpen}
          patient={formPatient}
          onClose={() => {
            setFormOpen(false);
            setFormPatient(null);
          }}
          defaultDate={pp.period === 'daily' ? pp.date : undefined}
          onSaved={() => {
            notifyActivity();
            load({ silent: true });
          }}
        />
      </div>

      {/* Print-only & Excel source report */}
      <div className="hidden print:block print-area bg-white">
        <div className="report-sheet">
          <ReportHeader left="full" title={tr('របាយការណ៍ការប្រើប្រាស់ឱសថ', 'Medicine Usage Report')} subtitle={filterSubtitle} />
          <table className="report-table" ref={printTableRef}>
            <thead>
              <tr>
                <th className="w-10">N°</th>
                <th>{tr('កាលបរិច្ឆេទ', 'Date')}</th>
                <th>{tr('អ្នកជំងឺ', 'Patient')}</th>
                <th>{tr('ឱសថ', 'Medicine')}</th>
                <th>{tr('ប្រភេទ', 'Category')}</th>
                <th className="text-right">{tr('ចំនួន', 'Qty')}</th>
                <th>{tr('វេន', 'Shift')}</th>
                <th>{tr('ការបង់ប្រាក់', 'Payment')}</th>
                <th>{tr('គ្រូពេទ្យ', 'Doctor')}</th>
                <th>{tr('អ្នកកត់ត្រា', 'Recorded by')}</th>
              </tr>
            </thead>
            <tbody>
              {printRows.map((u, idx) => (
                <tr key={u._id}>
                  <td className="num">{idx + 1}</td>
                  <td className="whitespace-nowrap">{fmtDateTime(u.date)}</td>
                  <td>{u.patient?.name || ''}</td>
                  <td>
                    {medLabel(u.medicine)} {u.medicine?.form ? `(${u.medicine.form})` : ''}
                  </td>
                  <td>{tr(...categoryLabelPair(u.medicine?.category))}</td>
                  <td className="num font-semibold">{u.quantity}</td>
                  <td>{shiftText(u.shift)}</td>
                  <td>{paymentBadgeInfo(u.payment)?.label || ''}</td>
                  <td>{u.doctor || ''}</td>
                  <td>{u.createdBy?.fullName || ''}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td colSpan={5} className="text-right">
                  {tr('សរុប', 'Total')} ({printRows.length})
                </td>
                <td className="num">{printTotalQty}</td>
                <td colSpan={4}></td>
              </tr>
            </tbody>
          </table>
          <Signatures names={['អ្នកធ្វើតារាង', 'ប្រធានផ្នែក']} />
        </div>
      </div>
    </div>
  );
}
