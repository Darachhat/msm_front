import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { uiPreferenceSettings } from '@/lib/backend';

const PreferencesContext = createContext(null);
const STORAGE_KEY = 'medstock_prefs';

export const STYLE_THEMES = [
  {
    id: 'white',
    km: 'ស ស្អាត (លំនាំដើម)',
    en: 'Clean White (Default)',
    sidebarBg: '#ffffff',
    lightSidebar: true,
    pageBg: '#f1f5f9',
    primary: '#1D2971',
    accent: '#1D2971',
    glass: false,
  },
  {
    id: 'navy',
    km: 'ខៀវចាស់',
    en: 'Navy',
    sidebarBg: '#1D2971',
    pageBg: '#e9eff6',
    primary: '#1D2971',
    accent: '#DDAD01',
    glass: false,
  },
  {
    id: 'navy-glass',
    km: 'លំនាំដើម កញ្ចក់',
    en: 'Default Glass',
    sidebarBg: 'rgba(16, 45, 113, 0.78)',
    pageBg: 'radial-gradient(circle at 80% 18%, rgba(147, 197, 253, 0.55), transparent 55%), radial-gradient(circle at 20% 85%, rgba(253, 230, 138, 0.35), transparent 55%), #e9eff6',
    primary: '#1D2971',
    accent: '#DDAD01',
    glass: true,
  },
  {
    id: 'ocean',
    km: 'សមុទ្រ',
    en: 'Ocean',
    sidebarBg: '#092242',
    pageBg: '#e8f2f8',
    primary: '#0F5E78',
    accent: '#38BDF8',
    glass: false,
  },
  {
    id: 'sand',
    km: 'ខ្សាច់',
    en: 'Sand',
    sidebarBg: '#3D3025',
    pageBg: '#f5f1ea',
    primary: '#7C5C3E',
    accent: '#D4A359',
    glass: false,
  },
  {
    id: 'sky',
    km: 'ពន្លឺមេឃ',
    en: 'Sky Glow',
    sidebarBg: '#272953',
    pageBg: 'radial-gradient(circle at 85% 20%, rgba(165, 180, 252, 0.55), transparent 55%), radial-gradient(circle at 25% 85%, rgba(251, 207, 232, 0.55), transparent 55%), #eef2ff',
    primary: '#4338CA',
    accent: '#818CF8',
    glass: false,
  },
  {
    id: 'sky-glass',
    km: 'ពន្លឺមេឃ កញ្ចក់',
    en: 'Sky Glass',
    sidebarBg: 'rgba(43, 49, 89, 0.72)',
    pageBg: 'radial-gradient(circle at 25% 20%, rgba(125, 211, 252, 0.55), transparent 50%), radial-gradient(circle at 80% 75%, rgba(244, 114, 182, 0.35), transparent 55%), #eff6ff',
    primary: '#3B4A8B',
    accent: '#60A5FA',
    glass: true,
  },
  {
    id: 'aurora',
    km: 'ឥន្ទធនូ',
    en: 'Aurora',
    sidebarBg: 'linear-gradient(180deg, #7c3a58 0%, #3d4870 100%)',
    pageBg: 'radial-gradient(circle at 75% 15%, rgba(253, 186, 116, 0.5), transparent 50%), radial-gradient(circle at 25% 80%, rgba(103, 232, 249, 0.45), transparent 55%), #f5f3ff',
    primary: '#83385A',
    accent: '#F59E0B',
    glass: true,
  },
  {
    id: 'emerald',
    km: 'ព្រៃឈើ',
    en: 'Forest',
    sidebarBg: '#14452F',
    pageBg: '#e9f3ee',
    primary: '#166534',
    accent: '#34D399',
    glass: false,
  },
  {
    id: 'slate',
    km: 'ថ្មរលោង',
    en: 'Slate',
    sidebarBg: '#1E293B',
    pageBg: '#eef2f6',
    primary: '#334155',
    accent: '#94A3B8',
    glass: false,
  },
];

export const FONT_FAMILIES = [
  {
    id: 'noto-sans-khmer',
    name: 'Noto Sans Khmer',
    descKm: 'ទំនើប ស្អាត និងវិជ្ជាជីវៈ (ណែនាំ)',
    descEn: 'Modern, clean, professional',
    recommended: true,
    css: "'Noto Sans Khmer', sans-serif",
  },
  {
    id: 'kantumruy-pro',
    name: 'Kantumruy Pro',
    descKm: 'ទំនើប និងស្រស់ស្អាត សាកសមសម្រាប់ផ្ទាំងគ្រប់គ្រង',
    descEn: 'Modern & elegant for UI and dashboards',
    css: "'Kantumruy Pro', sans-serif",
  },
  {
    id: 'battambang',
    name: 'Battambang',
    descKm: 'ងាយស្រួលអាន សាកសមសម្រាប់ឯកសារ និងគេហទំព័រ',
    descEn: 'Readable & friendly for documents',
    css: "'Battambang', sans-serif",
  },
  {
    id: 'hanuman',
    name: 'Hanuman',
    descKm: 'រចនាប័ទ្មបុរាណផ្លូវការ សាកសមសម្រាប់ឯកសារផ្លូវការ',
    descEn: 'Traditional serif for formal documents',
    css: "'Hanuman', serif",
  },
  {
    id: 'koulen',
    name: 'Koulen',
    descKm: 'អក្សរដិតធំ សាកសមសម្រាប់ចំណងជើង',
    descEn: 'Bold display style for headings',
    css: "'Koulen', sans-serif",
  },
  {
    id: 'noto-serif-khmer',
    name: 'Noto Serif Khmer',
    descKm: 'រចនាប័ទ្ម Serif ស្រស់ស្អាត និងផ្លូវការ',
    descEn: 'Elegant serif for formal content',
    css: "'Noto Serif Khmer', serif",
  },
];

const MENU_VERSION = 3;

const DEFAULTS = {
  theme: 'light', // 'light' | 'system' | 'dark'
  style: 'white',
  fontSize: 'md', // 'xs' (13px) | 'sm' (16px) | 'md' (20px) | 'lg' (24px)
  fontFamily: 'kantumruy-pro',
  menuType: 'expanded', // 'compact' | 'expanded' | 'top'
  tableLayout: 'classic', // 'classic' | 'compact'
  menuVersion: MENU_VERSION,
};

const VALID_THEMES = new Set(['light', 'system', 'dark']);
const VALID_FONT_SIZES = new Set(['xs', 'sm', 'md', 'lg']);
const VALID_MENU_TYPES = new Set(['compact', 'expanded', 'top']);
const VALID_TABLE_LAYOUTS = new Set(['compact', 'classic']);

function mapApiStyle(s) {
  return {
    id: s.code,
    dbId: s.id,
    km: s.name_km,
    en: s.name_en,
    sidebarBg: s.sidebar_bg,
    lightSidebar: Boolean(s.light_sidebar),
    pageBg: s.page_bg,
    primary: s.primary_color,
    primaryHover: s.primary_hover || s.primary_color,
    accent: s.accent_color,
    tint: s.tint_color || '#eff6ff',
    glass: Boolean(s.is_glass),
    order: s.record_order ?? 0,
  };
}

function mapApiFont(f) {
  return {
    id: f.code,
    dbId: f.id,
    name: f.name,
    descKm: f.desc_km || '',
    descEn: f.desc_en || '',
    css: f.css_family,
    recommended: Boolean(f.is_recommended),
    order: f.record_order ?? 0,
  };
}

function readPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw);
    const migrated = parsed?.menuVersion === MENU_VERSION;
    const next = {
      theme: VALID_THEMES.has(parsed?.theme) ? parsed.theme : DEFAULTS.theme,
      style: typeof parsed?.style === 'string' && parsed.style ? parsed.style : DEFAULTS.style,
      fontSize: migrated && VALID_FONT_SIZES.has(parsed?.fontSize) ? parsed.fontSize : DEFAULTS.fontSize,
      fontFamily: typeof parsed?.fontFamily === 'string' && parsed.fontFamily ? parsed.fontFamily : DEFAULTS.fontFamily,
      menuType: migrated && VALID_MENU_TYPES.has(parsed?.menuType) ? parsed.menuType : DEFAULTS.menuType,
      tableLayout: VALID_TABLE_LAYOUTS.has(parsed?.tableLayout) ? parsed.tableLayout : DEFAULTS.tableLayout,
      menuVersion: MENU_VERSION,
    };
    if (!migrated) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    }
    return next;
  } catch {
    return DEFAULTS;
  }
}

export function PreferencesProvider({ children }) {
  const [prefs, setPrefs] = useState(readPrefs);
  const [styles, setStyles] = useState(STYLE_THEMES);
  const [fonts, setFonts] = useState(FONT_FAMILIES);

  const updatePref = useCallback((key, value) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const refreshUiConfig = useCallback(async ({ applyDefaults = false } = {}) => {
    try {
      const cfg = await uiPreferenceSettings.getConfig();
      if (!cfg) return;
      const nextStyles = Array.isArray(cfg.styles) && cfg.styles.length ? cfg.styles.map(mapApiStyle) : STYLE_THEMES;
      const nextFonts = Array.isArray(cfg.fonts) && cfg.fonts.length ? cfg.fonts.map(mapApiFont) : FONT_FAMILIES;
      setStyles(nextStyles);
      setFonts(nextFonts);

      if (applyDefaults && cfg.defaults) {
        const d = cfg.defaults;
        const validStyleCodes = new Set(nextStyles.map((s) => s.id));
        const validFontCodes = new Set(nextFonts.map((f) => f.id));
        setPrefs((prev) => {
          const next = {
            ...prev,
            theme: VALID_THEMES.has(d.default_theme) ? d.default_theme : prev.theme,
            style: validStyleCodes.has(d.default_style) ? d.default_style : prev.style,
            fontSize: VALID_FONT_SIZES.has(d.default_font_size) ? d.default_font_size : prev.fontSize,
            fontFamily: validFontCodes.has(d.default_font_family) ? d.default_font_family : prev.fontFamily,
            menuType: VALID_MENU_TYPES.has(d.default_menu_type) ? d.default_menu_type : prev.menuType,
            tableLayout: VALID_TABLE_LAYOUTS.has(d.default_table_layout) ? d.default_table_layout : prev.tableLayout,
            menuVersion: MENU_VERSION,
          };
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          } catch {
            /* ignore */
          }
          return next;
        });
      }
    } catch {
      /* fallback to built-in catalogs */
    }
  }, []);

  // Load DB-stored styles, fonts & defaults on initial app boot (works on Login screen too)
  useEffect(() => {
    refreshUiConfig({ applyDefaults: true });
  }, [refreshUiConfig]);

  // Apply system-wide defaults pushed by the backend (configured by Super Admin)
  useEffect(() => {
    const onAppSettings = (e) => {
      const d = e?.detail;
      if (!d) return;
      setPrefs((prev) => {
        const next = {
          ...prev,
          theme: VALID_THEMES.has(d.theme) ? d.theme : prev.theme,
          style: typeof d.style === 'string' && d.style ? d.style : prev.style,
          fontSize: VALID_FONT_SIZES.has(d.fontSize) ? d.fontSize : prev.fontSize,
          fontFamily: typeof d.fontFamily === 'string' && d.fontFamily ? d.fontFamily : prev.fontFamily,
          menuType: VALID_MENU_TYPES.has(d.menuType) ? d.menuType : prev.menuType,
          tableLayout: VALID_TABLE_LAYOUTS.has(d.tableLayout) ? d.tableLayout : prev.tableLayout,
          menuVersion: MENU_VERSION,
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    };
    window.addEventListener('msm:app-settings', onAppSettings);
    return () => window.removeEventListener('msm:app-settings', onAppSettings);
  }, []);

  const activeStyle = useMemo(
    () => styles.find((s) => s.id === prefs.style) || styles[0] || STYLE_THEMES[0],
    [styles, prefs.style],
  );
  const activeFont = useMemo(
    () => fonts.find((f) => f.id === prefs.fontFamily) || fonts[0] || FONT_FAMILIES[1],
    [fonts, prefs.fontFamily],
  );

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.style = activeStyle.id;
    root.dataset.glass = activeStyle.glass ? 'true' : 'false';
    root.dataset.fontSize = prefs.fontSize;
    root.dataset.fontFamily = activeFont.id;
    root.dataset.menuType = prefs.menuType;
    root.dataset.tableLayout = prefs.tableLayout;
    root.style.setProperty('--font-sans', activeFont.css);

    const applyTheme = () => {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const resolved = prefs.theme === 'system' ? (prefersDark ? 'dark' : 'light') : prefs.theme;
      root.dataset.theme = resolved;
      root.classList.toggle('dark', resolved === 'dark');

      // Apply DB-driven style colors dynamically so custom DB themes work without hardcoded CSS
      root.style.setProperty('--app-bg', activeStyle.pageBg);
      root.style.setProperty('--app-primary', activeStyle.primary);
      root.style.setProperty('--app-primary-hover', activeStyle.primaryHover || activeStyle.primary);
      root.style.setProperty('--app-sidebar', resolved === 'dark' && activeStyle.lightSidebar ? '#111827' : activeStyle.sidebarBg);
      root.style.setProperty('--app-accent', activeStyle.accent);
      root.style.setProperty('--app-tint', activeStyle.tint || '#eff6ff');
    };

    applyTheme();

    if (prefs.theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
    return undefined;
  }, [prefs, activeStyle, activeFont]);

  const value = useMemo(
    () => ({
      ...prefs,
      styles,
      fonts,
      activeStyle,
      activeFont,
      lightSidebar: Boolean(activeStyle.lightSidebar),
      refreshUiConfig,
      setTheme: (v) => updatePref('theme', v),
      setStyle: (v) => updatePref('style', v),
      setFontSize: (v) => updatePref('fontSize', v),
      setFontFamily: (v) => updatePref('fontFamily', v),
      setMenuType: (v) => updatePref('menuType', v),
      setTableLayout: (v) => updatePref('tableLayout', v),
    }),
    [prefs, styles, fonts, activeStyle, activeFont, refreshUiConfig, updatePref],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export const usePreferences = () => useContext(PreferencesContext);
