import {
  Camera,
  ImagePlus,
  LogOut,
  Mail,
  MoreVertical,
  RotateCcw,
  Settings,
  Shield,
  SlidersHorizontal,
  SquarePen,
  User,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConfirm } from '@/app/ConfirmContext';
import { ROLE_LABELS, useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { useAuth } from '@/features/auth/AuthContext';
import { useProfileMedia } from '@/lib/profileMedia';
import ChangeAvatarModal from './ChangeAvatarModal';
import ChangeCoverModal from './ChangeCoverModal';
import {
  ChangePasswordView,
  DevicesView,
  EditProfileView,
  LoginHistoryView,
  SecurityView,
} from './ProfileSubViews';

export default function ProfileDrawer({ open, onClose, onOpenPreferences, suspended = false }) {
  const titleId = useId();
  const navigate = useNavigate();
  const { user, logout, setUser, can } = useAuth();
  const canSettings = ['users', 'roles', 'medicineTypes', 'shifts', 'paymentMethods', 'reportSettings', 'loginHistory'].some((m) => can(m));
  const canManageAppSettings = can('reportSettings', 'update');
  const { tr } = useLang();
  const confirm = useConfirm();
  const toast = useToast();
  const [view, setView] = useState('main'); // 'main' | 'edit' | 'security' | 'password' | 'devices' | 'history'
  const [openMenu, setOpenMenu] = useState(''); // '' | 'user' | 'more'
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [coverModalOpen, setCoverModalOpen] = useState(false);
  const actionsRef = useRef(null);
  const {
    avatar,
    cover,
    hasCustomAvatar,
    hasCustomCover,
    setAvatarDataUrl,
    setCoverDataUrl,
    resetAvatar,
    resetCover,
  } = useProfileMedia(user);

  useEffect(() => {
    if (!open) {
      setOpenMenu('');
      setAvatarModalOpen(false);
      setCoverModalOpen(false);
      setView('main');
      return undefined;
    }
    const onKey = (e) => {
      if (e.key !== 'Escape' || suspended || avatarModalOpen || coverModalOpen) return;
      if (view === 'password' || view === 'devices' || view === 'history') {
        setView('security');
      } else if (view !== 'main') {
        setView('main');
      } else {
        onClose?.();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, suspended, avatarModalOpen, coverModalOpen, view]);

  useEffect(() => {
    if (!openMenu) return undefined;
    const onDown = (e) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target)) setOpenMenu('');
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [openMenu]);

  if (!open) return null;

  const displayName = user?.fullNameKh || user?.fullName || user?.username || '';
  const secondaryName = user?.fullNameKh && user?.fullName ? user.fullName : `@${user?.username || ''}`;
  const roleLabel = user?.role?.id && ROLE_LABELS[user.role.id] ? tr(...ROLE_LABELS[user.role.id]) : user?.role?.name || '';

  const go = (path) => {
    setOpenMenu('');
    onClose?.();
    navigate(path);
  };

  const handleResetMedia = () => {
    setOpenMenu('');
    resetAvatar();
    resetCover();
    toast(tr('បានត្រឡប់ទៅរូបភាពដើម', 'Reset to default photos'));
  };

  const handleLogout = async () => {
    const ok = await confirm({
      title: tr('បញ្ជាក់ការចាកចេញ', 'Confirm sign out'),
      message: tr('តើអ្នកប្រាកដថាចង់ចាកចេញពីប្រព័ន្ធមែនទេ?', 'Are you sure you want to sign out of the system?'),
      confirmLabel: tr('ចាកចេញ', 'Sign out'),
      cancelLabel: tr('បោះបង់', 'Cancel'),
      tone: 'danger',
      icon: LogOut,
    });
    if (ok) {
      onClose?.();
      logout();
    }
  };

  const handleSignedOutAll = () => {
    onClose?.();
    setUser(null);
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

        {view === 'edit' && (
          <EditProfileView
            avatar={avatar}
            onBack={() => setView('main')}
            onOpenAvatarModal={() => setAvatarModalOpen(true)}
          />
        )}

        {view === 'security' && (
          <SecurityView onBack={() => setView('main')} onNavigateView={(next) => setView(next)} />
        )}

        {view === 'password' && <ChangePasswordView onBack={() => setView('security')} />}

        {view === 'devices' && (
          <DevicesView onBack={() => setView('security')} onSignedOutAll={handleSignedOutAll} />
        )}

        {view === 'history' && <LoginHistoryView onBack={() => setView('security')} />}

        {view === 'main' && (
          <>
            {/* Scrollable profile content */}
            <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
              {/* Cover Banner (inner clickable button clips image so dropdown menus aren't clipped) */}
              <div className="relative h-44 w-full">
                <button
                  type="button"
                  onClick={() => setCoverModalOpen(true)}
                  title={tr('ប្ដូររូបភាពគម្រប', 'Change cover photo')}
                  aria-label={tr('ប្ដូររូបភាពគម្រប', 'Change cover photo')}
                  className="group absolute inset-0 w-full cursor-pointer overflow-hidden rounded-2xl bg-slate-900 bg-cover bg-center text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)]"
                  style={{ backgroundImage: `url(${cover})` }}
                >
                  <span className="absolute inset-0 bg-slate-900/0 transition group-hover:bg-slate-900/20" />
                  <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-slate-900/65 px-3 py-1.5 text-xs font-medium text-white opacity-0 ring-1 ring-white/25 backdrop-blur-sm transition group-hover:opacity-100">
                    <Camera className="h-3.5 w-3.5" />
                    <span>{tr('ប្ដូររូបភាពគម្រប', 'Change cover')}</span>
                  </span>
                </button>

                {/* Mobile close button */}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={tr('បិទ', 'Close')}
                  className="absolute top-3 left-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/50 text-white ring-1 ring-white/25 backdrop-blur-sm transition hover:bg-slate-900/75 sm:hidden"
                >
                  <X className="h-4.5 w-4.5" />
                </button>

                {/* Top-right cover action buttons */}
                <div className="absolute top-3 right-3 z-20 flex items-center gap-2" ref={actionsRef}>
                  {/* Account Edit / Security dropdown trigger */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenMenu((m) => (m === 'user' ? '' : 'user'))}
                      title={tr('គណនីរបស់ខ្ញុំ', 'My account')}
                      aria-label={tr('គណនីរបស់ខ្ញុំ', 'My account')}
                      aria-expanded={openMenu === 'user'}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/50 text-white ring-1 ring-white/25 backdrop-blur-sm transition hover:bg-slate-900/75"
                    >
                      <User className="h-4.5 w-4.5" />
                    </button>

                    {openMenu === 'user' && (
                      <div className="drawer-surface absolute top-11 right-0 z-30 w-44 overflow-hidden rounded-xl border border-slate-200/90 bg-white py-1.5 shadow-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenu('');
                            setView('edit');
                          }}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <SquarePen className="h-4.5 w-4.5 text-slate-500" />
                          <span>{tr('កែប្រែ', 'Edit')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenu('');
                            setView('security');
                          }}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <Shield className="h-4.5 w-4.5 text-slate-500" />
                          <span>{tr('សុវត្ថិភាព', 'Security')}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* More options dropdown trigger */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenMenu((m) => (m === 'more' ? '' : 'more'))}
                      title={tr('ជម្រើសបន្ថែម', 'More options')}
                      aria-label={tr('ជម្រើសបន្ថែម', 'More options')}
                      aria-expanded={openMenu === 'more'}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/50 text-white ring-1 ring-white/25 backdrop-blur-sm transition hover:bg-slate-900/75"
                    >
                      <MoreVertical className="h-4.5 w-4.5" />
                    </button>

                    {openMenu === 'more' && (
                      <div className="drawer-surface absolute top-11 right-0 z-30 w-56 overflow-hidden rounded-xl border border-slate-200/90 bg-white py-1 shadow-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenu('');
                            setAvatarModalOpen(true);
                          }}
                          className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Camera className="h-4 w-4 text-slate-500" />
                          <span>{tr('ប្ដូររូបភាពប្រវត្តិរូប', 'Change profile photo')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenu('');
                            setCoverModalOpen(true);
                          }}
                          className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <ImagePlus className="h-4 w-4 text-slate-500" />
                          <span>{tr('ប្ដូររូបភាពគម្រប', 'Change cover photo')}</span>
                        </button>
                        {(hasCustomAvatar || hasCustomCover) && (
                          <button
                            type="button"
                            onClick={handleResetMedia}
                            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <RotateCcw className="h-4 w-4 text-slate-500" />
                            <span>{tr('ត្រឡប់ទៅរូបភាពដើម', 'Reset to default')}</span>
                          </button>
                        )}
                        <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                        {canSettings && (
                          <button
                            type="button"
                            onClick={() => go('/settings')}
                            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <SlidersHorizontal className="h-4 w-4 text-slate-500" />
                            <span>{tr('ការកំណត់ប្រព័ន្ធ', 'System settings')}</span>
                          </button>
                        )}
                        {canManageAppSettings && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenu('');
                              onOpenPreferences?.();
                            }}
                            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Settings className="h-4 w-4 text-slate-500" />
                            <span>{tr('ការកំណត់', 'Settings')}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Overlapping circular avatar + profile header row */}
              <div className="px-2">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => setAvatarModalOpen(true)}
                    title={tr('ប្ដូររូបភាពប្រវត្តិរូប', 'Change profile photo')}
                    aria-label={tr('ប្ដូររូបភាពប្រវត្តិរូប', 'Change profile photo')}
                    className="group relative -mt-[52px] ml-1.5 h-[104px] w-[104px] shrink-0 overflow-hidden rounded-full bg-slate-200 shadow-md ring-4 ring-white focus:outline-none focus-visible:ring-[var(--app-primary)] dark:ring-slate-900"
                  >
                    <img src={avatar} alt={displayName || 'Profile'} className="h-full w-full object-cover" />
                    <span className="absolute inset-0 flex items-center justify-center bg-slate-900/45 text-white opacity-0 transition group-hover:opacity-100">
                      <Camera className="h-5 w-5" />
                    </span>
                  </button>

                  <div className="min-w-0 flex-1 pt-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h2 id={titleId} className="truncate text-[15px] leading-snug font-bold text-slate-900">
                          {displayName}{' '}
                          <span className="text-xs font-normal text-slate-400">({secondaryName})</span>
                        </h2>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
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

                      {canManageAppSettings && (
                        <button
                          type="button"
                          onClick={onOpenPreferences}
                          title={tr('ការកំណត់', 'Settings')}
                          aria-label={tr('ការកំណត់', 'Settings')}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 hover:text-[var(--app-primary)] dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        >
                          <Settings className="h-4.5 w-4.5" />
                        </button>
                      )}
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
          </>
        )}
      </div>

      <ChangeAvatarModal
        open={avatarModalOpen}
        onClose={() => setAvatarModalOpen(false)}
        hasCustomAvatar={hasCustomAvatar}
        onSaveDataUrl={setAvatarDataUrl}
        onReset={resetAvatar}
      />

      <ChangeCoverModal
        open={coverModalOpen}
        onClose={() => setCoverModalOpen(false)}
        currentCover={cover}
        hasCustomCover={hasCustomCover}
        onSaveDataUrl={setCoverDataUrl}
        onReset={resetCover}
      />
    </div>
  );
}
