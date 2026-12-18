import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronDown,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Menu,
  Pill,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { LANGS } from '@/components/brand/Flags';
import { useProfileMedia } from '@/lib/profileMedia';
import NotificationBell from './NotificationBell';
import PreferencesDrawer from './PreferencesDrawer';
import ProfileDrawer from './ProfileDrawer';
import Logo from '@/components/brand/Logo';
import { PageSkeleton } from '@/components/ui';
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

function LanguageMenu() {
  const { lang, setLang, tr } = useLang();
  const { open, setOpen, ref } = useDropdown();
  const current = LANGS.find((l) => l.code === lang) || LANGS[0];
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-slate-100 dark:hover:bg-slate-800"
        aria-label={tr('ប្ដូរភាសា', 'Change language')}
        aria-expanded={open}
      >
        <current.Flag className="h-4.5 w-6.5 rounded-[3px] shadow-xs ring-1 ring-slate-200" />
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
  const { avatar } = useProfileMedia(user);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-slate-200 ring-2 ring-[var(--app-primary)] transition hover:ring-[var(--app-primary-hover)] focus:outline-none focus-visible:ring-4"
      aria-label={tr('គណនី', 'Account')}
      aria-expanded={open}
    >
      <img src={avatar} alt={user?.fullName || user?.username || 'Profile'} className="h-full w-full object-cover" />
    </button>
  );
}

export default function Layout() {
  const { user, can } = useAuth();
  const { tr } = useLang();
  const { menuType, lightSidebar } = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();
  const [expandedMenu, setExpandedMenu] = useState(() => (location.pathname.startsWith('/medicines') ? '/medicines' : null));
  const [topMenu, setTopMenu] = useState(null);
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);

  // Sync inline dropdown & close top dropdown on route change / Escape
  useEffect(() => {
    setTopMenu(null);
    if (location.pathname.startsWith('/medicines')) setExpandedMenu('/medicines');
  }, [location.pathname, location.search]);
  useEffect(() => {
    if (!topMenu) return undefined;
    const onKey = (e) => e.key === 'Escape' && setTopMenu(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [topMenu]);

  const canSettings = ['users', 'roles', 'loginHistory'].some((m) => can(m)) || user?.role?.id === 'SUPER_ADMIN';
  const canManageAppSettings = user?.role?.id === 'SUPER_ADMIN';

  const nav = [
    { to: '/', icon: LayoutDashboard, label: tr('ផ្ទាំងគ្រប់គ្រង', 'Dashboard'), show: can('dashboard') },
    { to: '/patients', icon: Users, label: tr('អ្នកជំងឺ', 'Patients'), show: can('patients') },
    { to: '/usage', icon: ClipboardList, label: tr('ឱសថប្រើប្រាស់', 'Usage'), show: can('usage') },
    {
      to: '/medicines',
      icon: Pill,
      label: tr('ស្តុកឱសថ', 'Medicines'),
      show: can('medicines'),
      children: [
        { to: '/medicines?scope=daily', icon: CalendarDays, label: tr('ស្តុកប្រចាំថ្ងៃ', 'Daily stock') },
        { to: '/medicines?scope=weekly', icon: CalendarRange, label: tr('ស្តុកប្រចាំសប្តាហ៍', 'Weekly stock') },
      ],
    },
    { to: '/reports', icon: FileText, label: tr('របាយការណ៍ឱសថ', 'Reports'), show: can('reports') },
    { to: '/settings', icon: Settings, label: tr('ការកំណត់', 'Settings'), show: canSettings },
  ].filter((n) => n.show);

  const isParentActive = (to) => (to === '/' ? location.pathname === '/' : location.pathname === to || location.pathname.startsWith(`${to}/`));
  const isChildActive = (to) => {
    const [path, query] = to.split('?');
    if (query) {
      const want = new URLSearchParams(query);
      const have = new URLSearchParams(location.search);
      const onPath = location.pathname === path || location.pathname.startsWith(`${path}/`);
      return onPath && [...want.entries()].every(([k, v]) => (have.get(k) || (k === 'scope' ? 'daily' : '')) === v);
    }
    return location.pathname === path;
  };
  const navigateChild = (cTo) => {
    const [path, query] = cTo.split('?');
    const target =
      path === '/medicines' && location.pathname.startsWith('/medicines/')
        ? `${location.pathname}${query ? `?${query}` : ''}`
        : cTo;
    navigate(target);
  };

  // Slim icon rail (icon above label) with inline dropdown underneath parent
  const compactSidebar = (
    <aside
      className={`relative z-[60] flex h-full w-[92px] shrink-0 flex-col backdrop-blur-md ${
        lightSidebar
          ? 'border-r border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300'
          : 'text-blue-100 shadow-lg'
      }`}
      style={{ background: 'var(--app-sidebar)' }}
    >
      <div className="flex items-center justify-center py-3">
        <Logo
          className={`h-12 w-12 rounded-full bg-white p-1 ${
            lightSidebar ? 'ring-1 ring-slate-200 dark:ring-slate-700' : 'shadow-md shadow-black/25 ring-2 ring-white/20'
          }`}
        />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-2 pb-2">
        {nav.map((item) => {
          const { to, icon: Icon, label, badge, children } = item;
          const active = isParentActive(to);
          const opened = expandedMenu === to;
          const cls = `relative flex w-full flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2.5 text-center text-[0.76rem] leading-tight font-medium transition ${
            active || opened
              ? lightSidebar
                ? 'bg-[#eff6ff] font-semibold text-[#1D2971] dark:bg-slate-800 dark:text-white'
                : 'bg-white/15 text-white shadow-xs'
              : lightSidebar
                ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                : 'text-blue-100/85 hover:bg-white/10 hover:text-white'
          }`;
          const inner = (
            <>
              <Icon className="h-5.5 w-5.5 shrink-0" />
              <span className="line-clamp-2 break-words">{label}</span>
              {children?.length > 0 && (
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${lightSidebar ? 'text-slate-400' : 'text-white/70'} ${opened ? 'rotate-180' : ''}`}
                />
              )}
              {badge > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-md bg-amber-400 px-1 text-[0.625rem] font-bold text-slate-900">
                  {badge}
                </span>
              )}
            </>
          );
          if (children?.length) {
            return (
              <div key={to}>
                <button
                  type="button"
                  className={cls}
                  aria-expanded={opened}
                  onClick={() => setExpandedMenu((cur) => (cur === to ? null : to))}
                >
                  {inner}
                </button>
                {opened && (
                  <div className={`mt-1 space-y-1 rounded-xl p-1 ${lightSidebar ? 'bg-slate-50 dark:bg-slate-800/60' : 'bg-black/20'}`}>
                    {children.map(({ to: cTo, icon: CIcon, label: cLabel }) => {
                      const cActive = isChildActive(cTo);
                      return (
                        <button
                          key={cTo}
                          type="button"
                          title={cLabel}
                          onClick={() => navigateChild(cTo)}
                          className={`flex w-full flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-center text-[0.68rem] leading-tight transition ${
                            cActive
                              ? lightSidebar
                                ? 'bg-[#eff6ff] font-semibold text-[#1D2971] dark:bg-slate-700 dark:text-white'
                                : 'bg-white/20 font-semibold text-white shadow-2xs'
                              : lightSidebar
                                ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700'
                                : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <CIcon className="h-3.5 w-3.5 shrink-0" />
                          <span className="break-words">{cLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }
          return (
            <NavLink key={to} to={to} end={to === '/'} className={cls} onClick={() => setExpandedMenu(null)}>
              {inner}
            </NavLink>
          );
        })}
      </nav>
      <div
        className={`border-t py-2.5 text-center text-[0.6875rem] ${
          lightSidebar ? 'border-slate-200/80 text-slate-400 dark:border-slate-800 dark:text-slate-500' : 'border-white/10 text-white/50'
        }`}
      >
        v1.0.0
      </div>
    </aside>
  );

  // Expanded sidebar (icon + label side-by-side) with inline dropdown underneath parent
  const expandedSidebar = (
    <aside
      className={`relative z-[60] flex h-full w-60 shrink-0 flex-col backdrop-blur-md ${
        lightSidebar
          ? 'border-r border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300'
          : 'text-blue-100 shadow-lg'
      }`}
      style={{ background: 'var(--app-sidebar)' }}
    >
      <div
        className={`flex h-14 items-center gap-3 border-b px-4 ${
          lightSidebar ? 'border-slate-200 dark:border-slate-800' : 'border-white/10'
        }`}
      >
        <Logo
          className={`h-9 w-9 shrink-0 rounded-xl ${
            lightSidebar ? 'ring-1 ring-slate-200 dark:ring-slate-700' : 'shadow-md shadow-black/25 ring-2 ring-white/15'
          }`}
        />
        <span
          className={`text-sm leading-snug font-bold tracking-tight ${
            lightSidebar ? 'text-[#1D2971] dark:text-white' : 'text-white'
          }`}
        >
          {ORG.hospital}
        </span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {nav.map((item) => {
          const { to, icon: Icon, label, badge, children } = item;
          const active = isParentActive(to);
          const opened = expandedMenu === to;
          const cls = `relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
            active || opened
              ? lightSidebar
                ? 'bg-[#eff6ff] font-semibold text-[#1D2971] before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-[var(--app-primary)] dark:bg-slate-800 dark:text-white'
                : 'bg-white/16 text-white shadow-xs before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-[var(--app-accent)]'
              : lightSidebar
                ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
          }`;
          if (children?.length) {
            return (
              <div key={to}>
                <button
                  type="button"
                  className={cls}
                  aria-expanded={opened}
                  onClick={() => setExpandedMenu((cur) => (cur === to ? null : to))}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="flex-1 truncate">{label}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${lightSidebar ? 'text-slate-400' : 'text-white/70'} ${opened ? 'rotate-180' : ''}`}
                  />
                </button>
                {opened && (
                  <div className={`mt-1 ml-4 space-y-1 border-l pl-3 ${lightSidebar ? 'border-slate-200 dark:border-slate-700' : 'border-white/15'}`}>
                    {children.map(({ to: cTo, icon: CIcon, label: cLabel }) => {
                      const cActive = isChildActive(cTo);
                      return (
                        <button
                          key={cTo}
                          type="button"
                          onClick={() => navigateChild(cTo)}
                          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition ${
                            cActive
                              ? lightSidebar
                                ? 'bg-[#eff6ff] font-semibold text-[#1D2971] dark:bg-slate-800 dark:text-white'
                                : 'bg-white/18 font-semibold text-white'
                              : lightSidebar
                                ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                                : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <CIcon className="h-4 w-4 shrink-0" />
                          <span>{cLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }
          return (
            <NavLink key={to} to={to} end={to === '/'} className={cls} onClick={() => setExpandedMenu(null)}>
              <Icon className="h-5 w-5 shrink-0" />
              <span className="flex-1 truncate">{label}</span>
              {badge > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-amber-400 px-1.5 text-[0.6875rem] font-bold text-slate-900">
                  {badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>
      <div
        className={`border-t px-4 py-2.5 text-xs ${
          lightSidebar ? 'border-slate-200/80 text-slate-400 dark:border-slate-800 dark:text-slate-500' : 'border-white/10 text-white/50'
        }`}
      >
        v1.0.0
      </div>
    </aside>
  );

  // Full mobile slide-over drawer
  const mobileDrawer = (
    <aside
      className={`flex h-full w-68 flex-col shadow-2xl backdrop-blur-md ${
        lightSidebar ? 'border-r border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-300' : 'text-blue-100'
      }`}
      style={{ background: 'var(--app-sidebar)' }}
    >
      <div
        className={`flex items-center justify-between border-b px-4 py-4 ${
          lightSidebar ? 'border-slate-200 dark:border-slate-800' : 'border-white/10'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Logo className={`h-10 w-10 shrink-0 rounded-xl ${lightSidebar ? 'ring-1 ring-slate-200' : 'shadow-md'}`} />
          <span className={`text-sm leading-snug font-bold tracking-tight ${lightSidebar ? 'text-[#1D2971] dark:text-white' : 'text-white'}`}>
            {ORG.hospital}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className={`rounded-lg p-1.5 ${lightSidebar ? 'text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800' : 'text-white/80 hover:bg-white/10'}`}
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {nav.map((item) => {
          const { to, icon: Icon, label, badge, children } = item;
          if (children?.length) {
            const active = isParentActive(to);
            return (
              <div key={to} className="space-y-1">
                <div
                  className={`relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                    active
                      ? lightSidebar
                        ? 'bg-[#eff6ff] font-semibold text-[#1D2971] dark:bg-slate-800 dark:text-white'
                        : 'bg-white/12 text-white'
                      : lightSidebar
                        ? 'text-slate-600 dark:text-slate-300'
                        : 'text-blue-100/85'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="flex-1">{label}</span>
                </div>
                <div className={`ml-4 space-y-1 border-l pl-3 ${lightSidebar ? 'border-slate-200 dark:border-slate-700' : 'border-white/15'}`}>
                  {children.map(({ to: cTo, icon: CIcon, label: cLabel }) => {
                    const cActive = isChildActive(cTo);
                    return (
                      <button
                        key={cTo}
                        type="button"
                        onClick={() => {
                          navigateChild(cTo);
                          setOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition ${
                          cActive
                            ? lightSidebar
                              ? 'bg-[#eff6ff] font-semibold text-[#1D2971] dark:bg-slate-800 dark:text-white'
                              : 'bg-white/18 font-semibold text-white'
                            : lightSidebar
                              ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                              : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <CIcon className="h-4 w-4 shrink-0" />
                        <span>{cLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          }
          return (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition ${
                  isActive
                    ? lightSidebar
                      ? 'bg-[#eff6ff] font-semibold text-[#1D2971] before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-[var(--app-primary)] dark:bg-slate-800 dark:text-white'
                      : 'bg-white/16 text-white before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-[var(--app-accent)]'
                    : lightSidebar
                      ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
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
          );
        })}
      </nav>
      <div
        className={`border-t px-4 py-3 text-xs ${
          lightSidebar ? 'border-slate-200/80 text-slate-400 dark:border-slate-800 dark:text-slate-500' : 'border-white/10 text-white/50'
        }`}
      >
        v1.0.0
      </div>
    </aside>
  );

  return (
    <div className="flex h-full">
      {menuType !== 'top' && (
        <div className="no-print hidden lg:block">
          {menuType === 'expanded' ? expandedSidebar : compactSidebar}
        </div>
      )}
      {open && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div className="relative">{mobileDrawer}</div>
          <button type="button" className="flex-1 bg-slate-900/50 backdrop-blur-[1px]" onClick={() => setOpen(false)} aria-label="Close menu" />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean 56px top bar */}
        <header className="app-shell-header no-print sticky top-0 z-30 flex h-13 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-2.5 sm:h-14 sm:px-3 lg:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" className="btn-icon lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <Logo className="h-7.5 w-7.5 shrink-0 rounded-lg lg:hidden" />
            {menuType === 'top' && <Logo className="hidden h-8 w-8 rounded-lg lg:block" />}
            <span className="truncate text-xs font-medium text-slate-700 sm:text-sm">{ORG.department}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <NavLink
              to="/guide"
              title={tr('មគ្គុទ្ទេសក៍', 'Guide')}
              aria-label={tr('មគ្គុទ្ទេសក៍', 'Guide')}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-slate-100 text-[#1D2971] dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{tr('មគ្គុទ្ទេសក៍', 'Guide')}</span>
            </NavLink>
            <NotificationBell />
            <LanguageMenu />
            <UserMenu open={profileOpen} onOpen={() => setProfileOpen(true)} />
          </div>
        </header>

        {menuType === 'top' && (
          <nav
            className={`no-print relative hidden border-b px-5 backdrop-blur-md lg:flex lg:items-center lg:gap-1 ${
              lightSidebar ? 'border-slate-200 dark:border-slate-800' : 'border-white/10'
            }`}
            style={{ background: 'var(--app-sidebar)' }}
          >
            {nav.map((item) => {
              const { to, icon: Icon, label, badge, children } = item;
              if (children?.length) {
                const active = isParentActive(to);
                const opened = topMenu === to;
                return (
                  <div key={to} className="relative">
                    <button
                      type="button"
                      onClick={() => setTopMenu((f) => (f === to ? null : to))}
                      className={`relative flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium transition ${
                        active || opened
                          ? lightSidebar
                            ? 'bg-[#eff6ff] font-semibold text-[#1D2971] after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-t-sm after:bg-[var(--app-primary)] dark:bg-slate-800 dark:text-white'
                            : 'bg-white/15 text-white after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-t-sm after:bg-[var(--app-accent)]'
                          : lightSidebar
                            ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                            : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{label}</span>
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${opened ? 'rotate-180' : ''}`} />
                    </button>
                    {opened && (
                      <div
                        className={`absolute top-full left-0 z-50 mt-1 w-60 overflow-hidden rounded-xl border p-1.5 shadow-2xl ${
                          lightSidebar
                            ? 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                            : 'border-white/15 text-blue-100'
                        }`}
                        style={{ background: 'var(--app-sidebar)' }}
                      >
                        {children.map(({ to: cTo, icon: CIcon, label: cLabel, hint }) => {
                          const cActive = isChildActive(cTo);
                          return (
                            <button
                              key={cTo}
                              type="button"
                              onClick={() => {
                                navigateChild(cTo);
                                setTopMenu(null);
                              }}
                              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition ${
                                cActive
                                  ? lightSidebar
                                    ? 'bg-[#eff6ff] font-semibold text-[#1D2971] dark:bg-slate-800 dark:text-white'
                                    : 'bg-white/16 text-white'
                                  : lightSidebar
                                    ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                                    : 'text-blue-100/90 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              <CIcon className="h-4 w-4 shrink-0" />
                              <div>
                                <div className="text-sm font-medium">{cLabel}</div>
                                {hint && <div className={`text-[11px] ${lightSidebar ? 'text-slate-400' : 'text-white/55'}`}>{hint}</div>}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  onClick={() => setTopMenu(null)}
                  className={({ isActive }) =>
                    `relative flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? lightSidebar
                          ? 'bg-[#eff6ff] font-semibold text-[#1D2971] after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-t-sm after:bg-[var(--app-primary)] dark:bg-slate-800 dark:text-white'
                          : 'bg-white/15 text-white after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-t-sm after:bg-[var(--app-accent)]'
                        : lightSidebar
                          ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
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
              );
            })}
          </nav>
        )}

        <main className="print-area flex-1 overflow-y-auto p-2 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-3 sm:pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:p-4 lg:pb-4">
          <div className="app-shell-surface mx-auto min-h-full rounded-xl bg-white p-3 sm:p-4 lg:p-5 print:rounded-none print:p-0 print:shadow-none">
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </div>
        </main>

        {/* Mobile bottom navigation bar (< lg) */}
        <nav
          aria-label={tr('ម៉ឺនុយទូរស័ព្ទ', 'Mobile navigation')}
          className="no-print fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-1 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-[#111827]/95"
        >
          {nav.slice(0, 4).map((item) => {
            const { to, icon: Icon, label } = item;
            const active = isParentActive(to);
            return (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-center transition ${
                  active ? 'font-semibold text-[#1D2971] dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="w-full truncate text-[10.5px] leading-tight">{label}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-center text-slate-500 transition hover:text-slate-800 dark:text-slate-400"
          >
            <Menu className="h-5 w-5 shrink-0" />
            <span className="w-full truncate text-[10.5px] leading-tight">{tr('ផ្សេងៗ', 'More')}</span>
          </button>
        </nav>
      </div>
      <ProfileDrawer
        open={profileOpen}
        suspended={prefsOpen}
        onClose={() => setProfileOpen(false)}
        onOpenPreferences={() => canManageAppSettings && setPrefsOpen(true)}
      />
      {canManageAppSettings && <PreferencesDrawer open={prefsOpen} onClose={() => setPrefsOpen(false)} />}
    </div>
  );
}
