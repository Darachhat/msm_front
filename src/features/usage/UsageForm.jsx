import { Plus, Trash2, Wallet } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { errMsg } from '@/lib/api';
import { categoryLabelPair, categoryRequiresDoctor, currentShiftCode, doctors, paymentMethods, shifts, usage as usageApi } from '@/lib/backend';
import { MedicineSelect, PatientSelect, useMedicines } from '@/components/pickers';
import Select, { AutoComplete } from '@/components/ui/Select';
import { Field, Modal } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import PatientForm from '@/features/patients/PatientForm';
import { PAYMENT_LABELS, useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { fmtDate, localDateTimeToIso, nowDateTimeLocalStr, todayStr } from '@/lib/dates';
import { checkForm, serverFieldErrors, useFieldErrors } from '@/lib/validation';
import { MAX, PAYMENT_TYPES, usageSchema } from '@shared/schemas/index.js';

const newLine = (focus = false) => ({ key: Math.random().toString(36).slice(2), medicine: '', quantity: 1, focus });

/** Record the medicines given to one patient on one day. */
export default function UsageForm({ open, onClose, patient, defaultDate, defaultMedicine, onSaved }) {
  const { tr } = useLang();
  const { can } = useAuth();
  const toast = useToast();
  const { items: medicines } = useMedicines({ withStock: true, enabled: open });
  const [patientId, setPatientId] = useState('');
  const [patientObj, setPatientObj] = useState(null);
  const [newPatientOpen, setNewPatientOpen] = useState(false);
  const [date, setDate] = useState(nowDateTimeLocalStr());
  const [shift, setShift] = useState('');
  const [payment, setPayment] = useState('');
  const [doctor, setDoctor] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState([newLine()]);
  const [busy, setBusy] = useState(false);
  const { errors, setErrors } = useFieldErrors();

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setPatientId(patient?._id || '');
    setPatientObj(patient || null);
    const now = nowDateTimeLocalStr();
    setDate(defaultDate && defaultDate !== todayStr() ? `${defaultDate}T${now.slice(11)}` : now);
    setShift(currentShiftCode());
    setPayment('');
    setDoctor('');
    setNote('');
    setLines(defaultMedicine ? [{ ...newLine(), medicine: defaultMedicine }, newLine()] : [newLine()]);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pre-select the payment type used for this patient last time (it can still be changed)
  useEffect(() => {
    if (!open || !patientId) return;
    let stale = false;
    usageApi
      .list({ patient: patientId, limit: 1 })
      .then((r) => {
        const last = r.items[0]?.payment;
        if (!stale && last) setPayment((p) => p || last);
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [open, patientId]);

  const medMap = useMemo(() => new Map(medicines.map((m) => [m._id, m])), [medicines]);
  const active = useMemo(() => medicines.filter((m) => m.isActive !== false), [medicines]);
  const needsDoctor = lines.some((l) => categoryRequiresDoctor(medMap.get(l.medicine)?.category));
  const optionsForLine = (line) => {
    const otherNarcotic = lines.find((x) => x.key !== line.key && x.medicine && categoryRequiresDoctor(medMap.get(x.medicine)?.category));
    if (!otherNarcotic) return active;
    const cat = medMap.get(otherNarcotic.medicine)?.category;
    return active.filter((m) => m.category === cat || m._id === line.medicine);
  };

  const update = (key, patch) =>
    setLines((ls) => {
      const next = ls.map((l) => (l.key === key ? { ...l, ...patch } : l));
      const last = next[next.length - 1];
      if (patch.medicine && last?.key === key && last.medicine) {
        return [...next, newLine(false)];
      }
      return next;
    });

  const submit = async (e) => {
    e.preventDefault();
    const items = lines.filter((l) => l.medicine).map((l) => ({ medicine: l.medicine, quantity: Number(l.quantity) }));
    if (!patientId) return toast.error(tr('សូមជ្រើសរើសអ្នកជំងឺ', 'Please select a patient'));
    if (!items.length) return toast.error(tr('សូមបន្ថែមឱសថយ៉ាងហោចណាស់មួយ', 'Add at least one medicine'));
    const effectiveDate = defaultDate && defaultDate !== todayStr() ? date : nowDateTimeLocalStr();
    const body = { patient: patientId, date: localDateTimeToIso(effectiveDate), shift, payment, doctor, note, items };
    const check = checkForm(usageSchema, body);
    setErrors(check.errors);
    if (!check.ok) return toast.error(check.message);
    setBusy(true);
    try {
      await usageApi.record(body);
      toast(tr('បានកត់ត្រាការប្រើប្រាស់', 'Usage recorded'));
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
    <>
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={tr('កត់ត្រាការប្រើប្រាស់ឱសថ', 'Record medicine usage')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បោះបង់', 'Cancel')}
          </button>
          <button className="btn-primary" form="usage-form" disabled={busy}>
            {busy ? tr('កំពុងរក្សាទុក...', 'Saving...') : tr('រក្សាទុក', 'Save')}
          </button>
        </>
      }
    >
      <form id="usage-form" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
          <Field label={tr('អ្នកជំងឺ', 'Patient')} required className="sm:col-span-4">
            {patient ? (
              <div className="input bg-slate-50">{patient.name}</div>
            ) : (
              <div className="flex items-center gap-1.5">
                <div className="min-w-0 flex-1">
                  <PatientSelect
                    status="ADMITTED"
                    value={patientId}
                    selectedLabel={patientObj?.name}
                    onChange={(v, o) => {
                      setPatientId(v);
                      setPatientObj(o.patient);
                    }}
                  />
                </div>
                {can('patients', 'create') && (
                  <button
                    type="button"
                    className="btn-secondary shrink-0 px-2.5"
                    onClick={() => setNewPatientOpen(true)}
                    title={tr('បញ្ចូលអ្នកជំងឺថ្មី', 'Add new patient')}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
            {patientObj && (
              <span className="mt-1 block text-xs text-slate-500">
                {[patientObj.diagnosis, `${tr('ចូល', 'In')} ${fmtDate(patientObj.dateIn)}`].filter(Boolean).join(' · ')}
              </span>
            )}
          </Field>
          <Field label={tr('វេន', 'Shift')} className="sm:col-span-2">
            <Select
              value={shift}
              onChange={setShift}
              menuWidth={160}
              options={[{ value: '', label: '—' }, ...shifts().map((s) => ({ value: s.code, label: tr(s.name_kh, s.name) }))]}
            />
          </Field>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">{tr('បញ្ជីឱសថ', 'Medicines')}</span>
            <button type="button" className="btn-secondary" onClick={() => setLines((ls) => [...ls, newLine(true)])}>
              <Plus className="h-4 w-4" /> {tr('បន្ថែមឱសថ', 'Add medicine')}
            </button>
          </div>
          {lines.map((l, idx) => {
            const m = medMap.get(l.medicine);
            const otherUsed = lines.reduce(
              (sum, x) => (x.key !== l.key && x.medicine && x.medicine === l.medicine ? sum + (Number(x.quantity) || 0) : sum),
              0,
            );
            const duplicate = !!(l.medicine && lines.some((x) => x.key !== l.key && x.medicine === l.medicine));
            const remainingAvail = m ? Math.max(0, (m.usable ?? 0) - otherUsed) : null;
            // errors are reported per sent item (lines with a medicine)
            const itemIdx = lines.filter((x) => x.medicine).findIndex((x) => x.key === l.key);
            const qtyError = itemIdx >= 0 ? errors[`items.${itemIdx}.quantity`] : undefined;
            const borrowed = !!(m && Number(l.quantity) > remainingAvail);
            const hasError = !!qtyError;
            return (
              <div
                key={l.key}
                className={`space-y-2.5 rounded-xl border bg-slate-50/60 p-3 ${hasError || duplicate ? 'border-rose-300' : borrowed ? 'border-amber-300' : 'border-slate-200'}`}
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white text-xs font-semibold text-slate-500 ring-1 ring-slate-200 tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <MedicineSelect medicines={optionsForLine(l)} value={l.medicine} onChange={(v) => update(l.key, { medicine: v })} showStock autoFocus={!!l.focus && !l.medicine} />
                  </div>
                  <button type="button" className="btn-icon shrink-0 hover:text-rose-600" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label="Remove">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {m && <span className="rounded-md bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200">{tr(...categoryLabelPair(m.category))}</span>}
                    <span>
                      {tr('ស្តុកសល់', 'In stock')}:{' '}
                      <b className={`tabular-nums ${borrowed ? 'text-amber-700' : 'text-slate-800'}`}>{m ? remainingAvail : '—'}</b>
                    </span>
                    {borrowed && (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-800 ring-1 ring-amber-200">
                        {remainingAvail > 0 ? tr('លើសស្តុក · ខ្ចីពីខាងក្រៅ', 'Exceeds stock · borrowed') : tr('គ្មានស្តុក · ខ្ចីពីខាងក្រៅ', 'Out of stock · borrowed')}
                      </span>
                    )}
                    {duplicate && <span className="font-medium text-amber-700">{tr('ឱសថដូចគ្នានៅជួរផ្សេង', 'Duplicate medicine line')}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-600">{tr('ចំនួន', 'Qty')}</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      className={`input w-24 ${hasError ? 'border-rose-400' : borrowed ? 'border-amber-400' : ''}`}
                      value={l.quantity}
                      onChange={(e) => update(l.key, { quantity: e.target.value })}
                      placeholder="1"
                      title={qtyError}
                    />
                  </div>
                </div>
                {qtyError && <div className="text-xs text-rose-600">{qtyError}</div>}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={tr('ការបង់ប្រាក់', 'Payment')} required error={errors.payment}>
            <Select
              value={payment}
              onChange={(v) => {
                setPayment(v);
                setErrors((e) => ({ ...e, payment: undefined }));
              }}
              icon={Wallet}
              placeholder={tr('ជ្រើសរើសការបង់ប្រាក់...', 'Select payment...')}
              menuWidth={320}
              options={
                paymentMethods().length
                  ? paymentMethods().map((p) => ({
                      value: p.code,
                      label: tr(p.name_kh, p.name),
                      hint: p.hint_kh || p.hint ? tr(p.hint_kh || p.hint, p.hint || p.hint_kh) : undefined,
                    }))
                  : PAYMENT_TYPES.map((p) => ({ value: p, label: tr(...PAYMENT_LABELS[p].label), hint: tr(...PAYMENT_LABELS[p].hint) }))
              }
            />
          </Field>
          <Field label={tr('ឈ្មោះគ្រូពេទ្យ', 'Doctor')} required={needsDoctor} error={errors.doctor} hint={needsDoctor ? tr('ចាំបាច់សម្រាប់ឱសថមានសារធាតុញៀន', 'Required for narcotics') : undefined}>
            <AutoComplete
              value={doctor}
              onChange={setDoctor}
              suggestions={doctors().map((d) => d.name_kh)}
              placeholder={tr('ជ្រើសរើស ឬវាយបញ្ចូលឈ្មោះគ្រូពេទ្យ', 'Pick or enter doctor name')}
            />
          </Field>
        </div>
        <Field label={tr('កំណត់សម្គាល់', 'Note')} error={errors.note}>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('កំណត់សម្គាល់បន្ថែម...', 'Additional note...')} maxLength={MAX.text} />
        </Field>
      </form>
    </Modal>
    <PatientForm
      open={newPatientOpen}
      onClose={() => setNewPatientOpen(false)}
      onSaved={(p) => {
        setPatientId(p._id);
        setPatientObj(p);
      }}
    />
    </>
  );
}
