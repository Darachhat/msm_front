import { CircleHelp, Eye, EyeOff, Info, Lock, MapPin, Phone, User } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLang } from '@/app/LangContext';
import { LANGS } from '@/components/brand/Flags';
import Logo, { APP_NAME, Wordmark } from '@/components/brand/Logo';
import { ORG } from '@/config/org';
import { errMsg } from '@/lib/api';
import { safeRedirect } from '@shared/safeRedirect';
import { useAuth } from './AuthContext';

// Soft, silky white-and-gray wave ribbons matching the clean minimalist auth backdrop.
function WaveBackground() {
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="login-wave-1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#eceff4" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id="login-wave-2" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="50%" stopColor="#e6e9f0" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.8" />
        </linearGradient>
        <linearGradient id="login-wave-3" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#e5e8ef" stopOpacity="0.55" />
          <stop offset="50%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#edf0f5" stopOpacity="0.45" />
        </linearGradient>
      </defs>

      {/* Broad soft silk bands */}
      <path
        d="M-80 190 C 260 40, 560 95, 860 250 C 1130 390, 1320 420, 1520 280 L 1520 -40 L -80 -40 Z"
        fill="url(#login-wave-1)"
      />
      <path
        d="M-80 420 C 240 250, 520 340, 810 500 C 1090 655, 1310 640, 1520 510 L 1520 960 L -80 960 Z"
        fill="url(#login-wave-2)"
      />
      <path
        d="M-80 680 C 260 540, 580 590, 880 730 C 1140 850, 1340 830, 1520 710 L 1520 960 L -80 960 Z"
        fill="url(#login-wave-3)"
      />

      {/* Delicate sweeping highlight curves */}
      <path
        d="M-60 230 C 280 90, 580 140, 880 295 C 1150 435, 1330 455, 1500 325"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3"
        strokeOpacity="0.9"
      />
      <path
        d="M-60 75 C 320 -10, 660 25, 960 170 C 1210 290, 1360 320, 1500 220"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.5"
        strokeOpacity="0.85"
      />
      <path
        d="M-60 560 C 270 435, 570 490, 860 635 C 1130 770, 1330 780, 1500 660"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3"
        strokeOpacity="0.9"
      />
      <path
        d="M260 940 C 520 760, 820 700, 1100 770 C 1290 818, 1410 875, 1500 845"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.5"
        strokeOpacity="0.8"
      />
    </svg>
  );
}

// Material-style outlined input with notched label on the top border and leading icon.
function OutlinedField({ label, icon: Icon, children, trailing }) {
  return (
    <label className="group relative block">
      <span className="pointer-events-none absolute -top-2 left-3 z-10 bg-white px-1.5 text-xs leading-none text-slate-500 transition-colors group-focus-within:text-[#1D2971]">
        {label}
        <span className="ml-0.5 text-rose-500">*</span>
      </span>
      <div className="flex items-center rounded-lg border border-slate-300 bg-white transition hover:border-slate-400 focus-within:border-[#1D2971] focus-within:ring-2 focus-within:ring-[#1D2971]/12">
        <Icon
          className="ml-3.5 h-[18px] w-[18px] shrink-0 text-slate-600 transition-colors group-focus-within:text-[#1D2971]"
          strokeWidth={2}
        />
        {children}
        {trailing}
      </div>
    </label>
  );
}

export default function Login() {
  const { login } = useAuth();
  const { tr, lang, setLang } = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(form.username, form.password);
      navigate(safeRedirect(location.state?.from), { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const nextLang = LANGS.find((l) => l.code !== lang) || LANGS[0];
  const CurrentFlag = (LANGS.find((l) => l.code === lang) || LANGS[0]).Flag;
  const toggle = (p) => setPanel((cur) => (cur === p ? '' : p));

  const panels = {
    forgot: tr(
      'សូមទាក់ទងអ្នកគ្រប់គ្រងប្រព័ន្ធ ដើម្បីកំណត់ពាក្យសម្ងាត់ថ្មី។',
      'Please ask the system administrator to reset your password.',
    ),
    help: tr(
      'ប្រើឈ្មោះអ្នកប្រើ និងពាក្យសម្ងាត់ដែលអ្នកគ្រប់គ្រងបានផ្ដល់ឱ្យ។ បើបញ្ចូលពាក្យសម្ងាត់ខុសច្រើនដង គណនីនឹងត្រូវចាក់សោមួយរយៈ។',
      'Sign in with the username and password given by your administrator. Too many wrong passwords will temporarily lock sign-in.',
    ),
    contact: (
      <>
        <div className="font-medium text-slate-700">{ORG.hospital}</div>
        <div>{ORG.department}</div>
        {ORG.phone && <div className="mt-1">☎ {ORG.phone}</div>}
      </>
    ),
    about: tr(
      `${APP_NAME} — ប្រព័ន្ធគ្រប់គ្រងស្តុក ការប្រើប្រាស់ និងរបាយការណ៍ឱសថ។`,
      `${APP_NAME} — medicine stock, dispensing and reporting system.`,
    ),
  };

  return (
    <div className="relative flex min-h-full flex-col items-center justify-between overflow-hidden bg-[#f2f4f7] px-4 py-5">
      <WaveBackground />

      <div className="h-4 shrink-0" aria-hidden="true" />

      <div className="relative z-10 my-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.08)]">
        <form onSubmit={submit} className="px-6 pt-7 pb-6 sm:px-7">
          {/* Centered brand logo + top-right language flag */}
          <div className="relative mb-8 flex items-center justify-center px-9">
            <div className="flex items-center justify-center gap-2.5 text-center">
              <Logo className="h-9 w-9 shrink-0 rounded-lg" />
              <Wordmark className="text-base leading-snug sm:text-[17px]" />
            </div>
            <button
              type="button"
              onClick={() => setLang(nextLang.code)}
              className="absolute right-0 rounded-[3px] transition hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D2971]/40"
              title={nextLang.label}
              aria-label={tr('ប្ដូរភាសា', 'Change language')}
            >
              <CurrentFlag className="h-[18px] w-[26px] rounded-[2px] shadow-xs ring-1 ring-slate-200" />
            </button>
          </div>

          {error && (
            <div className="mb-5 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <Info className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-5">
            <OutlinedField label={tr('ឈ្មោះអ្នកប្រើ', 'Username')} icon={User}>
              <input
                className="w-full bg-transparent px-3 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
                autoFocus
                autoComplete="username"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                required
              />
            </OutlinedField>

            <OutlinedField
              label={tr('ពាក្យសម្ងាត់', 'Password')}
              icon={Lock}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="mr-2 rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                  aria-label={showPassword ? tr('លាក់ពាក្យសម្ងាត់', 'Hide password') : tr('បង្ហាញពាក្យសម្ងាត់', 'Show password')}
                >
                  {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </button>
              }
            >
              <input
                type={showPassword ? 'text' : 'password'}
                className="w-full bg-transparent px-3 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
                autoComplete="current-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </OutlinedField>
          </div>

          <div className="mt-3 mb-5 flex justify-end">
            <button
              type="button"
              onClick={() => toggle('forgot')}
              className="text-xs font-medium text-[#1D2971] underline underline-offset-4 transition hover:text-[#1E40AF]"
            >
              {tr('ភ្លេចពាក្យសម្ងាត់?', 'Forgot password?')}
            </button>
          </div>

          <button
            className="w-full rounded-lg bg-[#1D2971] py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#16215c] active:bg-[#111a4a] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={busy}
          >
            {busy ? tr('កំពុងចូល...', 'Signing in...') : tr('ចូលប្រព័ន្ធ', 'Sign in')}
          </button>

          {panel && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
              {panels[panel]}
            </div>
          )}
        </form>

        {/* Bottom 3-column utility bar */}
        <div className="grid grid-cols-3 divide-x divide-slate-200/80 border-t border-slate-200/80 bg-[#f8f9fb] text-xs text-slate-600">
          {[
            ['help', CircleHelp, tr('ត្រូវការជំនួយ?', 'Need help?')],
            ['contact', Phone, tr('ទំនាក់ទំនង', 'Contact')],
            ['about', Info, tr('អំពីកម្មវិធី', 'About')],
          ].map(([key, Icon, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key)}
              className={`flex items-center justify-center gap-1.5 px-2 py-3 transition hover:bg-slate-100/80 hover:text-[#1D2971] ${
                panel === key ? 'bg-slate-100/70 font-semibold text-[#1D2971]' : ''
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Bottom hospital location footer */}
      <div className="relative z-10 mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-500">
        <MapPin className="h-3.5 w-3.5 text-[#1D2971]" />
        <span>
          {ORG.hospital} · {ORG.city}
        </span>
      </div>
    </div>
  );
}
