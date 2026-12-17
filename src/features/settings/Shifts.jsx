import { Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { loadReference, shiftSettings } from '@/lib/backend';
import { Badge, Field, Modal, TableSkeleton } from '@/components/ui';
import Select from '@/components/ui/Select';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { useToast } from '@/app/ToastContext';

export default function Shifts() {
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
      const list = await shiftSettings.list(true);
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

  const remove = async (s) => {
    const ok = await confirm({
      title: tr('លុបវេនធ្វើការ', 'Delete shift'),
      message: tr(`លុបវេន "${s.name_kh}"?`, `Delete shift "${s.name}"?`),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await shiftSettings.remove(s.id);
      toast(tr('បានលុប', 'Deleted'));
      load(true);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  if (loading) return <TableSkeleton rows={4} cols={5} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Clock className="h-4 w-4 text-[#1D2971]" />
            {tr('គ្រប់គ្រងវេនធ្វើការ', 'Shift management')}
          </h2>
          <p className="text-sm text-slate-500">
            {tr(
              'កំណត់វេន និងម៉ោងសម្រាប់ជ្រើសរើសដោយស្វ័យប្រវត្តិ (UTC+7) ក្នុងទម្រង់កត់ត្រាការប្រើប្រាស់ឱសថ',
              'Configure shifts and time ranges for automatic selection (UTC+7) in medicine usage recording',
            )}
          </p>
        </div>
        {can('shifts', 'create') && (
          <button
            className="btn-primary"
            onClick={() =>
              setEditing({
                code: '',
                name: '',
                name_kh: '',
                start_time: '07:00',
                end_time: '12:00',
                record_order: rows.length + 1,
                status_code: 'ACTIVE',
              })
            }
          >
            <Plus className="h-4 w-4" /> {tr('បន្ថែមវេន', 'Add shift')}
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
                  <th>{tr('ម៉ោងចាប់ផ្តើម', 'Start')}</th>
                  <th>{tr('ម៉ោងបញ្ចប់', 'End')}</th>
                </>
              ) : (
                <>
                  <th>{tr('វេនធ្វើការ', 'Shift')}</th>
                  <th>{tr('ម៉ោង', 'Hours')}</th>
                </>
              )}
              <th className="text-right">{tr('ចំនួនប្រើប្រាស់', 'Records')}</th>
              <th>{tr('ស្ថានភាព', 'Status')}</th>
              <th className="w-24"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className={s.status_code === 'ACTIVE' ? '' : 'opacity-50'}>
                <td className="text-xs text-slate-500 tabular-nums">{s.record_order}</td>
                {isClassic ? (
                  <>
                    <td className="whitespace-nowrap text-sm font-medium text-slate-900">{s.name_kh}</td>
                    <td className="whitespace-nowrap text-xs text-slate-600">{s.name || '—'}</td>
                    <td className="whitespace-nowrap text-xs text-slate-700 tabular-nums">{s.start_time || '—'}</td>
                    <td className="whitespace-nowrap text-xs text-slate-700 tabular-nums">{s.end_time || '—'}</td>
                  </>
                ) : (
                  <>
                    <td>
                      <div className="text-sm font-medium text-slate-900">{s.name_kh}</div>
                      {s.name && <div className="mt-0.5 text-xs text-slate-500">{s.name}</div>}
                    </td>
                    <td className="text-sm text-slate-700 tabular-nums">
                      {s.start_time || s.end_time ? `${s.start_time || '—'} → ${s.end_time || '—'}` : '—'}
                    </td>
                  </>
                )}
                <td className="text-right text-sm font-medium text-slate-900 tabular-nums">{s.usage_count ?? 0}</td>
                <td>
                  {s.status_code === 'ACTIVE' ? <Badge color="green">{tr('សកម្ម', 'Active')}</Badge> : <Badge>{tr('បានបិទ', 'Inactive')}</Badge>}
                </td>
                <td className="text-right whitespace-nowrap">
                  {can('shifts', 'update') && (
                    <button className="btn-icon" onClick={() => setEditing(s)} title={tr('កែប្រែ', 'Edit')}>
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                  {can('shifts', 'delete') && (
                    <button
                      className="btn-icon hover:text-rose-600 disabled:opacity-30"
                      disabled={s.usage_count > 0}
                      onClick={() => remove(s)}
                      title={s.usage_count > 0 ? tr('មានកំណត់ត្រាប្រើប្រាស់', 'In use by usage records') : tr('លុប', 'Delete')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ShiftModal shift={editing} onClose={() => setEditing(null)} onSaved={() => load(true)} />
    </div>
  );
}

function ShiftModal({ shift, onClose, onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const isNew = !shift?.id;

  useEffect(() => {
    if (shift) setForm({ ...shift, start_time: shift.start_time || '', end_time: shift.end_time || '' });
  }, [shift]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const code = (form.code || '').trim().toUpperCase();
    const name = (form.name || '').trim();
    const name_kh = (form.name_kh || '').trim();
    if (isNew && !/^[A-Z0-9_]+$/.test(code)) {
      return toast.error(tr('កូដត្រូវតែជាអក្សរឡាតាំង លេខ ឬ _', 'Code must contain only letters, numbers, or _'));
    }
    if (!name || !name_kh) {
      return toast.error(tr('សូមបំពេញឈ្មោះខ្មែរ និងអង់គ្លេស', 'Please enter both Khmer and English names'));
    }
    const payload = {
      ...(isNew ? { code } : {}),
      name,
      name_kh,
      start_time: form.start_time || null,
      end_time: form.end_time || null,
      record_order: Number(form.record_order) || 0,
      status_code: form.status_code || 'ACTIVE',
    };
    setSaving(true);
    try {
      if (isNew) await shiftSettings.create(payload);
      else await shiftSettings.update(shift.id, payload);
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
      open={!!shift}
      onClose={onClose}
      title={isNew ? tr('បន្ថែមវេនធ្វើការ', 'Add shift') : tr('កែប្រែវេនធ្វើការ', 'Edit shift')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បោះបង់', 'Cancel')}
          </button>
          <button type="submit" form="shift-form" className="btn-primary" disabled={saving}>
            {tr('រក្សាទុក', 'Save')}
          </button>
        </>
      }
    >
      <form id="shift-form" onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tr('កូដ *', 'Code *')}>
            <input
              className="input font-mono uppercase"
              disabled={!isNew}
              value={form.code || ''}
              onChange={set('code')}
              placeholder="MORNING"
              maxLength={20}
              required
            />
          </Field>
          <Field label={tr('លំដាប់', 'Order')}>
            <input type="number" min={0} max={999} className="input tabular-nums" value={form.record_order ?? 0} onChange={set('record_order')} />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tr('ឈ្មោះខ្មែរ *', 'Khmer name *')}>
            <input className="input" value={form.name_kh || ''} onChange={set('name_kh')} placeholder="ព្រឹក" required />
          </Field>
          <Field label={tr('ឈ្មោះអង់គ្លេស *', 'English name *')}>
            <input className="input" value={form.name || ''} onChange={set('name')} placeholder="Morning" required />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tr('ម៉ោងចាប់ផ្តើម (UTC+7)', 'Start time (UTC+7)')}>
            <input type="time" className="input tabular-nums" value={form.start_time || ''} onChange={set('start_time')} />
          </Field>
          <Field label={tr('ម៉ោងបញ្ចប់ (UTC+7)', 'End time (UTC+7)')}>
            <input type="time" className="input tabular-nums" value={form.end_time || ''} onChange={set('end_time')} />
          </Field>
        </div>

        {!isNew && (
          <Field label={tr('ស្ថានភាព', 'Status')}>
            <Select
              value={form.status_code || 'ACTIVE'}
              onChange={(v) => setForm((f) => ({ ...f, status_code: v }))}
              options={[
                { value: 'ACTIVE', label: tr('សកម្ម', 'Active') },
                { value: 'INACTIVE', label: tr('បានបិទ', 'Inactive') },
              ]}
            />
          </Field>
        )}
      </form>
    </Modal>
  );
}
