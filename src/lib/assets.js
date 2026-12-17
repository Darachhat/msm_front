import { useEffect, useState } from 'react';
import api from '@/lib/api';

const ASSETS_EVENT = 'msm:system-assets';
const STORAGE_KEY = 'msm_system_assets';

export const DEFAULT_ASSETS = {
  APP_LOGO: '/logo.png',
  DEFAULT_AVATAR: '/default-avatar.png',
  DEFAULT_COVER: '/default-cover.jpg',
  GUIDE_DASHBOARD: '/guide/dashboard.png',
  GUIDE_MEDICINES: '/guide/medicines.png',
  GUIDE_PATIENTS: '/guide/patients.png',
  GUIDE_USAGE: '/guide/usage.png',
  GUIDE_REPORTS_WEEKLY: '/guide/reports-weekly.png',
  GUIDE_REPORTS_STOCK: '/guide/reports-stock.png',
  GUIDE_REPORTS_DAILY_SHEET: '/guide/reports-daily-sheet.png',
  GUIDE_REPORTS_NARCOTIC: '/guide/reports-narcotic.png',
  GUIDE_REPORTS_MEDICINE: '/guide/reports-medicine.png',
  GUIDE_REPORTS_PATIENT: '/guide/reports-patient.png',
  GUIDE_SETTINGS: '/guide/settings.png',
};

function readCache() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

let assetMap = readCache();

function applyFavicon(url) {
  if (!url || typeof document === 'undefined') return;
  const link = document.querySelector("link[rel~='icon']");
  if (link && link.getAttribute('href') !== url) {
    link.setAttribute('href', url);
  }
}

export function setPublicAssets(nextMap) {
  const flat = {};
  for (const [code, item] of Object.entries(nextMap || {})) {
    const url = typeof item === 'string' ? item : item?.url;
    if (url) flat[code] = url;
  }
  assetMap = { ...flat };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(assetMap));
  } catch {
    /* ignore */
  }
  if (assetMap.APP_LOGO) applyFavicon(assetMap.APP_LOGO);
  window.dispatchEvent(new CustomEvent(ASSETS_EVENT, { detail: assetMap }));
}

export async function loadPublicAssets() {
  try {
    const res = await api.get('/files/assets/public');
    const data = res?.data?.data;
    if (data && typeof data === 'object') {
      setPublicAssets(data);
    }
  } catch {
    /* fall back silently to built-in defaults */
  }
  return assetMap;
}

export function getAssetUrl(code, fallback) {
  return assetMap[code] || fallback || DEFAULT_ASSETS[code] || '';
}

export function useSystemAsset(code, fallback) {
  const [url, setUrl] = useState(() => getAssetUrl(code, fallback));
  useEffect(() => {
    const sync = () => setUrl(getAssetUrl(code, fallback));
    sync();
    window.addEventListener(ASSETS_EVENT, sync);
    return () => window.removeEventListener(ASSETS_EVENT, sync);
  }, [code, fallback]);
  return url;
}

export function useSystemAssets() {
  const [map, setMap] = useState(() => ({ ...DEFAULT_ASSETS, ...assetMap }));
  useEffect(() => {
    const sync = () => setMap({ ...DEFAULT_ASSETS, ...assetMap });
    sync();
    window.addEventListener(ASSETS_EVENT, sync);
    return () => window.removeEventListener(ASSETS_EVENT, sync);
  }, []);
  return map;
}
