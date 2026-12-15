import { CheckCircle2, Plus, Trash2, Wallet } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { categoryRequiresDoctor, doctors, paymentMethods, shifts, usage as usageApi } from '@/lib/backend';
import { MedicineSelect, useMedicines } from '@/components/pickers';
import { Badge, Field, Modal } from '@/components/ui';
import Select, { AutoComplete } from '@/components/ui/Select';
import { PAYMENT_LABELS, useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { fmtDateTime } from '@/lib/dates';
import { MAX, PAYMENT_TYPES } from '@shared/schemas/index.js';

export default function EditUsageItemModal({
  item,
  canEdit = true,
  canDelete,
  canAdd = false,
  confirmingAuto = false,
  onConfirmAuto,
  onAddMedicine,
  onClose,
  onRemove,
  onSaved,
}) {
  const { tr } = useLang();
  const toast = useToast();
  const { items: medicines } = useMedicines();
  const [medicineId, setMedicineId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [shift, setShift] = useState('');
  const [payment, setPayment] = useState('');
  const [doctor, setDoctor] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (item) {
      setMedicineId(item.medicine?._id || '');
      setQuantity(item.quantity || 1);
      setShift(item.shift || '');
      setPayment(item.payment || '');
      setDoctor(item.doctor || '');
      setNote(item.note || '');
    }
  }, [item]);

  const activeMedicines = useMemo(
    () => medicines.filter((m) => m.isActive !== false || m._id === item?.medicine?._id),
    [medicines, item],
  );
  const selectedMed = useMemo(
    () => activeMedicines.find((m) => m._id === medicineId) || item?.medicine,
    [activeMedicines, medicineId, item],
  );
  const needsDoctor = categoryRequiresDoctor(selectedMed?.category);

  const submit = async (e) => {
    e.preventDefault();
    const qty = Number(quantity);
    if (!qty || qty <= 0) return toast.error(tr('ចំនួនត្រូវតែធំជាង 0', 'Quantity must be greater than 0'));
    if (needsDoctor && !doctor.trim()) {
      return toast.error(tr('សូមបញ្ចូលឈ្មោះគ្រូពេទ្យសម្រាប់ឱសថមានសារធាតុញៀន', 'Doctor name is required for narcotics'));
    }
    setSaving(true);
    try {
      await usageApi.updateItem(item._id, {
        medicine: medicineId !== item.medicine?._id ? medicineId : undefined,
        quantity: qty,
        shift,
        payment,
        doctor,
        note,
      });
      toast(tr('បានកែប្រែ', 'Updated'));
      onSaved?.();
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
      title={tr('ព័ត៌មាន និងកែប្រែការប្រើប្រាស់', 'Usage details & edit')}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {canDelete && item ? (
            <button type="button" className="btn-secondary text-rose-600 hover:bg-rose-50" disabled={saving} onClick={() => onRemove?.(item)}>
              <Trash2 className="h-4 w-4" /> {tr('មិនបានប្រើថ្ងៃនេះ (លុប)', 'Not used today (Remove)')}
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              {tr('បិទ', 'Close')}
            </button>
            {canEdit && (
              <button type="submit" form="edit-usage-item-form" className="btn-primary" disabled={saving}>
                {tr('រក្សាទុក', 'Save')}
              </button>
            )}
          </div>
        </div>
      }
    >
      {item && (
        <form id="edit-usage-item-form" onSubmit={submit} className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {item.patient?._id ? (
                    <Link to={`/patients/${item.patient._id}`} className="font-semibold text-brand-700 hover:underline">
                      {item.patient.name}
                    </Link>
                  ) : (
                    <span className="font-semibold text-slate-800">{item.patient?.name}</span>
                  )}
                  {item.isAutoAssigned && (
                    <Badge color={item.autoConfirmed ? 'green' : 'violet'}>
                      {item.autoConfirmed ? tr('ស្វ័យប្រវត្តិ · បានបញ្ជាក់', 'Auto · Confirmed') : tr('ស្វ័យប្រវត្តិ · រង់ចាំពិនិត្យ', 'Auto · Needs review')}
                    </Badge>
                  )}
                </div>
                <div className="mt-1 text-xs text-slate-500 tabular-nums">
                  {[
                    fmtDateTime(item.date),
                    item.createdBy?.fullName && `${tr('កត់ត្រាដោយ', 'By')}: ${item.createdBy.fullName}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {item.isAutoAssigned && !item.autoConfirmed && canEdit && item.dispensingId && onConfirmAuto && (
                  <button
                    type="button"
                    disabled={confirmingAuto}
                    onClick={() => onConfirmAuto(item.dispensingId)}
                    className="btn-secondary px-2.5 py-1 text-xs text-emerald-700 hover:bg-emerald-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> {tr('បញ្ជាក់', 'Confirm')}
                  </button>
                )}
                {canAdd && item.patient?._id && !item.patient?.isDischarged && onAddMedicine && (
                  <button
                    type="button"
                    onClick={() => onAddMedicine(item.patient)}
                    className="btn-primary px-2.5 py-1 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" /> {tr('បន្ថែមឱសថ', 'Add medicine')}
                  </button>
                )}
              </div>
            </div>
          </div>

          <Field label={tr('ឱសថ', 'Medicine')}>
            <MedicineSelect medicines={activeMedicines} value={medicineId} onChange={setMedicineId} showStock />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
            <Field label={tr('វេន', 'Shift')}>
              <Select
                value={shift}
                onChange={setShift}
                menuWidth={180}
                options={[{ value: '', label: '—' }, ...shifts().map((s) => ({ value: s.code, label: tr(s.name_kh, s.name) }))]}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={tr('ការបង់ប្រាក់', 'Payment')}>
              <Select
                value={payment}
                onChange={setPayment}
                icon={Wallet}
                placeholder={tr('ជ្រើសរើសការបង់ប្រាក់...', 'Select payment...')}
                menuWidth={300}
                options={[
                  { value: '', label: '—' },
                  ...(paymentMethods().length
                    ? paymentMethods().map((p) => ({
                        value: p.code,
                        label: tr(p.name_kh, p.name),
                        hint: p.hint_kh || p.hint ? tr(p.hint_kh || p.hint, p.hint || p.hint_kh) : undefined,
                      }))
                    : PAYMENT_TYPES.map((p) => ({ value: p, label: tr(...PAYMENT_LABELS[p].label), hint: tr(...PAYMENT_LABELS[p].hint) }))),
                ]}
              />
            </Field>
            <Field label={tr('ឈ្មោះគ្រូពេទ្យ', 'Doctor')} required={needsDoctor}>
              <AutoComplete
                value={doctor}
                onChange={setDoctor}
                suggestions={doctors().map((d) => d.name_kh)}
                placeholder={tr('ជ្រើសរើស ឬវាយបញ្ចូលឈ្មោះគ្រូពេទ្យ', 'Pick or enter doctor name')}
              />
            </Field>
          </div>

          <Field label={tr('កំណត់សម្គាល់', 'Note')}>
            <input
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={tr('កំណត់សម្គាល់បន្ថែម...', 'Optional note...')}
              maxLength={MAX.text}
            />
          </Field>
        </form>
      )}
    </Modal>
  );
}
