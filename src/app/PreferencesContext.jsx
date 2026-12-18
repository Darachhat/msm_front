import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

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
const VALID_STYLES = new Set(STYLE_THEMES.map((s) => s.id));
const VALID_FONT_SIZES = new Set(['xs', 'sm', 'md', 'lg']);
const VALID_FONT_FAMILIES = new Set(FONT_FAMILIES.map((f) => f.id));
const VALID_MENU_TYPES = new Set(['compact', 'expanded', 'top']);
const VALID_TABLE_LAYOUTS = new Set(['compact', 'classic']);

function readPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw);
    // v3: expanded sidebar + 20px ('md') font size became the default; migrate older saved prefs once.
    const migrated = parsed?.menuVersion === MENU_VERSION;
    const next = {
      theme: VALID_THEMES.has(parsed?.theme) ? parsed.theme : DEFAULTS.theme,
      style: VALID_STYLES.has(parsed?.style) ? parsed.style : DEFAULTS.style,
      fontSize: migrated && VALID_FONT_SIZES.has(parsed?.fontSize) ? parsed.fontSize : DEFAULTS.fontSize,
      fontFamily: VALID_FONT_FAMILIES.has(parsed?.fontFamily) ? parsed.fontFamily : DEFAULTS.fontFamily,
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

  // Apply system-wide defaults pushed by the backend (configured by Admin)
  useEffect(() => {
    const onAppSettings = (e) => {
      const d = e?.detail;
      if (!d) return;
      setPrefs((prev) => {
        const next = {
          ...prev,
          theme: VALID_THEMES.has(d.theme) ? d.theme : prev.theme,
          style: VALID_STYLES.has(d.style) ? d.style : prev.style,
          fontSize: VALID_FONT_SIZES.has(d.fontSize) ? d.fontSize : prev.fontSize,
          fontFamily: VALID_FONT_FAMILIES.has(d.fontFamily) ? d.fontFamily : prev.fontFamily,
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

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.style = prefs.style;
    root.dataset.fontSize = prefs.fontSize;
    root.dataset.fontFamily = prefs.fontFamily;
    root.dataset.menuType = prefs.menuType;
    root.dataset.tableLayout = prefs.tableLayout;
    const fontMeta = FONT_FAMILIES.find((f) => f.id === prefs.fontFamily) || FONT_FAMILIES[1];
    root.style.setProperty('--font-sans', fontMeta.css);

    const applyTheme = () => {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const resolved = prefs.theme === 'system' ? (prefersDark ? 'dark' : 'light') : prefs.theme;
      root.dataset.theme = resolved;
      root.classList.toggle('dark', resolved === 'dark');
    };

    applyTheme();

    if (prefs.theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
    return undefined;
  }, [prefs]);

  const value = useMemo(
    () => ({
      ...prefs,
      lightSidebar: STYLE_THEMES.find((s) => s.id === prefs.style)?.lightSidebar === true,
      setTheme: (v) => updatePref('theme', v),
      setStyle: (v) => updatePref('style', v),
      setFontSize: (v) => updatePref('fontSize', v),
      setFontFamily: (v) => updatePref('fontFamily', v),
      setMenuType: (v) => updatePref('menuType', v),
      setTableLayout: (v) => updatePref('tableLayout', v),
    }),
    [prefs, updatePref],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export const usePreferences = () => useContext(PreferencesContext);
