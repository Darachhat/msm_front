import {
  BookOpen,
  Check,
  ChevronDown,
  ClipboardList,
  Crown,
  FileText,
  LayoutDashboard,
  Menu,
  Pill,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { LANGS } from '@/components/brand/Flags';
import { notifyActivity, usage as usageApi } from '@/lib/backend';
import { todayStr } from '@/lib/dates';
import NotificationBell from './NotificationBell';
import PreferencesDrawer from './PreferencesDrawer';
import ProfileDrawer from './ProfileDrawer';
import Logo, { APP_NAME } from '@/components/brand/Logo';
import { Loading } from '@/components/ui';
import { ORG } from '@/config/org';
import { useAuth } from '@/features/auth/AuthContext';

function useDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const first = [...parts[0]][0] || '';
  const last = parts.length > 1 ? [...parts[parts.length - 1]][0] || '' : '';
  return (first + last).toUpperCase();
}

function LanguageMenu() {
  const { lang, setLang, tr } = useLang();
  const { open, setOpen, ref } = useDropdown();
  const current = LANGS.find((l) => l.code === lang) || LANGS[0];
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition hover:bg-slate-100"
        aria-label={tr('ប្ដូរភាសា', 'Change language')}
        aria-expanded={open}
      >
        <current.Flag className="h-5 w-7 rounded-[3px] shadow-xs ring-1 ring-slate-200" />
        <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {LANGS.map(({ code, label, Flag }) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setLang(code);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-slate-50 ${lang === code ? 'font-semibold text-[#1D2971]' : 'text-slate-700'}`}
            >
              <Flag className="h-4.5 w-6.5 rounded-[2px] ring-1 ring-slate-200" />
              <span className="flex-1">{label}</span>
              {lang === code && <Check className="h-4 w-4 text-[#1D2971]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function UserMenu({ open, onOpen }) {
  const { user } = useAuth();
  const { tr } = useLang();

  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative rounded-xl p-0.5 ring-2 ring-[var(--app-primary)]/70 transition hover:ring-[var(--app-primary-hover)] focus:outline-none focus-visible:ring-4"
      aria-label={tr('គណនី', 'Account')}
      aria-expanded={open}
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--app-primary)] text-xs font-semibold text-white">
        {initials(user?.fullName || user?.username)}
      </span>
      {user?.role?.isSystem && (
        <span className="absolute -right-1 -bottom-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-md bg-white shadow-xs">
          <Crown className="h-3 w-3 text-[#DDAD01]" fill="#DDAD01" />
        </span>
      )}
    </button>
  );
}

export default function Layout() {
  const { can } = useAuth();
  const { tr } = useLang();
  const { menuType } = usePreferences();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [pendingAutoCount, setPendingAutoCount] = useState(0);
  const autoRanRef = useRef('');

  const refreshAutoCount = useCallback(() => {
    if (!can('usage')) return;
    usageApi
      .autoAssignStatus(todayStr())
      .then((s) => setPendingAutoCount(s?.pending_review_count || 0))
      .catch(() => {});
  }, [can]);

  useEffect(() => {
    const today = todayStr();
    if (!can('usage')) return;
    if (can('usage', 'create') && autoRanRef.current !== today) {
      autoRanRef.current = today;
      usageApi
        .autoAssign(today)
        .then((res) => {
          setPendingAutoCount(res?.pending_review_count || 0);
          if (res?.created_count > 0) notifyActivity();
        })
        .catch(() => refreshAutoCount());
    } else {
      refreshAutoCount();
    }
    const onEvent = () => refreshAutoCount();
    window.addEventListener('msm:notifications', onEvent);
    return () => window.removeEventListener('msm:notifications', onEvent);
  }, [can, refreshAutoCount]);

  const nav = [
    { to: '/', icon: LayoutDashboard, label: tr('ផ្ទាំងគ្រប់គ្រង', 'Dashboard'), show: can('dashboard') },
    { to: '/patients', icon: Users, label: tr('អ្នកជំងឺ', 'Patients'), show: can('patients') },
    { to: '/usage', icon: ClipboardList, label: tr('ការប្រើប្រាស់', 'Usage'), show: can('usage'), badge: pendingAutoCount },
    { to: '/medicines', icon: Pill, label: tr('ឱសថ', 'Medicines'), show: can('medicines') },
    { to: '/reports', icon: FileText, label: tr('របាយការណ៍', 'Reports'), show: can('reports') },
    { to: '/settings', icon: Settings, label: tr('ការកំណត់', 'Settings'), show: true },
    { to: '/guide', icon: BookOpen, label: tr('មគ្គុទ្ទេសក៍', 'Guide'), show: true },
  ].filter((n) => n.show);

  // Compact icon-on-top left rail (mirrors cdcService's 125px compact sidebar)
  const compactSidebar = (
    <aside className="flex h-full w-[116px] shrink-0 flex-col text-blue-100 shadow-lg backdrop-blur-md" style={{ background: 'var(--app-sidebar)' }}>
      <div className="flex flex-col items-center justify-center px-2 py-4">
        <Logo className="h-12 w-12 rounded-2xl shadow-md shadow-black/25 ring-2 ring-white/15" />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-2 pb-3">
        {nav.map(({ to, icon: Icon, label, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-center text-xs leading-tight font-medium transition ${
                isActive
                  ? 'bg-white/16 text-white shadow-xs before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-[var(--app-accent)]'
                  : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon className="h-5.5 w-5.5 shrink-0" />
            <span className="line-clamp-2">{label}</span>
            {badge > 0 && (
              <span className="absolute top-1.5 right-2 flex h-4.5 min-w-4.5 items-center justify-center rounded-md bg-amber-400 px-1 text-[0.625rem] font-bold text-slate-900">
                {badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 py-2.5 text-center text-[0.6875rem] text-white/50">v1.0.0</div>
    </aside>
  );

  // Expanded sidebar (icon + label side-by-side)
  const expandedSidebar = (
    <aside className="flex h-full w-60 shrink-0 flex-col text-blue-100 shadow-lg backdrop-blur-md" style={{ background: 'var(--app-sidebar)' }}>
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
        <Logo className="h-10 w-10 rounded-xl shadow-md shadow-black/25 ring-2 ring-white/15" />
        <span className="truncate text-base font-bold tracking-tight text-white">{APP_NAME}</span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {nav.map(({ to, icon: Icon, label, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-white/16 text-white shadow-xs before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-[var(--app-accent)]'
                  : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span className="flex-1 truncate">{label}</span>
            {badge > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-amber-400 px-1.5 text-[0.6875rem] font-bold text-slate-900">
                {badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 px-4 py-2.5 text-xs text-white/50">v1.0.0</div>
    </aside>
  );

  // Full mobile slide-over drawer
  const mobileDrawer = (
    <aside className="flex h-full w-68 flex-col text-blue-100 shadow-2xl backdrop-blur-md" style={{ background: 'var(--app-sidebar)' }}>
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <div className="flex items-center gap-3">
          <Logo className="h-10 w-10 rounded-xl shadow-md" />
          <span className="text-lg font-bold tracking-tight text-white">{APP_NAME}</span>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-white/80 hover:bg-white/10" aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {nav.map(({ to, icon: Icon, label, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition ${
                isActive
                  ? 'bg-white/16 text-white before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-[var(--app-accent)]'
                  : 'text-blue-100/85 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span className="flex-1">{label}</span>
            {badge > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-amber-400 px-1.5 text-[0.6875rem] font-bold text-slate-900">
                {badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 px-4 py-3 text-xs text-white/50">v1.0.0</div>
    </aside>
  );

  return (
    <div className="flex h-full">
      {menuType !== 'top' && (
        <div className="no-print hidden lg:block">{menuType === 'expanded' ? expandedSidebar : compactSidebar}</div>
      )}
      {open && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div className="relative">{mobileDrawer}</div>
          <button type="button" className="flex-1 bg-slate-900/50 backdrop-blur-[1px]" onClick={() => setOpen(false)} aria-label="Close menu" />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean 56px top bar */}
        <header className="app-shell-header no-print sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-3 lg:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" className="btn-icon lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            {menuType === 'top' && <Logo className="hidden h-8 w-8 rounded-lg lg:block" />}
            <span className="truncate text-sm font-medium text-slate-700">{ORG.hospital} - {ORG.department}</span>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <LanguageMenu />
            <UserMenu open={profileOpen} onOpen={() => setProfileOpen(true)} />
          </div>
        </header>

        {menuType === 'top' && (
          <nav className="no-print hidden border-b border-white/10 px-5 backdrop-blur-md lg:flex lg:items-center lg:gap-1" style={{ background: 'var(--app-sidebar)' }}>
            {nav.map(({ to, icon: Icon, label, badge }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `relative flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-white/15 text-white after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-t-sm after:bg-[var(--app-accent)]'
                      : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
                {badge > 0 && (
                  <span className="flex h-4.5 min-w-4.5 items-center justify-center rounded-md bg-amber-400 px-1 text-[0.625rem] font-bold text-slate-900">
                    {badge}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        )}

        <main className="print-area flex-1 overflow-y-auto p-3 lg:p-4">
          <div className="app-shell-surface mx-auto min-h-full rounded-xl bg-white p-4 lg:p-5 print:rounded-none print:p-0 print:shadow-none">
            <Suspense fallback={<Loading />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
      <ProfileDrawer
        open={profileOpen}
        suspended={prefsOpen}
        onClose={() => setProfileOpen(false)}
        onOpenPreferences={() => setPrefsOpen(true)}
      />
      <PreferencesDrawer open={prefsOpen} onClose={() => setPrefsOpen(false)} />
    </div>
  );
}
