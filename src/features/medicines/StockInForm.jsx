import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { errMsg } from '@/lib/api';
import { categoryColor, categoryLabelPair, medicineCategories, notifyActivity, stock } from '@/lib/backend';
import { MedicineSelect, medLabel, useMedicines } from '@/components/pickers';
import { DateInput, Field, Modal } from '@/components/ui';
import Select from '@/components/ui/Select';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { todayStr } from '@/lib/dates';
import { checkForm, serverFieldErrors, useFieldErrors } from '@/lib/validation';
import { MAX, stockInSchema } from '@shared/schemas/index.js';

const newLine = (medicine = '') => ({ key: Math.random().toString(36).slice(2), medicine, quantity: '', expiryDate: '', batchNo: '' });

/** Insert new stock (ចំណូល) — focused single-medicine mode when `medicine`/`medicineId` is given, or multi-line bulk mode. */
export default function StockInForm({ open, onClose, category, medicine, medicineId, stockScope = 'DAILY', onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const { items: dailyMeds, reload: reloadDaily } = useMedicines({ withStock: true, stockScope: 'DAILY' });
  const { items: weeklyMeds, reload: reloadWeekly } = useMedicines({ withStock: true, stockScope: 'WEEKLY' });
  const [scope, setScope] = useState((stockScope || 'DAILY').toUpperCase());
  const medicines = scope === 'WEEKLY' ? weeklyMeds : dailyMeds;
  const dailyMap = useMemo(() => new Map(dailyMeds.map((m) => [m._id, m])), [dailyMeds]);
  const weeklyMap = useMemo(() => new Map(weeklyMeds.map((m) => [m._id, m])), [weeklyMeds]);
  const availableFromWeekly = (medId) => weeklyMap.get(medId)?.usable ?? weeklyMap.get(medId)?.balance ?? 0;
  const isSingle = !!(medicine || medicineId);
  const lockedMedId = medicine?._id || medicineId || '';
  const lockedMed = useMemo(
    () => (lockedMedId ? medicines.find((m) => m._id === lockedMedId) || medicine : null),
    [lockedMedId, medicines, medicine],
  );
  const [filter, setFilter] = useState(category || '');
  const [receivedDate, setReceivedDate] = useState(todayStr());
  const [source, setSource] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState([newLine()]);
  const [busy, setBusy] = useState(false);
  const { errors, setErrors } = useFieldErrors();

  useEffect(() => {
    if (!open) return;
    reloadDaily();
    reloadWeekly();
    setErrors({});
    setScope((stockScope || 'DAILY').toUpperCase());
    setFilter(category || '');
    setReceivedDate(todayStr());
    setSource('');
    setNote('');
    setLines([newLine(medicine?._id || medicineId || '')]);
  }, [open, category, medicine, medicineId, stockScope, setErrors, reloadDaily, reloadWeekly]);

  const options = useMemo(
    () =>
      medicines
        .filter((m) => m.isActive !== false && (!filter || m.category === filter))
        .map((m) => {
          if (scope !== 'DAILY') return m;
          const avail = availableFromWeekly(m._id);
          return { ...m, usable: avail, balance: avail };
        }),
    [medicines, filter, scope, weeklyMap, dailyMap], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const update = (key, patch) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const submit = async (e) => {
    e.preventDefault();
    const items = lines
      .filter((l) => l.medicine || l.quantity)
      .map((l) => ({ medicine: l.medicine, quantity: Number(l.quantity), expiryDate: l.expiryDate, batchNo: l.batchNo, receivedDate, source, note }));
    if (!items.length) return toast.error(tr('សូមបន្ថែមឱសថយ៉ាងហោចណាស់មួយ', 'Add at least one medicine'));
    const check = checkForm(stockInSchema, { items });
    setErrors(check.errors);
    if (!check.ok) return toast.error(check.message);
    if (scope === 'DAILY') {
      const totals = new Map();
      for (const it of items) {
        totals.set(it.medicine, (totals.get(it.medicine) || 0) + Number(it.quantity || 0));
      }
      for (const [mid, qty] of totals.entries()) {
        const avail = availableFromWeekly(mid);
        if (qty > avail) {
          const medName = dailyMap.get(mid)?.name || weeklyMap.get(mid)?.name || '';
          return toast.error(
            tr(
              `ស្តុកប្រចាំសប្តាហ៍មិនគ្រប់គ្រាន់សម្រាប់ ${medName} (អាចដកបានអតិបរមា ${avail})`,
              `Not enough Weekly stock for ${medName} (max available: ${avail})`,
            ),
          );
        }
      }
    }
    setBusy(true);
    try {
      await stock.receive(items, scope);
      toast(
        scope === 'WEEKLY'
          ? tr(`បានបញ្ចូលស្តុកប្រចាំសប្តាហ៍ ${items.length} មុខ`, `${items.length} item(s) added to weekly stock`)
          : tr(`បានបញ្ចូលស្តុកប្រចាំថ្ងៃ ${items.length} មុខ`, `${items.length} item(s) added to daily stock`),
      );
      notifyActivity();
      onSaved?.();
      onClose();
    } catch (err) {
      setErrors(serverFieldErrors(err));
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={tr('បញ្ចូលស្តុកថ្មី', 'Insert new stock')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បោះបង់', 'Cancel')}
          </button>
          <button className="btn-primary" form="stockin-form" disabled={busy}>
            {tr('រក្សាទុក', 'Save')}
          </button>
        </>
      }
    >
      <form id="stockin-form" onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <span className="label">{tr('ប្រភេទស្តុក', 'Stock pool')}</span>
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-1">
            {[
              { value: 'DAILY', label: tr('ស្តុកប្រចាំថ្ងៃ', 'Daily stock') },
              { value: 'WEEKLY', label: tr('ស្តុកប្រចាំសប្តាហ៍', 'Weekly stock') },
            ].map((opt) => {
              const active = scope === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setScope(opt.value)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active ? 'bg-[var(--app-primary,#1D2971)] text-white shadow-xs' : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
        {isSingle ? (
          <>
            {lockedMed && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {medLabel(lockedMed)} {lockedMed.form && <span className="text-xs font-normal text-slate-500">({lockedMed.form})</span>}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">{tr(...categoryLabelPair(lockedMed.category))}</div>
                </div>
                <div className="text-right text-xs font-medium text-slate-600 tabular-nums">
                  <div>
                    {scope === 'WEEKLY' ? tr('ស្តុកប្រចាំសប្តាហ៍', 'Weekly stock') : tr('ស្តុកប្រចាំថ្ងៃ', 'Daily stock')}:{' '}
                    <strong className="text-slate-900">{lockedMed.usable ?? lockedMed.balance ?? 0}</strong>
                  </div>
                  {scope === 'DAILY' && (
                    <div className="mt-0.5 text-indigo-700">
                      {tr('អាចដកពីប្រចាំសប្តាហ៍', 'Available from Weekly')}:{' '}
                      <strong>{availableFromWeekly(lockedMed._id)}</strong>
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field label={tr('ចំនួនបញ្ចូល', 'Quantity')} required error={errors['items.0.quantity']}>
                <input
                  type="number"
                  min="1"
                  max={scope === 'DAILY' && lockedMed ? availableFromWeekly(lockedMed._id) : undefined}
                  step="1"
                  className="input"
                  value={lines[0]?.quantity || ''}
                  onChange={(e) => update(lines[0].key, { quantity: e.target.value })}
                  placeholder="0"
                  required
                  autoFocus
                />
              </Field>
              <Field label={tr('ថ្ងៃបញ្ចូល', 'Received date')} required>
                <DateInput className="w-full" value={receivedDate} onChange={(v) => v && setReceivedDate(v)} />
              </Field>
              <Field label={tr('ថ្ងៃផុតកំណត់', 'Expire date')} error={errors['items.0.expiryDate']}>
                <DateInput
                  className="w-full"
                  value={lines[0]?.expiryDate || ''}
                  onChange={(v) => update(lines[0].key, { expiryDate: v })}
                  onClear={() => update(lines[0].key, { expiryDate: '' })}
                />
              </Field>
              <Field label={tr('លេខឡូត៍', 'Batch no.')} error={errors['items.0.batchNo']}>
                <input
                  className="input"
                  value={lines[0]?.batchNo || ''}
                  onChange={(e) => update(lines[0].key, { batchNo: e.target.value })}
                  placeholder={tr('លេខឡូត៍', 'Batch no.')}
                  maxLength={MAX.code}
                />
              </Field>
              <Field label={tr('ប្រភព', 'Source / supplier')} className="sm:col-span-2">
                <input
                  className="input"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  maxLength={MAX.label}
                  placeholder={scope === 'DAILY' ? tr('ស្តុកប្រចាំសប្តាហ៍', 'Weekly stock') : tr('ឱសថស្ថានមន្ទីរពេទ្យ', 'Hospital pharmacy')}
                />
              </Field>
              <Field label={tr('កំណត់សម្គាល់', 'Note')} className="sm:col-span-2">
                <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('កំណត់សម្គាល់បន្ថែម...', 'Additional note...')} maxLength={MAX.text} />
              </Field>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4">
              <div>
                <span className="label">{tr('ប្រភេទឱសថ', 'Medicine type')}</span>
                <Select
                  value={filter}
                  onChange={setFilter}
                  menuWidth={240}
                  options={[
                    { value: '', label: tr('គ្រប់ប្រភេទ', 'All types') },
                    ...medicineCategories().map((c) => ({ value: c.code, label: tr(c.name_kh, c.name), dot: categoryColor(c.code) })),
                  ]}
                />
              </div>
              <div>
                <span className="label">{tr('ប្រភព', 'Source / supplier')}</span>
                <input
                  className="input"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  maxLength={MAX.label}
                  placeholder={scope === 'DAILY' ? tr('ស្តុកប្រចាំសប្តាហ៍', 'Weekly stock') : tr('ឱសថស្ថានមន្ទីរពេទ្យ', 'Hospital pharmacy')}
                />
              </div>
              <div>
                <span className="label">{tr('កំណត់សម្គាល់', 'Note')}</span>
                <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('កំណត់សម្គាល់បន្ថែម...', 'Additional note...')} maxLength={MAX.text} />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-700">{tr('បញ្ជីឱសថបញ្ចូល', 'Medicine lines')}</span>
                <button type="button" className="btn-secondary" onClick={() => setLines((ls) => [...ls, newLine()])}>
                  <Plus className="h-4 w-4" /> {tr('បន្ថែមជួរ', 'Add line')}
                </button>
              </div>
              {lines.map((l, i) => {
                // errors are reported per sent item (lines with a medicine or quantity)
                const itemIdx = lines.filter((x) => x.medicine || x.quantity).findIndex((x) => x.key === l.key);
                const err = (f) => (itemIdx >= 0 ? errors[`items.${itemIdx}.${f}`] : undefined);
                const lineError = err('medicine') || err('quantity') || err('expiryDate') || err('batchNo');
                return (
                  <div key={l.key} className={`space-y-2.5 rounded-xl border bg-slate-50/60 p-3 ${lineError ? 'border-rose-300' : 'border-slate-200'}`}>
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white text-xs font-semibold text-slate-500 ring-1 ring-slate-200 tabular-nums">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <MedicineSelect
                          medicines={options}
                          value={l.medicine}
                          showStock
                          onChange={(v) => update(l.key, { medicine: v })}
                          autoFocus={i > 0 && !l.medicine}
                        />
                      </div>
                      <button type="button" className="btn-icon shrink-0 hover:text-rose-600" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label="Remove">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                      <div className="block sm:col-span-3">
                        <span className="mb-1 block text-xs font-medium text-slate-600">{tr('ចំនួនសរុប', 'Total')} *</span>
                        <input
                          type="number"
                          min="1"
                          max={scope === 'DAILY' && l.medicine ? availableFromWeekly(l.medicine) : undefined}
                          step="1"
                          className={`input ${err('quantity') ? 'border-rose-400' : ''}`}
                          value={l.quantity}
                          onChange={(e) => update(l.key, { quantity: e.target.value })}
                          placeholder="0"
                          required={!!l.medicine}
                        />
                      </div>
                      <div className="block sm:col-span-5">
                        <span className="mb-1 block text-xs font-medium text-slate-600">{tr('ថ្ងៃផុតកំណត់', 'Expire date')}</span>
                        <DateInput
                          className={`w-full ${err('expiryDate') ? 'border-rose-400' : ''}`}
                          value={l.expiryDate}
                          onChange={(v) => update(l.key, { expiryDate: v })}
                          onClear={() => update(l.key, { expiryDate: '' })}
                        />
                      </div>
                      <div className="block sm:col-span-4">
                        <span className="mb-1 block text-xs font-medium text-slate-600">{tr('លេខឡូត៍', 'Batch no.')}</span>
                        <input
                          className="input"
                          value={l.batchNo}
                          onChange={(e) => update(l.key, { batchNo: e.target.value })}
                          placeholder={tr('លេខឡូត៍', 'Batch no.')}
                          maxLength={MAX.code}
                        />
                      </div>
                    </div>
                    {lineError && <div className="text-xs text-rose-600">{lineError}</div>}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}
