import { ChevronRight, Lock, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { roles as rolesApi, SERVICES } from '@/lib/backend';
import { Badge, Field, Modal, TableSkeleton } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { ACTION_LABELS, MODULE_LABELS, useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { useToast } from '@/app/ToastContext';
import { checkForm, serverFieldErrors, useFieldErrors } from '@/lib/validation';
import { MAX, roleSchema } from '@shared/schemas/index.js';

const MODULES = SERVICES; // the backend's permission modules
const ACTIONS = Object.keys(ACTION_LABELS);

export default function Roles() {
  const { tr } = useLang();
  const { can } = useAuth();
  const { tableLayout } = usePreferences();
  const isClassic = tableLayout === 'classic';
  const toast = useToast();
  const confirm = useConfirm();
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);

  const load = () => {
    setLoading(true);
    rolesApi
      .list()
      .then((r) => setRoles(r.items))
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (r) => {
    const ok = await confirm({
      title: tr('លុបតួនាទី', 'Delete role'),
      message: tr(`លុបតួនាទី "${r.name}"?`, `Delete role "${r.name}"?`),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await rolesApi.remove(r._id);
      toast(tr('បានលុប', 'Deleted'));
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  if (loading) return <TableSkeleton rows={5} cols={4} />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{tr('កំណត់ថាតួនាទីនីមួយៗអាច មើល បង្កើត កែប្រែ ឬលុប ផ្នែកណាខ្លះ', 'Choose which sections each role can read, create, update or delete')}</p>
        {can('roles', 'create') && (
          <button className="btn-primary" onClick={() => setEditing({ name: '', description: '', permissions: [] })}>
            <Plus className="h-4 w-4" /> {tr('បន្ថែមតួនាទី', 'Add role')}
          </button>
        )}
      </div>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th className="w-12">{tr('ល.រ', 'No.')}</th>
              <th>{tr('តួនាទី', 'Role')}</th>
              {isClassic && <th>{tr('ការពិពណ៌នា', 'Description')}</th>}
              <th>{tr('អ្នកប្រើ', 'Users')}</th>
              <th>{tr('សិទ្ធិ', 'Permissions')}</th>
              <th className="w-10"></th>
            </tr>
          </thead>
          <tbody>
            {roles.map((r, idx) => (
              <tr key={r._id} className="cursor-pointer" onClick={() => setEditing(r)}>
                <td className="text-xs text-slate-500 tabular-nums">{idx + 1}</td>
                {isClassic ? (
                  <>
                    <td className="whitespace-nowrap">
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                        <span>{r.name}</span>
                        {r.isSystem && <Lock className="h-3.5 w-3.5 text-slate-400" />}
                      </div>
                    </td>
                    <td className="text-xs text-slate-500">{r.description || '—'}</td>
                  </>
                ) : (
                  <td>
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                      <span>{r.name}</span>
                      {r.isSystem && <Lock className="h-3.5 w-3.5 text-slate-400" />}
                    </div>
                    {r.description && <div className="mt-0.5 text-xs text-slate-500">{r.description}</div>}
                  </td>
                )}
                <td className="whitespace-nowrap text-sm text-slate-700 tabular-nums">
                  {r.userCount} {tr('អ្នកប្រើ', 'user(s)')}
                </td>
                <td className="max-w-md text-xs text-slate-500">
                  {r.isSystem ? (
                    <Badge color="violet">{tr('សិទ្ធិពេញលេញ', 'Full access')}</Badge>
                  ) : r.permissions.length ? (
                    r.permissions
                      .map((p) => `${tr(...(MODULE_LABELS[p.module] || [p.module, p.module]))}: ${p.actions.map((a) => tr(...ACTION_LABELS[a])).join('/')}`)
                      .join(' · ')
                  ) : (
                    '—'
                  )}
                </td>
                <td className="text-right text-slate-400">
                  <ChevronRight className="ml-auto h-4 w-4" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <RoleForm
        role={editing}
        canEdit={can('roles', 'update')}
        canDelete={can('roles', 'delete')}
        onClose={() => setEditing(null)}
        onDelete={async (r) => {
          setEditing(null);
          await remove(r);
        }}
        onSaved={load}
      />
    </div>
  );
}

function RoleForm({ role, canEdit, canDelete, onClose, onDelete, onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const [name, setName] = useState('');
  const { errors, setErrors } = useFieldErrors();
  const [description, setDescription] = useState('');
  const [perm, setPerm] = useState({}); // module -> Set(actions)
  const isNew = !role?._id;
  const readOnly = !!role?.isSystem || (!isNew && !canEdit);

  useEffect(() => {
    if (!role) return;
    setErrors({});
    setName(role.name);
    setDescription(role.description || '');
    setPerm(
      role.isSystem
        ? Object.fromEntries(MODULES.map((m) => [m, new Set(ACTIONS)]))
        : Object.fromEntries((role.permissions || []).map((p) => [p.module, new Set(p.actions)])),
    );
  }, [role, setErrors]);

  const has = (m, a) => perm[m]?.has(a);
  const toggle = (m, a) =>
    setPerm((p) => {
      const s = new Set(p[m] || []);
      if (s.has(a)) {
        s.delete(a);
        if (a === 'read') s.clear(); // no other action makes sense without read
      } else {
        s.add(a);
        s.add('read');
      }
      return { ...p, [m]: s };
    });
  const toggleRow = (m) => setPerm((p) => ({ ...p, [m]: ACTIONS.every((a) => p[m]?.has(a)) ? new Set() : new Set(ACTIONS) }));

  const submit = async (e) => {
    e.preventDefault();
    const permissions = Object.entries(perm)
      .map(([module, s]) => ({ module, actions: [...s] }))
      .filter((p) => p.actions.length);
    const check = checkForm(roleSchema, { name, description, permissions });
    setErrors(check.errors);
    if (!check.ok) return toast.error(check.message);
    try {
      if (role._id) await rolesApi.update(role._id, { name, description, permissions });
      else await rolesApi.create({ name, description, permissions });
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
      open={!!role}
      onClose={onClose}
      size="lg"
      title={isNew ? tr('បន្ថែមតួនាទី', 'Add role') : readOnly ? role?.name : tr('កែប្រែតួនាទី', 'Edit role')}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {!isNew && !role?.isSystem && canDelete ? (
            <button type="button" className="btn-secondary text-rose-600 hover:bg-rose-50" onClick={() => onDelete?.(role)}>
              <Trash2 className="h-4 w-4" /> {tr('លុបតួនាទី', 'Delete role')}
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              {readOnly ? tr('បិទ', 'Close') : tr('បោះបង់', 'Cancel')}
            </button>
            {!readOnly && (
              <button className="btn-primary" form="role-form">
                {tr('រក្សាទុក', 'Save')}
              </button>
            )}
          </div>
        </div>
      }
    >
      <form id="role-form" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={tr('ឈ្មោះតួនាទី', 'Role name')} required error={errors.name}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={tr('បញ្ចូលឈ្មោះតួនាទី', 'Enter role name')} required maxLength={MAX.short} disabled={readOnly} autoFocus={!readOnly} />
          </Field>
          <Field label={tr('ការពិពណ៌នា', 'Description')} error={errors.description}>
            <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={tr('ការពិពណ៌នាសង្ខេប...', 'Short description...')} maxLength={MAX.text} disabled={readOnly} />
          </Field>
        </div>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="table">
            <thead>
              <tr>
                <th>{tr('ផ្នែក', 'Section')}</th>
                {ACTIONS.map((a) => (
                  <th key={a} className="text-center">
                    {tr(...ACTION_LABELS[a])}
                  </th>
                ))}
                <th className="text-center">{tr('ទាំងអស់', 'All')}</th>
              </tr>
            </thead>
            <tbody>
              {MODULES.map((m) => (
                <tr key={m}>
                  <td className="font-medium">{tr(...MODULE_LABELS[m])}</td>
                  {ACTIONS.map((a) => (
                    <td key={a} className="text-center">
                      <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!!has(m, a)} onChange={() => toggle(m, a)} disabled={readOnly} aria-label={`${m} ${a}`} />
                    </td>
                  ))}
                  <td className="text-center">
                    <input type="checkbox" className="h-4 w-4" checked={ACTIONS.every((a) => has(m, a))} onChange={() => toggleRow(m)} disabled={readOnly} aria-label={`${m} all`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </form>
    </Modal>
  );
}
