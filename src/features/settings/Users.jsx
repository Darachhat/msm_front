import { ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { users as usersApi } from '@/lib/backend';
import Select from '@/components/ui/Select';
import { Badge, Empty, Field, Modal, TableSkeleton } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { useToast } from '@/app/ToastContext';
import TelegramIcon from '@/components/brand/TelegramIcon';
import usePasswordPolicy from '@/features/auth/usePasswordPolicy';
import { fmtDateTime } from '@/lib/dates';
import { checkForm, serverFieldErrors, useFieldErrors } from '@/lib/validation';
import { MAX, userCreateSchema, userUpdateSchema } from '@shared/schemas/index.js';

export default function Users() {
  const { tr } = useLang();
  const { can, user: me } = useAuth();
  const { tableLayout } = usePreferences();
  const isClassic = tableLayout === 'classic';
  const toast = useToast();
  const confirm = useConfirm();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [u, r] = await Promise.all([usersApi.list(), usersApi.roleOptions()]);
      setUsers(u.items);
      setRoles(r.items);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (u) => {
    const ok = await confirm({
      title: tr('លុបអ្នកប្រើ', 'Delete user'),
      message: tr(`លុបអ្នកប្រើ "${u.username}"?`, `Delete user "${u.username}"?`),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await usersApi.remove(u.id);
      toast(tr('បានលុប', 'Deleted'));
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between border-b border-slate-200 p-4">
        <div className="text-sm text-slate-500">{tr('គណនីដែលអាចចូលប្រើប្រព័ន្ធ', 'Accounts that can sign in')}</div>
        {can('users', 'create') && (
          <button className="btn-primary" onClick={() => setEditing({})}>
            <Plus className="h-4 w-4" /> {tr('បន្ថែមអ្នកប្រើ', 'Add user')}
          </button>
        )}
      </div>
      {loading ? (
        <TableSkeleton rows={6} cols={5} className="border-0 shadow-none" />
      ) : !users.length ? (
        <Empty />
      ) : (
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th className="w-12">{tr('ល.រ', 'No.')}</th>
                {isClassic ? (
                  <>
                    <th>{tr('ឈ្មោះពេញ', 'Full name')}</th>
                    <th>{tr('ឈ្មោះអ្នកប្រើ', 'Username')}</th>
                    <th>{tr('ទូរស័ព្ទ / Telegram', 'Phone / Telegram')}</th>
                  </>
                ) : (
                  <th>{tr('អ្នកប្រើប្រាស់', 'User')}</th>
                )}
                <th>{tr('តួនាទី', 'Role')}</th>
                <th>{tr('ស្ថានភាព', 'Status')}</th>
                <th>{tr('ចូលចុងក្រោយ', 'Last login')}</th>
                <th className="w-10"></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u, idx) => (
                <tr key={u.id} className={`cursor-pointer ${editing?.id && editing.id === u.id ? 'row-active' : ''}`} onClick={() => setEditing(u)}>
                  <td className="text-xs text-slate-500 tabular-nums">{idx + 1}</td>
                  {isClassic ? (
                    <>
                      <td className="whitespace-nowrap">
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                          <span>{u.fullName}</span>
                          {u.id === me.id && <Badge color="blue">{tr('អ្នក', 'You')}</Badge>}
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-xs text-slate-600">@{u.username}</td>
                      <td className="whitespace-nowrap text-xs text-slate-600 tabular-nums">
                        {u.phoneNumber ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span>{u.phoneNumber}</span>
                            {u.telegramLinked && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#229ED9]" title={u.telegramUsername ? `@${u.telegramUsername}` : 'Telegram'}>
                                <TelegramIcon className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </>
                  ) : (
                    <td>
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                        <span>{u.fullName}</span>
                        {u.id === me.id && <Badge color="blue">{tr('អ្នក', 'You')}</Badge>}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">@{u.username}</div>
                    </td>
                  )}
                  <td className="text-sm text-slate-700">{u.role?.name || '—'}</td>
                  <td>
                    {u.isActive ? <Badge color="green">{tr('សកម្ម', 'Active')}</Badge> : <Badge color="red">{tr('បានបិទ', 'Disabled')}</Badge>}
                  </td>
                  <td className="whitespace-nowrap text-xs text-slate-500 tabular-nums">{fmtDateTime(u.lastLoginAt) || '—'}</td>
                  <td className="text-right text-slate-400">
                    <ChevronRight className="ml-auto h-4 w-4" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <UserForm
        user={editing}
        roles={roles}
        canEdit={can('users', 'update')}
        canDelete={can('users', 'delete')}
        onClose={() => setEditing(null)}
        onDelete={async (u) => {
          setEditing(null);
          await remove(u);
        }}
        onSaved={load}
        isSelf={editing?.id === me.id}
      />
    </div>
  );
}

function UserForm({ user, roles, canEdit, canDelete, onClose, onDelete, onSaved, isSelf }) {
  const { tr } = useLang();
  const toast = useToast();
  const [form, setForm] = useState({});
  const { minPasswordLength } = usePasswordPolicy();
  const isNew = !user?.id;
  const readOnly = !isNew && !canEdit;
  const { errors, setErrors } = useFieldErrors();

  useEffect(() => {
    setErrors({});
    if (user)
      setForm({
        fullName: user.fullName || '',
        username: user.username || '',
        phoneNumber: user.phoneNumber || '',
        role: user.role?.id || roles.find((r) => !r.isSystem)?._id || '',
        isActive: user.isActive ?? true,
        password: '',
      });
  }, [user, roles, setErrors]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const body = { ...form };
    if (!body.password) delete body.password;
    const check = checkForm(isNew ? userCreateSchema : userUpdateSchema, body);
    setErrors(check.errors);
    if (!check.ok) return toast.error(check.message);
    try {
      if (isNew) await usersApi.create(body);
      else await usersApi.update(user.id, body);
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
      open={!!user}
      onClose={onClose}
      size="sm"
      title={isNew ? tr('បន្ថែមអ្នកប្រើ', 'Add user') : readOnly ? user?.fullName : tr('កែប្រែអ្នកប្រើ', 'Edit user')}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {!isNew && canDelete && !isSelf ? (
            <button type="button" className="btn-secondary text-rose-600 hover:bg-rose-50" onClick={() => onDelete?.(user)}>
              <Trash2 className="h-4 w-4" /> {tr('លុបអ្នកប្រើ', 'Delete user')}
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              {readOnly ? tr('បិទ', 'Close') : tr('បោះបង់', 'Cancel')}
            </button>
            {!readOnly && (
              <button className="btn-primary" form="user-form">
                {tr('រក្សាទុក', 'Save')}
              </button>
            )}
          </div>
        </div>
      }
    >
      <form id="user-form" onSubmit={submit} className="space-y-4">
        <Field label={tr('ឈ្មោះពេញ', 'Full name')} required error={errors.fullName}>
          <input className="input" value={form.fullName || ''} onChange={set('fullName')} placeholder={tr('បញ្ចូលឈ្មោះពេញ', 'Enter full name')} required maxLength={MAX.name} readOnly={readOnly} autoFocus />
        </Field>
        <Field
          label={tr('ឈ្មោះអ្នកប្រើ (សម្រាប់ចូល)', 'Username (for login)')}
          required
          error={errors.username}
          hint={!isNew ? tr('ឈ្មោះអ្នកប្រើមិនអាចប្តូរបានទេ', 'The username cannot be changed') : undefined}
        >
          <input
            className="input"
            value={form.username || ''}
            onChange={set('username')}
            placeholder="username"
            required
            readOnly={!isNew}
            minLength={3}
            maxLength={50}
            pattern="[A-Za-z0-9._\-]+"
            autoComplete="off"
          />
        </Field>
        <Field
          label={tr('លេខទូរស័ព្ទ (សម្រាប់ Telegram OTP)', 'Phone number (for Telegram OTP)')}
          error={errors.phoneNumber}
          hint={
            user?.telegramLinked
              ? tr(`បានភ្ជាប់ Telegram${user.telegramUsername ? ` (@${user.telegramUsername})` : ''} រួចហើយ`, `Linked to Telegram${user.telegramUsername ? ` (@${user.telegramUsername})` : ''}`)
              : tr('ឧទាហរណ៍៖ 012345678 ឬ +85512345678', 'Example: 012345678 or +85512345678')
          }
        >
          <input
            type="tel"
            className="input tabular-nums"
            value={form.phoneNumber || ''}
            onChange={set('phoneNumber')}
            placeholder="012 345 678"
            maxLength={30}
            readOnly={readOnly}
          />
        </Field>
        <Field label={tr('តួនាទី', 'Role')} required error={errors.role}>
          <Select
            value={form.role || ''}
            onChange={(v) => setForm((f) => ({ ...f, role: v }))}
            disabled={isSelf || readOnly}
            placeholder={tr('ជ្រើសរើសតួនាទី', 'Choose a role')}
            options={roles.map((r) => ({ value: r._id, label: r.name, hint: r.isSystem ? tr('សិទ្ធិពេញលេញ', 'Full access') : undefined }))}
          />
        </Field>
        <Field
          label={isNew ? tr('ពាក្យសម្ងាត់', 'Password') : tr('ពាក្យសម្ងាត់ថ្មី', 'New password')}
          required={isNew}
          error={errors.password}
          hint={
            isNew
              ? tr(`យ៉ាងតិច ${minPasswordLength} តួ`, `At least ${minPasswordLength} characters`)
              : tr('ទុកទទេ បើមិនប្តូរ (ការកំណត់ពាក្យសម្ងាត់ថ្មី នឹងចាកចេញពីឧបករណ៍ផ្សេងៗ)', 'Leave empty to keep the current one (a new password signs the user out everywhere)')
          }
        >
          <input type="password" className="input" value={form.password || ''} onChange={set('password')} placeholder="••••••••" required={isNew} minLength={minPasswordLength} maxLength={MAX.password} readOnly={readOnly} autoComplete="new-password" />
        </Field>
        {!isNew && !isSelf && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!form.isActive} onChange={set('isActive')} disabled={readOnly} /> {tr('អនុញ្ញាតឱ្យចូលប្រព័ន្ធ', 'Account active (can sign in)')}
          </label>
        )}
      </form>
    </Modal>
  );
}
