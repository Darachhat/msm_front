import { CheckCircle2, FileSpreadsheet, Pencil, Plus, Printer, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { categoryColor, categoryLabelPair, medicineCategories, notifyActivity, reportTypeConfig, shiftLabelPair, shifts, usage as usageApi } from '@/lib/backend';
import { medLabel, PeriodPicker } from '@/components/pickers';
import { Badge, Empty, Field, Loading, Modal, PageHeader, Pagination } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import Select from '@/components/ui/Select';
import { useConfirm } from '@/app/ConfirmContext';
import { PAYMENT_LABELS, useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { fmtDate, fmtDateTime, periodRange, todayStr } from '@/lib/dates';
import { exportTableToExcel } from '@/lib/exportExcel';
import { ReportHeader, Signatures } from '@/features/reports/ReportParts';
import UsageForm from './UsageForm';

export const CAT_BADGE = { INJECTION: 'blue', TABLET: 'amber', NARCOTIC: 'violet' };

export default function Usage() {
  const { tr } = useLang();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [pp, setPp] = useState({ period: 'daily', date: todayStr() });
  const [category, setCategory] = useState('');
  const [shift, setShift] = useState('');
  const [payment, setPayment] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, limit: 50 });
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [autoStatus, setAutoStatus] = useState({ pending_review_count: 0, unconfirmed: [] });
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

  const shiftText = (code) => {
    if (!code) return '—';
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
    setCategory('');
    setShift('');
    setPayment('');
    setPage(1);
  };

  const hasFilters = !!(category || shift || payment);
  const usageReportCfg = reportTypeConfig('USAGE_LIST');
  const allowPrint = usageReportCfg?.allow_print !== false;
  const allowExcel = usageReportCfg?.allow_excel !== false;
  const shownQty = useMemo(() => data.items.reduce((sum, u) => sum + Number(u.quantity || 0), 0), [data.items]);
  const printRows = exportRows ?? data.items;
  const printTotalQty = useMemo(() => printRows.reduce((sum, u) => sum + Number(u.quantity || 0), 0), [printRows]);

  const periodLabel = range.from === range.to ? fmtDate(range.from) : `${fmtDate(range.from)} — ${fmtDate(range.to)}`;
  const filterSubtitle = [
    `${tr('កាលបរិច្ឆេទ', 'Date')}: ${periodLabel}`,
    category && `${tr('ប្រភេទ', 'Category')}: ${tr(...categoryLabelPair(category))}`,
    shift && `${tr('វេន', 'Shift')}: ${shiftText(shift)}`,
    payment && PAYMENT_LABELS[payment] && `${tr('ការបង់ប្រាក់', 'Payment')}: ${tr(...PAYMENT_LABELS[payment].label)}`,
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
                <button className="btn-primary" onClick={() => setFormOpen(true)}>
                  <Plus className="h-4 w-4" /> {tr('កត់ត្រាការប្រើប្រាស់', 'Record usage')}
                </button>
              )}
            </div>
          }
        />

        {/* Auto-assigned review prompt */}
        {autoStatus.pending_review_count > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50/70 px-4 py-3 text-sm">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4.5 w-4.5 shrink-0 text-violet-600" />
              <div>
                <div className="font-semibold text-violet-950">
                  {tr(
                    `មានការកត់ត្រាស្វ័យប្រវត្តិពីថ្ងៃម្សិលមិញ (${autoStatus.pending_review_count} កំណត់ត្រា) — តើអ្នកជំងឺមានការផ្លាស់ប្តូរឱសថឬទេ?`,
                    `Auto-assigned from yesterday (${autoStatus.pending_review_count} record(s)) — Did any patient change medicine usage?`,
                  )}
                </div>
                <div className="text-xs text-violet-700">
                  {tr(
                    'អ្នកអាចចុចកែប្រែ ឬលុបនៅលើជួរនីមួយៗ ប្រសិនបើមានការផ្លាស់ប្តូរ ឬចុចបញ្ជាក់ប្រសិនបើដូចម្សិលមិញ។',
                    'You can edit or delete individual rows if usage changed, or confirm all if unchanged.',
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
        )}

        <div className="card">
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
            <div className="flex flex-wrap items-center gap-2.5">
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
                  ...Object.entries(PAYMENT_LABELS).map(([p, l]) => ({ value: p, label: tr(...l.label) })),
                ]}
              />
              {hasFilters && (
                <button type="button" className="btn-secondary" onClick={resetFilters}>
                  <RotateCcw className="h-3.5 w-3.5" /> {tr('សម្អាត', 'Reset')}
                </button>
              )}
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span>
                {tr('កំណត់ត្រា', 'Records')}: <strong className="text-slate-800 tabular-nums">{data.total}</strong>
              </span>
              <span>
                {tr('ចំនួនសរុប', 'Total qty')}: <strong className="text-slate-800 tabular-nums">{shownQty}</strong>
              </span>
            </div>
          </div>

          {loading ? (
            <Loading />
          ) : !data.items.length ? (
            <Empty />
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
                    <th className="w-20"></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((u) => (
                    <tr key={u._id} className={u.isAutoAssigned && !u.autoConfirmed ? 'bg-violet-50/35' : ''}>
                      <td className="whitespace-nowrap tabular-nums text-xs text-slate-600">{fmtDateTime(u.date)}</td>
                      <td>
                        {u.patient ? (
                          <Link className="font-medium text-brand-700 hover:underline" to={`/patients/${u.patient._id}`}>
                            {u.patient.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <div className="font-medium">
                          {medLabel(u.medicine)} <span className="text-xs font-normal text-slate-500">{u.medicine?.form}</span>
                        </div>
                        <Badge color={CAT_BADGE[u.medicine?.category] || 'slate'}>{tr(...categoryLabelPair(u.medicine?.category))}</Badge>
                      </td>
                      <td className="text-right font-semibold tabular-nums">{u.quantity}</td>
                      <td>{u.shift ? <Badge color="slate">{shiftText(u.shift)}</Badge> : '—'}</td>
                      <td>{PAYMENT_LABELS[u.payment] && <Badge color={PAYMENT_LABELS[u.payment].badge}>{tr(...PAYMENT_LABELS[u.payment].short)}</Badge>}</td>
                      <td>{u.doctor || '—'}</td>
                      <td className="max-w-44 text-xs">
                        {u.isAutoAssigned && (
                          <div className="mb-0.5">
                            <Badge color={u.autoConfirmed ? 'green' : 'violet'}>
                              {u.autoConfirmed ? tr('ស្វ័យប្រវត្តិ · បានបញ្ជាក់', 'Auto · Confirmed') : tr('ស្វ័យប្រវត្តិ · រង់ចាំពិនិត្យ', 'Auto · Needs review')}
                            </Badge>
                          </div>
                        )}
                        {u.note && <div className="truncate text-slate-500" title={u.note}>{u.note}</div>}
                      </td>
                      <td className="text-xs text-slate-500">
                        {u.createdBy?.fullName}
                        <div>{fmtDateTime(u.createdAt)}</div>
                      </td>
                      <td className="text-right whitespace-nowrap">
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
          onClose={() => setFormOpen(false)}
          defaultDate={pp.period === 'daily' ? pp.date : undefined}
          onSaved={() => {
            notifyActivity();
            load();
          }}
        />
        <EditUsageItemModal
          item={editingItem}
          onClose={() => setEditingItem(null)}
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
                  <td>{u.patient?.name || '—'}</td>
                  <td>
                    {medLabel(u.medicine)} {u.medicine?.form ? `(${u.medicine.form})` : ''}
                  </td>
                  <td>{tr(...categoryLabelPair(u.medicine?.category))}</td>
                  <td className="num font-semibold">{u.quantity}</td>
                  <td>{shiftText(u.shift)}</td>
                  <td>{PAYMENT_LABELS[u.payment] ? tr(...PAYMENT_LABELS[u.payment].short) : u.payment || '—'}</td>
                  <td>{u.doctor || '—'}</td>
                  <td>{u.createdBy?.fullName || '—'}</td>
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

function EditUsageItemModal({ item, onClose, onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (item) {
      setQuantity(item.quantity || 1);
      setNote(item.note || '');
    }
  }, [item]);

  const submit = async (e) => {
    e.preventDefault();
    const qty = Number(quantity);
    if (!qty || qty <= 0) return toast.error(tr('ចំនួនត្រូវតែធំជាង 0', 'Quantity must be greater than 0'));
    setSaving(true);
    try {
      await usageApi.updateItem(item._id, { quantity: qty, note });
      toast(tr('បានកែប្រែ', 'Updated'));
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={!!item}
      onClose={onClose}
      title={tr('កែប្រែការប្រើប្រាស់ឱសថ', 'Edit medicine usage')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បោះបង់', 'Cancel')}
          </button>
          <button type="submit" form="edit-usage-item-form" className="btn-primary" disabled={saving}>
            {tr('រក្សាទុក', 'Save')}
          </button>
        </>
      }
    >
      {item && (
        <form id="edit-usage-item-form" onSubmit={submit} className="space-y-4">
          <div className="rounded-lg bg-slate-50 p-3 text-sm">
            <div className="font-semibold text-slate-800">{item.patient?.name}</div>
            <div className="text-xs text-slate-500">
              {medLabel(item.medicine)} {item.medicine?.form ? `(${item.medicine.form})` : ''}
            </div>
          </div>
          <Field label={tr('ចំនួន *', 'Quantity *')}>
            <input
              type="number"
              min="0.01"
              step="any"
              className="input tabular-nums"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
          </Field>
          <Field label={tr('កំណត់សម្គាល់', 'Note')}>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('កំណត់សម្គាល់បន្ថែម...', 'Optional note...')} />
          </Field>
        </form>
      )}
    </Modal>
  );
}
