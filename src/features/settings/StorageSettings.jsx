import { CheckCircle2, Cloud, Pencil, Plus, PlugZap, Star, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { storageAccountSettings } from '@/lib/backend';
import { Empty, Field, Modal, TableSkeleton } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import SystemAssetsSection from './SystemAssetsSection';

const BLANK = {
  name: '',
  account_id: '',
  endpoint_url: '',
  bucket_name: 'medicine-stock-reports',
  access_key_id: '',
  secret_access_key: '',
  presigned_expire_seconds: 3600,
  is_default: false,
  note: '',
  status_code: 'ACTIVE',
};

export default function StorageSettings() {
  const { tr } = useLang();
  const { can } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState('');

  const canCreate = can('reportSettings', 'create');
  const canUpdate = can('reportSettings', 'update');
  const canDelete = can('reportSettings', 'delete');

  const load = () => {
    setLoading(true);
    storageAccountSettings
      .list()
      .then(setRows)
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openAdd = () => {
    setEditing(null);
    setForm({ ...BLANK, is_default: rows.length === 0 });
    setDrawerOpen(true);
  };

  const openEdit = (r) => {
    setEditing(r);
    setForm({
      name: r.name || '',
      account_id: r.account_id || '',
      endpoint_url: r.endpoint_url || '',
      bucket_name: r.bucket_name || 'medicine-stock-reports',
      access_key_id: r.access_key_id || '',
      secret_access_key: '',
      presigned_expire_seconds: r.presigned_expire_seconds || 3600,
      is_default: !!r.is_default,
      note: r.note || '',
      status_code: r.status_code || 'ACTIVE',
    });
    setDrawerOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.account_id.trim() && !form.endpoint_url.trim()) {
      toast.error(tr('សូមបញ្ចូល Account ID ឬ Endpoint URL', 'Please enter Account ID or Endpoint URL'));
      return;
    }
    if (!editing && !form.secret_access_key.trim()) {
      toast.error(tr('សូមបញ្ចូល Secret Access Key', 'Please enter Secret Access Key'));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        account_id: form.account_id.trim() || null,
        endpoint_url: form.endpoint_url.trim() || null,
        bucket_name: form.bucket_name.trim() || 'medicine-stock-reports',
        access_key_id: form.access_key_id.trim(),
        presigned_expire_seconds: Math.max(60, Math.min(604800, Number(form.presigned_expire_seconds) || 3600)),
        is_default: !!form.is_default,
        note: form.note.trim() || null,
      };
      if (form.secret_access_key.trim()) {
        payload.secret_access_key = form.secret_access_key.trim();
      }
      if (editing) {
        payload.status_code = form.status_code;
        await storageAccountSettings.update(editing.id, payload);
        toast(tr('បានកែប្រែគណនី Cloudflare R2', 'Cloudflare R2 account updated'));
      } else {
        await storageAccountSettings.create(payload);
        toast(tr('បានបន្ថែមគណនី Cloudflare R2', 'Cloudflare R2 account added'));
      }
      setDrawerOpen(false);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const setDefault = async (r) => {
    try {
      await storageAccountSettings.update(r.id, { is_default: true });
      toast(tr(`បានកំណត់ "${r.name}" ជាគណនីលំនាំដើមសម្រាប់ផ្ទុកឯកសារថ្មី`, `"${r.name}" set as default upload account`));
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const testConn = async (r) => {
    setTestingId(r.id);
    try {
      const res = await storageAccountSettings.test(r.id);
      if (res?.ok) {
        toast(tr(`ភ្ជាប់បានជោគជ័យ (${r.bucket_name})`, res.message || 'Connection successful'));
      } else {
        toast.error(res?.message || tr('ភ្ជាប់មិនបានសម្រេច', 'Connection failed'));
      }
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setTestingId('');
    }
  };

  const remove = async (r) => {
    const ok = await confirm({
      title: tr('លុបគណនី Cloudflare R2?', 'Remove Cloudflare R2 account?'),
      message:
        r.file_count > 0
          ? tr(
              `គណនីនេះមានឯកសារ ${r.file_count} ។ ប្រព័ន្ធនឹងបិទការប្រើប្រាស់សម្រាប់ឯកសារថ្មី ប៉ុន្តែឯកសារចាស់នៅតែអាចទាញយកបាន។`,
              `This account has ${r.file_count} file(s). It will be deactivated for new uploads while existing files remain readable.`,
            )
          : tr(`តើអ្នកប្រាកដថាចង់លុប "${r.name}" មែនទេ?`, `Are you sure you want to delete "${r.name}"?`),
      confirmLabel: r.file_count > 0 ? tr('បិទដំណើរការ', 'Deactivate') : tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      const res = await storageAccountSettings.remove(r.id);
      toast(res?.deactivated ? tr('បានបិទដំណើរការគណនី', 'Account deactivated') : tr('បានលុបគណនី', 'Account deleted'));
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  if (loading) return <TableSkeleton rows={3} cols={5} />;

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#1D2971]">
            <Cloud className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {tr('គណនី Cloudflare R2 (ផ្ទុកឯកសារ និងរូបភាព)', 'Cloudflare R2 Storage Accounts')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {tr(
                'អាចបន្ថែមគណនី Cloudflare R2 ច្រើនដោយគ្មានការប៉ះទង្គិចទិន្នន័យ។ ឯកសារថ្មីនឹងផ្ទុកទៅគណនីលំនាំដើម ចំណែកឯកសារចាស់នៅតែទាញយកពីគណនីដើមរបស់វា។',
                'Supports multiple Cloudflare R2 accounts without data conflicts. New uploads use the default account while existing files stay linked to their original account.',
              )}
            </p>
          </div>
        </div>
        {canCreate && (
          <button type="button" className="btn-primary" onClick={openAdd}>
            <Plus className="h-4 w-4" /> {tr('បន្ថែមគណនី R2', 'Add R2 account')}
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <Empty
          icon={Cloud}
          title={tr('មិនទាន់មានគណនី Cloudflare R2 នៅក្នុងប្រព័ន្ធ', 'No Cloudflare R2 accounts configured')}
          hint={tr('បន្ថែមគណនី R2 ដើម្បីផ្ទុកឯកសាររបាយការណ៍ និងហត្ថលេខា។', 'Add an R2 account to store report files and signatures.')}
        />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>{tr('ឈ្មោះគណនី', 'Account')}</th>
                <th>{tr('Bucket / Endpoint', 'Bucket / Endpoint')}</th>
                <th>{tr('Access Key', 'Access Key')}</th>
                <th className="w-24 text-right">{tr('ឯកសារ', 'Files')}</th>
                <th className="w-32">{tr('ស្ថានភាព', 'Status')}</th>
                <th className="w-48 text-right"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-900">{r.name}</span>
                      {r.is_default && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-medium text-[#1D2971]">
                          <CheckCircle2 className="h-3 w-3" /> {tr('លំនាំដើម', 'Default')}
                        </span>
                      )}
                    </div>
                    {r.note && <div className="mt-0.5 text-xs text-slate-500">{r.note}</div>}
                  </td>
                  <td>
                    <div className="text-sm font-medium text-slate-800">{r.bucket_name}</div>
                    <div className="max-w-xs truncate text-xs text-slate-500" title={r.endpoint_url}>
                      {r.endpoint_url}
                    </div>
                  </td>
                  <td>
                    <div className="font-mono text-xs text-slate-700">{r.access_key_id}</div>
                    <div className="font-mono text-[11px] text-slate-400">{r.secret_key_masked || '••••••••'}</div>
                  </td>
                  <td className="text-right tabular-nums text-sm font-medium text-slate-700">{r.file_count || 0}</td>
                  <td>
                    <span className={`text-xs font-medium ${r.status_code === 'ACTIVE' ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {r.status_code === 'ACTIVE' ? tr('សកម្ម', 'Active') : tr('អសកម្ម', 'Inactive')}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      {canUpdate && (
                        <button
                          type="button"
                          className="btn-icon"
                          disabled={testingId === r.id}
                          onClick={() => testConn(r)}
                          title={tr('សាកល្បងការភ្ជាប់', 'Test connection')}
                        >
                          <PlugZap className={`h-4 w-4 ${testingId === r.id ? 'animate-pulse text-[#1D2971]' : ''}`} />
                        </button>
                      )}
                      {canUpdate && !r.is_default && r.status_code === 'ACTIVE' && (
                        <button
                          type="button"
                          className="btn-icon"
                          onClick={() => setDefault(r)}
                          title={tr('កំណត់ជាលំនាំដើម', 'Set as default')}
                        >
                          <Star className="h-4 w-4" />
                        </button>
                      )}
                      {canUpdate && (
                        <button type="button" className="btn-icon" onClick={() => openEdit(r)} title={tr('កែប្រែ', 'Edit')}>
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button type="button" className="btn-icon text-rose-600 hover:text-rose-700" onClick={() => remove(r)} title={tr('លុប', 'Delete')}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? tr('កែប្រែគណនី Cloudflare R2', 'Edit Cloudflare R2 Account') : tr('បន្ថែមគណនី Cloudflare R2', 'Add Cloudflare R2 Account')}
      >
        <form onSubmit={save} className="space-y-4">
          <Field label={tr('ឈ្មោះគណនី', 'Account name')} required>
            <input
              className="input"
              required
              placeholder="Cloudflare R2 Primary"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>

          <Field
            label="R2 Account ID"
            hint={tr('បើបញ្ចូល Account ID ប្រព័ន្ធនឹងបង្កើត Endpoint URL ដោយស្វ័យប្រវត្តិ', 'If provided, Endpoint URL is auto-built as https://<account_id>.r2.cloudflarestorage.com')}
          >
            <input
              className="input font-mono text-sm"
              placeholder="e.g. a1b2c3d4e5f6..."
              value={form.account_id}
              onChange={(e) => setForm({ ...form, account_id: e.target.value })}
            />
          </Field>

          <Field label={tr('Endpoint URL (បើមិនប្រើ Account ID)', 'Endpoint URL (optional if Account ID set)')}>
            <input
              className="input font-mono text-sm"
              placeholder="https://<account_id>.r2.cloudflarestorage.com"
              value={form.endpoint_url}
              onChange={(e) => setForm({ ...form, endpoint_url: e.target.value })}
            />
          </Field>

          <Field label="R2 Bucket Name" required>
            <input
              className="input font-mono text-sm"
              required
              placeholder="medicine-stock-reports"
              value={form.bucket_name}
              onChange={(e) => setForm({ ...form, bucket_name: e.target.value })}
            />
          </Field>

          <Field label="R2 Access Key ID" required>
            <input
              className="input font-mono text-sm"
              required
              autoComplete="off"
              value={form.access_key_id}
              onChange={(e) => setForm({ ...form, access_key_id: e.target.value })}
            />
          </Field>

          <Field
            label="R2 Secret Access Key"
            required={!editing}
            hint={
              editing
                ? tr('ទុកទទេ ដើម្បីរក្សា Secret Key ចាស់ (ត្រូវបានអ៊ិនគ្រីបក្នុង Database)', 'Leave blank to keep the existing encrypted secret key')
                : tr('ត្រូវបានអ៊ិនគ្រីបដោយស្វ័យប្រវត្តិមុនរក្សាទុកក្នុង Database', 'Automatically encrypted before storing in the database')
            }
          >
            <input
              type="password"
              className="input font-mono text-sm"
              required={!editing}
              autoComplete="new-password"
              placeholder={editing ? editing.secret_key_masked || '••••••••' : ''}
              value={form.secret_access_key}
              onChange={(e) => setForm({ ...form, secret_access_key: e.target.value })}
            />
          </Field>

          <Field
            label={tr('រយៈពេល Presigned URL (វិនាទី)', 'Presigned URL expiry (seconds)')}
            hint={tr('លំនាំដើម 3600 វិនាទី (១ ម៉ោង)', 'Default 3600 seconds (1 hour)')}
          >
            <input
              type="number"
              min="60"
              max="604800"
              className="input tabular-nums"
              value={form.presigned_expire_seconds}
              onChange={(e) => setForm({ ...form, presigned_expire_seconds: e.target.value })}
            />
          </Field>

          <Field label={tr('កំណត់សម្គាល់', 'Note')}>
            <input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </Field>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="accent-[#1D2971]"
              checked={form.is_default}
              onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
            />
            {tr('កំណត់ជាគណនីលំនាំដើមសម្រាប់ផ្ទុកឯកសារថ្មី', 'Set as default account for new uploads')}
          </label>

          {editing && (
            <Field label={tr('ស្ថានភាព', 'Status')}>
              <select
                className="input"
                value={form.status_code}
                onChange={(e) => setForm({ ...form, status_code: e.target.value })}
              >
                <option value="ACTIVE">{tr('សកម្ម', 'Active')}</option>
                <option value="INACTIVE">{tr('អសកម្ម', 'Inactive')}</option>
              </select>
            </Field>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" className="btn-secondary" onClick={() => setDrawerOpen(false)}>
              {tr('បោះបង់', 'Cancel')}
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? tr('កំពុងរក្សាទុក...', 'Saving...') : tr('រក្សាទុក', 'Save')}
            </button>
          </div>
        </form>
      </Modal>

      <div className="pt-2">
        <SystemAssetsSection />
      </div>
    </div>
  );
}
