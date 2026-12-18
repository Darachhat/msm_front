// Lightweight helper for Telegram Mini App (WebApp) SDK integration.

export function getTelegramWebApp() {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp || null;
}

export function getMiniAppInitData() {
  const tg = getTelegramWebApp();
  return typeof tg?.initData === 'string' ? tg.initData.trim() : '';
}

export function isTelegramMiniApp() {
  return Boolean(getMiniAppInitData());
}

export function initTelegramMiniApp() {
  const tg = getTelegramWebApp();
  if (!tg || !getMiniAppInitData()) return null;
  try {
    tg.ready();
    tg.expand();
    tg.setHeaderColor?.('#ffffff');
    tg.setBackgroundColor?.('#f8fafc');
  } catch {
    /* ignore older Telegram clients */
  }
  return tg;
}

export function requestTelegramContact() {
  const tg = getTelegramWebApp();
  if (!tg || typeof tg.requestContact !== 'function') {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    try {
      tg.requestContact((sent) => resolve(Boolean(sent)));
    } catch {
      resolve(false);
    }
  });
}
