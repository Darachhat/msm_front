import {
  Crown,
  LogOut,
  Mail,
  MoreVertical,
  Settings,
  Shield,
  SlidersHorizontal,
  User,
  UserCog,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConfirm } from '@/app/ConfirmContext';
import { ROLE_LABELS, useLang } from '@/app/LangContext';
import { useAuth } from '@/features/auth/AuthContext';

function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const first = [...parts[0]][0] || '';
  const last = parts.length > 1 ? [...parts[parts.length - 1]][0] || '' : '';
  return (first + last).toUpperCase();
}

export default function ProfileDrawer({ open, onClose, onOpenPreferences, suspended = false }) {
  const titleId = useId();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { tr } = useLang();
  const confirm = useConfirm();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setMenuOpen(false);
      return undefined;
    }
    const onKey = (e) => {
      if (e.key === 'Escape' && !suspended) onClose?.();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, suspended]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  if (!open) return null;

  const displayName = user?.fullNameKh || user?.fullName || user?.username || '';
  const secondaryName = user?.fullNameKh && user?.fullName ? user.fullName : `@${user?.username || ''}`;
  const roleLabel = user?.role?.id && ROLE_LABELS[user.role.id] ? tr(...ROLE_LABELS[user.role.id]) : user?.role?.name || '';

  const go = (path) => {
    setMenuOpen(false);
    onClose?.();
    navigate(path);
  };

  const handleLogout = async () => {
    const ok = await confirm({
      title: tr('ចាកចេញពីប្រព័ន្ធ', 'Sign out'),
      message: tr('តើអ្នកពិតជាចង់ចាកចេញពីគណនីរបស់អ្នកមែនទេ?', 'Are you sure you want to sign out of your account?'),
      confirmLabel: tr('ចាកចេញ', 'Sign out'),
      tone: 'warning',
    });
    if (ok) {
      onClose?.();
      logout();
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-end sm:items-stretch">
      <div
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-[1px] motion-safe:animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="drawer-surface relative flex max-h-[94dvh] w-full flex-col rounded-t-2xl bg-white shadow-2xl motion-safe:animate-sheet-in sm:h-full sm:max-h-full sm:max-w-[560px] sm:rounded-none sm:motion-safe:animate-drawer-in"
      >
        {/* Signature floating external close tab on desktop */}
        <button
          type="button"
          onClick={onClose}
          aria-label={tr('បិទ', 'Close')}
          className="drawer-surface group absolute top-4 right-full hidden h-10 w-10 items-center justify-center rounded-l-full bg-white text-slate-500 shadow-[-4px_2px_12px_rgba(15,23,42,0.16)] transition hover:text-[var(--app-primary)] sm:flex"
        >
          <X className="h-5 w-5 transition-transform duration-150 group-hover:scale-110" />
        </button>

        {/* Scrollable profile content */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          {/* Cover Banner */}
          <div
            className="relative h-44 w-full overflow-hidden rounded-2xl bg-cover bg-center"
            style={{
              backgroundImage:
                'linear-gradient(to bottom, rgba(10, 22, 56, 0.2), rgba(10, 22, 56, 0.4)), url(/profile-cover.svg), linear-gradient(135deg, #0b1c48 0%, #102d71 55%, #1e3a8a 100%)',
            }}
          >
            {/* Mobile close button */}
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('បិទ', 'Close')}
              className="absolute top-3 left-3 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/50 text-white backdrop-blur-sm transition hover:bg-slate-900/70 sm:hidden"
            >
              <X className="h-4.5 w-4.5" />
            </button>

            {/* Top-right cover action buttons */}
            <div className="absolute top-3 right-3 flex items-center gap-2" ref={menuRef}>
              <button
                type="button"
                onClick={() => go('/settings/account')}
                title={tr('គណនីរបស់ខ្ញុំ', 'My account')}
                aria-label={tr('គណនីរបស់ខ្ញុំ', 'My account')}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/50 text-white backdrop-blur-sm transition hover:bg-slate-900/75"
              >
                <User className="h-4.5 w-4.5" />
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                title={tr('ជម្រើសបន្ថែម', 'More options')}
                aria-label={tr('ជម្រើសបន្ថែម', 'More options')}
                aria-expanded={menuOpen}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/50 text-white backdrop-blur-sm transition hover:bg-slate-900/75"
              >
                <MoreVertical className="h-4.5 w-4.5" />
              </button>

              {menuOpen && (
                <div className="drawer-surface absolute top-11 right-0 z-20 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => go('/settings/account')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <UserCog className="h-4 w-4 text-slate-500" />
                    <span>{tr('គណនីរបស់ខ្ញុំ', 'My account')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => go('/settings')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <SlidersHorizontal className="h-4 w-4 text-slate-500" />
                    <span>{tr('ការកំណត់ប្រព័ន្ធ', 'System settings')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenPreferences?.();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Settings className="h-4 w-4 text-slate-500" />
                    <span>{tr('ការកំណត់', 'Settings')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Overlapping avatar + profile header row */}
          <div className="px-2">
            <div className="flex items-start gap-3.5">
              <div className="relative -mt-10 ml-2 shrink-0">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[var(--app-primary)] text-xl font-bold text-white shadow-md ring-4 ring-white dark:ring-slate-900">
                  {initials(user?.fullName || user?.username)}
                </div>
                {user?.role?.isSystem && (
                  <span className="absolute right-0 bottom-0 flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
                    <Crown className="h-3.5 w-3.5 text-[#DDAD01]" fill="#DDAD01" />
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1 pt-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 id={titleId} className="truncate text-base font-bold text-slate-900">
                      {displayName}{' '}
                      <span className="font-normal text-slate-400">({secondaryName})</span>
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Shield className="h-3.5 w-3.5 text-slate-400" />
                        @{user?.username} · {roleLabel}
                      </span>
                      {user?.email && (
                        <>
                          <span>•</span>
                          <span className="inline-flex min-w-0 items-center gap-1 truncate">
                            <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{user.email}</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenPreferences}
                    title={tr('ការកំណត់', 'Settings')}
                    aria-label={tr('ការកំណត់', 'Settings')}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 hover:text-[var(--app-primary)] dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <Settings className="h-4.5 w-4.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Pinned bottom sign-out footer */}
        <div className="shrink-0 border-t border-slate-200 px-4 py-3.5">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/80 px-4 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-950/30"
          >
            <LogOut className="h-4.5 w-4.5" />
            <span>{tr('ចាកចេញ', 'Sign out')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
