import { Code2, ExternalLink, Link2, RotateCcw, Save, Send } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import TelegramIcon from '@/components/brand/TelegramIcon';
import { DetailSkeleton, Field } from '@/components/ui';
import { errMsg } from '@/lib/api';
import { telegramSettings } from '@/lib/backend';

const FALLBACK_PRE_TEMPLATE = `{icon} [{level}] {title}
{group} · {time}
────────────────────────────────────
{body}`;

const PLACEHOLDERS = ['{icon}', '{level}', '{title}', '{group}', '{time}', '{actor}', '{summary}', '{body}'];

function renderLivePreview(tpl, { title, topicKey, threadId, groupTitle }) {
  const effective = (tpl || '').trim() || FALLBACK_PRE_TEMPLATE;
  const body = [
    `Event      : ${topicKey || 'SOC_ALERTS'}`,
    `Thread     : ${threadId || 'General'}`,
    `Actor      : @developer`,
    `Status     : ONLINE`,
  ].join('\n');
  const map = {
    '{icon}': '✅',
    '{level}': 'SUCCESS',
    '{title}': title || 'SOC & Security Alerts',
    '{topic_name}': title || 'SOC & Security Alerts',
    '{event_key}': topicKey || 'SOC_ALERTS',
    '{group}': groupTitle || 'KSFH & MSM Integration',
    '{time}': '18/12/2026 17:20:00 ICT',
    '{actor}': '@developer',
    '{summary}': 'តេស្តការភ្ជាប់ប្រព័ន្ធ MSM ជោគជ័យ!',
    '{body}': body,
  };
  return effective.replace(/\{[a-zA-Z0-9_]+\}/g, (m) => (m in map ? map[m] : m));
}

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

function FragmentRow({
  t,
  tr,
  cfg,
  busyTopic,
  isOpen,
  topicPreview,
  defaultPlaceholder,
  onToggleExpand,
  onChangeTopic,
  onSave,
  onTest,
}) {
  return (
    <>
      <tr>
        <td>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-900">{tr(t.name_km, t.name_en)}</span>
            {t.message_template && (
              <span className="font-mono text-[10px] font-semibold text-[#1D2971]">custom</span>
            )}
          </div>
          <div className="text-xs text-slate-500">{tr(t.description_km, t.description_en)}</div>
        </td>
        <td>
          <input
            type="number"
            className="input w-28 font-mono text-xs tabular-nums"
            placeholder="General"
            value={t.thread_id ?? ''}
            onChange={(e) => onChangeTopic({ thread_id: e.target.value })}
          />
        </td>
        <td className="text-center">
          <Switch
            checked={Boolean(t.is_enabled)}
            disabled={busyTopic === t.id}
            onChange={(v) => onSave(t, { is_enabled: v })}
          />
        </td>
        <td className="whitespace-nowrap text-right">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              className={`btn-secondary px-2 py-1 text-xs ${isOpen ? 'border-[#1D2971] text-[#1D2971]' : ''}`}
              title={tr('កែសម្រួលទម្រង់ <pre>', 'Edit <pre> template')}
              onClick={onToggleExpand}
            >
              <Code2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              className="btn-secondary px-2.5 py-1 text-xs"
              disabled={busyTopic === t.id}
              onClick={() => onSave(t)}
            >
              <Save className="h-3.5 w-3.5" /> {tr('រក្សាទុក', 'Save')}
            </button>
            <button
              type="button"
              className="btn-secondary px-2.5 py-1 text-xs"
              disabled={busyTopic === `test:${t.event_key}` || !cfg.configured || !cfg.supergroup_chat_id}
              onClick={() => onTest(t)}
            >
              <Send className="h-3.5 w-3.5" /> {tr('តេស្ត', 'Test')}
            </button>
          </div>
        </td>
      </tr>
      {isOpen && (
        <tr className="bg-slate-50/70">
          <td colSpan={4} className="p-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    {tr('ទម្រង់ផ្ទាល់ខ្លួនសម្រាប់ Topic នេះ (ទុកទទេ = ប្រើទម្រង់រួម)', 'Per-topic <pre> override (blank = use global template)')}
                  </span>
                  {t.message_template && (
                    <button
                      type="button"
                      onClick={() => onChangeTopic({ message_template: '' })}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900"
                    >
                      <RotateCcw className="h-3 w-3" /> {tr('លំនាំដើម', 'Reset')}
                    </button>
                  )}
                </div>
                <textarea
                  rows={5}
                  className="input w-full bg-white font-mono text-xs leading-relaxed"
                  value={t.message_template || ''}
                  onChange={(e) => onChangeTopic({ message_template: e.target.value })}
                  placeholder={defaultPlaceholder}
                />
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#0f172a] p-3 text-slate-100">
                <div className="mb-1.5 text-[11px] text-slate-400">
                  {tr('មើលជាមុន (<pre>)', 'Preview (<pre>)')} · <span className="font-mono">{t.event_key}</span>
                </div>
                <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-slate-700/80 bg-slate-900/90 p-2.5 font-mono text-[11px] leading-relaxed text-emerald-100">
                  {topicPreview}
                </pre>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function TelegramSettings() {
  const { tr } = useLang();
  const toast = useToast();

  const [cfg, setCfg] = useState(null);
  const [topics, setTopics] = useState([]);
  const [botToken, setBotToken] = useState('');
  const [oidcClientId, setOidcClientId] = useState('');
  const [oidcClientSecret, setOidcClientSecret] = useState('');
  const [chatId, setChatId] = useState('');
  const [groupTitle, setGroupTitle] = useState('');
  const [otpMins, setOtpMins] = useState(5);
  const [defaultTemplate, setDefaultTemplate] = useState('');
  const [expandedTopicId, setExpandedTopicId] = useState('');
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
      setOidcClientId(res?.oidc_client_id || '');
      setDefaultTemplate(res?.default_template || '');
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const globalPreview = useMemo(
    () =>
      renderLivePreview(defaultTemplate || cfg?.system_default_template, {
        title: 'SOC & Security Alerts',
        topicKey: 'SOC_ALERTS',
        threadId: '3',
        groupTitle: groupTitle || cfg?.supergroup_title,
      }),
    [defaultTemplate, cfg?.system_default_template, cfg?.supergroup_title, groupTitle],
  );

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
        login_sso_enabled: cfg.login_sso_enabled,
        notifications_enabled: cfg.notifications_enabled,
        bot_token: botToken.trim() || undefined,
        oidc_client_id: oidcClientId.trim() || undefined,
        oidc_client_secret: oidcClientSecret.trim() || undefined,
        supergroup_chat_id: Number.isFinite(parsedChatId) ? parsedChatId : undefined,
        supergroup_title: groupTitle.trim() || undefined,
        otp_expire_seconds: Math.max(60, Math.min(1800, Number(otpMins || 5) * 60)),
        default_template: defaultTemplate,
      });
      setCfg(updated);
      setTopics(Array.isArray(updated?.topics) ? updated.topics : topics);
      setBotToken('');
      setOidcClientSecret('');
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
        message_template: next.message_template ?? '',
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
            <div>
              <div className="text-sm font-semibold text-slate-900">{tr('ចូលប្រព័ន្ធតាម Telegram SSO', 'Telegram SSO (OIDC)')}</div>
              <div className="text-xs text-slate-500">{tr('ប៊ូតុងចូល ១-ចុច តាម OIDC លើ /login', '1-click OIDC login button on /login')}</div>
            </div>
            <Switch checked={Boolean(cfg.login_sso_enabled)} onChange={(v) => quickToggle('login_sso_enabled', v)} disabled={saving} />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
            <div>
              <div className="text-sm font-semibold text-slate-900">{tr('ចូលប្រព័ន្ធតាម Telegram OTP', 'Telegram Phone OTP')}</div>
              <div className="text-xs text-slate-500">{tr('ផ្ញើលេខកូដ ៦ ខ្ទង់តាម Bot', '6-digit Bot OTP tab on /login')}</div>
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

          <Field
            label={tr('OIDC Client ID (ពី @BotFather → Login Widget)', 'OIDC Client ID (from @BotFather → Login Widget)')}
            hint={tr('លេខសម្គាល់ Bot សម្រាប់ Telegram SSO', 'Numeric Bot Client ID for OIDC SSO')}
          >
            <input
              type="text"
              className="input font-mono text-xs tabular-nums"
              value={oidcClientId}
              onChange={(e) => setOidcClientId(e.target.value)}
              placeholder="9112430965"
            />
          </Field>

          <Field
            label={tr('OIDC Client Secret (អ៊ិនគ្រីបក្នុង DB)', 'OIDC Client Secret (encrypted in DB)')}
            hint={
              cfg.oidc_configured
                ? tr(`បានរក្សាទុក៖ ${cfg.oidc_client_secret_masked} (ទុកទទេ បើមិនប្តូរ)`, `Saved: ${cfg.oidc_client_secret_masked} (leave blank to keep)`)
                : tr('បិទភ្ជាប់ Client Secret ពី @BotFather', 'Paste Client Secret from @BotFather')
            }
          >
            <input
              type="password"
              className="input font-mono text-xs"
              value={oidcClientSecret}
              onChange={(e) => setOidcClientSecret(e.target.value)}
              placeholder="sZOF..."
              autoComplete="off"
            />
          </Field>
        </div>

        {(cfg.webhook_url || cfg.oidc_redirect_uri) && (
          <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-500">
            {cfg.oidc_redirect_uri && <div>OIDC Redirect URI: {cfg.oidc_redirect_uri}</div>}
            {cfg.webhook_url && <div>Bot Webhook: {cfg.webhook_url}</div>}
          </div>
        )}

        {/* Centralized One-for-All <pre> Message Template + Live Preview */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Code2 className="h-4 w-4 text-[#1D2971]" />
                {tr('ទម្រង់សារ Telegram រួម (Centralized <pre>)', 'Centralized Telegram <pre> Template (One-for-All)')}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {tr(
                  'ប្រើសម្រាប់ Topics ទាំងអស់ (រួមទាំង Header ក្នុង <pre>)។ ទុកទទេ ដើម្បីប្រើទម្រង់លំនាំដើមប្រព័ន្ធ។',
                  'Applied to all topics (header included inside <pre>). Leave blank to use system default.',
                )}
              </p>
            </div>
            {defaultTemplate && (
              <button
                type="button"
                onClick={() => setDefaultTemplate('')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {tr('លំនាំដើម', 'Reset default')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <textarea
                rows={5}
                className="input w-full font-mono text-xs leading-relaxed"
                value={defaultTemplate}
                onChange={(e) => setDefaultTemplate(e.target.value)}
                placeholder={cfg.system_default_template || FALLBACK_PRE_TEMPLATE}
              />
              <div className="flex flex-wrap gap-1.5">
                {PLACEHOLDERS.map((ph) => (
                  <button
                    key={ph}
                    type="button"
                    onClick={() => setDefaultTemplate((prev) => `${prev}${prev && !prev.endsWith(' ') && !prev.endsWith('\n') ? ' ' : ''}${ph}`)}
                    className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-600 hover:border-[#1D2971] hover:text-[#1D2971]"
                  >
                    {ph}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#0f172a] p-3.5 text-slate-100 shadow-inner">
              <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                  <TelegramIcon className="h-3.5 w-3.5" />
                  {tr('មើលជាមុនក្នុង Telegram (<pre>)', 'Live Telegram <pre> Preview')}
                </span>
                <span className="font-mono text-[10px] text-slate-400">parse_mode=HTML</span>
              </div>
              <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-slate-700/80 bg-slate-900/90 p-3 font-mono text-[11.5px] leading-relaxed text-emerald-100">
                {globalPreview}
              </pre>
            </div>
          </div>
        </div>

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
                <th className="w-48 text-right">{tr('សកម្មភាព', 'Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {topics.map((t) => {
                const isOpen = expandedTopicId === t.id;
                const topicPreview = renderLivePreview(
                  t.message_template || defaultTemplate || cfg.system_default_template,
                  {
                    title: tr(t.name_km, t.name_en),
                    topicKey: t.event_key,
                    threadId: t.thread_id,
                    groupTitle: groupTitle || cfg.supergroup_title,
                  },
                );
                return (
                  <FragmentRow
                    key={t.id}
                    t={t}
                    tr={tr}
                    cfg={cfg}
                    busyTopic={busyTopic}
                    isOpen={isOpen}
                    topicPreview={topicPreview}
                    defaultPlaceholder={defaultTemplate || cfg.system_default_template || FALLBACK_PRE_TEMPLATE}
                    onToggleExpand={() => setExpandedTopicId(isOpen ? '' : t.id)}
                    onChangeTopic={(patch) =>
                      setTopics((prev) => prev.map((x) => (x.id === t.id ? { ...x, ...patch } : x)))
                    }
                    onSave={saveTopic}
                    onTest={testTopic}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
