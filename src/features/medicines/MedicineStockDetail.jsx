import { Ban, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { categoryColor, categoryLabelPair, notifyActivity, stock } from '@/lib/backend';
import { medLabel } from '@/components/pickers';
import Select from '@/components/ui/Select';
import { Badge, DateInput, DetailSkeleton, Empty, Field, Modal, Tabs } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { OUT_TYPE_LABELS, useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { daysUntil, fmtDate, fmtDateTime, toDayStr, todayStr } from '@/lib/dates';
import { checkForm, serverFieldErrors, useFieldErrors } from '@/lib/validation';
import { batchUpdateSchema, MAX, writeOffSchema } from '@shared/schemas/index.js';

export function ExpiryBadge({ date, warnDays = 90 }) {
  const { tr } = useLang();
  if (!date) return null;
  const d = daysUntil(date);
  if (d < 0) return <Badge color="red">{tr('ផុតកំណត់', 'Expired')}</Badge>;
  if (d <= warnDays) return <Badge color="amber">{tr(`នៅ ${d} ថ្ងៃ`, `${d} days left`)}</Badge>;
  return null;
}

/** Batches + movement history of one medicine, with edit / delete / add stock / write-off. */
export default function MedicineStockDetail({ medicine, stockScope = 'DAILY', onClose, onChanged, onAddStock, onEdit, onDelete }) {
  const { tr } = useLang();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const scope = (stockScope || 'DAILY').toUpperCase();
  const [tab, setTab] = useState('batches');
  const [batches, setBatches] = useState([]);
  const [moves, setMoves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [writeOff, setWriteOff] = useState(null);

  const load = useCallback(async () => {
    if (!medicine) return;
    setLoading(true);
    try {
      const [b, m] = await Promise.all([
        stock.batches({ medicine: medicine._id, stockScope: scope, limit: 500 }),
        stock.movements({ medicine: medicine._id, stockScope: scope, limit: 200 }),
      ]);
      setBatches(b.items);
      setMoves(m);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [medicine, scope, toast]);
  useEffect(() => {
    setTab('batches');
    load();
  }, [load]);

  const changed = () => {
    notifyActivity();
    load();
    onChanged?.();
  };

  const removeBatch = async (b) => {
    const ok = await confirm({
      title: tr('លុបឡូត៍ស្តុក', 'Delete stock batch'),
      message: tr('លុបឡូត៍នេះ?', 'Delete this batch?'),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await stock.removeBatch(b._id);
      toast(tr('បានលុប', 'Deleted'));
      changed();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  if (!medicine) return null;
  const pct = medicine.minStock > 0 ? Math.min(100, Math.round(((medicine.usable ?? medicine.balance) / (medicine.minStock * 2)) * 100)) : medicine.balance > 0 ? 100 : 0;
  const barColor = medicine.status === 'OUT' ? 'bg-rose-500' : medicine.status === 'LOW' ? 'bg-amber-400' : 'bg-emerald-500';
  const statusBadge =
    medicine.status === 'OUT' ? (
      <Badge color="red">{tr('អស់ស្តុក', 'Out of stock')}</Badge>
    ) : medicine.status === 'LOW' ? (
      <Badge color="amber">{tr('ជិតអស់', 'Low stock')}</Badge>
    ) : (
      <Badge color="green">{tr('គ្រប់គ្រាន់', 'OK')}</Badge>
    );

  return (
    <Modal
      open={!!medicine}
      onClose={onClose}
      size="md"
      title={`${medLabel(medicine)} ${medicine.form ? `(${medicine.form})` : ''}`}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {can('medicines', 'delete') && medicine.isActive && onDelete ? (
            <button type="button" className="btn-secondary text-rose-600 hover:bg-rose-50" onClick={() => onDelete(medicine)}>
              <Trash2 className="h-4 w-4" /> {tr('លុប', 'Delete')}
            </button>
          ) : (
            <span />
          )}
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បិទ', 'Close')}
          </button>
        </div>
      }
    >
      <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
              <span className="h-2 w-2 rounded-xs" style={{ backgroundColor: categoryColor(medicine.category) }} />
              {tr(...categoryLabelPair(medicine.category))}
            </span>
            <Badge color={scope === 'WEEKLY' ? 'blue' : 'slate'}>
              {scope === 'WEEKLY' ? tr('ស្តុកប្រចាំសប្តាហ៍', 'Weekly stock') : tr('ស្តុកប្រចាំថ្ងៃ', 'Daily stock')}
            </Badge>
            {statusBadge}
            {!medicine.isActive && <Badge>{tr('បានបិទ', 'Inactive')}</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {can('medicines', 'update') && onEdit && (
              <button type="button" className="btn-secondary px-2.5 py-1 text-xs" onClick={() => onEdit(medicine)}>
                <Pencil className="h-3.5 w-3.5" /> {tr('កែប្រែ', 'Edit')}
              </button>
            )}
            {can('stock', 'create') && medicine.isActive && onAddStock && (
              <button type="button" className="btn-primary px-2.5 py-1 text-xs" onClick={() => onAddStock(medicine)}>
                <Plus className="h-3.5 w-3.5" /> {tr('បញ្ចូលស្តុក', 'Add stock')}
              </button>
            )}
          </div>
        </div>
        {medicine.note && <div className="mb-3 text-xs text-slate-500">{medicine.note}</div>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200/70">
            <div className="text-xs text-slate-500">{tr('ចំនួនសល់', 'Balance')}</div>
            <div className="text-lg font-semibold text-slate-900 tabular-nums">{medicine.balance}</div>
          </div>
          <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200/70">
            <div className="text-xs text-slate-500">{tr('អាចប្រើបាន', 'Usable')}</div>
            <div className="text-lg font-semibold text-emerald-700 tabular-nums">{medicine.usable}</div>
          </div>
          <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200/70">
            <div className="text-xs text-slate-500">{tr('ផុតកំណត់', 'Expired qty')}</div>
            <div className={`text-lg font-semibold tabular-nums ${medicine.expiredQty > 0 ? 'text-rose-600' : 'text-slate-700'}`}>{medicine.expiredQty}</div>
          </div>
          <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200/70">
            <div className="text-xs text-slate-500">{tr('កម្រិតអប្បបរមា', 'Minimum')}</div>
            <div className="text-lg font-semibold text-slate-700 tabular-nums">{medicine.minStock}</div>
          </div>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-xs bg-slate-200/80">
          <div className={`h-full rounded-xs transition-all ${barColor}`} style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="flex items-center justify-between">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'batches', label: tr('ឡូត៍ស្តុក', 'Batches'), count: batches.length },
            { value: 'moves', label: tr('ចលនាស្តុក', 'Movements'), count: moves.length },
          ]}
        />
      </div>

      {loading ? (
        <DetailSkeleton rows={4} />
      ) : tab === 'batches' ? (
        batches.length ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="table">
              <thead>
                <tr>
                  <th>{tr('ថ្ងៃបញ្ចូល / លេខឡូត៍', 'Input / Batch')}</th>
                  <th>{tr('ថ្ងៃផុតកំណត់', 'Expiry')}</th>
                  <th className="text-right">{tr('នៅសល់ / បញ្ចូល', 'Remaining / Received')}</th>
                  <th>{tr('ប្រភព / ដោយ', 'Source / By')}</th>
                  <th className="w-24"></th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => {
                  const bpct = b.quantity > 0 ? Math.round((b.remaining / b.quantity) * 100) : 0;
                  return (
                    <tr key={b._id} className={b.remaining === 0 ? 'text-slate-400' : ''}>
                      <td>
                        <div className="font-medium tabular-nums">{fmtDate(b.receivedDate)}</div>
                        <div className="text-xs text-slate-500">{b.batchNo || ''}</div>
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="tabular-nums">{fmtDate(b.expiryDate)}</span>
                          {b.remaining > 0 && <ExpiryBadge date={b.expiryDate} />}
                        </div>
                      </td>
                      <td className="text-right tabular-nums">
                        <div>
                          <span className="font-semibold text-slate-900">{b.remaining}</span>
                          <span className="text-xs text-slate-400"> / {b.quantity}</span>
                        </div>
                        <div className="mt-1 ml-auto h-1.5 w-20 overflow-hidden rounded-xs bg-slate-100">
                          <div className={`h-full rounded-xs ${b.remaining === 0 ? 'bg-slate-300' : 'bg-[#1D2971]'}`} style={{ width: `${bpct}%` }} />
                        </div>
                      </td>
                      <td className="text-xs">
                        <div>{b.source || ''}</div>
                        <div className="text-slate-400">{b.createdBy?.fullName}</div>
                      </td>
                      <td className="text-right whitespace-nowrap">
                        {can('stock', 'update') && b.remaining > 0 && (
                          <button className="btn-icon hover:text-amber-600" title={tr('កាត់ចេញ (ផុតកំណត់/ខូច)', 'Write off')} onClick={() => setWriteOff(b)}>
                            <Ban className="h-4 w-4" />
                          </button>
                        )}
                        {can('stock', 'update') && (
                          <button className="btn-icon" title={tr('កែប្រែ', 'Edit')} onClick={() => setEditing(b)}>
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        {can('stock', 'delete') && b.remaining === b.quantity && (
                          <button className="btn-icon hover:text-rose-600" title={tr('លុប', 'Delete')} onClick={() => removeBatch(b)}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty />
        )
      ) : moves.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="table">
            <thead>
              <tr>
                <th>{tr('កាលបរិច្ឆេទ', 'Date & time')}</th>
                <th>{tr('ប្រភេទ', 'Type')}</th>
                <th className="text-right">{tr('ចំនួន', 'Qty')}</th>
                <th>{tr('ព័ត៌មាន', 'Detail')}</th>
                <th>{tr('ដោយ', 'By')}</th>
              </tr>
            </thead>
            <tbody>
              {moves.map((m) => {
                const isIn = m.kind === 'IN';
                const absQty = Math.abs(m.quantity);
                return (
                  <tr key={m._id}>
                    <td className="text-xs whitespace-nowrap tabular-nums">{fmtDateTime(m.date)}</td>
                    <td>
                      <Badge color={isIn ? 'green' : m.kind === 'USAGE' ? 'blue' : 'amber'}>{tr(...(OUT_TYPE_LABELS[m.kind] || [m.kind, m.kind]))}</Badge>
                    </td>
                    <td className={`text-right font-semibold tabular-nums ${isIn ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {isIn ? `+${absQty}` : `-${absQty}`}
                    </td>
                    <td>{m.detail}</td>
                    <td className="text-xs text-slate-500">{m.by}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty />
      )}

      <BatchEdit batch={editing} onClose={() => setEditing(null)} onSaved={changed} />
      <WriteOff batch={writeOff} onClose={() => setWriteOff(null)} onSaved={changed} />
    </Modal>
  );
}

function BatchEdit({ batch, onClose, onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const [form, setForm] = useState({});
  const { errors, setErrors } = useFieldErrors();
  useEffect(() => {
    setErrors({});
    if (batch) setForm({ quantity: batch.quantity, receivedDate: toDayStr(batch.receivedDate), expiryDate: toDayStr(batch.expiryDate), batchNo: batch.batchNo, source: batch.source, note: batch.note });
  }, [batch, setErrors]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    const body = { ...form, quantity: Number(form.quantity) };
    const check = checkForm(batchUpdateSchema, body);
    setErrors(check.errors);
    if (!check.ok) return toast.error(check.message);
    try {
      await stock.updateBatch(batch._id, body);
      toast(tr('បានរក្សាទុក', 'Saved'));
      onSaved();
      onClose();
    } catch (err) {
      setErrors(serverFieldErrors(err));
      toast.error(errMsg(err));
    }
  };
  return (
    <Modal
      open={!!batch}
      onClose={onClose}
      size="sm"
      title={tr('កែប្រែឡូត៍', 'Edit batch')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បោះបង់', 'Cancel')}
          </button>
          <button className="btn-primary" form="batch-form">
            {tr('រក្សាទុក', 'Save')}
          </button>
        </>
      }
    >
      <form id="batch-form" onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={tr('ចំនួនបញ្ចូល', 'Quantity')} className="sm:col-span-2" error={errors.quantity} hint={batch && `${tr('បានប្រើ', 'Already used')}: ${batch.quantity - batch.remaining}`}>
          <input type="number" min="1" className="input" value={form.quantity ?? ''} onChange={set('quantity')} placeholder="0" required />
        </Field>
        <Field label={tr('ថ្ងៃបញ្ចូល', 'Input date')} error={errors.receivedDate}>
          <DateInput className="w-full" value={form.receivedDate || ''} onChange={(v) => setForm((f) => ({ ...f, receivedDate: v }))} />
        </Field>
        <Field label={tr('ថ្ងៃផុតកំណត់', 'Expiry')} error={errors.expiryDate}>
          <DateInput
            className="w-full"
            value={form.expiryDate || ''}
            onChange={(v) => setForm((f) => ({ ...f, expiryDate: v }))}
            onClear={() => setForm((f) => ({ ...f, expiryDate: '' }))}
          />
        </Field>
        <Field label={tr('លេខឡូត៍', 'Batch no.')} error={errors.batchNo}>
          <input className="input" value={form.batchNo || ''} onChange={set('batchNo')} placeholder={tr('លេខឡូត៍', 'Batch no.')} maxLength={MAX.code} />
        </Field>
        <Field label={tr('ប្រភព', 'Source')} error={errors.source}>
          <input className="input" value={form.source || ''} onChange={set('source')} placeholder={tr('ឱសថស្ថានមន្ទីរពេទ្យ', 'Hospital pharmacy')} maxLength={MAX.label} />
        </Field>
      </form>
    </Modal>
  );
}

function WriteOff({ batch, onClose, onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const [form, setForm] = useState({});
  const { errors, setErrors } = useFieldErrors();
  useEffect(() => {
    setErrors({});
    if (batch) setForm({ quantity: batch.remaining, type: daysUntil(batch.expiryDate) < 0 ? 'EXPIRED' : 'DAMAGED', date: todayStr(), note: '' });
  }, [batch, setErrors]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    const body = { ...form, batch: batch._id, quantity: Number(form.quantity) };
    const check = checkForm(writeOffSchema, body);
    setErrors(check.errors);
    if (!check.ok) return toast.error(check.message);
    try {
      await stock.writeOff(body);
      toast(tr('បានកាត់ចេញពីស្តុក', 'Written off'));
      onSaved();
      onClose();
    } catch (err) {
      setErrors(serverFieldErrors(err));
      toast.error(errMsg(err));
    }
  };
  return (
    <Modal
      open={!!batch}
      onClose={onClose}
      size="sm"
      title={tr('កាត់ចេញពីស្តុក', 'Write off stock')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បោះបង់', 'Cancel')}
          </button>
          <button className="btn-danger" form="wo-form">
            {tr('កាត់ចេញ', 'Write off')}
          </button>
        </>
      }
    >
      <form id="wo-form" onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={tr('មូលហេតុ', 'Reason')} className="sm:col-span-2">
          <Select
            value={form.type || ''}
            onChange={(v) => setForm((f) => ({ ...f, type: v }))}
            options={['EXPIRED', 'DAMAGED', 'ADJUSTMENT'].map((t) => ({ value: t, label: tr(...OUT_TYPE_LABELS[t]) }))}
          />
        </Field>
        <Field label={tr('ចំនួន', 'Quantity')} error={errors.quantity} hint={batch && `${tr('អតិបរមា', 'Max')}: ${batch.remaining}`}>
          <input type="number" min="1" max={batch?.remaining} className="input" value={form.quantity ?? ''} onChange={set('quantity')} placeholder="0" required />
        </Field>
        <Field label={tr('កាលបរិច្ឆេទ', 'Date')} error={errors.date}>
          <DateInput className="w-full" value={form.date || ''} onChange={(v) => setForm((f) => ({ ...f, date: v }))} />
        </Field>
        <Field label={tr('កំណត់សម្គាល់', 'Note')} className="sm:col-span-2" error={errors.note}>
          <input className="input" value={form.note || ''} onChange={set('note')} placeholder={tr('មូលហេតុ ឬកំណត់សម្គាល់...', 'Reason or note...')} maxLength={MAX.text} />
        </Field>
      </form>
    </Modal>
  );
}
