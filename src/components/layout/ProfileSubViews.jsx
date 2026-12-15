import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Fingerprint,
  History,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MonitorSmartphone,
  Pencil,
  Phone,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { useAuth } from '@/features/auth/AuthContext';
import usePasswordPolicy from '@/features/auth/usePasswordPolicy';
import { errMsg } from '@/lib/api';
import { auth, loginHistory as fetchLoginHistory } from '@/lib/backend';
import { fmtDateTime } from '@/lib/dates';

function SubHeader({ title, onBack }) {
  const { tr } = useLang();
  return (
    <div className="relative flex h-14 shrink-0 items-center justify-center border-b border-slate-200 px-12 dark:border-slate-800">
      <button
        type="button"
        onClick={onBack}
        aria-label={tr('ត្រឡប់ក្រោយ', 'Back')}
        className="absolute left-3 flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <ArrowLeft className="h-5 w-5" />
      </button>
      <h2 className="truncate text-base font-bold text-slate-800 dark:text-slate-100">{title}</h2>
    </div>
  );
}

function OutlinedInput({ label, required, icon: Icon, trailing, children }) {
  return (
    <label className="group relative block">
      <span className="pointer-events-none absolute -top-2 left-3 z-10 bg-white px-1.5 text-xs leading-none text-slate-500 transition-colors group-focus-within:text-[#1D2971] dark:bg-[#111827] dark:text-slate-400">
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </span>
      <div className="flex items-center rounded-xl border border-slate-300 bg-white transition hover:border-slate-400 focus-within:border-[#1D2971] focus-within:ring-2 focus-within:ring-[#1D2971]/12 dark:border-slate-700 dark:bg-slate-900">
        {Icon && (
          <Icon className="ml-3.5 h-4.5 w-4.5 shrink-0 text-slate-500 transition-colors group-focus-within:text-[#1D2971]" />
        )}
        {children}
        {trailing}
      </div>
    </label>
  );
}

function parseDeviceLabel(ua = '', platform = '', deviceName = '') {
  if (deviceName) return deviceName;
  const s = ua || '';
  const os = /Windows NT 10/i.test(s)
    ? 'Windows'
    : /Mac OS X/i.test(s)
      ? 'macOS'
      : /Android/i.test(s)
        ? 'Android'
        : /iPhone|iPad/i.test(s)
          ? 'iOS'
          : /Linux/i.test(s)
            ? 'Linux'
            : platform || 'Web';
  const browser = /Edg\//i.test(s)
    ? 'Edge'
    : /Chrome\//i.test(s)
      ? 'Chrome'
      : /Firefox\//i.test(s)
        ? 'Firefox'
        : /Safari\//i.test(s)
          ? 'Safari'
          : '';
  return browser ? `${os} · ${browser}` : os;
}

export function EditProfileView({ avatar, onBack, onOpenAvatarModal }) {
  const { user, setUser } = useAuth();
  const { tr } = useLang();
  const toast = useToast();
  const [form, setForm] = useState({
    fullNameKh: user?.fullNameKh || '',
    fullName: user?.fullName || '',
    email: user?.email || '',
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      toast.error(tr('សូមបញ្ចូលឈ្មោះជាអក្សរឡាតាំង', 'Please enter your Latin name'));
      return;
    }
    setBusy(true);
    try {
      const updated = await auth.updateMe(form);
      setUser(updated);
      toast(tr('បានកែប្រែព័ត៌មានអ្នកប្រើប្រាស់', 'Profile updated'));
      onBack?.();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <SubHeader title={tr('កែប្រែអ្នកប្រើប្រាស់', 'Edit profile')} onBack={onBack} />

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-6">
        {/* Centered circular avatar with camera badge */}
        <div className="mb-7 flex justify-center">
          <button
            type="button"
            onClick={onOpenAvatarModal}
            title={tr('ប្ដូររូបភាពប្រវត្តិរូប', 'Change profile photo')}
            aria-label={tr('ប្ដូររូបភាពប្រវត្តិរូប', 'Change profile photo')}
            className="group relative h-24 w-24 rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1D2971]/30"
          >
            <span className="block h-full w-full overflow-hidden rounded-full bg-slate-200 ring-2 ring-slate-200">
              <img src={avatar} alt={user?.fullName || user?.username || 'Profile'} className="h-full w-full object-cover" />
            </span>
            <span className="absolute right-0 bottom-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#1D2971] bg-white text-[#1D2971] shadow-sm transition group-hover:scale-105 group-hover:bg-[#1D2971] group-hover:text-white">
              <Camera className="h-4 w-4" />
            </span>
          </button>
        </div>

        <h3 className="mb-5 text-sm font-semibold text-slate-700 dark:text-slate-200">{tr('ផ្ទាល់ខ្លួន', 'Personal')}</h3>

        <div className="space-y-5">
          <OutlinedInput label={tr('ឈ្មោះជាភាសាខ្មែរ', 'Name in Khmer')} icon={Pencil}>
            <input
              type="text"
              className="w-full bg-transparent px-3 py-3 text-sm text-slate-900 outline-none dark:text-slate-100"
              value={form.fullNameKh}
              onChange={(e) => setForm((f) => ({ ...f, fullNameKh: e.target.value }))}
              placeholder={tr('ឧ. សុធន រ៉ាឈី', 'Khmer full name')}
              maxLength={255}
            />
          </OutlinedInput>

          <OutlinedInput label={tr('ឈ្មោះជាអក្សរឡាតាំង', 'Name in Latin')} required icon={Pencil}>
            <input
              type="text"
              className="w-full bg-transparent px-3 py-3 text-sm text-slate-900 outline-none dark:text-slate-100"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              placeholder="e.g. System Admin"
              required
              maxLength={255}
            />
          </OutlinedInput>

          <OutlinedInput label={tr('អ៊ីមែល', 'Email')} icon={Mail}>
            <input
              type="email"
              className="w-full bg-transparent px-3 py-3 text-sm text-slate-900 outline-none dark:text-slate-100"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="name@example.com"
              maxLength={255}
            />
          </OutlinedInput>
        </div>
      </div>

      {/* Pinned bottom action bar */}
      <div className="flex shrink-0 items-center justify-end border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-[#1D2971] px-7 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#16215c] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? tr('កំពុងរក្សាទុក...', 'Saving...') : tr('រួចរាល់', 'Done')}
        </button>
      </div>
    </form>
  );
}

export function SecurityView({ onBack, onNavigateView }) {
  const { user } = useAuth();
  const { tr } = useLang();
  const toast = useToast();
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  useEffect(() => {
    let alive = true;
    auth
      .sessions()
      .then((list) => {
        if (alive) setSessions(list);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoadingSessions(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const currentSession = sessions.find((s) => s.isCurrent) || sessions[0];
  const currentDeviceText = currentSession
    ? `${tr('ឥឡូវនេះ', 'Now')}: (${parseDeviceLabel(currentSession.userAgent, currentSession.platform, currentSession.deviceName)})`
    : user?.lastLoginAt
      ? fmtDateTime(user.lastLoginAt)
      : tr('មើលប្រវត្តិចូលប្រព័ន្ធ', 'View sign-in activity');

  const hasEmail = Boolean(user?.email);
  const scorePercent = hasEmail ? 45 : 22;
  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - scorePercent / 100);

  const soonToast = () => toast(tr('មុខងារនេះនឹងដាក់ឱ្យប្រើប្រាស់ឆាប់ៗនេះ', 'This security feature is coming soon'));

  const StatusBadge = ({ done }) =>
    done ? (
      <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-500" />
    ) : (
      <AlertCircle className="h-4.5 w-4.5 shrink-0 text-amber-500" fill="#f59e0b" color="#ffffff" />
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SubHeader title={tr('សុវត្ថិភាព', 'Security')} onBack={onBack} />

      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto bg-slate-50/60 p-4 dark:bg-slate-950/30">
        {/* Security status summary card */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
            <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
              <circle cx="28" cy="28" r={ringRadius} fill="none" stroke="#e2e8f0" strokeWidth="4" />
              <circle
                cx="28"
                cy="28"
                r={ringRadius}
                fill="none"
                stroke={hasEmail ? '#f59e0b' : '#ef4444'}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <span
              className={`absolute flex h-9 w-9 items-center justify-center rounded-full ${
                hasEmail ? 'bg-amber-50 text-amber-500' : 'bg-red-50 text-red-500'
              }`}
            >
              <ShieldCheck className="h-5 w-5" />
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {tr('គណនីរបស់អ្នកមិនទាន់មានសុវត្ថិភាពខ្ពស់!', 'Your account security can be improved!')}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {tr(
                'សូមប្ដូរពាក្យសម្ងាត់ជាប្រចាំ ពិនិត្យឧបករណ៍ដែលកំពុងភ្ជាប់ និងបន្ថែមអ៊ីមែល ដើម្បីការពារគណនីរបស់អ្នក',
                'Update your password regularly, review active devices, and add an email to help protect your account',
              )}
            </p>
          </div>
        </div>

        {/* Credentials group */}
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => onNavigateView('password')}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <Lock className="h-5 w-5 shrink-0 text-slate-600 dark:text-slate-300" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{tr('ពាក្យសម្ងាត់', 'Password')}</div>
              <div className="text-xs text-slate-400">{tr('ចុចដើម្បីផ្លាស់ប្តូរពាក្យសម្ងាត់', 'Click to change your password')}</div>
            </div>
            <StatusBadge done={false} />
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={soonToast}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <KeyRound className="h-5 w-5 shrink-0 text-slate-600 dark:text-slate-300" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{tr('លេខសម្ងាត់មូលដ្ឋាន', 'PIN code')}</div>
            </div>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              {tr('ឆាប់ៗនេះ', 'Soon')}
            </span>
            <StatusBadge done={false} />
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={soonToast}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <Fingerprint className="h-5 w-5 shrink-0 text-slate-600 dark:text-slate-300" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-slate-800 dark:text-slate-100">Passkeys</div>
            </div>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              {tr('ឆាប់ៗនេះ', 'Soon')}
            </span>
            <StatusBadge done={false} />
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </button>
        </div>

        {/* 2FA section */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="px-4 pt-3.5 pb-1.5 text-sm font-bold text-slate-800 dark:text-slate-100">
            {tr('ស្រទាប់សុវត្ថិភាព (2FA)', 'Two-factor authentication (2FA)')}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <button
              type="button"
              onClick={soonToast}
              className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <Phone className="h-4.5 w-4.5 shrink-0 text-slate-600 dark:text-slate-300" />
              <span className="flex-1 text-sm text-slate-800 dark:text-slate-100">{tr('លេខទូរស័ព្ទ', 'Phone number')}</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                {tr('ឆាប់ៗនេះ', 'Soon')}
              </span>
              <StatusBadge done={false} />
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={soonToast}
              className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500 text-white">
                <Send className="h-3 w-3" />
              </span>
              <span className="flex-1 text-sm text-slate-800 dark:text-slate-100">{tr('តេឡេក្រាម', 'Telegram')}</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                {tr('ឆាប់ៗនេះ', 'Soon')}
              </span>
              <StatusBadge done={false} />
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateView('edit')}
              className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <Mail className="h-4.5 w-4.5 shrink-0 text-slate-600 dark:text-slate-300" />
              <div className="min-w-0 flex-1">
                <div className="text-sm text-slate-800 dark:text-slate-100">{tr('អ៊ីមែល', 'Email')}</div>
                {user?.email && <div className="truncate text-xs text-slate-400">{user.email}</div>}
              </div>
              <StatusBadge done={hasEmail} />
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={soonToast}
              className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <ShieldCheck className="h-4.5 w-4.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span className="flex-1 text-sm text-slate-800 dark:text-slate-100">
                {tr('កម្មវិធី Google Authenticator', 'Google Authenticator')}
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                {tr('ឆាប់ៗនេះ', 'Soon')}
              </span>
              <StatusBadge done={false} />
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          </div>
        </div>

        {/* Devices card */}
        <button
          type="button"
          onClick={() => onNavigateView('devices')}
          className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 text-left shadow-2xs transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60"
        >
          <MonitorSmartphone className="h-5 w-5 shrink-0 text-slate-600 dark:text-slate-300" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{tr('ឧបករណ៍', 'Devices')}</div>
            <div className="text-xs text-slate-400">
              {loadingSessions
                ? tr('កំពុងផ្ទុក...', 'Loading...')
                : tr(`${sessions.length} ឧបករណ៍`, `${sessions.length} active device${sessions.length === 1 ? '' : 's'}`)}
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
        </button>

        {/* Login history card */}
        <button
          type="button"
          onClick={() => onNavigateView('history')}
          className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 text-left shadow-2xs transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60"
        >
          <History className="h-5 w-5 shrink-0 text-slate-600 dark:text-slate-300" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{tr('ប្រវត្តិចូល', 'Login history')}</div>
            <div className="truncate text-xs text-slate-400">{currentDeviceText}</div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
        </button>
      </div>
    </div>
  );
}

export function ChangePasswordView({ onBack }) {
  const { tr } = useLang();
  const toast = useToast();
  const { minPasswordLength } = usePasswordPolicy();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [show, setShow] = useState({ current: false, next: false, confirm: false });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (form.newPassword.length < minPasswordLength) {
      toast.error(tr(`ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច ${minPasswordLength} តួ`, `Password must be at least ${minPasswordLength} characters`));
      return;
    }
    if (form.newPassword !== form.confirm) {
      toast.error(tr('ពាក្យសម្ងាត់ថ្មីមិនដូចគ្នា', 'New passwords do not match'));
      return;
    }
    setBusy(true);
    try {
      await auth.changePassword(form);
      toast(tr('បានប្តូរពាក្យសម្ងាត់', 'Password changed'));
      onBack?.();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleBtn = (key) => (
    <button
      type="button"
      onClick={() => setShow((s) => ({ ...s, [key]: !s[key] }))}
      className="mr-2 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
      aria-label={show[key] ? tr('លាក់', 'Hide') : tr('បង្ហាញ', 'Show')}
    >
      {show[key] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <SubHeader title={tr('ផ្លាស់ប្តូរពាក្យសម្ងាត់', 'Change password')} onBack={onBack} />

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-6 sm:px-6">
        <OutlinedInput label={tr('ពាក្យសម្ងាត់បច្ចុប្បន្ន', 'Current password')} required icon={Lock} trailing={toggleBtn('current')}>
          <input
            type={show.current ? 'text' : 'password'}
            className="w-full bg-transparent px-3 py-3 text-sm text-slate-900 outline-none dark:text-slate-100"
            value={form.currentPassword}
            onChange={(e) => setForm((f) => ({ ...f, currentPassword: e.target.value }))}
            autoComplete="current-password"
            required
          />
        </OutlinedInput>

        <OutlinedInput label={tr('ពាក្យសម្ងាត់ថ្មី', 'New password')} required icon={Lock} trailing={toggleBtn('next')}>
          <input
            type={show.next ? 'text' : 'password'}
            className="w-full bg-transparent px-3 py-3 text-sm text-slate-900 outline-none dark:text-slate-100"
            value={form.newPassword}
            onChange={(e) => setForm((f) => ({ ...f, newPassword: e.target.value }))}
            autoComplete="new-password"
            minLength={minPasswordLength}
            required
          />
        </OutlinedInput>

        <OutlinedInput label={tr('បញ្ជាក់ពាក្យសម្ងាត់ថ្មី', 'Confirm new password')} required icon={Lock} trailing={toggleBtn('confirm')}>
          <input
            type={show.confirm ? 'text' : 'password'}
            className="w-full bg-transparent px-3 py-3 text-sm text-slate-900 outline-none dark:text-slate-100"
            value={form.confirm}
            onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))}
            autoComplete="new-password"
            minLength={minPasswordLength}
            required
          />
        </OutlinedInput>

        <p className="text-xs text-slate-500">
          {tr(
            `ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច ${minPasswordLength} តួ។ ឧបករណ៍ផ្សេងទៀតនឹងត្រូវចាកចេញដោយស្វ័យប្រវត្តិ។`,
            `Must be at least ${minPasswordLength} characters. Other active devices will be signed out automatically.`,
          )}
        </p>
      </div>

      <div className="flex shrink-0 items-center justify-end border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-[#1D2971] px-7 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#16215c] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? tr('កំពុងរក្សាទុក...', 'Saving...') : tr('រួចរាល់', 'Done')}
        </button>
      </div>
    </form>
  );
}

export function DevicesView({ onBack, onSignedOutAll }) {
  const { tr } = useLang();
  const toast = useToast();
  const confirm = useConfirm();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    auth
      .sessions()
      .then(setSessions)
      .catch((err) => toast.error(errMsg(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const revoke = async (s) => {
    const ok = await confirm({
      title: tr('ផ្តាច់ឧបករណ៍', 'Revoke device'),
      message: tr('តើអ្នកពិតជាចង់ផ្តាច់ឧបករណ៍នេះមែនទេ?', 'Sign out this device session?'),
      confirmLabel: tr('ផ្តាច់', 'Revoke'),
      tone: 'danger',
    });
    if (!ok) return;
    setBusyId(s.id);
    try {
      await auth.revokeSession(s.id);
      toast(tr('បានផ្តាច់ឧបករណ៍', 'Device revoked'));
      setSessions((prev) => prev.filter((item) => item.id !== s.id));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyId('');
    }
  };

  const revokeAll = async () => {
    const ok = await confirm({
      title: tr('ចាកចេញពីឧបករណ៍ទាំងអស់', 'Sign out all devices'),
      message: tr('អ្នកនឹងត្រូវចូលប្រព័ន្ធម្តងទៀតនៅលើឧបករណ៍នេះផងដែរ។', 'You will also be signed out on this device.'),
      confirmLabel: tr('ចាកចេញទាំងអស់', 'Sign out all'),
      tone: 'danger',
      icon: LogOut,
    });
    if (!ok) return;
    try {
      await auth.logoutAll();
      onSignedOutAll?.();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SubHeader title={tr('ឧបករណ៍', 'Devices')} onBack={onBack} />

      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto bg-slate-50/60 p-4 dark:bg-slate-950/30">
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">{tr('កំពុងផ្ទុក...', 'Loading...')}</div>
        ) : !sessions.length ? (
          <div className="py-10 text-center text-xs text-slate-400">{tr('មិនមានឧបករណ៍សកម្មទេ', 'No active sessions')}</div>
        ) : (
          sessions.map((s) => (
            <div
              key={s.id}
              className="flex items-start gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <MonitorSmartphone className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {parseDeviceLabel(s.userAgent, s.platform, s.deviceName)}
                  </span>
                  {s.isCurrent && (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      {tr('ឧបករណ៍នេះ', 'This device')}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {s.ip || 'localhost'} · {fmtDateTime(s.lastUsedAt || s.createdAt)}
                </div>
              </div>
              {!s.isCurrent && (
                <button
                  type="button"
                  disabled={busyId === s.id}
                  onClick={() => revoke(s)}
                  title={tr('ផ្តាច់', 'Revoke')}
                  aria-label={tr('ផ្តាច់', 'Revoke')}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {sessions.length > 0 && (
        <div className="shrink-0 border-t border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={revokeAll}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/80 px-4 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-950/30"
          >
            <LogOut className="h-4 w-4" />
            <span>{tr('ចាកចេញពីឧបករណ៍ទាំងអស់', 'Sign out all devices')}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function LoginHistoryView({ onBack }) {
  const { user, can } = useAuth();
  const { tr } = useLang();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const load = can('settings')
      ? fetchLoginHistory({ user: user?.id, limit: 20 }).then((res) =>
          (res.items || []).map((h) => ({
            id: h._id,
            ok: h.status === 'SUCCESS',
            status: h.status,
            device: parseDeviceLabel(h.userAgent),
            ip: h.ip,
            time: h.loginAt,
            reason: h.reason,
          })),
        )
      : auth.sessions().then((list) =>
          list.map((s) => ({
            id: s.id,
            ok: true,
            status: 'SUCCESS',
            device: parseDeviceLabel(s.userAgent, s.platform, s.deviceName),
            ip: s.ip,
            time: s.lastUsedAt || s.createdAt,
            reason: '',
          })),
        );

    load
      .then((items) => {
        if (alive) setRows(items);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [can, user?.id]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SubHeader title={tr('ប្រវត្តិចូល', 'Login history')} onBack={onBack} />

      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto bg-slate-50/60 p-4 dark:bg-slate-950/30">
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">{tr('កំពុងផ្ទុក...', 'Loading...')}</div>
        ) : !rows.length ? (
          <div className="py-10 text-center text-xs text-slate-400">{tr('មិនមានប្រវត្តិចូលទេ', 'No login history')}</div>
        ) : (
          rows.map((r) => (
            <div
              key={r.id}
              className="flex items-start gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              <span
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  r.ok ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                }`}
              >
                <History className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{r.device}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      r.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {r.ok ? tr('ជោគជ័យ', 'Success') : tr('បរាជ័យ', 'Failed')}
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {r.ip || 'localhost'} · {fmtDateTime(r.time)}
                </div>
                {r.reason && <div className="mt-1 text-xs text-rose-600">{r.reason}</div>}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
