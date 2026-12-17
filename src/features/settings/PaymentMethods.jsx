import { Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { loadReference, paymentMethodSettings } from '@/lib/backend';
import { Badge, Field, Modal, TableSkeleton } from '@/components/ui';
import Select from '@/components/ui/Select';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { useToast } from '@/app/ToastContext';

const BADGE_COLORS = [
  { value: 'green', km: 'បៃតង', en: 'Green' },
  { value: 'blue', km: 'ខៀវ', en: 'Blue' },
  { value: 'amber', km: 'លឿង', en: 'Amber' },
  { value: 'red', km: 'ក្រហម', en: 'Red' },
  { value: 'violet', km: 'ស្វាយ', en: 'Violet' },
  { value: 'slate', km: 'ប្រផេះ', en: 'Slate' },
];

export default function PaymentMethods() {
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
      const list = await paymentMethodSettings.list(true);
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

  const remove = async (pm) => {
    const ok = await confirm({
      title: tr('លុបវិធីសាស្ត្របង់ប្រាក់', 'Delete payment method'),
      message: tr(`លុប "${pm.name_kh}"?`, `Delete "${pm.name}"?`),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await paymentMethodSettings.remove(pm.id);
      toast(tr('បានលុប', 'Deleted'));
      load(true);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  if (loading) return <TableSkeleton rows={5} cols={5} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Wallet className="h-4 w-4 text-[#1D2971]" />
            {tr('គ្រប់គ្រងការបង់ប្រាក់', 'Payment method management')}
          </h2>
          <p className="text-sm text-slate-500">
            {tr(
              'កំណត់ជម្រើសការបង់ប្រាក់សម្រាប់ប្រើប្រាស់ក្នុងទម្រង់កត់ត្រាការប្រើប្រាស់ឱសថ និងតម្រងស្វែងរក',
              'Configure payment methods shown in medicine usage recording and filters',
            )}
          </p>
        </div>
        {can('paymentMethods', 'create') && (
          <button
            className="btn-primary"
            onClick={() =>
              setEditing({
                code: '',
                name: '',
                name_kh: '',
                hint: '',
                hint_kh: '',
                badge_color: 'slate',
                record_order: rows.length + 1,
                status_code: 'ACTIVE',
              })
            }
          >
            <Plus className="h-4 w-4" /> {tr('បន្ថែមការបង់ប្រាក់', 'Add payment method')}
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
                  <th>{tr('ការណែនាំ', 'Hint')}</th>
                </>
              ) : (
                <th>{tr('ការបង់ប្រាក់', 'Payment method')}</th>
              )}
              <th>{tr('ពណ៌', 'Color')}</th>
              <th className="text-right">{tr('ចំនួនប្រើប្រាស់', 'Records')}</th>
              <th>{tr('ស្ថានភាព', 'Status')}</th>
              <th className="w-24"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((pm) => {
              const sub = [pm.name, pm.hint_kh || pm.hint].filter(Boolean).join(' · ');
              return (
                <tr key={pm.id} className={pm.status_code === 'ACTIVE' ? '' : 'opacity-50'}>
                  <td className="text-xs text-slate-500 tabular-nums">{pm.record_order}</td>
                  {isClassic ? (
                    <>
                      <td className="whitespace-nowrap text-sm font-medium text-slate-900">{pm.name_kh}</td>
                      <td className="whitespace-nowrap text-xs text-slate-600">{pm.name || '—'}</td>
                      <td className="text-xs text-slate-500">{pm.hint_kh || pm.hint || '—'}</td>
                    </>
                  ) : (
                    <td>
                      <div className="text-sm font-medium text-slate-900">{pm.name_kh}</div>
                      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
                    </td>
                  )}
                  <td>
                    <Badge color={pm.badge_color || 'slate'}>{tr(pm.name_kh, pm.name)}</Badge>
                  </td>
                  <td className="text-right text-sm font-medium text-slate-900 tabular-nums">{pm.usage_count ?? 0}</td>
                  <td>
                    {pm.status_code === 'ACTIVE' ? <Badge color="green">{tr('សកម្ម', 'Active')}</Badge> : <Badge>{tr('បានបិទ', 'Inactive')}</Badge>}
                  </td>
                  <td className="text-right whitespace-nowrap">
                    {can('paymentMethods', 'update') && (
                      <button className="btn-icon" onClick={() => setEditing(pm)} title={tr('កែប្រែ', 'Edit')}>
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                    {can('paymentMethods', 'delete') && (
                      <button
                        className="btn-icon hover:text-rose-600 disabled:opacity-30"
                        disabled={pm.usage_count > 0}
                        onClick={() => remove(pm)}
                        title={pm.usage_count > 0 ? tr('មានកំណត់ត្រាប្រើប្រាស់', 'In use by usage records') : tr('លុប', 'Delete')}
                      >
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

      <PaymentMethodModal item={editing} onClose={() => setEditing(null)} onSaved={() => load(true)} />
    </div>
  );
}

function PaymentMethodModal({ item, onClose, onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const isNew = !item?.id;

  useEffect(() => {
    if (item) setForm({ ...item, hint: item.hint || '', hint_kh: item.hint_kh || '', badge_color: item.badge_color || 'slate' });
  }, [item]);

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
      hint: form.hint?.trim() || null,
      hint_kh: form.hint_kh?.trim() || null,
      badge_color: form.badge_color || 'slate',
      record_order: Number(form.record_order) || 0,
      status_code: form.status_code || 'ACTIVE',
    };
    setSaving(true);
    try {
      if (isNew) await paymentMethodSettings.create(payload);
      else await paymentMethodSettings.update(item.id, payload);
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
      open={!!item}
      onClose={onClose}
      title={isNew ? tr('បន្ថែមវិធីសាស្ត្របង់ប្រាក់', 'Add payment method') : tr('កែប្រែវិធីសាស្ត្របង់ប្រាក់', 'Edit payment method')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បោះបង់', 'Cancel')}
          </button>
          <button type="submit" form="payment-method-form" className="btn-primary" disabled={saving}>
            {tr('រក្សាទុក', 'Save')}
          </button>
        </>
      }
    >
      <form id="payment-method-form" onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tr('កូដ *', 'Code *')}>
            <input
              className="input font-mono uppercase"
              disabled={!isNew}
              value={form.code || ''}
              onChange={set('code')}
              placeholder="CASH"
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
            <input className="input" value={form.name_kh || ''} onChange={set('name_kh')} placeholder="បង់ប្រាក់" required maxLength={100} />
          </Field>
          <Field label={tr('ឈ្មោះអង់គ្លេស *', 'English name *')}>
            <input className="input" value={form.name || ''} onChange={set('name')} placeholder="Cash" required maxLength={100} />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tr('ពណ៌ស្លាក', 'Badge color')}>
            <Select
              value={form.badge_color || 'slate'}
              onChange={(v) => setForm((f) => ({ ...f, badge_color: v }))}
              options={BADGE_COLORS.map((c) => ({ value: c.value, label: tr(c.km, c.en) }))}
            />
          </Field>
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
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tr('ពណ៌នាខ្មែរ', 'Khmer hint')}>
            <input className="input" value={form.hint_kh || ''} onChange={set('hint_kh')} placeholder={tr('ពណ៌នាបន្ថែម...', 'Optional note...')} maxLength={150} />
          </Field>
          <Field label={tr('ពណ៌នាអង់គ្លេស', 'English hint')}>
            <input className="input" value={form.hint || ''} onChange={set('hint')} placeholder="Optional description..." maxLength={150} />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
