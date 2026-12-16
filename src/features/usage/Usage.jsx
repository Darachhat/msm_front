import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, ClipboardCheck, FileSpreadsheet, Plus, Printer, RotateCcw, Search } from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { categoryColor, categoryLabelPair, medicineCategories, notifyActivity, paymentMethod, paymentMethods, reportTypeConfig, shiftLabelPair, shifts, usage as usageApi } from '@/lib/backend';
import { medLabel, PeriodPicker } from '@/components/pickers';
import { Empty, Loading, PageHeader, Pagination, TableLayoutToggle } from '@/components/ui';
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

export default function Usage() {
  const { tr } = useLang();
  const { can } = useAuth();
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
  const [autoStatus, setAutoStatus] = useState({ pending_review_count: 0, unconfirmed: [] });
  const [skippedAuto, setSkippedAuto] = useState([]);
  const [confirmingAuto, setConfirmingAuto] = useState(false);
  const [exportRows, setExportRows] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState(() => new Set());
  const { tableLayout } = usePreferences();
  const isClassic = tableLayout === 'classic';
  const printTableRef = useRef(null);
  const autoCheckedDateRef = useRef('');

  const range = useMemo(() => periodRange(pp.period, pp.date), [pp]);

  const load = useCallback(() => {
    setLoading(true);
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
      .finally(() => setLoading(false));
  }, [range, category, shift, payment, page, toast]);
  useEffect(load, [load]);

  const refreshAutoStatus = useCallback(() => {
    usageApi
      .autoAssignStatus(todayStr())
      .then(setAutoStatus)
      .catch(() => {});
  }, []);

  // On a new day (when viewing today), auto-assign yesterday's usage for active non-discharged patients
  useEffect(() => {
    const today = todayStr();
    if (pp.period !== 'daily' || pp.date !== today) return;
    if (autoCheckedDateRef.current === today) {
      refreshAutoStatus();
      return;
    }
    autoCheckedDateRef.current = today;
    if (!can('usage', 'create')) {
      refreshAutoStatus();
      return;
    }
    usageApi
      .autoAssign(today)
      .then((res) => {
        setAutoStatus({
          pending_review_count: res.pending_review_count || 0,
          unconfirmed: res.unconfirmed || [],
        });
        setSkippedAuto(res.skipped || []);
        if (res.skipped?.length > 0) notifyActivity();
        if (res.created_count > 0) {
          toast(
            tr(
              `បានកត់ត្រាការប្រើប្រាស់ស្វ័យប្រវត្តិពីថ្ងៃម្សិលមិញសម្រាប់អ្នកជំងឺ ${res.patient_count} នាក់`,
              `Auto-assigned yesterday's usage for ${res.patient_count} active patient(s)`,
            ),
          );
          notifyActivity();
          load();
        }
      })
      .catch(() => refreshAutoStatus());
  }, [pp.period, pp.date, can, load, refreshAutoStatus, toast, tr]);

  const handleConfirmAllAuto = async () => {
    setConfirmingAuto(true);
    try {
      await usageApi.confirmAutoAssigned({ confirmAll: true, targetDate: todayStr() });
      toast(tr('បានបញ្ជាក់ការប្រើប្រាស់ស្វ័យប្រវត្តិ', 'Confirmed auto-assigned usage'));
      notifyActivity();
      refreshAutoStatus();
      load();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setConfirmingAuto(false);
    }
  };

  const handleConfirmOneAuto = async (dispensingId) => {
    setConfirmingAuto(true);
    try {
      await usageApi.confirmAutoAssigned({ dispensingIds: [dispensingId] });
      toast(tr('បានបញ្ជាក់', 'Confirmed'));
      notifyActivity();
      refreshAutoStatus();
      load();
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
      refreshAutoStatus();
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
          hasUnconfirmedAuto: false,
          items: [],
        };
        map.set(key, g);
      }
      if (u.date && (!g.date || u.date > g.date)) g.date = u.date;
      if (u.shift && !g.shifts.includes(u.shift)) g.shifts.push(u.shift);
      if (u.payment && !g.payments.includes(u.payment)) g.payments.push(u.payment);
      if (u.doctor && !g.doctors.includes(u.doctor)) g.doctors.push(u.doctor);
      if (u.isAutoAssigned && !u.autoConfirmed) g.hasUnconfirmedAuto = true;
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

        {/* Out-of-stock skipped warning */}
        {skippedAuto.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-600" />
              <div>
                <div className="font-semibold text-amber-950">
                  {tr(
                    `រំលងការកត់ត្រាស្វ័យប្រវត្តិ ${skippedAuto.length} មុខ ដោយសារឱសថអស់ស្តុក / មិនគ្រប់គ្រាន់`,
                    `Auto-assign skipped ${skippedAuto.length} item(s) due to insufficient/out-of-stock medicine`,
                  )}
                </div>
                <div className="mt-0.5 text-xs text-amber-800">
                  {skippedAuto
                    .slice(0, 5)
                    .map((s) => `${s.patient_name}: ${s.medicine_name}`)
                    .join(' · ')}
                  {skippedAuto.length > 5 ? ` (+${skippedAuto.length - 5})` : ''}
                </div>
              </div>
            </div>
            <Link to="/medicines?status=OUT" className="btn-secondary shrink-0">
              {tr('ពិនិត្យស្តុកឱសថ', 'Check medicine stock')}
            </Link>
          </div>
        )}

        {/* Auto-assigned review prompt */}
        {autoStatus.pending_review_count > 0 && (
          <div className="card overflow-hidden border-l-4 border-l-[#1D2971]">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-[#1D2971]">
                  <ClipboardCheck className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                    <span>
                      {tr(
                        'មានការកត់ត្រាស្វ័យប្រវត្តិពីថ្ងៃម្សិលមិញ',
                        'Auto-assigned from yesterday',
                      )}
                    </span>
                    <span className="inline-flex items-center rounded-md border border-brand-200/80 bg-brand-50 px-1.5 py-0.5 text-xs font-semibold text-[#1D2971] tabular-nums">
                      {tr(`${autoStatus.pending_review_count} កំណត់ត្រា`, `${autoStatus.pending_review_count} record(s)`)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {tr(
                      'តើអ្នកជំងឺមានការផ្លាស់ប្តូរឱសថឬទេ? ចុចលើឈ្មោះអ្នកជំងឺដើម្បីពិនិត្យ ឬចុច ✓ ដើម្បីបញ្ជាក់។',
                      'Did any patient change medicine? Click a patient name to review, or ✓ to confirm unchanged.',
                    )}
                  </div>
                </div>
              </div>
              {can('usage', 'update') && (
                <button type="button" className="btn-primary shrink-0" disabled={confirmingAuto} onClick={handleConfirmAllAuto}>
                  <CheckCircle2 className="h-4 w-4" /> {tr('បញ្ជាក់ថាត្រឹមត្រូវទាំងអស់', 'Confirm all unchanged')}
                </button>
              )}
            </div>
            {autoStatus.unconfirmed?.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
                <span className="text-xs font-medium text-slate-500">{tr('រង់ចាំពិនិត្យ៖', 'Pending review:')}</span>
                {autoStatus.unconfirmed.map((u) => (
                  <div key={u.dispensing_id} className="inline-flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white text-xs shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setSearch(u.patient_name)}
                      className="px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-50 hover:text-[#1D2971]"
                      title={tr('ស្វែងរកអ្នកជំងឺនេះ', 'Filter to this patient')}
                    >
                      {u.patient_name}
                    </button>
                    {can('usage', 'update') && (
                      <button
                        type="button"
                        disabled={confirmingAuto}
                        onClick={() => handleConfirmOneAuto(u.dispensing_id)}
                        className="border-l border-slate-200 px-2 py-1 text-emerald-600 transition hover:bg-emerald-50"
                        title={tr('បញ្ជាក់', 'Confirm')}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="card">
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[200px]">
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
              <TableLayoutToggle />
            </div>
          </div>

          {loading ? (
            <Loading />
          ) : !filteredItems.length ? (
            <Empty />
          ) : (
            <div className="overflow-x-auto">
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
                        const categoriesText = [...new Set(g.items.map((x) => tr(...categoryLabelPair(x.medicine?.category))).filter(Boolean))].join(', ');
                        const previewItems = g.items
                          .slice(0, 2)
                          .map((x) => `${medLabel(x.medicine)} (${x.quantity})`)
                          .join(', ');
                        return (
                          <Fragment key={g.key}>
                            <tr
                              onClick={() => (isMulti ? toggleExpand(g.key) : setEditingItem(single))}
                              className={`cursor-pointer ${g.hasUnconfirmedAuto ? 'bg-violet-50/35' : ''}`}
                            >
                              <td className="text-xs text-slate-500 tabular-nums">{rowNo}</td>
                              <td className="whitespace-nowrap">
                                {g.patient ? (
                                  <Link
                                    className="text-sm font-medium text-slate-900 hover:text-[#1D2971] hover:underline"
                                    to={`/patients/${g.patient._id}`}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {g.patient.name}
                                  </Link>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="whitespace-nowrap text-xs">
                                {paymentBadges.length ? (
                                  <span className="inline-flex flex-wrap items-center gap-1">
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
                              <td className="whitespace-nowrap text-xs text-slate-600">{g.doctors.join(', ') || '—'}</td>
                              <td className="text-sm font-medium text-slate-900">
                                {isMulti ? (
                                  <div>
                                    <span className="font-semibold text-[#1D2971] tabular-nums">
                                      {g.items.length} {tr('មុខ', 'items')}
                                    </span>{' '}
                                    <span className="text-xs font-normal text-slate-500">
                                      ({previewItems}
                                      {g.items.length > 2 ? ` +${g.items.length - 2}` : ''})
                                    </span>
                                  </div>
                                ) : (
                                  <span className="whitespace-nowrap">
                                    {medLabel(single.medicine)}{' '}
                                    {single.medicine?.form && <span className="text-xs font-normal text-slate-500">{single.medicine.form}</span>}
                                  </span>
                                )}
                              </td>
                              <td className="whitespace-nowrap text-xs text-slate-600">{categoriesText || '—'}</td>
                              <td className="text-right text-sm font-semibold text-[#1D2971] tabular-nums">{totalQty}</td>
                              <td className="whitespace-nowrap text-xs text-slate-700 tabular-nums">{fmtDateTime(g.date)}</td>
                              <td className="whitespace-nowrap text-xs text-slate-600">
                                {g.shifts.length ? g.shifts.map(shiftText).join(', ') : '—'}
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
                                    <td className="whitespace-nowrap text-xs text-slate-600">{u.doctor || '—'}</td>
                                    <td className="whitespace-nowrap text-sm font-medium text-slate-900">
                                      {medLabel(u.medicine)}{' '}
                                      {u.medicine?.form && <span className="text-xs font-normal text-slate-500">{u.medicine.form}</span>}
                                      {u.isAutoAssigned && (
                                        <span
                                          className={`ml-2 inline-flex items-center text-[11px] font-medium ${
                                            u.autoConfirmed ? PILL.green : PILL.violet
                                          }`}
                                        >
                                          {u.autoConfirmed ? tr('ស្វ័យប្រវត្តិ · បានបញ្ជាក់', 'Auto · Confirmed') : tr('ស្វ័យប្រវត្តិ · រង់ចាំពិនិត្យ', 'Auto · Needs review')}
                                        </span>
                                      )}
                                    </td>
                                    <td className="whitespace-nowrap text-xs text-slate-600">{tr(...categoryLabelPair(u.medicine?.category))}</td>
                                    <td className="text-right text-sm font-semibold text-[#1D2971] tabular-nums">{u.quantity}</td>
                                    <td className="whitespace-nowrap text-xs text-slate-500 tabular-nums">
                                      {distinctDays.size > 1 ? fmtDateTime(u.date) : fmtTime(u.date)}
                                    </td>
                                    <td className="whitespace-nowrap text-xs text-slate-600">{u.shift ? shiftText(u.shift) : '—'}</td>
                                    <td className="text-right text-slate-400">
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
                          className={`cursor-pointer ${g.hasUnconfirmedAuto ? 'bg-violet-50/35' : ''}`}
                        >
                          <td className="text-xs text-slate-500 tabular-nums">{rowNo}</td>
                          <td className="whitespace-nowrap">
                            {g.patient ? (
                              <Link
                                className="text-sm font-medium text-slate-900 hover:text-[#1D2971] hover:underline"
                                to={`/patients/${g.patient._id}`}
                                onClick={(e) => e.stopPropagation()}
                              >
                                {g.patient.name}
                              </Link>
                            ) : null}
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
                                  {g.hasUnconfirmedAuto && (
                                    <span className={`inline-flex items-center text-[11px] font-medium ${PILL.violet}`}>
                                      {tr('ស្វ័យប្រវត្តិ · រង់ចាំពិនិត្យ', 'Auto · Needs review')}
                                    </span>
                                  )}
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
                                {(singleSub || single.isAutoAssigned) && (
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                    {singleSub && <span>{singleSub}</span>}
                                    {single.isAutoAssigned && (
                                      <span
                                        className={`inline-flex items-center text-[11px] font-medium ${
                                          single.autoConfirmed ? PILL.green : PILL.violet
                                        }`}
                                      >
                                        {single.autoConfirmed ? tr('ស្វ័យប្រវត្តិ · បានបញ្ជាក់', 'Auto · Confirmed') : tr('ស្វ័យប្រវត្តិ · រង់ចាំពិនិត្យ', 'Auto · Needs review')}
                                      </span>
                                    )}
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
                                  {(itemPm || medSub || u.isAutoAssigned) && (
                                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                      {itemPm && (
                                        <span className={`inline-flex items-center font-medium ${PILL[itemPm.badge] || PILL.slate}`}>
                                          {itemPm.label}
                                        </span>
                                      )}
                                      {itemPm && medSub && <span>·</span>}
                                      {medSub && <span>{medSub}</span>}
                                      {u.isAutoAssigned && (
                                        <span
                                          className={`inline-flex items-center text-[11px] font-medium ${
                                            u.autoConfirmed ? PILL.green : PILL.violet
                                          }`}
                                        >
                                          {u.autoConfirmed ? tr('ស្វ័យប្រវត្តិ · បានបញ្ជាក់', 'Auto · Confirmed') : tr('ស្វ័យប្រវត្តិ · រង់ចាំពិនិត្យ', 'Auto · Needs review')}
                                        </span>
                                      )}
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
          )}
          <Pagination page={data.page || page} limit={data.limit} total={data.total} onChange={setPage} />
        </div>

        <EditUsageItemModal
          item={editingItem}
          canEdit={can('usage', 'update')}
          canDelete={can('usage', 'delete')}
          canAdd={can('usage', 'create')}
          confirmingAuto={confirmingAuto}
          onConfirmAuto={async (dispensingId) => {
            await handleConfirmOneAuto(dispensingId);
            setEditingItem(null);
          }}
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
            refreshAutoStatus();
            load();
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
            load();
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
