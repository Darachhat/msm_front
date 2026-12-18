import { ExternalLink, Link2, Save, Send } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import TelegramIcon from '@/components/brand/TelegramIcon';
import { DetailSkeleton, Field } from '@/components/ui';
import { errMsg } from '@/lib/api';
import { telegramSettings } from '@/lib/backend';

function Switch({ checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? 'bg-[#1D2971]' : 'bg-slate-300'
      }`}
    >
      <span
        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export default function TelegramSettings() {
  const { tr } = useLang();
  const toast = useToast();

  const [cfg, setCfg] = useState(null);
  const [topics, setTopics] = useState([]);
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [groupTitle, setGroupTitle] = useState('');
  const [otpMins, setOtpMins] = useState(5);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [busyTopic, setBusyTopic] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await telegramSettings.get();
      setCfg(res);
      setTopics(Array.isArray(res?.topics) ? res.topics : []);
      setChatId(res?.supergroup_chat_id != null ? String(res.supergroup_chat_id) : '');
      setGroupTitle(res?.supergroup_title || '');
      setOtpMins(Math.max(1, Math.round((res?.otp_expire_seconds || 300) / 60)));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const saveConfig = async (e) => {
    e?.preventDefault?.();
    if (!cfg) return;
    setSaving(true);
    try {
      const parsedChatId = chatId.trim() ? Number(chatId.trim()) : undefined;
      const updated = await telegramSettings.update({
        login_otp_enabled: cfg.login_otp_enabled,
        notifications_enabled: cfg.notifications_enabled,
        bot_token: botToken.trim() || undefined,
        supergroup_chat_id: Number.isFinite(parsedChatId) ? parsedChatId : undefined,
        supergroup_title: groupTitle.trim() || undefined,
        otp_expire_seconds: Math.max(60, Math.min(1800, Number(otpMins || 5) * 60)),
      });
      setCfg(updated);
      setTopics(Array.isArray(updated?.topics) ? updated.topics : topics);
      setBotToken('');
      toast.success(tr('បានរក្សាទុកការកំណត់ Telegram', 'Telegram configuration saved'));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const quickToggle = async (field, nextVal) => {
    setCfg((c) => ({ ...c, [field]: nextVal }));
    try {
      const updated = await telegramSettings.update({ [field]: nextVal });
      setCfg(updated);
      toast.success(tr('បានធ្វើបច្ចុប្បន្នភាព', 'Updated'));
    } catch (err) {
      setCfg((c) => ({ ...c, [field]: !nextVal }));
      toast.error(errMsg(err));
    }
  };

  const registerWebhook = async () => {
    setRegistering(true);
    try {
      const res = await telegramSettings.registerWebhook();
      setCfg((c) => ({
        ...c,
        bot_username: res.bot_username || c.bot_username,
        bot_url: res.bot_url || c.bot_url,
        webhook_url: res.webhook_url || c.webhook_url,
      }));
      toast.success(tr(`បានភ្ជាប់ Webhook ជាមួយ @${res.bot_username} ជោគជ័យ`, `Webhook registered for @${res.bot_username}`));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setRegistering(false);
    }
  };

  const saveTopic = async (t, overrides = {}) => {
    const next = { ...t, ...overrides };
    setBusyTopic(t.id);
    try {
      const threadVal = next.thread_id === '' || next.thread_id == null ? null : Number(next.thread_id);
      const updated = await telegramSettings.updateTopic(t.id, {
        thread_id: Number.isFinite(threadVal) ? threadVal : null,
        is_enabled: Boolean(next.is_enabled),
      });
      setTopics((prev) => prev.map((x) => (x.id === t.id ? updated : x)));
      toast.success(tr('បានរក្សាទុក Topic', 'Topic saved'));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyTopic('');
    }
  };

  const testTopic = async (t) => {
    setBusyTopic(`test:${t.event_key}`);
    try {
      await telegramSettings.testTopic(t.event_key);
      toast.success(tr(`បានផ្ញើសារតេស្តទៅកាន់ ${t.name_km}`, `Test message sent to ${t.name_en}`));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyTopic('');
    }
  };

  if (loading || !cfg) return <DetailSkeleton rows={5} />;

  return (
    <div className="space-y-6">
      {/* Card 1: Bot Credentials, Login OTP toggle & Supergroup */}
      <form onSubmit={saveConfig} className="card space-y-5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <TelegramIcon className="h-10 w-10 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {tr('ការភ្ជាប់ Telegram Bot និង Supergroup', 'Telegram Bot & Supergroup Integration')}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {tr(
                  'គ្រប់គ្រង Bot Token (អ៊ិនគ្រីបក្នុង DB) ការចូលប្រព័ន្ធតាមលេខទូរស័ព្ទ OTP និងការផ្ញើសារជូនដំណឹងទៅ Topics ក្នុង Supergroup',
                  'Manage encrypted Bot credentials, Telegram Phone OTP login, and Supergroup topic alerts',
                )}
              </p>
            </div>
          </div>

          {cfg.bot_url && (
            <a
              href={cfg.bot_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#229ED9] hover:border-[#229ED9]"
            >
              <TelegramIcon className="h-4 w-4" />
              @{cfg.bot_username}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {/* Master Toggles */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
            <div>
              <div className="text-sm font-semibold text-slate-900">{tr('ចូលប្រព័ន្ធតាម Telegram OTP', 'Login with Telegram OTP')}</div>
              <div className="text-xs text-slate-500">{tr('បង្ហាញជម្រើស Telegram OTP លើទំព័រចូលប្រព័ន្ធ', 'Show Telegram OTP option on /login')}</div>
            </div>
            <Switch checked={Boolean(cfg.login_otp_enabled)} onChange={(v) => quickToggle('login_otp_enabled', v)} disabled={saving} />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
            <div>
              <div className="text-sm font-semibold text-slate-900">{tr('ផ្ញើសារជូនដំណឹងទៅ Supergroup', 'Supergroup Notifications')}</div>
              <div className="text-xs text-slate-500">{tr('បើក/បិទ ការផ្ញើសារទៅ Topics ទាំងអស់', 'Master switch for all Supergroup topic alerts')}</div>
            </div>
            <Switch checked={Boolean(cfg.notifications_enabled)} onChange={(v) => quickToggle('notifications_enabled', v)} disabled={saving} />
          </div>
        </div>

        {/* Credentials & Supergroup inputs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label={tr('Bot Token (ពី @BotFather)', 'Bot Token (from @BotFather)')}
            hint={
              cfg.configured
                ? tr(`បានរក្សាទុក៖ ${cfg.bot_token_masked} (ទុកទទេ បើមិនប្តូរ)`, `Saved: ${cfg.bot_token_masked} (leave blank to keep)`)
                : tr('បិទភ្ជាប់ Bot Token រួចចុច រក្សាទុក', 'Paste Bot Token and click Save')
            }
          >
            <input
              type="password"
              className="input font-mono text-xs"
              value={botToken}
              onChange={(e) => setBotToken(e.target.value)}
              placeholder="9112430965:AAH..."
              autoComplete="off"
            />
          </Field>

          <Field
            label={tr('សុពលភាព OTP (នាទី)', 'OTP Expiry (minutes)')}
            hint={tr('លំនាំដើម ៥ នាទី (១ ដល់ ៣០ នាទី)', 'Default 5 minutes (1 to 30 min)')}
          >
            <input
              type="number"
              min={1}
              max={30}
              className="input tabular-nums"
              value={otpMins}
              onChange={(e) => setOtpMins(e.target.value)}
            />
          </Field>

          <Field
            label={tr('Supergroup Chat ID', 'Supergroup Chat ID')}
            hint={tr('វាយ /topicid ក្នុងក្រុម Telegram ដើម្បីទទួលលេខ ID ស្វ័យប្រវត្តិ (ឧ. -100...)', 'Type /topicid in your Supergroup to auto-detect Chat ID & Thread ID')}
          >
            <input
              type="text"
              className="input font-mono text-xs tabular-nums"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="-1001234567890"
            />
          </Field>

          <Field label={tr('ឈ្មោះ Supergroup', 'Supergroup Name')}>
            <input
              type="text"
              className="input"
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              placeholder="KSFH & MSM Integration"
            />
          </Field>
        </div>

        {cfg.webhook_url && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-500">
            Webhook: {cfg.webhook_url}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
          {cfg.configured && (
            <button type="button" className="btn-secondary" disabled={registering || saving} onClick={registerWebhook}>
              <Link2 className="h-4 w-4" />
              {registering ? tr('កំពុងភ្ជាប់...', 'Registering...') : tr('ភ្ជាប់ Webhook', 'Register Webhook')}
            </button>
          )}
          <button type="submit" className="btn-primary" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? tr('កំពុងរក្សាទុក...', 'Saving...') : tr('រក្សាទុកការកំណត់', 'Save settings')}
          </button>
        </div>
      </form>

      {/* Card 2: Supergroup Topics Routing */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            {tr('Supergroup Topics (ការបែងចែកសារជូនដំណឹង)', 'Supergroup Topics Routing')}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {tr(
              'បង្កើត Topics ទាំងនេះក្នុងក្រុម KSFH & MSM Integration រួចវាយ /topicid ក្នុង Topic នីមួយៗដើម្បីយក Thread ID មកដាក់ទីនេះ។',
              'Create these topics in KSFH & MSM Integration, then type /topicid inside each topic to get its Thread ID.',
            )}
          </p>
        </div>

        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{tr('Topic / ប្រភេទសារ', 'Topic')}</th>
                <th className="w-36">{tr('Thread ID', 'Thread ID')}</th>
                <th className="w-24 text-center">{tr('បើក/បិទ', 'Enabled')}</th>
                <th className="w-40 text-right">{tr('សកម្មភាព', 'Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {topics.map((t) => (
                <tr key={t.id}>
                  <td>
                    <div className="text-sm font-medium text-slate-900">{tr(t.name_km, t.name_en)}</div>
                    <div className="text-xs text-slate-500">{tr(t.description_km, t.description_en)}</div>
                  </td>
                  <td>
                    <input
                      type="number"
                      className="input w-28 font-mono text-xs tabular-nums"
                      placeholder="General"
                      value={t.thread_id ?? ''}
                      onChange={(e) =>
                        setTopics((prev) => prev.map((x) => (x.id === t.id ? { ...x, thread_id: e.target.value } : x)))
                      }
                    />
                  </td>
                  <td className="text-center">
                    <Switch
                      checked={Boolean(t.is_enabled)}
                      disabled={busyTopic === t.id}
                      onChange={(v) => saveTopic(t, { is_enabled: v })}
                    />
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        className="btn-secondary px-2.5 py-1 text-xs"
                        disabled={busyTopic === t.id}
                        onClick={() => saveTopic(t)}
                      >
                        <Save className="h-3.5 w-3.5" /> {tr('រក្សាទុក', 'Save')}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary px-2.5 py-1 text-xs"
                        disabled={busyTopic === `test:${t.event_key}` || !cfg.configured || !cfg.supergroup_chat_id}
                        onClick={() => testTopic(t)}
                      >
                        <Send className="h-3.5 w-3.5" /> {tr('តេស្ត', 'Test')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
