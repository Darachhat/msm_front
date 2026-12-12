import { AlertTriangle, CheckCircle2, ClipboardCheck, FileSpreadsheet, Layers, List, Pencil, Plus, Printer, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { categoryColor, categoryLabelPair, medicineCategories, notifyActivity, paymentMethod, paymentMethods, reportTypeConfig, shiftLabelPair, shifts, usage as usageApi } from '@/lib/backend';
import { medLabel, PeriodPicker } from '@/components/pickers';
import { Badge, Empty, Loading, PageHeader, Pagination } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import Select from '@/components/ui/Select';
import { useConfirm } from '@/app/ConfirmContext';
import { PAYMENT_LABELS, useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { fmtDate, fmtDateTime, periodRange, todayStr } from '@/lib/dates';
import { exportTableToExcel } from '@/lib/exportExcel';
import { ReportHeader, Signatures } from '@/features/reports/ReportParts';
import EditUsageItemModal from './EditUsageItemModal';
import UsageForm from './UsageForm';

export const CAT_BADGE = { INJECTION: 'blue', TABLET: 'amber', NARCOTIC: 'violet' };

export default function Usage() {
  const { tr } = useLang();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [pp, setPp] = useState({ period: 'daily', date: todayStr() });
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [shift, setShift] = useState('');
  const [payment, setPayment] = useState('');
  const [viewMode, setViewMode] = useState('grouped'); // 'grouped' | 'table'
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
  const printTableRef = useRef(null);
  const autoCheckedDateRef = useRef('');

  const range = useMemo(() => periodRange(pp.period, pp.date), [pp]);

  const load = useCallback(() => {
    setLoading(true);
    usageApi
      .list({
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

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.items;
    return data.items.filter(
      (u) =>
        (u.patient?.name || '').toLowerCase().includes(q) ||
        (u.medicine?.name || '').toLowerCase().includes(q) ||
        (u.doctor || '').toLowerCase().includes(q),
    );
  }, [data.items, search]);

  const groupedVisits = useMemo(() => {
    const map = new Map();
    for (const u of filteredItems) {
      const key = u.dispensingId || u._id;
      if (!map.has(key)) {
        map.set(key, {
          key,
          dispensingId: u.dispensingId,
          patient: u.patient,
          date: u.date,
          shift: u.shift,
          payment: u.payment,
          doctor: u.doctor,
          isAutoAssigned: u.isAutoAssigned,
          autoConfirmed: u.autoConfirmed,
          createdBy: u.createdBy,
          items: [],
        });
      }
      map.get(key).items.push(u);
    }
    return [...map.values()];
  }, [filteredItems]);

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
          title={tr('ការប្រើប្រាស់', 'Usage')}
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

            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span>
                {tr('កំណត់ត្រា', 'Records')}: <strong className="text-slate-800 tabular-nums">{filteredItems.length}</strong>
              </span>
              <span>
                {tr('ចំនួនសរុប', 'Total qty')}: <strong className="text-slate-800 tabular-nums">{shownQty}</strong>
              </span>
              <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('grouped')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
                    viewMode === 'grouped' ? 'bg-white text-[#1D2971] shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" /> {tr('តាមអ្នកជំងឺ', 'Grouped')}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
                    viewMode === 'table' ? 'bg-white text-[#1D2971] shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <List className="h-3.5 w-3.5" /> {tr('តារាង', 'Table')}
                </button>
              </div>
            </div>
          </div>

          {loading ? (
            <Loading />
          ) : !filteredItems.length ? (
            <Empty />
          ) : viewMode === 'grouped' ? (
            <div className="divide-y divide-slate-200">
              {groupedVisits.map((v) => (
                <div key={v.key} className={`p-4 ${v.isAutoAssigned && !v.autoConfirmed ? 'bg-violet-50/30' : ''}`}>
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {v.patient?._id ? (
                        <Link className="font-semibold text-brand-700 hover:underline" to={`/patients/${v.patient._id}`}>
                          {v.patient.name}
                        </Link>
                      ) : (
                        <span className="font-semibold text-slate-800">{v.patient?.name || ''}</span>
                      )}
                      <span className="text-xs text-slate-500 tabular-nums">{fmtDateTime(v.date)}</span>
                      {v.shift && <Badge color="slate">{shiftText(v.shift)}</Badge>}
                      {paymentBadgeInfo(v.payment) && <Badge color={paymentBadgeInfo(v.payment).badge}>{paymentBadgeInfo(v.payment).label}</Badge>}
                      {v.doctor && <span className="text-xs text-slate-500">· {v.doctor}</span>}
                      {v.isAutoAssigned && (
                        <Badge color={v.autoConfirmed ? 'green' : 'violet'}>
                          {v.autoConfirmed ? tr('ស្វ័យប្រវត្តិ · បានបញ្ជាក់', 'Auto · Confirmed') : tr('ស្វ័យប្រវត្តិ · រង់ចាំពិនិត្យ', 'Auto · Needs review')}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {v.isAutoAssigned && !v.autoConfirmed && can('usage', 'update') && (
                        <button
                          type="button"
                          disabled={confirmingAuto}
                          onClick={() => handleConfirmOneAuto(v.dispensingId)}
                          className="btn-secondary text-xs text-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> {tr('បញ្ជាក់', 'Confirm')}
                        </button>
                      )}
                      {can('usage', 'create') && v.patient?._id && (
                        <button
                          type="button"
                          onClick={() => {
                            setFormPatient(v.patient);
                            setFormOpen(true);
                          }}
                          className="btn-secondary text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" /> {tr('បន្ថែមឱសថ', 'Add medicine')}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200/80 bg-white">
                    {v.items.map((u) => (
                      <div key={u._id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                        <div className="flex min-w-0 items-center gap-2">
                          <Badge color={CAT_BADGE[u.medicine?.category] || 'slate'}>{tr(...categoryLabelPair(u.medicine?.category))}</Badge>
                          <span className="font-medium text-slate-800">{medLabel(u.medicine)}</span>
                          {u.medicine?.form && <span className="text-xs text-slate-500">{u.medicine.form}</span>}
                          {u.note && <span className="truncate text-xs text-slate-400">· {u.note}</span>}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 tabular-nums">× {u.quantity}</span>
                          {can('usage', 'update') && (
                            <button className="btn-icon h-7 w-7" onClick={() => setEditingItem(u)} title={tr('កែប្រែ', 'Edit')}>
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('usage', 'delete') && (
                            <button className="btn-icon h-7 w-7 hover:text-rose-600" onClick={() => remove(u)} title={tr('លុប', 'Delete')}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>{tr('កាលបរិច្ឆេទ', 'Date')}</th>
                    <th>{tr('អ្នកជំងឺ', 'Patient')}</th>
                    <th>{tr('ឱសថ', 'Medicine')}</th>
                    <th className="text-right">{tr('ចំនួន', 'Qty')}</th>
                    <th>{tr('វេន', 'Shift')}</th>
                    <th>{tr('ការបង់ប្រាក់', 'Payment')}</th>
                    <th>{tr('គ្រូពេទ្យ', 'Doctor')}</th>
                    <th>{tr('កំណត់សម្គាល់', 'Note')}</th>
                    <th>{tr('អ្នកកត់ត្រា', 'Recorded by')}</th>
                    <th className="w-28"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((u) => (
                    <tr key={u._id} className={u.isAutoAssigned && !u.autoConfirmed ? 'bg-violet-50/35' : ''}>
                      <td className="whitespace-nowrap tabular-nums text-xs text-slate-600">{fmtDateTime(u.date)}</td>
                      <td>
                        {u.patient ? (
                          <Link className="font-medium text-brand-700 hover:underline" to={`/patients/${u.patient._id}`}>
                            {u.patient.name}
                          </Link>
                        ) : null}
                      </td>
                      <td>
                        <div className="font-medium">
                          {medLabel(u.medicine)} <span className="text-xs font-normal text-slate-500">{u.medicine?.form}</span>
                        </div>
                        <Badge color={CAT_BADGE[u.medicine?.category] || 'slate'}>{tr(...categoryLabelPair(u.medicine?.category))}</Badge>
                      </td>
                      <td className="text-right font-semibold tabular-nums">{u.quantity}</td>
                      <td>{u.shift ? <Badge color="slate">{shiftText(u.shift)}</Badge> : ''}</td>
                      <td>{paymentBadgeInfo(u.payment) && <Badge color={paymentBadgeInfo(u.payment).badge}>{paymentBadgeInfo(u.payment).label}</Badge>}</td>
                      <td>{u.doctor || ''}</td>
                      <td className="max-w-44 text-xs">
                        {u.isAutoAssigned && (
                          <div className="mb-0.5">
                            <Badge color={u.autoConfirmed ? 'green' : 'violet'}>
                              {u.autoConfirmed ? tr('ស្វ័យប្រវត្តិ · បានបញ្ជាក់', 'Auto · Confirmed') : tr('ស្វ័យប្រវត្តិ · រង់ចាំពិនិត្យ', 'Auto · Needs review')}
                            </Badge>
                          </div>
                        )}
                        {u.note && (
                          <div className="truncate text-slate-500" title={u.note}>
                            {u.note}
                          </div>
                        )}
                      </td>
                      <td className="text-xs text-slate-500" title={u.createdAt ? fmtDateTime(u.createdAt) : undefined}>
                        {u.createdBy?.fullName || ''}
                      </td>
                      <td className="text-right whitespace-nowrap">
                        {u.isAutoAssigned && !u.autoConfirmed && can('usage', 'update') && u.dispensingId && (
                          <button
                            type="button"
                            className="btn-icon text-emerald-700 hover:bg-emerald-50"
                            disabled={confirmingAuto}
                            onClick={() => handleConfirmOneAuto(u.dispensingId)}
                            title={tr('បញ្ជាក់', 'Confirm')}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                        )}
                        {can('usage', 'update') && (
                          <button className="btn-icon" onClick={() => setEditingItem(u)} title={tr('កែប្រែ', 'Edit')}>
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        {can('usage', 'delete') && (
                          <button className="btn-icon hover:text-rose-600" onClick={() => remove(u)} title={tr('លុប', 'Delete')}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={data.page || page} limit={data.limit} total={data.total} onChange={setPage} />
        </div>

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
        <EditUsageItemModal
          item={editingItem}
          canDelete={can('usage', 'delete')}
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
