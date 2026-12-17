import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { loadReference, medicineTypes } from '@/lib/backend';
import { Badge, Field, Modal, TableSkeleton } from '@/components/ui';
import Select from '@/components/ui/Select';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { useToast } from '@/app/ToastContext';
import { checkForm, serverFieldErrors, useFieldErrors } from '@/lib/validation';
import {
  medicineCategorySchema,
  medicineCategoryUpdateSchema,
  medicineFormSchema,
  medicineFormUpdateSchema,
} from '@shared/schemas/index.js';

const PRESET_COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#7c3aed', '#db2777', '#0891b2', '#64748b'];

export default function MedicineTypes() {
  const { tr } = useLang();
  const { can } = useAuth();
  const { tableLayout } = usePreferences();
  const isClassic = tableLayout === 'classic';
  const toast = useToast();
  const confirm = useConfirm();
  const [cats, setCats] = useState([]);
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingCat, setEditingCat] = useState(null);
  const [editingForm, setEditingForm] = useState(null);

  const load = async (refreshRef = false) => {
    setLoading(true);
    try {
      const [c, f] = await Promise.all([medicineTypes.categories(true), medicineTypes.forms(true)]);
      setCats(c);
      setForms(f);
      if (refreshRef) await loadReference().catch(() => {});
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const removeCategory = async (c) => {
    const ok = await confirm({
      title: tr('លុបប្រភេទឱសថ', 'Delete medicine type'),
      message: tr(`លុប "${c.name_kh}"?`, `Delete "${c.name}"?`),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await medicineTypes.removeCategory(c.id);
      toast(tr('បានលុប', 'Deleted'));
      load(true);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const removeForm = async (f) => {
    const ok = await confirm({
      title: tr('លុបទម្រង់ឱសថ', 'Delete medicine form'),
      message: tr(`លុប "${f.name}"?`, `Delete "${f.name}"?`),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await medicineTypes.removeForm(f.id);
      toast(tr('បានលុប', 'Deleted'));
      load(true);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  if (loading) return <TableSkeleton rows={5} cols={5} />;
  const activeForms = forms.filter((f) => f.status_code === 'ACTIVE');

  return (
    <div className="space-y-8">
      {/* Categories */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{tr('ប្រភេទឱសថ (ថេប)', 'Medicine types (categories)')}</h2>
            <p className="text-sm text-slate-500">
              {tr('កំណត់ថេបបែងចែកឱសថ ពណ៌ និងលក្ខខណ្ឌតម្រូវឈ្មោះគ្រូពេទ្យ', 'Configure medicine tabs, chart colors, and doctor requirement')}
            </p>
          </div>
          {can('medicineTypes', 'create') && (
            <button
              className="btn-primary"
              onClick={() =>
                setEditingCat({
                  code: '',
                  name: '',
                  name_kh: '',
                  record_order: cats.length + 1,
                  color: PRESET_COLORS[cats.length % PRESET_COLORS.length],
                  is_narcotic: false,
                  requires_doctor: false,
                  default_form_code: activeForms[0]?.code || '',
                  status_code: 'ACTIVE',
                })
              }
            >
              <Plus className="h-4 w-4" /> {tr('បន្ថែមប្រភេទឱសថ', 'Add medicine type')}
            </button>
          )}
        </div>

        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th className="w-12">{tr('ល.រ', 'No.')}</th>
                {isClassic ? (
                  <>
                    <th>{tr('ឈ្មោះ (ខ្មែរ)', 'Name (Khmer)')}</th>
                    <th>{tr('ឈ្មោះ (អង់គ្លេស)', 'Name (English)')}</th>
                  </>
                ) : (
                  <th>{tr('ប្រភេទឱសថ', 'Medicine type')}</th>
                )}
                <th className="text-right">{tr('ចំនួនឱសថ', 'Medicines')}</th>
                <th>{tr('លក្ខណៈ', 'Rules')}</th>
                <th>{tr('ស្ថានភាព', 'Status')}</th>
                <th className="w-24"></th>
              </tr>
            </thead>
            <tbody>
              {cats.map((c) => (
                <tr key={c.id} className={c.status_code === 'ACTIVE' ? '' : 'opacity-50'}>
                  <td className="text-xs text-slate-500 tabular-nums">{c.record_order}</td>
                  {isClassic ? (
                    <>
                      <td className="whitespace-nowrap">
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-xs" style={{ backgroundColor: c.color || '#64748b' }} />
                          <span>{c.name_kh}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-xs text-slate-600">{c.name || '—'}</td>
                    </>
                  ) : (
                    <td>
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-xs" style={{ backgroundColor: c.color || '#64748b' }} />
                        <span>{c.name_kh}</span>
                      </div>
                      {c.name && <div className="mt-0.5 pl-4.5 text-xs text-slate-500">{c.name}</div>}
                    </td>
                  )}
                  <td className="text-right text-sm font-medium text-slate-900 tabular-nums">{c.medicine_count}</td>
                  <td className="space-x-1">
                    {c.is_narcotic && <Badge color="violet">{tr('សារធាតុញៀន', 'Narcotic')}</Badge>}
                    {c.requires_doctor && !c.is_narcotic && <Badge color="amber">{tr('ត្រូវការគ្រូពេទ្យ', 'Doctor req.')}</Badge>}
                    {c.default_form_code && <Badge color="slate">{c.default_form_code}</Badge>}
                  </td>
                  <td>
                    {c.status_code === 'ACTIVE' ? <Badge color="green">{tr('សកម្ម', 'Active')}</Badge> : <Badge>{tr('បានបិទ', 'Inactive')}</Badge>}
                  </td>
                  <td className="text-right whitespace-nowrap">
                    {can('medicineTypes', 'update') && (
                      <button className="btn-icon" onClick={() => setEditingCat(c)} title={tr('កែប្រែ', 'Edit')}>
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                    {can('medicineTypes', 'delete') &&
                      (c.is_system ? (
                        <span className="inline-flex p-1.5 text-slate-300" title={tr('ប្រភេទប្រព័ន្ធ', 'System type')}>
                          <Lock className="h-4 w-4" />
                        </span>
                      ) : (
                        <button
                          className="btn-icon hover:text-rose-600 disabled:opacity-30"
                          disabled={c.medicine_count > 0}
                          onClick={() => removeCategory(c)}
                          title={c.medicine_count > 0 ? tr('មានឱសថប្រើប្រាស់', 'In use by medicines') : tr('លុប', 'Delete')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Forms */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{tr('ទម្រង់ឱសថ', 'Medicine forms')}</h2>
            <p className="text-sm text-slate-500">{tr('ឯកតា និងទម្រង់ប្រើប្រាស់ (គ្រាប់, Amp, FL...)', 'Dosage forms and units (Tablet, Amp, FL...)')}</p>
          </div>
          {can('medicineTypes', 'create') && (
            <button
              className="btn-secondary"
              onClick={() => setEditingForm({ code: '', name: '', name_kh: '', unit_label: '', record_order: forms.length + 1, status_code: 'ACTIVE' })}
            >
              <Plus className="h-4 w-4" /> {tr('បន្ថែមទម្រង់', 'Add form')}
            </button>
          )}
        </div>

        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th className="w-12">{tr('ល.រ', 'No.')}</th>
                {isClassic ? (
                  <>
                    <th>{tr('ឈ្មោះ (អង់គ្លេស)', 'Name (English)')}</th>
                    <th>{tr('ឈ្មោះ (ខ្មែរ)', 'Name (Khmer)')}</th>
                  </>
                ) : (
                  <th>{tr('ទម្រង់ឱសថ', 'Form')}</th>
                )}
                <th>{tr('ឯកតា', 'Unit')}</th>
                <th className="text-right">{tr('ចំនួនឱសថ', 'Medicines')}</th>
                <th>{tr('ស្ថានភាព', 'Status')}</th>
                <th className="w-24"></th>
              </tr>
            </thead>
            <tbody>
              {forms.map((f) => (
                <tr key={f.id} className={f.status_code === 'ACTIVE' ? '' : 'opacity-50'}>
                  <td className="text-xs text-slate-500 tabular-nums">{f.record_order}</td>
                  {isClassic ? (
                    <>
                      <td className="whitespace-nowrap text-sm font-medium text-slate-900">{f.name}</td>
                      <td className="whitespace-nowrap text-xs text-slate-600">{f.name_kh || '—'}</td>
                    </>
                  ) : (
                    <td>
                      <div className="text-sm font-medium text-slate-900">{f.name}</div>
                      {f.name_kh && <div className="mt-0.5 text-xs text-slate-500">{f.name_kh}</div>}
                    </td>
                  )}
                  <td className="text-sm text-slate-700">{f.unit_label || '—'}</td>
                  <td className="text-right text-sm font-medium text-slate-900 tabular-nums">{f.medicine_count}</td>
                  <td>
                    {f.status_code === 'ACTIVE' ? <Badge color="green">{tr('សកម្ម', 'Active')}</Badge> : <Badge>{tr('បានបិទ', 'Inactive')}</Badge>}
                  </td>
                  <td className="text-right whitespace-nowrap">
                    {can('medicineTypes', 'update') && (
                      <button className="btn-icon" onClick={() => setEditingForm(f)} title={tr('កែប្រែ', 'Edit')}>
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                    {can('medicineTypes', 'delete') &&
                      (f.is_system ? (
                        <span className="inline-flex p-1.5 text-slate-300" title={tr('ទម្រង់ប្រព័ន្ធ', 'System form')}>
                          <Lock className="h-4 w-4" />
                        </span>
                      ) : (
                        <button
                          className="btn-icon hover:text-rose-600 disabled:opacity-30"
                          disabled={f.medicine_count > 0}
                          onClick={() => removeForm(f)}
                          title={f.medicine_count > 0 ? tr('មានឱសថប្រើប្រាស់', 'In use by medicines') : tr('លុប', 'Delete')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <CategoryModal category={editingCat} forms={activeForms} onClose={() => setEditingCat(null)} onSaved={() => load(true)} />
      <FormModal formItem={editingForm} onClose={() => setEditingForm(null)} onSaved={() => load(true)} />
    </div>
  );
}

function CategoryModal({ category, forms, onClose, onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const [form, setForm] = useState({});
  const isNew = !category?.id;
  const { errors, setErrors } = useFieldErrors();

  useEffect(() => {
    setErrors({});
    if (category) setForm({ ...category });
  }, [category, setErrors]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const payload = {
      ...(isNew ? { code: (form.code || '').trim().toUpperCase() } : {}),
      name: form.name,
      name_kh: form.name_kh,
      record_order: Number(form.record_order) || 0,
      color: form.color || null,
      is_narcotic: !!form.is_narcotic,
      requires_doctor: !!form.is_narcotic || !!form.requires_doctor,
      default_form_code: form.default_form_code || undefined,
      ...(!isNew && !category.is_system ? { status_code: form.status_code } : {}),
    };
    const check = checkForm(isNew ? medicineCategorySchema : medicineCategoryUpdateSchema, payload);
    setErrors(check.errors);
    if (!check.ok) return toast.error(check.message);
    try {
      if (isNew) await medicineTypes.createCategory(check.data);
      else await medicineTypes.updateCategory(category.id, check.data);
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
      open={!!category}
      onClose={onClose}
      title={isNew ? tr('បន្ថែមប្រភេទឱសថ', 'Add medicine type') : tr('កែប្រែប្រភេទឱសថ', 'Edit medicine type')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បោះបង់', 'Cancel')}
          </button>
          <button className="btn-primary" form="cat-form">
            {tr('រក្សាទុក', 'Save')}
          </button>
        </>
      }
    >
      <form id="cat-form" onSubmit={submit} className="grid grid-cols-1 gap-4">
        <Field label={tr('កូដ (អក្សរធំ)', 'Code (uppercase)')} required={isNew} error={errors.code}>
          <input
            className="input font-mono uppercase"
            value={form.code || ''}
            onChange={set('code')}
            disabled={!isNew}
            placeholder="SYRUP"
            required={isNew}
          />
        </Field>
        <Field label={tr('ឈ្មោះខ្មែរ', 'Khmer name')} required error={errors.name_kh}>
          <input className="input" value={form.name_kh || ''} onChange={set('name_kh')} placeholder={tr('ឈ្មោះជាភាសាខ្មែរ', 'Khmer name')} required maxLength={150} />
        </Field>
        <Field label={tr('ឈ្មោះអង់គ្លេស', 'English name')} required error={errors.name}>
          <input className="input" value={form.name || ''} onChange={set('name')} placeholder="Syrup" required maxLength={150} />
        </Field>
        <Field label={tr('ទម្រង់លំនាំដើម', 'Default form')} error={errors.default_form_code}>
          <Select
            value={form.default_form_code || ''}
            onChange={(v) => setForm((f) => ({ ...f, default_form_code: v }))}
            placeholder="—"
            options={[{ value: '', label: '—' }, ...forms.map((f) => ({ value: f.code, label: `${f.name} (${f.code})` }))]}
          />
        </Field>
        <Field label={tr('ពណ៌', 'Color')} error={errors.color}>
          <div className="flex items-center gap-2">
            <input type="color" className="h-9 w-12 cursor-pointer rounded border border-slate-200 p-0.5" value={form.color || '#2a78d6'} onChange={set('color')} />
            <input className="input font-mono" value={form.color || ''} onChange={set('color')} placeholder="#2a78d6" maxLength={7} />
          </div>
        </Field>
        <Field label={tr('លំដាប់', 'Order')} error={errors.record_order}>
          <input type="number" min="0" step="1" className="input" value={form.record_order ?? 0} onChange={set('record_order')} placeholder="0" />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={!!form.is_narcotic}
            disabled={!isNew && category?.is_system && category?.is_narcotic}
            onChange={set('is_narcotic')}
          />
          {tr('ឱសថមានសារធាតុញៀន', 'Narcotic medicine type')}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={!!form.is_narcotic || !!form.requires_doctor}
            disabled={!!form.is_narcotic}
            onChange={set('requires_doctor')}
          />
          {tr('តម្រូវឈ្មោះគ្រូពេទ្យពេលប្រើប្រាស់', 'Require doctor name when dispensing')}
        </label>
        {!isNew && !category?.is_system && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.status_code === 'ACTIVE'}
              onChange={(e) => setForm((f) => ({ ...f, status_code: e.target.checked ? 'ACTIVE' : 'INACTIVE' }))}
            />
            {tr('សកម្ម', 'Active')}
          </label>
        )}
      </form>
    </Modal>
  );
}

function FormModal({ formItem, onClose, onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const [form, setForm] = useState({});
  const isNew = !formItem?.id;
  const { errors, setErrors } = useFieldErrors();

  useEffect(() => {
    setErrors({});
    if (formItem) setForm({ ...formItem });
  }, [formItem, setErrors]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const payload = {
      ...(isNew ? { code: (form.code || '').trim().toUpperCase() } : {}),
      name: form.name,
      name_kh: form.name_kh || undefined,
      unit_label: form.unit_label || undefined,
      record_order: Number(form.record_order) || 0,
      ...(!isNew && !formItem.is_system ? { status_code: form.status_code } : {}),
    };
    const check = checkForm(isNew ? medicineFormSchema : medicineFormUpdateSchema, payload);
    setErrors(check.errors);
    if (!check.ok) return toast.error(check.message);
    try {
      if (isNew) await medicineTypes.createForm(check.data);
      else await medicineTypes.updateForm(formItem.id, check.data);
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
      open={!!formItem}
      onClose={onClose}
      title={isNew ? tr('បន្ថែមទម្រង់ឱសថ', 'Add medicine form') : tr('កែប្រែទម្រង់ឱសថ', 'Edit medicine form')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បោះបង់', 'Cancel')}
          </button>
          <button className="btn-primary" form="form-type-form">
            {tr('រក្សាទុក', 'Save')}
          </button>
        </>
      }
    >
      <form id="form-type-form" onSubmit={submit} className="grid grid-cols-1 gap-4">
        <Field label={tr('កូដ (អក្សរធំ)', 'Code (uppercase)')} required={isNew} error={errors.code}>
          <input className="input font-mono uppercase" value={form.code || ''} onChange={set('code')} disabled={!isNew} placeholder="SYRUP" required={isNew} />
        </Field>
        <Field label={tr('ឈ្មោះបង្ហាញ', 'Display name')} required error={errors.name}>
          <input className="input" value={form.name || ''} onChange={set('name')} placeholder="Syrup" required maxLength={100} />
        </Field>
        <Field label={tr('ឈ្មោះខ្មែរ', 'Khmer name')} error={errors.name_kh}>
          <input className="input" value={form.name_kh || ''} onChange={set('name_kh')} placeholder={tr('ឈ្មោះជាភាសាខ្មែរ', 'Khmer name')} maxLength={100} />
        </Field>
        <Field label={tr('ឯកតា', 'Unit label')} error={errors.unit_label}>
          <input className="input" value={form.unit_label || ''} onChange={set('unit_label')} placeholder={tr('ឧ. ដប / គ្រាប់', 'e.g. Bottle / Tablet')} maxLength={50} />
        </Field>
        <Field label={tr('លំដាប់', 'Order')} error={errors.record_order}>
          <input type="number" min="0" step="1" className="input" value={form.record_order ?? 0} onChange={set('record_order')} placeholder="0" />
        </Field>
        {!isNew && !formItem?.is_system && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.status_code === 'ACTIVE'}
              onChange={(e) => setForm((f) => ({ ...f, status_code: e.target.checked ? 'ACTIVE' : 'INACTIVE' }))}
            />
            {tr('សកម្ម', 'Active')}
          </label>
        )}
      </form>
    </Modal>
  );
}
