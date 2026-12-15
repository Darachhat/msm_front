import { AlertTriangle, Bell, CheckCheck, ChevronRight, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { notifications as notificationsApi } from '@/lib/backend';
import { fmtDateTime } from '@/lib/dates';
import { useLang } from '@/app/LangContext';

const ACTION_META = {
  ADD: { icon: Plus, bg: 'bg-emerald-50 text-emerald-700', label: ['បន្ថែម', 'Add'] },
  UPDATE: { icon: Pencil, bg: 'bg-blue-50 text-blue-700', label: ['កែប្រែ', 'Update'] },
  DELETE: { icon: Trash2, bg: 'bg-rose-50 text-rose-700', label: ['លុប', 'Delete'] },
  AUTO_ASSIGN: { icon: Sparkles, bg: 'bg-violet-50 text-violet-700', label: ['ស្វ័យប្រវត្តិ', 'Auto'] },
  OUT_OF_STOCK: { icon: AlertTriangle, bg: 'bg-amber-50 text-amber-700', label: ['អស់ស្តុក', 'Out of stock'] },
};

export default function NotificationBell() {
  const { tr } = useLang();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);

  const load = useCallback(() => {
    notificationsApi
      .list({ action: filter || undefined, limit: 30 })
      .then((res) => {
        setItems(res.items);
        setUnread(res.unreadCount);
      })
      .catch(() => {});
  }, [filter]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    const onEvent = () => load();
    window.addEventListener('msm:notifications', onEvent);
    return () => {
      clearInterval(timer);
      window.removeEventListener('msm:notifications', onEvent);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const markRead = async (n) => {
    if (!n.is_read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      await notificationsApi.markRead(n.id).catch(() => {});
    }
    const target =
      n.action === 'OUT_OF_STOCK'
        ? '/medicines?status=OUT'
        : n.entity_type === 'DISPENSING'
          ? '/usage'
        : n.entity_type === 'PATIENT'
          ? n.action !== 'DELETE' && n.entity_id
            ? `/patients/${n.entity_id}`
            : '/patients'
          : n.entity_type === 'STOCK'
            ? n.entity_id
              ? `/medicines?medicine=${n.entity_id}`
              : '/medicines'
            : null;
    if (target) {
      setOpen(false);
      navigate(target);
    }
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    setUnread(0);
    await notificationsApi.markAllRead().catch(() => {});
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) load();
        }}
        className="relative flex h-9 w-9 items-center justify-center rounded-full bg-slate-100/90 text-slate-600 transition hover:bg-slate-200/80 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        aria-label={tr('ការជូនដំណឹង', 'Notifications')}
        aria-expanded={open}
      >
        <Bell className="h-4.5 w-4.5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
            <span className="text-sm font-semibold text-slate-800">{tr('ការជូនដំណឹង', 'Notifications')}</span>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1D2971] hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> {tr('អានទាំងអស់', 'Mark all read')}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1 border-b border-slate-100 px-3 py-2">
            {[
              { value: '', label: tr('ទាំងអស់', 'All') },
              { value: 'ADD', label: tr('បន្ថែម', 'Add') },
              { value: 'UPDATE', label: tr('កែប្រែ', 'Update') },
              { value: 'DELETE', label: tr('លុប', 'Delete') },
              { value: 'AUTO_ASSIGN', label: tr('ស្វ័យប្រវត្តិ', 'Auto') },
              { value: 'OUT_OF_STOCK', label: tr('អស់ស្តុក', 'Out of stock') },
            ].map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setFilter(t.value)}
                className={`rounded-md px-2 py-1 text-xs font-medium transition ${
                  filter === t.value ? 'bg-[#1D2971] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {!items.length ? (
              <div className="px-4 py-8 text-center text-xs text-slate-400">{tr('មិនមានការជូនដំណឹងទេ', 'No notifications')}</div>
            ) : (
              items.map((n) => {
                const meta = ACTION_META[n.action] || ACTION_META.UPDATE;
                const Icon = meta.icon;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => markRead(n)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
                      n.is_read ? 'opacity-70' : 'bg-blue-50/30'
                    }`}
                  >
                    <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${meta.bg}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-slate-800">{tr(n.title_kh, n.title)}</span>
                        {!n.is_read && <span className="h-2 w-2 shrink-0 rounded-xs bg-blue-600" />}
                      </div>
                      {(n.message_kh || n.message) && (
                        <div className="mt-0.5 text-xs text-slate-600">{tr(n.message_kh || n.message, n.message || n.message_kh)}</div>
                      )}
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                        {n.actor_username && <span>@{n.actor_username}</span>}
                        <span>·</span>
                        <span className="tabular-nums">{fmtDateTime(n.createdAt)}</span>
                      </div>
                    </div>
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300" />
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
