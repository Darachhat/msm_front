import {
  Activity,
  AlertTriangle,
  Eye,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Unlock,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { Badge, Empty, Modal, TableSkeleton } from '@/components/ui';
import { errMsg } from '@/lib/api';
import { socApi } from '@/lib/backend';
import { fmtDateTime } from '@/lib/dates';

const WINDOWS = [
  { hours: 1, km: '1 ម៉ោង', en: '1h' },
  { hours: 24, km: '24 ម៉ោង', en: '24h' },
  { hours: 168, km: '7 ថ្ងៃ', en: '7d' },
  { hours: 720, km: '30 ថ្ងៃ', en: '30d' },
];

const REQ_CATS = [
  { value: '', km: 'ទាំងអស់', en: 'All' },
  { value: '401', km: '401 មិនមានសិទ្ធិ', en: '401 Unauth' },
  { value: '403', km: '403 ហាមឃាត់', en: '403 Forbidden' },
  { value: '429', km: '429 កំណត់អត្រា', en: '429 Rate Limit' },
  { value: '5xx', km: '5xx កំហុសម៉ាស៊ីន', en: '5xx Error' },
  { value: 'probe', km: 'Attack Probes', en: 'Attack Probes' },
];

function statusBadgeColor(code) {
  if (!code) return 'slate';
  if (code >= 500) return 'red';
  if (code === 429 || code === 403) return 'amber';
  if (code === 401) return 'violet';
  return 'slate';
}

export default function SocDashboard() {
  const { tr } = useLang();
  const toast = useToast();
  const confirm = useConfirm();

  const [hours, setHours] = useState(24);
  const [subTab, setSubTab] = useState('rate-limits');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [overview, setOverview] = useState(null);
  const [rateLimits, setRateLimits] = useState([]);
  const [requests, setRequests] = useState({ items: [], total: 0 });
  const [authAlerts, setAuthAlerts] = useState({ items: [], total: 0 });
  const [sessions, setSessions] = useState([]);

  const [reqCat, setReqCat] = useState('');
  const [reqSearch, setReqSearch] = useState('');
  const [authSearch, setAuthSearch] = useState('');
  const [sessSearch, setSessSearch] = useState('');
  const [inspectReq, setInspectReq] = useState(null);
  const [busyId, setBusyId] = useState('');

  const loadAll = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const [ov, rl, reqs, alerts, sess] = await Promise.all([
          socApi.overview(hours),
          socApi.rateLimits(),
          socApi.suspiciousRequests({ hours, category: reqCat || undefined, search: reqSearch || undefined, limit: 80 }),
          socApi.authAlerts({ hours, search: authSearch || undefined, limit: 80 }),
          socApi.sessions(sessSearch || undefined),
        ]);
        setOverview(ov);
        setRateLimits(Array.isArray(rl) ? rl : []);
        setRequests(reqs || { items: [], total: 0 });
        setAuthAlerts(alerts || { items: [], total: 0 });
        setSessions(Array.isArray(sess) ? sess : []);
      } catch (e) {
        toast.error(errMsg(e));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [hours, reqCat, reqSearch, authSearch, sessSearch, toast],
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleResetOne = async (item) => {
    setBusyId(`${item.limiter}:${item.key}`);
    try {
      await socApi.resetRateLimit({ limiter: item.limiter, key: item.key });
      toast.success(tr(`បានដោះសោ ${item.key}`, `Reset rate limit for ${item.key}`));
      await loadAll({ silent: true });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusyId('');
    }
  };

  const handleResetAll = async () => {
    const ok = await confirm({
      title: tr('ដោះសោកំណត់អត្រាទាំងអស់', 'Reset all rate limits'),
      message: tr(
        `តើអ្នកចង់សម្អាតកំណត់អត្រាទាំងអស់ (${rateLimits.length} កូនសោ) មែនទេ?`,
        `Clear all ${rateLimits.length} active rate-limit key(s)?`,
      ),
      tone: 'warning',
      icon: Unlock,
      confirmLabel: tr('ដោះសោទាំងអស់', 'Reset all'),
    });
    if (!ok) return;
    setBusyId('ALL');
    try {
      const res = await socApi.resetRateLimit({ reset_all: true });
      toast.success(tr(`បានសម្អាត ${res?.cleared || 0} កូនសោ`, `Cleared ${res?.cleared || 0} key(s)`));
      await loadAll({ silent: true });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusyId('');
    }
  };

  const handleRevokeSession = async (s) => {
    const ok = await confirm({
      title: tr('ផ្តាច់សម័យប្រើប្រាស់', 'Revoke user session'),
      message: tr(
        `ផ្តាច់ការចូលប្រព័ន្ធរបស់ @${s.username} (${s.ip_address || 'IP មិនស្គាល់'})?`,
        `Force logout @${s.username} (${s.ip_address || 'unknown IP'})?`,
      ),
      tone: 'danger',
      icon: LogOut,
      confirmLabel: tr('ផ្តាច់សម័យ', 'Revoke'),
    });
    if (!ok) return;
    setBusyId(s.id);
    try {
      await socApi.revokeSession(s.id);
      toast.success(tr(`បានផ្តាច់សម័យរបស់ @${s.username}`, `Revoked session for @${s.username}`));
      await loadAll({ silent: true });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusyId('');
    }
  };

  const kpis = [
    {
      label: tr('ជាប់កំណត់អត្រា (Rate Locked)', 'Locked Rate Limits'),
      value: overview?.locked_rate_limits ?? 0,
      sub: tr(`កំពុងតាមដាន ${overview?.tracked_rate_limits ?? 0}`, `${overview?.tracked_rate_limits ?? 0} tracked`),
      icon: Lock,
      color: (overview?.locked_rate_limits ?? 0) > 0 ? 'text-rose-600' : 'text-[#1D2971]',
      onClick: () => setSubTab('rate-limits'),
    },
    {
      label: tr('ចូលប្រព័ន្ធបរាជ័យ', 'Failed Logins / Alerts'),
      value: overview?.failed_logins ?? 0,
      sub: WINDOWS.find((w) => w.hours === hours)?.[tr('km', 'en')] || `${hours}h`,
      icon: ShieldAlert,
      color: (overview?.failed_logins ?? 0) > 0 ? 'text-amber-600' : 'text-[#1D2971]',
      onClick: () => setSubTab('auth'),
    },
    {
      label: tr('សំណើគួរឱ្យសង្ស័យ', 'Suspicious Requests'),
      value: overview?.suspicious_requests ?? 0,
      sub: '401 / 403 / 429 / 5xx / Probes',
      icon: AlertTriangle,
      color: (overview?.suspicious_requests ?? 0) > 0 ? 'text-rose-600' : 'text-[#1D2971]',
      onClick: () => setSubTab('requests'),
    },
    {
      label: tr('សម័យប្រើប្រាស់សកម្ម', 'Active Sessions'),
      value: overview?.active_sessions ?? 0,
      sub: tr('អ្នកប្រើកំពុងភ្ជាប់', 'Signed-in sessions'),
      icon: Users,
      color: 'text-emerald-700',
      onClick: () => setSubTab('sessions'),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-[#1D2971]" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {tr('មជ្ឈមណ្ឌលតាមដានសុវត្ថិភាព (SOC)', 'Security Operations Center (SOC)')}
            </h2>
            <p className="text-xs text-slate-500">
              {tr(
                'តាមដានសំណើគួរឱ្យសង្ស័យ ដោះសោកំណត់អត្រា Login និងគ្រប់គ្រងសម័យប្រើប្រាស់ (Super Admin ប៉ុណ្ណោះ)',
                'Monitor suspicious traffic, reset login rate limits, and revoke active sessions (Super Admin only)',
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {WINDOWS.map((w) => (
              <button
                key={w.hours}
                type="button"
                onClick={() => setHours(w.hours)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  hours === w.hours ? 'bg-[#1D2971] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tr(w.km, w.en)}
              </button>
            ))}
          </div>
          <button type="button" className="btn-secondary" disabled={refreshing} onClick={() => loadAll({ silent: true })}>
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            {tr('ផ្ទុកឡើងវិញ', 'Refresh')}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.label}
              type="button"
              onClick={k.onClick}
              className="card flex items-start justify-between p-4 text-left transition hover:border-slate-300"
            >
              <div>
                <div className="text-xs font-medium text-slate-500">{k.label}</div>
                <div className={`mt-1 text-2xl font-bold tabular-nums ${k.color}`}>{k.value}</div>
                <div className="mt-1 text-[11px] text-slate-400">{k.sub}</div>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <Icon className="h-4.5 w-4.5" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Sub-navigation pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'rate-limits', label: `${tr('កំណត់អត្រា', 'Rate Limits')} (${rateLimits.length})` },
          { id: 'requests', label: `${tr('សំណើគួរឱ្យសង្ស័យ', 'Suspicious Requests')} (${requests.total})` },
          { id: 'auth', label: `${tr('ការជូនដំណឹងចូលប្រព័ន្ធ', 'Auth Alerts')} (${authAlerts.total})` },
          { id: 'sessions', label: `${tr('សម័យសកម្ម', 'Active Sessions')} (${sessions.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              subTab === t.id ? 'bg-[#1D2971] text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : (
        <>
          {/* TAB 1: Rate Limits */}
          {subTab === 'rate-limits' && (
            <div className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {tr('កំណត់អត្រាចូលប្រព័ន្ធសកម្ម (Live Rate Limiter)', 'Active Rate-Limit Buckets')}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {tr(
                      'អ្នកអាចដោះសោ IP ឬឈ្មោះអ្នកប្រើដែលជាប់ "Too many login attempts" ភ្លាមៗនៅទីនេះ',
                      'Immediately unlock any IP or username hit by "Too many login attempts"',
                    )}
                  </p>
                </div>
                {rateLimits.length > 0 && (
                  <button type="button" className="btn-secondary text-xs" disabled={busyId === 'ALL'} onClick={handleResetAll}>
                    <RotateCcw className="h-3.5 w-3.5" /> {tr('ដោះសោទាំងអស់', 'Reset all')}
                  </button>
                )}
              </div>
              {!rateLimits.length ? (
                <Empty text={tr('មិនមាន IP ឬគណនីណាជាប់កំណត់អត្រាទេ', 'No rate-limited IPs or accounts right now')} />
              ) : (
                <div className="table-scroll">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{tr('ប្រភេទ', 'Limiter')}</th>
                        <th>{tr('កូនសោ (IP / អ្នកប្រើ)', 'Key (IP / User)')}</th>
                        <th className="text-right">{tr('ចំនួនព្យាយាម', 'Attempts')}</th>
                        <th>{tr('ស្ថានភាព', 'Status')}</th>
                        <th className="text-right">{tr('រង់ចាំនៅសល់', 'Retry After')}</th>
                        <th className="w-32 text-right">{tr('សកម្មភាព', 'Action')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rateLimits.map((rl) => {
                        const rowKey = `${rl.limiter}:${rl.key}`;
                        return (
                          <tr key={rowKey}>
                            <td className="font-mono text-xs uppercase text-slate-600">{rl.limiter}</td>
                            <td className="font-mono text-xs font-medium text-slate-900">{rl.key}</td>
                            <td className="text-right text-xs font-semibold tabular-nums text-slate-800">
                              {rl.attempts} / {rl.max_attempts}
                            </td>
                            <td>
                              <Badge color={rl.is_limited ? 'red' : 'amber'}>
                                {rl.is_limited ? tr('ជាប់សោ', 'LOCKED') : tr('កំពុងតាមដាន', 'TRACKING')}
                              </Badge>
                            </td>
                            <td className="text-right text-xs tabular-nums text-slate-600">
                              {rl.is_limited ? `${rl.retry_after_seconds}s` : `TTL ${rl.ttl_seconds}s`}
                            </td>
                            <td className="text-right">
                              <button
                                type="button"
                                className="btn-secondary px-2.5 py-1 text-xs"
                                disabled={busyId === rowKey}
                                onClick={() => handleResetOne(rl)}
                              >
                                <Unlock className="h-3.5 w-3.5" /> {tr('ដោះសោ', 'Reset')}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Suspicious Requests */}
          {subTab === 'requests' && (
            <div className="space-y-4">
              {overview?.top_suspicious_ips?.length > 0 && (
                <div className="card p-4">
                  <div className="mb-2.5 text-xs font-semibold text-slate-700">
                    {tr('IP គួរឱ្យសង្ស័យច្រើនបំផុត (ចុចដើម្បីច្រោះ)', 'Top Suspicious IPs (click to filter)')}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {overview.top_suspicious_ips.map((item) => (
                      <button
                        key={item.ip}
                        type="button"
                        onClick={() => setReqSearch(item.ip)}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-700 transition hover:border-[#1D2971] hover:text-[#1D2971]"
                      >
                        <span>{item.ip}</span>
                        <span className="font-bold text-rose-600 tabular-nums">{item.total}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {REQ_CATS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => setReqCat(c.value)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                          reqCat === c.value ? 'bg-[#1D2971] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {tr(c.km, c.en)}
                      </button>
                    ))}
                  </div>
                  <div className="relative min-w-[220px]">
                    <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      className="input pl-9 text-xs"
                      value={reqSearch}
                      onChange={(e) => setReqSearch(e.target.value)}
                      placeholder={tr('ស្វែងរក IP, path, trace ID...', 'Search IP, path, trace ID...')}
                    />
                  </div>
                </div>

                {!requests.items?.length ? (
                  <Empty text={tr('មិនមានសំណើគួរឱ្យសង្ស័យទេ', 'No suspicious requests in this time window')} />
                ) : (
                  <div className="table-scroll">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>{tr('ពេលវេលា', 'Time')}</th>
                          <th>{tr('ស្ថានភាព', 'Status')}</th>
                          <th>Method</th>
                          <th>Endpoint</th>
                          <th>Client IP</th>
                          <th className="text-right">ms</th>
                          <th className="w-12"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {requests.items.map((r) => (
                          <tr key={r.id} className="cursor-pointer" onClick={() => setInspectReq(r)}>
                            <td className="whitespace-nowrap text-xs text-slate-600 tabular-nums">{fmtDateTime(r.requested_at)}</td>
                            <td>
                              <Badge color={statusBadgeColor(r.response_code)}>{r.response_code || '—'}</Badge>
                            </td>
                            <td className="font-mono text-xs font-semibold text-slate-700">{r.method}</td>
                            <td className="max-w-[280px] truncate font-mono text-xs text-slate-800" title={r.endpoint}>
                              {r.endpoint}
                            </td>
                            <td className="whitespace-nowrap font-mono text-xs text-slate-600">{r.client_ip || '—'}</td>
                            <td className="text-right text-xs tabular-nums text-slate-500">{r.duration_ms ?? '—'}</td>
                            <td className="text-right">
                              <button type="button" className="btn-icon" title={tr('មើលលម្អិត', 'Inspect')}>
                                <Eye className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Auth Alerts */}
          {subTab === 'auth' && (
            <div className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  {tr('ការចូលប្រព័ន្ធបរាជ័យ និងការជូនដំណឹងសុវត្ថិភាព', 'Failed Logins & Auth Security Alerts')}
                </h3>
                <div className="relative min-w-[220px]">
                  <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    className="input pl-9 text-xs"
                    value={authSearch}
                    onChange={(e) => setAuthSearch(e.target.value)}
                    placeholder={tr('ស្វែងរកអ្នកប្រើ, IP, មូលហេតុ...', 'Search username, IP, detail...')}
                  />
                </div>
              </div>
              {!authAlerts.items?.length ? (
                <Empty text={tr('មិនមានការជូនដំណឹងចូលប្រព័ន្ធបរាជ័យទេ', 'No failed logins or auth alerts')} />
              ) : (
                <div className="table-scroll">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{tr('ពេលវេលា', 'Time')}</th>
                        <th>{tr('អ្នកប្រើ', 'Username')}</th>
                        <th>{tr('ព្រឹត្តិការណ៍', 'Event')}</th>
                        <th>{tr('ស្ថានភាព', 'Status')}</th>
                        <th>IP</th>
                        <th>{tr('ព័ត៌មានលម្អិត', 'Detail')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {authAlerts.items.map((a) => (
                        <tr key={a.id}>
                          <td className="whitespace-nowrap text-xs text-slate-600 tabular-nums">{fmtDateTime(a.created_at)}</td>
                          <td className="font-mono text-xs font-medium text-slate-900">{a.username || '—'}</td>
                          <td className="font-mono text-xs text-slate-700">{a.event_type}</td>
                          <td>
                            <Badge color={a.event_status === 'ALERT' ? 'red' : 'amber'}>{a.event_status}</Badge>
                          </td>
                          <td className="whitespace-nowrap font-mono text-xs text-slate-600">{a.ip_address || '—'}</td>
                          <td className="max-w-[280px] truncate text-xs text-slate-600" title={a.detail || ''}>
                            {a.detail || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Active Sessions */}
          {subTab === 'sessions' && (
            <div className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  {tr('សម័យប្រើប្រាស់សកម្ម (Active Sessions)', 'Active Logged-In Sessions')}
                </h3>
                <div className="relative min-w-[220px]">
                  <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    className="input pl-9 text-xs"
                    value={sessSearch}
                    onChange={(e) => setSessSearch(e.target.value)}
                    placeholder={tr('ស្វែងរកអ្នកប្រើ ឬ IP...', 'Search user or IP...')}
                  />
                </div>
              </div>
              {!sessions.length ? (
                <Empty text={tr('មិនមានសម័យសកម្មទេ', 'No active sessions')} />
              ) : (
                <div className="table-scroll">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{tr('អ្នកប្រើ', 'User')}</th>
                        <th>{tr('តួនាទី', 'Role')}</th>
                        <th>IP</th>
                        <th>{tr('ឧបករណ៍ / Browser', 'Device / Agent')}</th>
                        <th>{tr('ចូលប្រព័ន្ធ', 'Signed In')}</th>
                        <th>{tr('ផុតកំណត់', 'Expires')}</th>
                        <th className="w-28 text-right">{tr('សកម្មភាព', 'Action')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map((s) => (
                        <tr key={s.id}>
                          <td className="whitespace-nowrap">
                            <div className="text-sm font-medium text-slate-900">{s.full_name}</div>
                            <div className="font-mono text-xs text-slate-500">@{s.username}</div>
                          </td>
                          <td className="font-mono text-xs text-slate-600">{s.role_code}</td>
                          <td className="whitespace-nowrap font-mono text-xs text-slate-700">{s.ip_address || '—'}</td>
                          <td className="max-w-[220px] truncate text-xs text-slate-500" title={s.user_agent || ''}>
                            {s.device_name || s.platform || s.user_agent || '—'}
                          </td>
                          <td className="whitespace-nowrap text-xs text-slate-600 tabular-nums">{fmtDateTime(s.created_at)}</td>
                          <td className="whitespace-nowrap text-xs text-slate-600 tabular-nums">{fmtDateTime(s.expires_at)}</td>
                          <td className="text-right">
                            <button
                              type="button"
                              className="btn-secondary px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                              disabled={busyId === s.id}
                              onClick={() => handleRevokeSession(s)}
                            >
                              <LogOut className="h-3.5 w-3.5" /> {tr('ផ្តាច់', 'Revoke')}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Request Inspector Modal */}
      <Modal
        open={Boolean(inspectReq)}
        onClose={() => setInspectReq(null)}
        title={inspectReq ? `${inspectReq.method} ${inspectReq.endpoint}` : ''}
        size="lg"
      >
        {inspectReq && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-4">
              <div>
                <div className="text-slate-400">Status</div>
                <div className="font-semibold text-slate-900">{inspectReq.response_code}</div>
              </div>
              <div>
                <div className="text-slate-400">Client IP</div>
                <div className="font-mono font-semibold text-slate-900">{inspectReq.client_ip || '—'}</div>
              </div>
              <div>
                <div className="text-slate-400">Trace ID</div>
                <div className="truncate font-mono text-slate-700" title={inspectReq.trace_id || ''}>
                  {inspectReq.trace_id || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Time</div>
                <div className="tabular-nums text-slate-700">{fmtDateTime(inspectReq.requested_at)}</div>
              </div>
            </div>
            <div>
              <div className="mb-1 font-semibold text-slate-600">User-Agent</div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 font-mono break-all text-slate-700">
                {inspectReq.user_agent || '—'}
              </div>
            </div>
            {inspectReq.request_body != null && (
              <div>
                <div className="mb-1 font-semibold text-slate-600">Request Body</div>
                <pre className="max-h-40 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-2.5 text-[11px] text-slate-100">
                  {JSON.stringify(inspectReq.request_body, null, 2)}
                </pre>
              </div>
            )}
            {inspectReq.response_body != null && (
              <div>
                <div className="mb-1 font-semibold text-slate-600">Response Body</div>
                <pre className="max-h-48 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-2.5 text-[11px] text-slate-100">
                  {JSON.stringify(inspectReq.response_body, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
