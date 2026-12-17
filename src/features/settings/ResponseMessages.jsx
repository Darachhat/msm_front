import { MessageSquareText, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { responseMessageSettings } from '@/lib/backend';
import { Empty, Field, Modal, TableSkeleton } from '@/components/ui';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';

const BLANK = {
  code: '',
  http_status: 400,
  level: 'error',
  message_km: '',
  message_en: '',
  match_pattern: '',
  description: '',
  status_code: 'ACTIVE',
};

const LEVEL_COLORS = {
  success: 'text-emerald-700',
  error: 'text-rose-700',
  warning: 'text-amber-700',
  info: 'text-sky-700',
};

export default function ResponseMessages() {
  const { tr } = useLang();
  const confirm = useConfirm();
  const toast = useToast();

  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);

  const load = (q = search) => {
    setLoading(true);
    responseMessageSettings
      .list(q || undefined)
      .then(setRows)
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    load('');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openAdd = () => {
    setEditing(null);
    setForm(BLANK);
    setOpen(true);
  };

  const openEdit = (r) => {
    setEditing(r);
    setForm({
      code: r.code || '',
      http_status: r.http_status || 400,
      level: r.level || 'error',
      message_km: r.message_km || '',
      message_en: r.message_en || '',
      match_pattern: r.match_pattern || '',
      description: r.description || '',
      status_code: r.status_code || 'ACTIVE',
    });
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        http_status: Number(form.http_status) || 400,
        level: form.level,
        message_km: form.message_km.trim(),
        message_en: form.message_en.trim(),
        match_pattern: form.match_pattern.trim() || null,
        description: form.description.trim() || null,
      };
      if (editing) {
        payload.status_code = form.status_code;
        await responseMessageSettings.update(editing.id, payload);
        toast(tr('បានកែប្រែសារប្រព័ន្ធ', 'Response message updated'));
      } else {
        payload.code = form.code.trim().toUpperCase();
        await responseMessageSettings.create(payload);
        toast(tr('បានបន្ថែមសារប្រព័ន្ធ', 'Response message added'));
      }
      setOpen(false);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (r) => {
    const ok = await confirm({
      title: tr('លុបសារប្រព័ន្ធ?', 'Delete response message?'),
      message: tr(`តើអ្នកប្រាកដថាចង់លុប "${r.code}" មែនទេ?`, `Are you sure you want to delete "${r.code}"?`),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await responseMessageSettings.remove(r.id);
      toast(tr('បានលុបសារប្រព័ន្ធ', 'Response message deleted'));
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const visible = rows.filter((r) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      r.code?.toLowerCase().includes(q) ||
      r.message_km?.toLowerCase().includes(q) ||
      r.message_en?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#1D2971]">
            <MessageSquareText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {tr('សារប្រព័ន្ធ និងការបកប្រែ (Database)', 'Response Messages & Translations')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {tr(
                'គ្រប់គ្រងលេខកូដឆ្លើយតប ពណ៌កម្រិត និងសារជាភាសាខ្មែរ/អង់គ្លេសពី Database ដោយផ្ទាល់។',
                'Manage API response codes, toast severity levels, and Khmer/English messages directly in the database.',
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative w-60">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-9"
              placeholder={tr('ស្វែងរកកូដ ឬសារ...', 'Search code or message...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="button" className="btn-primary" onClick={openAdd}>
            <Plus className="h-4 w-4" /> {tr('បន្ថែមសារ', 'Add message')}
          </button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={7} cols={5} />
      ) : visible.length === 0 ? (
        <Empty />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>{tr('កូដ', 'Code')}</th>
                <th className="w-20 text-center">HTTP</th>
                <th className="w-24">{tr('កម្រិត', 'Level')}</th>
                <th>{tr('សារភាសាខ្មែរ', 'Khmer message')}</th>
                <th>{tr('សារភាសាអង់គ្លេស', 'English message')}</th>
                <th className="w-24 text-right"></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono text-xs font-medium text-slate-800">{r.code}</td>
                  <td className="text-center font-mono text-xs text-slate-600 tabular-nums">{r.http_status}</td>
                  <td>
                    <span className={`text-xs font-semibold uppercase ${LEVEL_COLORS[r.level] || 'text-slate-600'}`}>
                      {r.level}
                    </span>
                  </td>
                  <td className="text-sm text-slate-800">{r.message_km}</td>
                  <td className="text-xs text-slate-500">{r.message_en}</td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <button type="button" className="btn-icon" onClick={() => openEdit(r)} title={tr('កែប្រែ', 'Edit')}>
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className="btn-icon text-rose-600 hover:text-rose-700"
                        onClick={() => remove(r)}
                        title={tr('លុប', 'Delete')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? tr('កែប្រែសារប្រព័ន្ធ', 'Edit Response Message') : tr('បន្ថែមសារប្រព័ន្ធ', 'Add Response Message')}
      >
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label={tr('កូដ', 'Code')} required className="sm:col-span-2">
              <input
                className="input font-mono text-sm uppercase"
                required
                disabled={!!editing}
                placeholder="PATIENT_DISCHARGED"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              />
            </Field>
            <Field label="HTTP Status" required>
              <input
                type="number"
                min="100"
                max="599"
                required
                className="input tabular-nums"
                value={form.http_status}
                onChange={(e) => setForm({ ...form, http_status: e.target.value })}
              />
            </Field>
          </div>

          <Field label={tr('កម្រិតពណ៌ (Toast Level)', 'Toast Level')} required>
            <select className="input" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
              <option value="success">success ({tr('បៃតង', 'Green')})</option>
              <option value="error">error ({tr('ក្រហម', 'Red')})</option>
              <option value="warning">warning ({tr('ទឹកក្រូច', 'Amber')})</option>
              <option value="info">info ({tr('ខៀវ', 'Blue')})</option>
            </select>
          </Field>

          <Field label={tr('សារភាសាខ្មែរ', 'Khmer message')} required>
            <textarea
              rows={2}
              required
              className="input"
              value={form.message_km}
              onChange={(e) => setForm({ ...form, message_km: e.target.value })}
            />
          </Field>

          <Field label={tr('សារភាសាអង់គ្លេស', 'English message')} required>
            <textarea
              rows={2}
              required
              className="input"
              value={form.message_en}
              onChange={(e) => setForm({ ...form, message_en: e.target.value })}
            />
          </Field>

          <Field
            label={tr('លំនាំផ្គូផ្គង (Match pattern — optional)', 'Match pattern (regex, optional)')}
            hint={tr('ប្រើសម្រាប់ផ្គូផ្គងសារ Error ពី API ដោយស្វ័យប្រវត្តិ', 'Optional regex matched against API exception details')}
          >
            <input
              className="input font-mono text-xs"
              placeholder="e.g. Invalid username or password"
              value={form.match_pattern}
              onChange={(e) => setForm({ ...form, match_pattern: e.target.value })}
            />
          </Field>

          <Field label={tr('ការពិពណ៌នា', 'Description')}>
            <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
              {tr('បោះបង់', 'Cancel')}
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? tr('កំពុងរក្សាទុក...', 'Saving...') : tr('រក្សាទុក', 'Save')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
