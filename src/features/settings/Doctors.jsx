import { Pencil, Plus, Stethoscope, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { doctorSettings, loadReference } from '@/lib/backend';
import { Badge, Field, Modal, TableSkeleton } from '@/components/ui';
import Select from '@/components/ui/Select';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { useToast } from '@/app/ToastContext';

export default function Doctors() {
  const { tr } = useLang();
  const { can } = useAuth();
  const { tableLayout } = usePreferences();
  const isClassic = tableLayout === 'classic';
  const toast = useToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);

  const load = async (refreshRef = false) => {
    setLoading(true);
    try {
      const list = await doctorSettings.list(true);
      setRows(list);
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

  const remove = async (d) => {
    const ok = await confirm({
      title: tr('លុបឈ្មោះគ្រូពេទ្យ', 'Delete doctor'),
      message: tr(`លុប "${d.name_kh}"?`, `Delete "${d.name}"?`),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await doctorSettings.remove(d.id);
      toast(tr('បានលុប', 'Deleted'));
      load(true);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  if (loading) return <TableSkeleton rows={6} cols={4} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Stethoscope className="h-4 w-4 text-[#1D2971]" />
            {tr('គ្រប់គ្រងបញ្ជីគ្រូពេទ្យ', 'Doctor management')}
          </h2>
          <p className="text-sm text-slate-500">
            {tr(
              'កំណត់បញ្ជីឈ្មោះគ្រូពេទ្យសម្រាប់ជ្រើសរើសក្នុងទម្រង់កត់ត្រាការប្រើប្រាស់ឱសថ',
              'Configure doctors available for selection in medicine usage recording',
            )}
          </p>
        </div>
        {can('doctors', 'create') && (
          <button
            className="btn-primary"
            onClick={() =>
              setEditing({
                name: '',
                name_kh: '',
                sex: 'M',
                record_order: rows.length + 1,
                status_code: 'ACTIVE',
              })
            }
          >
            <Plus className="h-4 w-4" /> {tr('បន្ថែមគ្រូពេទ្យ', 'Add doctor')}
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
                  <th>{tr('គោត្តនាម និង នាម (ខ្មែរ)', 'Name (Khmer)')}</th>
                  <th>{tr('ឈ្មោះអង់គ្លេស', 'Name (English)')}</th>
                </>
              ) : (
                <th>{tr('គ្រូពេទ្យ', 'Doctor')}</th>
              )}
              <th>{tr('ភេទ', 'Sex')}</th>
              <th>{tr('ស្ថានភាព', 'Status')}</th>
              <th className="w-24"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.id} className={d.status_code !== 'ACTIVE' ? 'opacity-50' : ''}>
                <td className="tabular-nums text-slate-500">{d.record_order}</td>
                {isClassic ? (
                  <>
                    <td className="whitespace-nowrap font-medium text-slate-900">{d.name_kh}</td>
                    <td className="whitespace-nowrap text-xs text-slate-600">{d.name || '—'}</td>
                  </>
                ) : (
                  <td>
                    <div className="font-medium text-slate-900">{d.name_kh}</div>
                    {d.name && d.name !== d.name_kh && <div className="text-xs text-slate-500">{d.name}</div>}
                  </td>
                )}
                <td>
                  {d.sex === 'F' ? (
                    <Badge color="violet">{tr('ស (ស្រី)', 'Female')}</Badge>
                  ) : d.sex === 'M' ? (
                    <Badge color="blue">{tr('ប (ប្រុស)', 'Male')}</Badge>
                  ) : (
                    '—'
                  )}
                </td>
                <td>
                  <Badge color={d.status_code === 'ACTIVE' ? 'green' : 'slate'}>
                    {d.status_code === 'ACTIVE' ? tr('សកម្ម', 'Active') : tr('បានបិទ', 'Inactive')}
                  </Badge>
                </td>
                <td className="text-right whitespace-nowrap">
                  {can('doctors', 'update') && (
                    <button className="btn-icon" onClick={() => setEditing(d)} title={tr('កែប្រែ', 'Edit')}>
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                  {can('doctors', 'delete') && (
                    <button className="btn-icon hover:text-rose-600" onClick={() => remove(d)} title={tr('លុប', 'Delete')}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <DoctorModal doctor={editing} onClose={() => setEditing(null)} onSaved={() => load(true)} />
    </div>
  );
}

function DoctorModal({ doctor, onClose, onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const isNew = !doctor?.id;
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (doctor) {
      setForm({
        code: doctor.code || '',
        name: doctor.name || '',
        name_kh: doctor.name_kh || '',
        sex: doctor.sex || 'M',
        record_order: doctor.record_order ?? 0,
        status_code: doctor.status_code || 'ACTIVE',
      });
    }
  }, [doctor]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name_kh?.trim()) {
      return toast.error(tr('សូមបញ្ចូលឈ្មោះគ្រូពេទ្យ', 'Please enter doctor name'));
    }
    setSaving(true);
    try {
      const payload = {
        name: (form.name || form.name_kh).trim(),
        name_kh: form.name_kh.trim(),
        sex: form.sex || null,
        record_order: Number(form.record_order) || 0,
        status_code: form.status_code,
      };
      if (isNew) {
        const autoCode = `DOC_${Date.now().toString(36).toUpperCase()}`;
        await doctorSettings.create({ ...payload, code: autoCode });
      } else {
        await doctorSettings.update(doctor.id, payload);
      }
      toast(tr('បានរក្សាទុក', 'Saved'));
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
      open={!!doctor}
      onClose={onClose}
      size="sm"
      title={isNew ? tr('បន្ថែមគ្រូពេទ្យ', 'Add doctor') : tr('កែប្រែព័ត៌មានគ្រូពេទ្យ', 'Edit doctor')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បោះបង់', 'Cancel')}
          </button>
          <button className="btn-primary" form="doctor-form" disabled={saving}>
            {tr('រក្សាទុក', 'Save')}
          </button>
        </>
      }
    >
      <form id="doctor-form" onSubmit={submit} className="grid grid-cols-2 gap-3">
        <Field label={tr('គោត្តនាម និង នាម (ខ្មែរ)', 'Khmer name')} required className="col-span-2">
          <input className="input" value={form.name_kh || ''} onChange={set('name_kh')} placeholder="វេជ្ជ. ..." required maxLength={255} autoFocus />
        </Field>
        <Field label={tr('ឈ្មោះអង់គ្លេស', 'English name')} className="col-span-2">
          <input className="input" value={form.name || ''} onChange={set('name')} placeholder="Dr. ..." maxLength={255} />
        </Field>
        <Field label={tr('ភេទ', 'Sex')}>
          <Select
            value={form.sex || 'M'}
            onChange={(v) => setForm((f) => ({ ...f, sex: v }))}
            options={[
              { value: 'M', label: tr('ប (ប្រុស)', 'Male') },
              { value: 'F', label: tr('ស (ស្រី)', 'Female') },
            ]}
          />
        </Field>
        <Field label={tr('លំដាប់', 'Order')}>
          <input type="number" min="0" max="999" className="input" value={form.record_order ?? 0} onChange={set('record_order')} />
        </Field>
        <Field label={tr('ស្ថានភាព', 'Status')} className="col-span-2">
          <Select
            value={form.status_code || 'ACTIVE'}
            onChange={(v) => setForm((f) => ({ ...f, status_code: v }))}
            options={[
              { value: 'ACTIVE', label: tr('សកម្ម', 'Active') },
              { value: 'INACTIVE', label: tr('បានបិទ', 'Inactive') },
            ]}
          />
        </Field>
      </form>
    </Modal>
  );
}
