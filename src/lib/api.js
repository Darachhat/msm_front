import axios from 'axios';

// HTTP client for the MedStock FastAPI backend.
//
// Login gives a short-lived access token (kept only in memory, never in localStorage) and sets two
// cookies: an HttpOnly refresh cookie the page can't read, and a readable CSRF cookie. When the access
// token expires (or after a page reload) the client calls /auth/refresh once, sending the CSRF value
// back in the X-CSRF-Token header, and retries the request.

const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';
const CSRF_COOKIE = 'msm_csrf_token';

let accessToken = null;

export const tokenStore = {
  get: () => accessToken,
  set: (t) => {
    accessToken = t;
  },
  clear: () => {
    accessToken = null;
  },
};

/** The CSRF cookie set at login; also tells us a refresh session probably exists. */
export const csrfToken = () => {
  try {
    const m = document.cookie.match(new RegExp(`(?:^|; )${CSRF_COOKIE}=([^;]*)`));
    return m ? decodeURIComponent(m[1]) : null;
  } catch {
    return null;
  }
};

const api = axios.create({ baseURL: BASE_URL, withCredentials: true });

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  const csrf = csrfToken();
  if (csrf && config.method && config.method !== 'get') config.headers['X-CSRF-Token'] = csrf;
  try {
    config.headers['Accept-Language'] = localStorage.getItem('medstock_lang') === 'en' ? 'en' : 'km';
  } catch {
    config.headers['Accept-Language'] = 'km';
  }
  return config;
});

let refreshing = null;

/** Gets a new access token from the refresh cookie. One request at a time, shared by all callers. */
export function refreshSession() {
  if (!refreshing) {
    refreshing = axios
      .post(`${BASE_URL}/auth/refresh`, null, { withCredentials: true, headers: { 'X-CSRF-Token': csrfToken() || '' } })
      .then((r) => {
        accessToken = r.data.data.access_token;
        return accessToken;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

const isAuthCall = (url = '') => /\/auth\/(login|refresh|logout)$/.test(url);

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const { config, response } = err;
    if (response?.status === 401 && config && !isAuthCall(config.url) && !config._retried) {
      try {
        await refreshSession();
        return api({ ...config, _retried: true });
      } catch {
        accessToken = null;
        window.dispatchEvent(new Event('auth:expired'));
      }
    }
    return Promise.reject(err);
  },
);

// FastAPI validation errors: data = [{ loc: ['body', 'items', 0, 'quantity'], msg }]
const validationList = (err) => (err?.response?.status === 422 && Array.isArray(err.response.data?.data) ? err.response.data.data : null);

const isKmLang = () => {
  try {
    return localStorage.getItem('medstock_lang') !== 'en';
  } catch {
    return true;
  }
};

const API_ERROR_KM = [
  [/^Too many login attempts\. Please try again in (\d+) seconds\.?$/i, (_, s) => `ព្យាយាមចូលប្រព័ន្ធច្រើនដងពេក។ សូមព្យាយាមម្តងទៀតក្នុងរយៈពេល ${s} វិនាទី។`],
  [/^Invalid username or password/i, () => 'ឈ្មោះអ្នកប្រើ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។'],
  [/^Incorrect current password/i, () => 'ពាក្យសម្ងាត់បច្ចុប្បន្នមិនត្រឹមត្រូវ។'],
  [/^Account is inactive|User not found or inactive/i, () => 'គណនីនេះត្រូវបានបិទដំណើរការ ឬមិនមានក្នុងប្រព័ន្ធ។'],
  [/^Access denied|Permission denied|Insufficient permissions|Not enough permissions|Required role/i, () => 'អ្នកមិនមានសិទ្ធិអនុវត្តសកម្មភាពនេះទេ។'],
  [/^Cannot record usage for a discharged patient/i, () => 'មិនអាចកត់ត្រាការប្រើប្រាស់ឱសថសម្រាប់អ្នកជំងឺដែលបានចេញពីមន្ទីរពេទ្យទេ។ សូមចូលសម្រាកព្យាបាលម្តងទៀតជាមុនសិន។'],
  [/^Cannot delete patient.*usage/i, () => 'មិនអាចលុបអ្នកជំងឺដែលមានប្រវត្តិប្រើប្រាស់ឱសថទេ។ សូមលុបប្រវត្តិប្រើប្រាស់ជាមុនសិន។'],
  [/^Doctor name is required when dispensing narcotic/i, () => 'ត្រូវតែបញ្ចូលឈ្មោះគ្រូពេទ្យ នៅពេលប្រើឱសថមានសារធាតុញៀន។'],
  [/^Medicine with the same name, category, form, and dosage already exists/i, () => 'ឱសថដែលមានឈ្មោះ ប្រភេទ ទម្រង់ និងកំរិតដូចគ្នា មានរួចហើយ។'],
  [/^Medicine code already exists/i, () => 'លេខកូដឱសថនេះមានរួចហើយ។'],
  [/^Username already exists/i, () => 'ឈ្មោះអ្នកប្រើនេះមានរួចហើយ។'],
  [/^Patient not found/i, () => 'រកមិនឃើញព័ត៌មានអ្នកជំងឺទេ។'],
  [/^Medicine not found/i, () => 'រកមិនឃើញព័ត៌មានឱសថទេ។'],
  [/^Shift not found or inactive/i, () => 'វេនធ្វើការមិនត្រឹមត្រូវ ឬត្រូវបានបិទ។'],
  [/^Storage account code already exists/i, () => 'លេខកូដគណនីផ្ទុកឯកសារនេះមានរួចហើយ។'],
  [/^Cloudflare R2 credentials are not configured/i, () => 'មិនទាន់បានកំណត់គណនី Cloudflare R2 នៅក្នុងប្រព័ន្ធទេ។'],
  [/^Unsupported image type/i, () => 'ប្រភេទរូបភាពមិនត្រូវបានគាំទ្រទេ (អនុញ្ញាត PNG, JPEG, WEBP, SVG)។'],
  [/^Image must be non-empty and at most 5 MB/i, () => 'រូបភាពត្រូវតែមានទំហំមិនលើសពី 5 MB។'],
  [/^Invalid or missing CSRF token/i, () => 'សម័យប្រើប្រាស់ផុតកំណត់ សូមផ្ទុកទំព័រឡើងវិញ។'],
];

function localizeError(msg) {
  if (!msg || !isKmLang()) return msg;
  const text = String(msg).trim();
  for (const [re, toKm] of API_ERROR_KM) {
    const match = text.match(re);
    if (match) return toKm(...match);
  }
  return text;
}

/** A message to show the user for a failed request. */
export const errMsg = (e) => {
  const km = isKmLang();
  const list = validationList(e);
  if (list?.length) {
    const raw = list[0].msg?.replace(/^Value error, /, '');
    return raw ? localizeError(raw) : km ? 'ទិន្នន័យបញ្ចូលមិនត្រឹមត្រូវ' : 'Invalid input';
  }
  if (!e?.response) {
    if (e?.message === 'Network Error') {
      return km ? 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចព្យាយាមម្តងទៀត។' : 'Cannot reach the server. Check the connection and try again.';
    }
    return localizeError(e?.message) || (km ? 'មានបញ្ហាមួយបានកើតឡើង' : 'Something went wrong');
  }
  const serverMsg = e.response.data?.message || e.response.data?.detail || e.message;
  return localizeError(serverMsg) || (km ? 'មានបញ្ហាមួយបានកើតឡើង' : 'Something went wrong');
};

/** Field errors from a 422 response, keyed by backend field path ("items.0.quantity"). */
export const apiFieldErrors = (e) => {
  const out = {};
  for (const item of validationList(e) || []) {
    const key = (item.loc || []).filter((p) => p !== 'body' && p !== 'query').join('.');
    if (key && !out[key]) out[key] = item.msg?.replace(/^Value error, /, '');
  }
  return out;
};

export default api;
