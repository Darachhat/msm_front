import {
  ArrowLeft,
  Check,
  ChevronDown,
  Languages,
  LayoutGrid,
  LayoutPanelLeft,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  Palette,
  PanelLeft,
  PanelTop,
  Sun,
  Table2,
  Type,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useLang } from '@/app/LangContext';
import { FONT_FAMILIES, STYLE_THEMES, usePreferences } from '@/app/PreferencesContext';
import { useToast } from '@/app/ToastContext';
import { LANGS } from '@/components/brand/Flags';
import { useAuth } from '@/features/auth/AuthContext';
import { errMsg } from '@/lib/api';
import { appSettings } from '@/lib/backend';

const FONT_SIZES = [
  { id: 'xs', km: 'តូច (13px)', en: 'Small (13px)', cls: 'text-[11px] font-normal' },
  { id: 'sm', km: 'មធ្យម (16px)', en: 'Medium (16px)', cls: 'text-[13px] font-medium' },
  { id: 'md', km: 'លំនាំដើម (20px)', en: 'Default (20px)', cls: 'text-[15px] font-semibold' },
  { id: 'lg', km: 'ធំបំផុត (24px)', en: 'Extra Large (24px)', cls: 'text-[17px] font-bold' },
];

function DualTIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M4 6h10" />
      <path d="M9 6v12" />
      <path d="M14 11h7" />
      <path d="M17.5 11v7" />
    </svg>
  );
}

function StylePreviewCard({ item, active, label, onSelect }) {
  const cardSurface = item.glass ? 'bg-white/75 backdrop-blur-xs' : 'bg-white/95';
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className="group flex flex-col items-center text-center focus:outline-none"
    >
      <div
        className={`relative aspect-[4/4.6] w-full overflow-hidden rounded-xl border-2 transition ${
          active
            ? 'border-[var(--app-primary)] shadow-sm'
            : 'border-slate-200 group-hover:border-slate-300 dark:border-slate-700 dark:group-hover:border-slate-500'
        }`}
        style={{ background: item.pageBg }}
      >
        <div className="flex h-full w-full">
          {/* Miniature sidebar */}
          <div
            className={`flex h-full w-[21%] shrink-0 flex-col gap-1.5 px-1 py-2 ${item.lightSidebar ? 'border-r border-slate-200' : ''}`}
            style={{ background: item.sidebarBg }}
          >
            <span
              className={`mx-auto h-2 w-2 rounded-xs ${item.lightSidebar ? '' : 'bg-white/90'}`}
              style={item.lightSidebar ? { backgroundColor: item.primary } : undefined}
            />
            <span
              className={`mt-1 h-0.5 w-full rounded-xs ${item.lightSidebar ? '' : 'bg-white/55'}`}
              style={item.lightSidebar ? { backgroundColor: item.primary, opacity: 0.7 } : undefined}
            />
            <span className={`h-0.5 w-4/5 rounded-xs ${item.lightSidebar ? 'bg-slate-300' : 'bg-white/40'}`} />
            <span className={`h-0.5 w-full rounded-xs ${item.lightSidebar ? 'bg-slate-300' : 'bg-white/40'}`} />
          </div>

          {/* Miniature workspace */}
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-2">
            {/* Top bar pill */}
            <div className="h-1.5 w-10 rounded-xs bg-slate-300/80" />

            {/* Two stat cards */}
            <div className="grid grid-cols-2 gap-1.5">
              <div className={`rounded-md p-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] ${cardSurface}`}>
                <span className="block h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: item.primary, opacity: 0.85 }} />
                <span className="mt-1 block h-1 w-4/5 rounded-xs bg-slate-300/80" />
              </div>
              <div className={`rounded-md p-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] ${cardSurface}`}>
                <span className="block h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: item.accent, opacity: 0.9 }} />
                <span className="mt-1 block h-1 w-4/5 rounded-xs bg-slate-300/80" />
              </div>
            </div>

            {/* Wide content card */}
            <div className={`flex flex-1 flex-col justify-center gap-1 rounded-md p-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] ${cardSurface}`}>
              <span className="h-1.5 w-3/4 rounded-xs" style={{ backgroundColor: item.primary, opacity: 0.75 }} />
              <span className="h-1 w-full rounded-xs bg-slate-200/90" />
            </div>

            {/* Bottom bar */}
            <div className={`flex items-center justify-around rounded-md px-2 py-1 shadow-[0_1px_2px_rgba(0,0,0,0.05)] ${cardSurface}`}>
              <span className="h-1.5 w-1.5 rounded-xs" style={{ backgroundColor: item.primary }} />
              <span className="h-1.5 w-1.5 rounded-xs bg-slate-300" />
              <span className="h-1.5 w-1.5 rounded-xs bg-slate-300" />
            </div>
          </div>
        </div>

        {/* Active check badge */}
        {active && (
          <span
            className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-md text-white shadow-xs"
            style={{ backgroundColor: item.primary }}
          >
            <Check className="h-3 w-3 stroke-[3]" />
          </span>
        )}
      </div>

      <span
        className={`mt-1.5 line-clamp-1 text-xs leading-snug ${
          active ? 'font-semibold text-[var(--app-primary)]' : 'font-medium text-slate-600 dark:text-slate-300'
        }`}
      >
        {label}
      </span>
    </button>
  );
}

export default function PreferencesDrawer({ open, onClose }) {
  const titleId = useId();
  const { user } = useAuth();
  const canEdit = user?.role?.id === 'SUPER_ADMIN';
  const toast = useToast();
  const { lang, setLang, tr } = useLang();
  const {
    theme,
    setTheme,
    style,
    setStyle,
    fontSize,
    setFontSize,
    fontFamily,
    setFontFamily,
    menuType,
    setMenuType,
    tableLayout,
    setTableLayout,
  } = usePreferences();

  const saveDefault = (localApply, apiPayload) => {
    localApply();
    appSettings.update(apiPayload).catch((e) => toast.error(errMsg(e)));
  };

  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [styleExpanded, setStyleExpanded] = useState(false);
  const [fontExpanded, setFontExpanded] = useState(false);
  const [hoveredFont, setHoveredFont] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));

  const langRef = useRef(null);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!open) {
      setLangMenuOpen(false);
      setHoveredFont(null);
      return undefined;
    }
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!langMenuOpen) return undefined;
    const onDown = (e) => {
      if (langRef.current && !langRef.current.contains(e.target)) setLangMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [langMenuOpen]);

  if (!open || !canEdit) return null;

  const currentLang = LANGS.find((l) => l.code === lang) || LANGS[0];
  const currentStyle = STYLE_THEMES.find((s) => s.id === style) || STYLE_THEMES[0];
  const currentFont = FONT_FAMILIES.find((f) => f.id === fontFamily) || FONT_FAMILIES[1];

  const themeOptions = [
    { id: 'light', Icon: Sun, label: tr('ភ្លឺ', 'Light') },
    { id: 'system', Icon: Monitor, label: tr('តាមប្រព័ន្ធ', 'System') },
    { id: 'dark', Icon: Moon, label: tr('ងងឹត', 'Dark') },
  ];

  const menuOptions = [
    { id: 'compact', Icon: LayoutPanelLeft, label: tr('ម៉ឺនុយតូចខាងឆ្វេង', 'Compact sidebar') },
    { id: 'expanded', Icon: PanelLeft, label: tr('ម៉ឺនុយពេញខាងឆ្វេង', 'Expanded sidebar') },
    { id: 'top', Icon: PanelTop, label: tr('ម៉ឺនុយខាងលើ', 'Top menu') },
  ];

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      /* ignore fullscreen permission errors */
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
          <ArrowLeft className="h-5 w-5 transition-transform duration-150 group-hover:scale-110" />
        </button>

        {/* Header */}
        <div className="relative flex h-14 shrink-0 items-center justify-center border-b border-slate-200 px-5">
          <h2 id={titleId} className="text-lg font-semibold text-slate-800">
            {tr('ការកំណត់', 'Settings')}
          </h2>
          <button
            type="button"
            className="btn-icon absolute right-3 sm:hidden"
            onClick={onClose}
            aria-label={tr('បិទ', 'Close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <p className="mb-3 text-xs text-slate-500">
            {tr('ការកំណត់ទាំងនេះនឹងអនុវត្តជាលំនាំដើមសម្រាប់អ្នកប្រើទាំងអស់ក្នុងប្រព័ន្ធ។', 'These settings apply as system defaults for all users.')}
          </p>
          <div className="card divide-y divide-slate-100 overflow-hidden rounded-2xl dark:divide-slate-800">
            {/* 1. Language */}
            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
              <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
                <Languages className="h-4.5 w-4.5 text-slate-500" />
                <span>{tr('ភាសា', 'Language')}</span>
              </div>
              <div className="relative" ref={langRef}>
                <button
                  type="button"
                  onClick={() => setLangMenuOpen((o) => !o)}
                  className="flex items-center gap-1.5 rounded-lg p-1 transition hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label={tr('ប្ដូរភាសា', 'Change language')}
                  aria-expanded={langMenuOpen}
                >
                  <currentLang.Flag className="h-5 w-7 rounded-[3px] shadow-xs ring-1 ring-slate-200" />
                </button>
                {langMenuOpen && (
                  <div className="drawer-surface absolute right-0 z-20 mt-1.5 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                    {LANGS.map(({ code, label, Flag }) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => {
                          saveDefault(() => setLang(code), { default_lang: code });
                          setLangMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800 ${
                          lang === code ? 'font-semibold text-[var(--app-primary)]' : 'text-slate-700'
                        }`}
                      >
                        <Flag className="h-4.5 w-6.5 rounded-[2px] ring-1 ring-slate-200" />
                        <span className="flex-1">{label}</span>
                        {lang === code && <Check className="h-4 w-4 text-[var(--app-primary)]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 2. Brightness / Theme */}
            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
              <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
                <Sun className="h-4.5 w-4.5 text-slate-500" />
                <span>{tr('ពន្លឺ', 'Theme')}</span>
              </div>
              <div
                role="radiogroup"
                aria-label={tr('ពន្លឺ', 'Theme')}
                className="flex items-center gap-0.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
              >
                {themeOptions.map(({ id, Icon, label }) => {
                  const active = theme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={label}
                      title={label}
                      onClick={() => saveDefault(() => setTheme(id), { default_theme: id })}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                        active
                          ? 'bg-white text-[var(--app-primary)] shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Style (expandable visual theme gallery) */}
            <div>
              <button
                type="button"
                onClick={() => setStyleExpanded((s) => !s)}
                aria-expanded={styleExpanded}
                className={`flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition ${
                  styleExpanded
                    ? 'bg-slate-100/80 dark:bg-slate-800/70'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
                  <Palette className="h-4.5 w-4.5 text-slate-500" />
                  <span>{tr('រចនាប័ទ្ម', 'Style')}</span>
                </div>
                <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                  <span>{tr(currentStyle.km, currentStyle.en)}</span>
                  <ChevronDown className={`h-4 w-4 text-slate-400 transition ${styleExpanded ? 'rotate-180' : ''}`} />
                </div>
              </button>

              {styleExpanded && (
                <div className="grid grid-cols-3 gap-3.5 border-t border-slate-100 p-4 dark:border-slate-800">
                  {STYLE_THEMES.map((item) => (
                    <StylePreviewCard
                      key={item.id}
                      item={item}
                      active={style === item.id}
                      label={tr(item.km, item.en)}
                      onSelect={() => saveDefault(() => setStyle(item.id), { default_style: item.id })}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* 4. Font size */}
            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
              <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
                <DualTIcon className="h-4.5 w-4.5 text-slate-500" />
                <span>{tr('ទំហំអក្សរ', 'Font size')}</span>
              </div>
              <div
                role="radiogroup"
                aria-label={tr('ទំហំអក្សរ', 'Font size')}
                className="flex items-center gap-0.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
              >
                {FONT_SIZES.map((fs) => {
                  const active = fontSize === fs.id;
                  const label = tr(fs.km, fs.en);
                  return (
                    <div key={fs.id} className="relative">
                      {hoveredFont === fs.id && (
                        <div className="pointer-events-none absolute top-full left-1/2 z-30 mt-2 -translate-x-1/2 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-white shadow-md">
                          {label}
                        </div>
                      )}
                      <button
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={label}
                        onMouseEnter={() => setHoveredFont(fs.id)}
                        onMouseLeave={() => setHoveredFont(null)}
                        onFocus={() => setHoveredFont(fs.id)}
                        onBlur={() => setHoveredFont(null)}
                        onClick={() => saveDefault(() => setFontSize(fs.id), { default_font_size: fs.id })}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg leading-none transition ${fs.cls} ${
                          active
                            ? 'bg-white text-[var(--app-primary)] shadow-xs dark:bg-slate-700 dark:text-white'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        A
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4b. Khmer font family (expandable selector with live preview) */}
            <div>
              <button
                type="button"
                onClick={() => setFontExpanded((s) => !s)}
                aria-expanded={fontExpanded}
                className={`flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition ${
                  fontExpanded
                    ? 'bg-slate-100/80 dark:bg-slate-800/70'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
                  <Type className="h-4.5 w-4.5 text-slate-500" />
                  <span>{tr('ពុម្ពអក្សរខ្មែរ', 'Khmer font')}</span>
                </div>
                <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                  <span style={{ fontFamily: currentFont.css }}>{currentFont.name}</span>
                  <ChevronDown className={`h-4 w-4 text-slate-400 transition ${fontExpanded ? 'rotate-180' : ''}`} />
                </div>
              </button>

              {fontExpanded && (
                <div className="grid grid-cols-1 gap-2 border-t border-slate-100 p-3.5 dark:border-slate-800">
                  {FONT_FAMILIES.map((f) => {
                    const active = fontFamily === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => saveDefault(() => setFontFamily(f.id), { default_font_family: f.id })}
                        aria-pressed={active}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                          active
                            ? 'border-[var(--app-primary)] bg-white shadow-xs dark:bg-slate-800'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{f.name}</span>
                            {f.recommended && (
                              <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#1D2971] dark:border-slate-600 dark:bg-slate-800 dark:text-sky-300">
                                {tr('ណែនាំ', 'Recommended')}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-base text-slate-800 dark:text-slate-200" style={{ fontFamily: f.css }}>
                            សួស្តី! សូមស្វាគមន៍
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{tr(f.descKm, f.descEn)}</div>
                        </div>
                        {active && (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--app-primary)] text-white">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 5. Menu type */}
            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
              <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
                <LayoutGrid className="h-4.5 w-4.5 text-slate-500" />
                <span>{tr('ប្រភេទម៉ឺនុយ', 'Menu type')}</span>
              </div>
              <div
                role="radiogroup"
                aria-label={tr('ប្រភេទម៉ឺនុយ', 'Menu type')}
                className="flex items-center gap-0.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
              >
                {menuOptions.map(({ id, Icon, label }) => {
                  const active = menuType === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={label}
                      title={label}
                      onClick={() => saveDefault(() => setMenuType(id), { default_menu_type: id })}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                        active
                          ? 'bg-white text-[var(--app-primary)] shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5b. Table layout */}
            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
              <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
                <Table2 className="h-4.5 w-4.5 text-slate-500" />
                <span>{tr('ទម្រង់តារាង', 'Table layout')}</span>
              </div>
              <div
                role="radiogroup"
                aria-label={tr('ទម្រង់តារាង', 'Table layout')}
                className="flex items-center gap-0.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
              >
                {[
                  { id: 'classic', label: tr('តារាងពេញ', 'Columns') },
                  { id: 'compact', label: tr('សង្ខេប', 'Compact') },
                ].map(({ id, label }) => {
                  const active = tableLayout === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => saveDefault(() => setTableLayout(id), { default_table_layout: id })}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'bg-white text-[var(--app-primary)] shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6. Fullscreen */}
            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
              <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
                <Monitor className="h-4.5 w-4.5 text-slate-500" />
                <span>{tr('អេក្រង់ពេញ', 'Fullscreen')}</span>
              </div>
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? tr('ចាកចេញពីអេក្រង់ពេញ', 'Exit fullscreen') : tr('អេក្រង់ពេញ', 'Fullscreen')}
                title={isFullscreen ? tr('ចាកចេញពីអេក្រង់ពេញ', 'Exit fullscreen') : tr('អេក្រង់ពេញ', 'Fullscreen')}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-[var(--app-primary)] dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {isFullscreen ? <Minimize2 className="h-4.5 w-4.5" /> : <Maximize2 className="h-4.5 w-4.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
