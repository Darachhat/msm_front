import { Clock, Copy, Link2, Save, Send, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { appSettings, telegramSettings } from '@/lib/backend';
import { DetailSkeleton, Field } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';

const PRESETS = [
  { value: 2, km: '2 នាទី', en: '2 min' },
  { value: 5, km: '5 នាទី', en: '5 min' },
  { value: 10, km: '10 នាទី', en: '10 min' },
  { value: 15, km: '15 នាទី', en: '15 min' },
  { value: 30, km: '30 នាទី', en: '30 min' },
  { value: 60, km: '60 នាទី', en: '60 min' },
  { value: 0, km: 'បិទ', en: 'Disabled' },
];

export default function SecuritySettings() {
  const { tr } = useLang();
  const { can } = useAuth();
  const toast = useToast();
  const [minutes, setMinutes] = useState(2);
  const [autoAssign, setAutoAssign] = useState(true);
  const [tgCfg, setTgCfg] = useState({ enabled: false, configured: false, bot_token_masked: '', bot_username: '', bot_url: '', webhook_url: '' });
  const [tgTokenInput, setTgTokenInput] = useState('');
  const [savingTg, setSavingTg] = useState(false);
  const [registeringWh, setRegisteringWh] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingAuto, setSavingAuto] = useState(false);

  const editable = can('reportSettings', 'update') || can('users', 'update');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      appSettings.get(),
      telegramSettings.get().catch(() => null),
    ])
      .then(([res, tg]) => {
        const m = Number(res?.idle_timeout_minutes);
        setMinutes(Number.isFinite(m) && m >= 0 ? m : 2);
        setAutoAssign(res?.auto_assign_daily_usage !== false);
        if (tg) setTgCfg(tg);
      })
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  }, [toast]);

  const saveTelegram = async (e) => {
    e?.preventDefault?.();
    setSavingTg(true);
    try {
      const updated = await telegramSettings.update({
        enabled: tgCfg.enabled,
        bot_token: tgTokenInput.trim() || undefined,
      });
      setTgCfg(updated);
      setTgTokenInput('');
      toast.success(tr('បានរក្សាទុកការកំណត់ Telegram Bot', 'Telegram Bot settings saved'));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSavingTg(false);
    }
  };

  const registerTelegramWebhook = async () => {
    setRegisteringWh(true);
    try {
      const res = await telegramSettings.registerWebhook();
      setTgCfg((c) => ({ ...c, bot_username: res.bot_username || c.bot_username, bot_url: res.bot_url || c.bot_url, webhook_url: res.webhook_url || c.webhook_url }));
      toast.success(tr(`បានភ្ជាប់ Webhook ជាមួយ @${res.bot_username} ជោគជ័យ`, `Webhook registered for @${res.bot_username}`));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setRegisteringWh(false);
    }
  };

  const toggleAutoAssign = async () => {
    const next = !autoAssign;
    setSavingAuto(true);
    try {
      await appSettings.update({ auto_assign_daily_usage: next });
      setAutoAssign(next);
      toast.success(
        next
          ? tr('បានបើកការចម្លងការប្រើប្រាស់ស្វ័យប្រវត្តិ', 'Auto-assign next-day usage enabled')
          : tr('បានបិទការចម្លងការប្រើប្រាស់ស្វ័យប្រវត្តិ', 'Auto-assign next-day usage disabled'),
      );
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSavingAuto(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    const val = Math.max(0, Math.min(1440, Math.round(Number(minutes) || 0)));
    setSaving(true);
    try {
      await appSettings.update({ idle_timeout_minutes: val });
      setMinutes(val);
      toast(tr('បានរក្សាទុកការកំណត់សុវត្ថិភាព', 'Security settings saved'));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <DetailSkeleton rows={3} />;

  return (
    <div className="space-y-4">
      <form onSubmit={save} className="card max-w-2xl space-y-5 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#1D2971]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">{tr('ចាកចេញស្វ័យប្រវត្តិពេលគ្មានសកម្មភាព', 'Inactivity auto-logout')}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {tr(
                'ប្រព័ន្ធនឹងចាកចេញពីគណនីដោយស្វ័យប្រវត្តិសម្រាប់អ្នកប្រើទាំងអស់ បើគ្មានសកម្មភាពតាមរយៈពេលដែលបានកំណត់។ កំណត់ 0 ដើម្បីបិទ។',
                'Automatically sign out all users after no activity for the configured duration. Set to 0 to disable.',
              )}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => {
              const active = Number(minutes) === p.value;
              return (
                <button
                  key={p.value}
                  type="button"
                  disabled={!editable}
                  onClick={() => setMinutes(p.value)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-[#1D2971] bg-[#1D2971] text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  } disabled:opacity-50`}
                >
                  {tr(p.km, p.en)}
                </button>
              );
            })}
          </div>

          <Field
            label={tr('រយៈពេលគ្មានសកម្មភាព (នាទី)', 'Inactivity timeout (minutes)')}
            hint={
              Number(minutes) === 0
                ? tr('កំពុងបិទការចាកចេញស្វ័យប្រវត្តិ', 'Auto-logout is currently disabled')
                : tr(`អ្នកប្រើនឹងត្រូវចាកចេញស្វ័យប្រវត្តិបន្ទាប់ពីគ្មានសកម្មភាព ${minutes} នាទី`, `Users will be signed out automatically after ${minutes} minute(s) of inactivity`)
            }
          >
            <div className="relative max-w-xs">
              <Clock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="number"
                min="0"
                max="1440"
                step="1"
                disabled={!editable}
                className="input pl-9 tabular-nums"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
              />
            </div>
          </Field>
        </div>

        {editable && (
          <div className="flex justify-end border-t border-slate-200 pt-4">
            <button type="submit" className="btn-primary" disabled={saving}>
              <Save className="h-4 w-4" /> {tr('រក្សាទុក', 'Save')}
            </button>
          </div>
        )}
      </form>

      {/* Auto-assign next-day usage toggle */}
      <div className="card max-w-2xl p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#1D2971]">
              <Copy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {tr('ចម្លងការប្រើប្រាស់ឱសថសម្រាប់ថ្ងៃបន្ទាប់ដោយស្វ័យប្រវត្តិ', 'Auto-assign next-day medicine usage')}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {tr(
                  'នៅពេលចាប់ផ្តើមថ្ងៃថ្មី ប្រព័ន្ធនឹងចម្លងការប្រើប្រាស់ឱសថពីម្សិលមិញដោយស្វ័យប្រវត្តិសម្រាប់អ្នកជំងឺដែលកំពុងសម្រាកព្យាបាល និងមិនទាន់មានកំណត់ត្រាសម្រាប់ថ្ងៃនេះ។',
                  "At the start of each new report day, automatically copy yesterday's medicine usage for admitted patients who do not yet have a record today.",
                )}
              </p>
              <div className="mt-2 text-xs font-medium text-slate-600">
                {autoAssign
                  ? tr('ស្ថានភាព៖ កំពុងបើកដំណើរការ', 'Status: Enabled')
                  : tr('ស្ថានភាព៖ បានបិទ (អ្នកនៅតែអាចចុច "ចម្លងពីម្សិលមិញ" ដោយដៃលើទំព័រ ឱសថប្រើប្រាស់)', 'Status: Disabled (Super Admin can still click "Copy yesterday" manually on Usage page)')}
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autoAssign}
            disabled={!editable || savingAuto}
            onClick={toggleAutoAssign}
            className={`relative mt-1 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              autoAssign ? 'bg-[#1D2971]' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                autoAssign ? 'translate-x-5.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Telegram Bot Phone OTP Login */}
      <form onSubmit={saveTelegram} className="card max-w-2xl space-y-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#1D2971]">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {tr('ចូលប្រព័ន្ធតាមលេខទូរស័ព្ទ Telegram OTP', 'Telegram Phone OTP Login')}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {tr(
                  'អនុញ្ញាតឱ្យបុគ្គលិកចូលប្រព័ន្ធដោយបញ្ចូលលេខទូរស័ព្ទ ហើយទទួលលេខកូដ OTP ៦ ខ្ទង់តាម Telegram Bot ដោយឥតគិតថ្លៃ។',
                  'Allow staff to sign in with their phone number and receive a free 6-digit OTP via your Telegram Bot.',
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={tgCfg.enabled}
            disabled={!editable || savingTg}
            onClick={() => setTgCfg((c) => ({ ...c, enabled: !c.enabled }))}
            className={`relative mt-1 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-50 ${
              tgCfg.enabled ? 'bg-[#1D2971]' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                tgCfg.enabled ? 'translate-x-5.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <Field
          label={tr('Telegram Bot Token (ពី @BotFather)', 'Telegram Bot Token (from @BotFather)')}
          hint={
            tgCfg.configured
              ? tr(
                  `បានរក្សាទុក៖ ${tgCfg.bot_token_masked}${tgCfg.bot_username ? ` · @${tgCfg.bot_username}` : ''} (ទុកទទេ បើមិនប្តូរ)`,
                  `Saved: ${tgCfg.bot_token_masked}${tgCfg.bot_username ? ` · @${tgCfg.bot_username}` : ''} (leave blank to keep)`,
                )
              : tr('បិទភ្ជាប់ Bot Token រួចចុច រក្សាទុក និង ភ្ជាប់ Webhook', 'Paste your Bot Token, click Save, then Register Webhook')
          }
        >
          <input
            type="password"
            className="input font-mono text-xs"
            value={tgTokenInput}
            onChange={(e) => setTgTokenInput(e.target.value)}
            placeholder="1234567890:AAH..."
            autoComplete="off"
            disabled={!editable}
          />
        </Field>

        {tgCfg.bot_url && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <div>
              Bot:{' '}
              <a href={tgCfg.bot_url} target="_blank" rel="noreferrer" className="font-semibold text-[#1D2971] underline">
                @{tgCfg.bot_username}
              </a>
            </div>
            {tgCfg.webhook_url && <div className="mt-0.5 truncate font-mono text-[11px] text-slate-500">Webhook: {tgCfg.webhook_url}</div>}
          </div>
        )}

        {editable && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3">
            {tgCfg.configured && (
              <button
                type="button"
                className="btn-secondary"
                disabled={registeringWh || savingTg}
                onClick={registerTelegramWebhook}
              >
                <Link2 className="h-4 w-4" />
                {registeringWh ? tr('កំពុងភ្ជាប់...', 'Registering...') : tr('ភ្ជាប់ Webhook', 'Register Webhook')}
              </button>
            )}
            <button type="submit" className="btn-primary" disabled={savingTg}>
              <Save className="h-4 w-4" />
              {savingTg ? tr('កំពុងរក្សាទុក...', 'Saving...') : tr('រក្សាទុក Telegram', 'Save Telegram')}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
