// Every call to the FastAPI backend goes through this file. It translates between the backend's
// shapes (snake_case, { data, total } envelope, UUID ids, TABLET/INJECTION + is_narcotic) and the
// shapes the screens use (camelCase, _id, categories INJECTION / PILL / NARCOTIC). Screens never
// build URLs themselves, so an API change is fixed here only.
import api, { refreshSession, tokenStore } from '@/lib/api';

// ------------------------------------------------------------------ helpers

const num = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v));
const numOrNull = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
const text = (v) => v ?? '';
const blankToNull = (v) => (v === undefined ? undefined : v === '' || v === null ? null : v);
/** Backend timestamps are UTC without a zone ("2026-11-20T01:15:00"); mark them as UTC. */
const utc = (s) => (s && !/(Z|[+-]\d\d:\d\d)$/.test(s) ? `${s}Z` : s || null);
const ageOf = (v) => (v === null || v === undefined || v === '' ? null : /^\d+$/.test(String(v)) ? Number(v) : v);
const data = (res) => res.data.data;
const pageParams = ({ page = 1, limit = 50 } = {}) => ({ limit, offset: (Math.max(1, page) - 1) * limit });
const paged = (res, { page = 1, limit = 50 } = {}, map) => ({ items: res.data.data.map(map), total: res.data.total, page, limit });
const clean = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== ''));

// ------------------------------------------------------------------ reference data & session

/** Filled after login: medicine forms, medicine types (categories), and the user's department. */
const ref = { forms: [], formNames: {}, categories: [], categoryMap: {}, dischargeTypes: [], dischargeTypeMap: {}, shifts: [], shiftMap: {}, paymentMethods: [], paymentMethodMap: {}, doctors: [], reportTypes: [], reportTypeMap: {}, departmentCode: 'SURGICAL_ICU', isAdmin: false };

const DEFAULT_CAT_COLORS = { INJECTION: '#2a78d6', TABLET: '#eb6834', NARCOTIC: '#1baf7a' };
const FALLBACK_CAT_LABELS = {
  INJECTION: ['ថ្នាំចាក់', 'Injection'],
  TABLET: ['ថ្នាំគ្រាប់', 'Pills'],
  NARCOTIC: ['ឱសថមានសារធាតុញៀន (បំបាត់ការឈឺចាប់)', 'Narcotic pain killer'],
};

function applyAppSettings(appCfg) {
  if (!appCfg) return;
  const mins = Number(appCfg?.idle_timeout_minutes);
  ref.idleTimeoutMinutes = Number.isFinite(mins) && mins >= 0 ? mins : 2;
  const detail = {
    idleTimeoutMinutes: ref.idleTimeoutMinutes,
    lang: appCfg.default_lang || 'km',
    theme: appCfg.default_theme || 'light',
    style: appCfg.default_style || 'white',
    fontSize: appCfg.default_font_size || 'md',
    fontFamily: appCfg.default_font_family || 'kantumruy-pro',
    menuType: appCfg.default_menu_type || 'expanded',
    tableLayout: appCfg.default_table_layout || 'classic',
    autoAssignDailyUsage: appCfg.auto_assign_daily_usage !== false,
  };
  ref.appSettings = detail;
  try {
    localStorage.setItem('msm_idle_timeout_minutes', String(ref.idleTimeoutMinutes));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent('msm:app-settings', { detail }));
}

export async function loadReference() {
  const [formsRes, catsRes, dtRes, shiftsRes, paymentRes, doctorsRes, reportTypesRes, appSettingRes] = await Promise.all([
    api.get('/medicines/forms'),
    api.get('/medicines/categories'),
    api.get('/patients/discharge-types').catch(() => ({ data: { data: [] } })),
    api.get('/dispensing/shifts').catch(() => ({ data: { data: [] } })),
    api.get('/dispensing/payment-methods').catch(() => ({ data: { data: [] } })),
    api.get('/dispensing/doctors').catch(() => ({ data: { data: [] } })),
    api.get('/reports/types').catch(() => ({ data: { data: [] } })),
    api.get('/settings/app').catch(() => ({ data: { data: { idle_timeout_minutes: 2 } } })),
  ]);
  ref.forms = data(formsRes);
  ref.formNames = Object.fromEntries(ref.forms.map((f) => [f.code, f.name]));
  ref.categories = data(catsRes);
  ref.categoryMap = Object.fromEntries(ref.categories.map((c) => [c.code, c]));
  ref.dischargeTypes = data(dtRes);
  ref.dischargeTypeMap = Object.fromEntries(ref.dischargeTypes.map((d) => [d.code, d]));
  ref.shifts = data(shiftsRes);
  ref.shiftMap = Object.fromEntries(ref.shifts.map((s) => [s.code, s]));
  ref.paymentMethods = data(paymentRes);
  ref.paymentMethodMap = Object.fromEntries(ref.paymentMethods.map((p) => [p.code, p]));
  ref.doctors = data(doctorsRes);
  ref.reportTypes = data(reportTypesRes);
  ref.reportTypeMap = Object.fromEntries(ref.reportTypes.map((r) => [r.code, r]));
  applyAppSettings(data(appSettingRes));
  return ref;
}
export const idleTimeoutMinutes = () => {
  if (typeof ref.idleTimeoutMinutes === 'number') return ref.idleTimeoutMinutes;
  try {
    const raw = localStorage.getItem('msm_idle_timeout_minutes');
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 0) return n;
    }
  } catch {
    /* ignore */
  }
  return 2;
};
export const reportTypeConfig = (code) => ref.reportTypeMap[code] || null;
export const dischargeTypes = () => ref.dischargeTypes;
export const shifts = () => ref.shifts;
export const paymentMethods = () => ref.paymentMethods;
export const paymentMethod = (code) => ref.paymentMethodMap[code] || null;
export const doctors = () => ref.doctors;
export const shiftLabelPair = (code) => {
  const s = ref.shiftMap[code];
  return s ? [s.name_kh, s.name] : [code || '', code || ''];
};
export function currentShiftCode() {
  const hhmm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Phnom_Penh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  const match = ref.shifts.find((s) => {
    if (!s.start_time || !s.end_time) return false;
    return s.start_time <= s.end_time ? hhmm >= s.start_time && hhmm < s.end_time : hhmm >= s.start_time || hhmm < s.end_time;
  });
  return match?.code || ref.shifts[0]?.code || '';
}
export const medicineForms = () => ref.forms;
export const medicineCategories = () => ref.categories;
export const medicineCategory = (code) => ref.categoryMap[code];
export const categoryColor = (code) => ref.categoryMap[code]?.color || DEFAULT_CAT_COLORS[code] || '#64748b';
export const categoryLabelPair = (code) => {
  const c = ref.categoryMap[code];
  return c ? [c.name_kh, c.name] : FALLBACK_CAT_LABELS[code] || [code || '', code || ''];
};
export const categoryRequiresDoctor = (code) => !!ref.categoryMap[code]?.requires_doctor || !!ref.categoryMap[code]?.is_narcotic || code === 'NARCOTIC';
export const categoryDefaultForm = (code) => ref.categoryMap[code]?.default_form_code || (code === 'TABLET' ? 'TABLET' : 'AMP');
const formName = (code, name) => name || ref.formNames[code] || code || '';

// ------------------------------------------------------------------ categories

/** Screen category from a backend medicine (its category_code, with NARCOTIC fallback for legacy rows). */
export const uiCategory = (m) => {
  if (!m) return 'INJECTION';
  if (m.category_code && m.category_code !== 'INJECTION' && m.category_code !== 'TABLET') return m.category_code;
  return m.is_narcotic ? 'NARCOTIC' : m.category_code || 'INJECTION';
};
const tabsParam = (categories) => {
  if (categories === 'ALL') return undefined;
  const list = (Array.isArray(categories) ? categories : String(categories || '').split(',')).map((c) => c.trim()).filter(Boolean);
  return list.length ? list.join(',') : undefined;
};
const categoryList = (categories) =>
  (Array.isArray(categories) ? categories : String(categories || '').split(',')).map((c) => c.trim()).filter(Boolean);

// ------------------------------------------------------------------ permissions

const SYSTEM_ROLES = new Set(['ADMIN', 'SUPER_ADMIN']);
const isSystemRole = (code) => SYSTEM_ROLES.has(code);

/** Screen permission modules -> backend RBAC services. */
const MODULE_SERVICE = {
  dashboard: 'DASHBOARD',
  patients: 'PATIENT',
  medicines: 'STOCK',
  stock: 'STOCK',
  usage: 'DISPENSING',
  reports: 'REPORT',
  users: 'SETTING',
  roles: 'SETTING',
  loginHistory: 'SETTING',
  medicineTypes: 'SETTING',
  reportSettings: 'SETTING',
  shifts: 'SETTING',
  paymentMethods: 'SETTING',
  doctors: 'SETTING',
};
export const SERVICES = ['DASHBOARD', 'PATIENT', 'DISPENSING', 'STOCK', 'REPORT', 'SETTING'];
const ACTION_FROM_API = { READ: 'read', WRITE: 'create', UPDATE: 'update', DELETE: 'delete' };

/** True if a role's permissions ([{ module: SERVICE, actions }]) allow `action` on a screen module. */
export function roleAllows(role, module, action = 'read') {
  if (!role) return false;
  if (role.isSystem) return true;
  const service = MODULE_SERVICE[module] || module;
  return !!role.permissions?.find((p) => p.module === service)?.actions.includes(action);
}

// ------------------------------------------------------------------ mappers

const mapUser = (u, roleNames = {}) => ({
  id: u.id,
  username: u.username,
  fullName: u.full_name,
  fullNameKh: u.full_name_kh || '',
  email: u.email || '',
  phoneNumber: u.phone_number || '',
  telegramLinked: Boolean(u.telegram_chat_id),
  telegramUsername: u.telegram_username || '',
  isActive: u.is_active,
  lastLoginAt: utc(u.last_login_datetime),
  avatarUrl: u.avatar_url || null,
  coverUrl: u.cover_url || null,
  lockedUntil: null,
  departmentCode: u.department_code,
  role: {
    id: u.role_code,
    name: roleNames[u.role_code] || u.role_code,
    isSystem: isSystemRole(u.role_code),
    permissions: Object.entries(u.permissions || {}).map(([service, actions]) => ({ module: service, actions: actions.map((a) => ACTION_FROM_API[a]) })),
  },
});

const mapMedicine = (m) => ({
  _id: m.id,
  code: m.code,
  name: m.name,
  form: formName(m.form_code, m.form_name),
  formCode: m.form_code,
  strength: text(m.dosage),
  category: uiCategory(m),
  categoryCode: m.category_code,
  order: m.sort_order,
  minStock: m.min_stock,
  isActive: m.status_code === 'ACTIVE',
  note: text(m.note),
  ...(m.stock && {
    balance: num(m.stock.balance),
    usable: num(m.stock.usable),
    status: m.stock.stock_status,
    expiredQty: num(m.stock.expired_qty),
    expiringQty: num(m.stock.expiring_qty),
    nearestExpiry: m.stock.nearest_expiry,
    batches: m.stock.batch_count,
  }),
});

const lineMedicine = (l) => ({
  _id: l.medicine_id,
  name: l.medicine_name,
  form: formName(l.form_code),
  strength: text(l.dosage),
  category: uiCategory(l),
});

const reportMedicine = (m) => ({
  _id: m.id,
  name: m.name,
  form: formName(m.form_code, m.form_name),
  strength: text(m.dosage),
  category: uiCategory(m),
  order: m.sort_order,
});

const mapPatient = (p) => ({
  _id: p.id,
  code: text(p.patient_code),
  bedNo: text(p.bed_no),
  name: p.full_name,
  sex: p.sex,
  age: ageOf(p.age),
  diagnosis: text(p.diagnostic),
  province: text(p.pob_province),
  dateIn: utc(p.date_in),
  dateOut: utc(p.date_out),
  dischargeType: p.discharge_type_code || '',
  dischargeTypeName: text(p.discharge_type_name),
  dischargeTypeNameKh: text(p.discharge_type_name_kh),
  status: p.admission_status,
  admissionCount: p.admission_count ?? 1,
  note: text(p.note),
  createdAt: utc(p.created_datetime),
  updatedAt: utc(p.updated_datetime),
});

const mapLine = (l) => ({
  _id: l.id,
  dispensingId: l.dispensing_id,
  type: 'USAGE',
  medicine: lineMedicine(l),
  patient: { _id: l.patient_id, name: l.patient_name, isDischarged: !!l.patient_is_discharged, sex: l.sex, age: ageOf(l.age), diagnosis: text(l.diagnostic), province: text(l.address_province) },
  date: utc(l.dispense_date),
  quantity: num(l.quantity),
  shift: text(l.shift_code),
  payment: text(l.payment_code),
  doctor: text(l.doctor_name),
  note: text(l.note),
  isAutoAssigned: !!l.is_auto_assigned,
  autoConfirmed: !!l.auto_confirmed,
  createdBy: { fullName: l.created_by_name || l.created_by || '' },
  createdAt: utc(l.created_datetime),
});

const mapVisit = (v) => ({
  _id: v.id,
  patient: { _id: v.patient_id, name: v.patient_name, isDischarged: !!v.patient_is_discharged, sex: v.sex, age: ageOf(v.age), diagnosis: text(v.diagnostic), province: text(v.address_province) },
  date: utc(v.dispense_date),
  shift: text(v.shift_code),
  payment: text(v.payment_code),
  doctor: text(v.doctor_name),
  note: text(v.note),
  isAutoAssigned: !!v.is_auto_assigned,
  autoConfirmed: !!v.auto_confirmed,
  createdBy: { fullName: v.created_by_name || v.created_by || '' },
  createdAt: utc(v.created_datetime),
  items: (v.items || []).map((it) =>
    mapLine({
      ...it,
      dispensing_id: v.id,
      patient_id: v.patient_id,
      patient_name: v.patient_name,
      patient_is_discharged: v.patient_is_discharged,
      sex: v.sex,
      age: v.age,
      diagnostic: v.diagnostic,
      address_province: v.address_province,
      dispense_date: v.dispense_date,
      shift_code: v.shift_code,
      payment_code: v.payment_code,
      doctor_name: v.doctor_name,
      note: it.note || v.note,
      is_auto_assigned: v.is_auto_assigned,
      auto_confirmed: v.auto_confirmed,
      created_by: v.created_by,
      created_by_name: v.created_by_name,
      created_datetime: v.created_datetime,
    }),
  ),
});

const mapBatch = (b) => ({
  _id: b.id,
  medicine: { _id: b.medicine_id, name: b.medicine_name, form: formName(b.form_code), strength: text(b.dosage), category: uiCategory(b) },
  stockScope: b.stock_scope || 'DAILY',
  quantity: num(b.total_qty),
  remaining: num(b.remaining_qty),
  receivedDate: b.input_date,
  expiryDate: b.expire_date,
  batchNo: text(b.batch_no),
  source: text(b.source),
  note: text(b.note),
  createdBy: { fullName: b.created_by_name || b.created_by || '' },
  createdAt: utc(b.created_datetime),
});

const mapRole = (r) => ({
  _id: r.code,
  id: r.code,
  code: r.code,
  name: r.name,
  description: text(r.description),
  isSystem: isSystemRole(r.code),
  permissions: (r.permissions || [])
    .map((p) => ({
      module: p.service_code,
      actions: [p.can_read && 'read', p.can_write && 'create', p.can_update && 'update', p.can_delete && 'delete'].filter(Boolean),
    }))
    .filter((p) => p.actions.length),
  userCount: r.user_count || 0,
});

const permissionsBody = (permissions = []) =>
  SERVICES.map((service) => {
    const actions = permissions.find((p) => p.module === service)?.actions || [];
    return {
      service_code: service,
      can_read: actions.includes('read'),
      can_write: actions.includes('create'),
      can_update: actions.includes('update'),
      can_delete: actions.includes('delete'),
    };
  });

// ------------------------------------------------------------------ auth

export const auth = {
  async login(username, password) {
    const res = await api.post('/auth/login', { username: username.trim(), password, device: { platform: 'web' } });
    tokenStore.set(data(res).access_token);
    return auth.me();
  },
  async telegramConfig() {
    return data(await api.get('/auth/telegram/config'));
  },
  async requestTelegramOtp(phoneNumber) {
    return data(await api.post('/auth/telegram/request-otp', { phone_number: phoneNumber.trim() }));
  },
  async verifyTelegramOtp(phoneNumber, code) {
    const res = await api.post('/auth/telegram/verify-otp', { phone_number: phoneNumber.trim(), code: code.trim() });
    tokenStore.set(data(res).access_token);
    return auth.me();
  },
  async startTelegramSso() {
    return data(await api.get('/auth/telegram/sso/start'));
  },
  async completeTelegramSso(code, state) {
    const res = await api.post('/auth/telegram/sso/callback', { code, state });
    tokenStore.set(data(res).access_token);
    return auth.me();
  },
  async miniAppLogin(initData) {
    const res = data(await api.post('/auth/telegram/miniapp', { init_data: initData }));
    if (res?.linked && res?.auth?.access_token) {
      tokenStore.set(res.auth.access_token);
      const user = await auth.me();
      return { linked: true, needs_link: false, user };
    }
    return { linked: false, needs_link: Boolean(res?.needs_link), meta: res };
  },
  async me() {
    const user = mapUser(data(await api.get('/auth/me')));
    ref.departmentCode = user.departmentCode || 'SURGICAL_ICU';
    ref.isAdmin = user.role.isSystem;
    return user;
  },
  async restore() {
    await refreshSession();
    return auth.me();
  },
  async logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      tokenStore.clear();
    }
  },
  async changePassword({ currentPassword, newPassword }) {
    await api.post('/auth/change-password', { current_password: currentPassword, new_password: newPassword });
    // The password change ends other sessions and old access tokens; get a fresh one for this device.
    await refreshSession();
  },
  async updateMe({ fullName, fullNameKh, email }) {
    const u = data(
      await api.put('/auth/me', {
        full_name: fullName.trim(),
        full_name_kh: blankToNull(fullNameKh) ?? null,
        email: blankToNull(email) ?? null,
      }),
    );
    return mapUser(u);
  },
  async uploadAvatar(blob, filename = 'avatar.jpg') {
    const fd = new FormData();
    fd.append('file', blob, filename);
    return data(await api.post('/auth/me/avatar', fd, { headers: { 'Content-Type': 'multipart/form-data' } }));
  },
  deleteAvatar: async () => data(await api.delete('/auth/me/avatar')),
  async uploadCover(blob, filename = 'cover.jpg') {
    const fd = new FormData();
    fd.append('file', blob, filename);
    return data(await api.post('/auth/me/cover', fd, { headers: { 'Content-Type': 'multipart/form-data' } }));
  },
  deleteCover: async () => data(await api.delete('/auth/me/cover')),
  async sessions() {
    const items = data(await api.get('/auth/sessions')) || [];
    return items.map((s) => ({
      id: s.id,
      deviceName: text(s.device_name),
      platform: text(s.platform),
      ip: text(s.ip_address),
      userAgent: text(s.user_agent),
      createdAt: utc(s.created_datetime),
      lastUsedAt: utc(s.last_used_datetime),
      expiresAt: utc(s.expires_at),
      isCurrent: !!s.is_current,
    }));
  },
  revokeSession: (id) => api.delete(`/auth/sessions/${id}`),
  async logoutAll() {
    try {
      await api.post('/auth/logout-all');
    } finally {
      tokenStore.clear();
    }
  },
};

// ------------------------------------------------------------------ dashboard

export async function getDashboard() {
  const d = data(await api.get('/dashboard', { params: { expiring_within_days: 90 } }));
  const byTab = Object.fromEntries(d.stock_status_by_tab.map((s) => [s.tab_code, s]));
  return {
    today: d.today,
    expiryWarnDays: d.expiry_warn_days,
    kpis: {
      medicines: d.total_medicines,
      admitted: d.admitted_count,
      admittedToday: d.admitted_today,
      usageToday: num(d.usage_qty_today),
      usageEntriesToday: d.usage_lines_today,
      patientsTreatedToday: d.patients_treated_today,
      lowStock: d.low_stock_count,
      outOfStock: d.out_of_stock_count,
      expiringBatches: d.expiring_batch_count,
      expiredBatches: d.expired_batch_count,
    },
    stockByCategory: (ref.categories.length ? ref.categories.map((c) => c.code) : d.stock_status_by_tab.map((s) => s.tab_code)).map((category) => ({
      category,
      OK: byTab[category]?.ok || 0,
      LOW: byTab[category]?.low || 0,
      OUT: byTab[category]?.out || 0,
      total: byTab[category]?.total || 0,
    })),
    lowStock: d.low_stock_list.map((m) => ({
      _id: m.medicine_id,
      name: m.medicine_name,
      form: formName(m.form_code),
      strength: text(m.dosage),
      category: uiCategory(m),
      minStock: m.min_stock,
      balance: num(m.balance),
      usable: num(m.usable),
      status: m.stock_status,
      nearestExpiry: m.nearest_expiry,
    })),
    expiring: d.nearly_expired_batches.slice(0, 15).map((b) => ({
      _id: b.batch_id,
      medicine: { _id: b.medicine_id, name: b.medicine_name, form: formName(b.form_code), strength: text(b.dosage), category: uiCategory(b) },
      remaining: num(b.remaining_qty),
      receivedDate: b.input_date,
      expiryDate: b.expire_date,
      batchNo: text(b.batch_no),
    })),
    trend: d.usage_trend.map((t) => ({
      ...(t.by_category ? Object.fromEntries(Object.entries(t.by_category).map(([k, v]) => [k, num(v)])) : {}),
      INJECTION: num(t.by_category?.INJECTION ?? t.injection),
      TABLET: num(t.by_category?.TABLET ?? t.tablet),
      NARCOTIC: num(t.by_category?.NARCOTIC ?? t.narcotic),
      date: t.day,
      admissions: t.admissions,
    })),
    topUsed: d.top_used_this_month.map((t) => ({ name: [t.medicine_name, t.dosage].filter(Boolean).join(' '), category: uiCategory(t), quantity: num(t.quantity) })),
  };
}

// ------------------------------------------------------------------ patients

const patientBody = (f) =>
  clean({
    patient_code: blankToNull(f.code),
    bed_no: blankToNull(f.bedNo),
    full_name: f.name?.trim(),
    sex: f.sex,
    age: f.age === undefined ? undefined : f.age === null || f.age === '' ? null : String(f.age),
    diagnostic: blankToNull(f.diagnosis),
    pob_province: blankToNull(f.province),
    date_in: f.dateIn || undefined,
    discharge_type_code: f.dischargeType === undefined ? undefined : blankToNull(f.dischargeType) ?? null,
    date_out: !f.dischargeType ? null : f.dateOut === undefined ? undefined : blankToNull(f.dateOut),
    note: blankToNull(f.note),
  });

export const patients = {
  async list({ search, status, date, from, to, sex, dischargeType, page = 1, limit = 20 } = {}) {
    const res = await api.get('/patients', {
      params: clean({
        search,
        admission_status: status,
        date_in: date,
        start_date: from,
        end_date: to,
        sex,
        discharge_type: dischargeType,
        ...pageParams({ page, limit }),
      }),
    });
    return paged(res, { page, limit }, mapPatient);
  },
  get: async (id) => mapPatient(data(await api.get(`/patients/${id}`))),
  create: async (form) => mapPatient(data(await api.post('/patients', patientBody(form)))),
  update: async (id, form) => mapPatient(data(await api.put(`/patients/${id}`, patientBody(form)))),
  admissions: async (id) =>
    data(await api.get(`/patients/${id}/admissions`)).map((a) => ({
      _id: a.id,
      admissionNo: a.admission_no,
      bedNo: text(a.bed_no),
      diagnosis: text(a.diagnostic),
      age: ageOf(a.age),
      dateIn: utc(a.date_in),
      dateOut: utc(a.date_out),
      dischargeType: a.discharge_type_code || '',
      dischargeTypeName: text(a.discharge_type_name),
      dischargeTypeNameKh: text(a.discharge_type_name_kh),
      status: a.admission_status,
      note: text(a.note),
    })),
  readmit: async (id, { dateIn, bedNo, diagnosis, age, note } = {}) =>
    mapPatient(
      data(
        await api.post(`/patients/${id}/readmit`, clean({
          date_in: dateIn || undefined,
          bed_no: bedNo ?? null,
          diagnostic: diagnosis ?? null,
          age: age ?? null,
          note: note ?? null,
        })),
      ),
    ),
  remove: (id) => api.delete(`/patients/${id}`),
};

// ------------------------------------------------------------------ medicines

const medicineBody = (f) => {
  const cat = medicineCategory(f.category);
  const narcotic = cat ? !!cat.is_narcotic : f.category === 'NARCOTIC';
  return clean({
    name: f.name?.trim(),
    form_code: f.formCode,
    dosage: blankToNull(f.strength),
    category_code: f.category || undefined,
    is_narcotic: f.category ? narcotic : undefined,
    sort_order: f.order === undefined || f.order === '' ? undefined : f.order,
    min_stock: f.minStock === undefined || f.minStock === '' ? undefined : Number(f.minStock),
    note: blankToNull(f.note),
  });
};

export const medicines = {
  /** `active`: undefined/'true' = active only, 'false' = inactive only, 'all' = both. */
  async list({ categories, withStock = false, active, search, stockScope } = {}) {
    const status = active === 'all' ? 'ALL' : active === 'false' || active === false ? 'INACTIVE' : 'ACTIVE';
    const res = await api.get('/medicines', {
      params: clean({
        tabs: tabsParam(categories),
        with_stock: withStock || undefined,
        stock_scope: stockScope || undefined,
        status_code: status,
        search,
        limit: 1000,
      }),
    });
    return data(res).map(mapMedicine);
  },
  async create(form) {
    let med = data(await api.post('/medicines', medicineBody(form)));
    if (form.isActive === false) med = data(await api.put(`/medicines/${med.id}`, { status_code: 'INACTIVE' }));
    return mapMedicine(med);
  },
  async update(existing, form) {
    const body = { ...medicineBody(form), status_code: form.isActive === undefined ? undefined : form.isActive ? 'ACTIVE' : 'INACTIVE' };
    return mapMedicine(data(await api.put(`/medicines/${existing._id}`, clean(body))));
  },
  /** Returns { deleted, deactivated }. */
  remove: async (id) => data(await api.delete(`/medicines/${id}`)),
};

// ------------------------------------------------------------------ stock

const AVAILABILITY = { available: 'AVAILABLE', expiring: 'EXPIRING', expired: 'EXPIRED' };

export const stock = {
  async batches({ medicine, status, days, stockScope, page = 1, limit = 50 } = {}) {
    const res = await api.get('/stock/batches', {
      params: clean({
        medicine_id: medicine,
        availability: AVAILABILITY[status],
        expiring_within_days: status === 'expiring' ? days || 90 : undefined,
        stock_scope: stockScope || undefined,
        ...pageParams({ page, limit }),
      }),
    });
    return paged(res, { page, limit }, mapBatch);
  },
  async receive(lines, stockScope = 'DAILY') {
    const scope = (stockScope || 'DAILY').toUpperCase();
    const res = await api.post('/stock/batches/bulk', {
      department_code: ref.departmentCode,
      stock_scope: scope,
      items: lines.map((l) =>
        clean({
          medicine_id: l.medicine,
          total_qty: l.quantity,
          input_date: l.receivedDate || undefined,
          expire_date: l.expiryDate || undefined,
          batch_no: blankToNull(l.batchNo),
          source: blankToNull(l.source),
          note: blankToNull(l.note),
          stock_scope: (l.stockScope || scope).toUpperCase(),
          is_borrowed: l.isBorrowed ? true : undefined,
        }),
      ),
    });
    return data(res).map(mapBatch);
  },
  async updateBatch(id, f) {
    const body = clean({
      total_qty: f.quantity,
      input_date: f.receivedDate,
      expire_date: blankToNull(f.expiryDate),
      batch_no: blankToNull(f.batchNo),
      source: blankToNull(f.source),
      note: blankToNull(f.note),
    });
    return mapBatch(data(await api.put(`/stock/batches/${id}`, body)));
  },
  removeBatch: (id) => api.delete(`/stock/batches/${id}`),
  writeOff: ({ batch, quantity, type, date, note }) =>
    api.post('/stock/writeoff', clean({ batch_id: batch, quantity, movement_type: type || 'EXPIRED', movement_date: date || undefined, note: blankToNull(note) })),
  removeWriteOff: (id) => api.delete(`/stock/writeoff/${id}`),
  async movements({ medicine, stockScope, limit = 100 }) {
    const res = await api.get('/stock/movements', { params: clean({ medicine_id: medicine, stock_scope: stockScope || undefined, limit }) });
    return data(res).map((m) => ({
      _id: m.id,
      kind: m.movement_type,
      stockScope: m.stock_scope || 'DAILY',
      date: utc(m.movement_date),
      quantity: num(m.quantity),
      detail:
        m.movement_type === 'IN'
          ? [m.batch_no && `Batch ${m.batch_no}`, m.batch_source].filter(Boolean).join(' · ')
          : m.movement_type === 'TRANSFER_OUT'
            ? m.batch_no
              ? `Batch ${m.batch_no}`
              : ''
            : m.patient_name || m.note || (m.batch_no ? `Batch ${m.batch_no}` : ''),
      by: m.created_by_name || m.created_by || '',
      createdAt: utc(m.created_datetime),
    }));
  },
};

// ------------------------------------------------------------------ usage (dispensing lines)

export const usage = {
  async list({ from, to, patient, medicine, categories, payment, shift, page = 1, limit = 50 } = {}) {
    const res = await api.get('/dispensing/items', {
      params: clean({
        start_date: from,
        end_date: to,
        patient_id: patient,
        medicine_id: medicine,
        tabs: tabsParam(categories),
        payment_code: payment,
        shift_code: shift,
        ...pageParams({ page, limit }),
      }),
    });
    return paged(res, { page, limit }, mapLine);
  },
  async listVisits({ from, to, patient, medicine, categories, payment, shift, page = 1, limit = 50 } = {}) {
    const res = await api.get('/dispensing', {
      params: clean({
        start_date: from,
        end_date: to,
        patient_id: patient,
        medicine_id: medicine,
        tabs: tabsParam(categories),
        payment_code: payment,
        shift_code: shift,
        ...pageParams({ page, limit }),
      }),
    });
    return paged(res, { page, limit }, mapVisit);
  },
  /** Medicines given to one patient on one day; saved all together or not at all. */
  record: ({ patient, date, shift, payment, doctor, note, items }) =>
    api.post('/dispensing/visit', {
      patient_id: patient,
      dispense_date: date || undefined,
      department_code: ref.departmentCode,
      payment_code: payment,
      shift_code: shift || null,
      doctor_name: blankToNull(doctor) ?? null,
      note: blankToNull(note) ?? null,
      items: items.map((i) => ({ medicine_id: i.medicine, quantity: i.quantity })),
    }),
  updateItem: async (lineId, { medicine, quantity, shift, payment, doctor, note }) =>
    mapLine(
      data(
        await api.put(`/dispensing/items/${lineId}`, {
          ...(medicine ? { medicine_id: medicine } : {}),
          quantity,
          ...(shift !== undefined ? { shift_code: shift } : {}),
          ...(payment !== undefined ? { payment_code: payment } : {}),
          ...(doctor !== undefined ? { doctor_name: doctor } : {}),
          note,
        }),
      ),
    ),
  autoAssignStatus: async (targetDate) => data(await api.get('/dispensing/auto-assign/status', { params: clean({ target_date: targetDate }) })),
  autoAssign: async (targetDate) => data(await api.post('/dispensing/auto-assign', null, { params: clean({ target_date: targetDate }) })),
  confirmAutoAssigned: async ({ dispensingIds, confirmAll, targetDate } = {}) =>
    data(await api.post('/dispensing/auto-assign/confirm', { dispensing_ids: dispensingIds, confirm_all: !!confirmAll, target_date: targetDate })),
  remove: (lineId) => api.delete(`/dispensing/items/${lineId}`),
};

export const notifyActivity = () => window.dispatchEvent(new CustomEvent('msm:notifications'));

export const notifications = {
  async list({ action, limit = 30, offset = 0 } = {}) {
    const d = data(await api.get('/notifications', { params: clean({ action, limit, offset }) }));
    return {
      unreadCount: d.unread_count || 0,
      items: (d.items || []).map((n) => ({
        ...n,
        createdAt: utc(n.created_datetime),
      })),
    };
  },
  markRead: (id) => api.post(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/read-all'),
};

// ------------------------------------------------------------------ reports

export const reports = {
  async stockSummary({ from, to, categories, stockScope }) {
    const d = data(
      await api.get('/reports/data/stock-summary', {
        params: clean({ start_date: from, end_date: to, tabs: tabsParam(categories), stock_scope: stockScope || undefined }),
      }),
    );
    const rows = d.rows.map((r) => ({
      medicine: reportMedicine(r.medicine),
      isActive: r.medicine.status_code === 'ACTIVE',
      opening: num(r.opening),
      received: num(r.received),
      daily: Object.fromEntries(Object.entries(r.daily_used).map(([k, v]) => [k, num(v)])),
      used: num(r.used),
      writeOff: num(r.write_off),
      closing: num(r.closing),
      requested: numOrNull(r.requested_qty),
      provided: numOrNull(r.supplied_qty),
    }));
    const borrowedRows = (d.borrowed_rows || []).map((b) => ({
      medicine: reportMedicine(b.medicine),
      previous: num(b.previous_qty),
      borrowed: num(b.borrowed_qty),
      total: num(b.total_qty),
      borrowedFrom: b.borrowed_from || [],
      patients: b.patients || [],
      notes: b.notes || [],
    }));
    return {
      from: d.start_date,
      to: d.end_date,
      days: d.days,
      categories: categoryList(categories),
      rows,
      borrowedRows,
      requisition: rows.some((r) => r.requested !== null || r.provided !== null) ? { note: '', updatedAt: null } : null,
    };
  },
  saveRequisition: ({ from, to, items }) =>
    api.put('/reports/data/requests', {
      department_code: ref.departmentCode,
      start_date: from,
      end_date: to,
      items: items.map((i) => ({ medicine_id: i.medicine, requested_qty: num(i.requested), supplied_qty: num(i.provided) })),
    }),
  async dailySheet({ date, from, to, categories, allColumns }) {
    const d = data(
      await api.get('/reports/data/daily-sheet', {
        params: clean({ start_date: from || date, end_date: to || date, tabs: tabsParam(categories), all_columns: allColumns ? true : undefined }),
      }),
    );
    return {
      from: d.start_date,
      to: d.end_date,
      categories: categoryList(categories),
      columns: d.columns.map(reportMedicine),
      rows: d.rows.map((r) => ({
        patient: {
          _id: r.patient_id,
          code: text(r.patient_code),
          name: r.patient_name,
          sex: r.sex,
          age: ageOf(r.age),
          diagnosis: text(r.diagnostic),
          province: text(r.province),
          dateIn: r.date_in,
        },
        quantities: Object.fromEntries(Object.entries(r.quantities).map(([k, v]) => [k, num(v)])),
        first: utc(r.first_at),
      })),
      totals: Object.fromEntries(Object.entries(d.totals).map(([k, v]) => [k, num(v)])),
    };
  },
  async narcotic({ from, to, medicine }) {
    const lines = data(await api.get('/reports/data/narcotic', { params: clean({ start_date: from, end_date: to, medicine_id: medicine }) })).map(mapLine);
    return { from, to, medicine: null, items: lines, total: lines.reduce((s, l) => s + l.quantity, 0) };
  },
  async medicineUsage({ from, to, categories, medicine }) {
    const d = data(await api.get('/reports/data/medicine-usage', { params: clean({ start_date: from, end_date: to, tabs: tabsParam(categories), medicine_id: medicine }) }));
    return {
      from: d.start_date,
      to: d.end_date,
      categories: categoryList(categories),
      items: d.items.map((i) => ({
        medicine: reportMedicine(i.medicine),
        total: num(i.total),
        patientCount: i.patient_count,
        patients: i.patients.map((p) => ({ patient: { _id: p.patient_id, name: p.patient_name, sex: p.sex, age: ageOf(p.age) }, quantity: num(p.quantity), times: p.times })),
      })),
    };
  },
  async patientUsage({ from, to, categories, patient }) {
    const list = data(
      await api.get('/patients/usage-report', { params: clean({ start_date: from, end_date: to, tabs: tabsParam(categories), patient_id: patient }) }),
    );
    return {
      from,
      to,
      categories: categoryList(categories),
      items: list.map((p) => ({
        patient: {
          _id: p.patient_id,
          code: text(p.patient_code),
          name: p.patient_name,
          sex: p.sex,
          age: ageOf(p.age),
          diagnosis: text(p.diagnostic),
          province: text(p.pob_province),
          dateIn: p.date_in,
        },
        total: p.medicines.reduce((s, m) => s + num(m.total_quantity), 0),
        items: p.medicines.map((m) => ({
          medicine: {
            _id: m.medicine_id,
            name: m.medicine_name,
            form: formName(m.form_code),
            strength: text(m.dosage),
            category: uiCategory(m),
            order: m.sort_order,
          },
          quantity: num(m.total_quantity),
          days: m.days_count,
        })),
      })),
    };
  },
};

// ------------------------------------------------------------------ settings: users, roles, login history

export const users = {
  async list({ search } = {}) {
    const [u, r] = await Promise.all([api.get('/settings/users', { params: clean({ search, limit: 500 }) }), api.get('/settings/roles')]);
    const roles = data(r).map(mapRole);
    const byCode = Object.fromEntries(roles.map((x) => [x.code, x]));
    const items = data(u)
      .map((x) => {
        const user = mapUser(x);
        const role = byCode[x.role_code];
        return { ...user, role: role ? { id: role.id, name: role.name, isSystem: role.isSystem, permissions: role.permissions } : user.role };
      })
      .reverse(); // oldest first
    return { items, roles };
  },
  async roleOptions() {
    const roles = data(await api.get('/settings/roles')).map(mapRole);
    return { items: roles.filter((r) => ref.isAdmin || !r.isSystem).map((r) => ({ _id: r.code, name: r.name, isSystem: r.isSystem })) };
  },
  async create({ username, fullName, phoneNumber, password, role, isActive }) {
    let user = data(
      await api.post('/settings/users', {
        username: username.trim().toLowerCase(),
        full_name: fullName.trim(),
        phone_number: blankToNull(phoneNumber),
        password,
        role_code: role,
        department_code: ref.departmentCode,
      }),
    );
    if (isActive === false) user = data(await api.put(`/settings/users/${user.id}`, { is_active: false }));
    return mapUser(user);
  },
  update: async (id, { fullName, phoneNumber, role, isActive, password }) =>
    mapUser(
      data(
        await api.put(
          `/settings/users/${id}`,
          clean({
            full_name: fullName?.trim(),
            phone_number: phoneNumber !== undefined ? (phoneNumber.trim() || '') : undefined,
            role_code: role,
            is_active: isActive,
            password: password || undefined,
          }),
        ),
      ),
    ),
  remove: (id) => api.delete(`/settings/users/${id}`),
};

export const roles = {
  list: async () => ({ items: data(await api.get('/settings/roles')).map(mapRole) }),
  create: ({ name, description, permissions }) =>
    api.post('/settings/roles', { name: name.trim(), description: blankToNull(description) ?? null, permissions: permissionsBody(permissions) }),
  update: (code, { name, description, permissions }) =>
    api.put(`/settings/roles/${code}`, { name: name?.trim(), description: blankToNull(description) ?? null, permissions: permissionsBody(permissions) }),
  remove: (code) => api.delete(`/settings/roles/${code}`),
};

export async function loginHistory({ status, user, search, from, to, page = 1, limit = 30 } = {}) {
  const res = await api.get('/settings/login-history', {
    params: clean({ login_status: status, user_id: user, username: search, start_date: from, end_date: to, ...pageParams({ page, limit }) }),
  });
  return paged(res, { page, limit }, (h) => ({
    _id: h.id,
    user: h.user_id ? { _id: h.user_id, username: h.username } : null,
    username: h.username,
    status: h.login_status,
    reason: text(h.failure_reason),
    ip: text(h.ip_address),
    userAgent: text(h.user_agent),
    loginAt: utc(h.login_datetime),
    logoutAt: null,
  }));
}

export const medicineTypes = {
  categories: async (includeInactive = true) => data(await api.get('/medicines/categories', { params: { include_inactive: includeInactive } })),
  createCategory: async (body) => data(await api.post('/medicines/categories', body)),
  updateCategory: async (id, body) => data(await api.put(`/medicines/categories/${id}`, body)),
  removeCategory: async (id) => data(await api.delete(`/medicines/categories/${id}`)),
  forms: async (includeInactive = true) => data(await api.get('/medicines/forms', { params: { include_inactive: includeInactive } })),
  createForm: async (body) => data(await api.post('/medicines/forms', body)),
  updateForm: async (id, body) => data(await api.put(`/medicines/forms/${id}`, body)),
  removeForm: async (id) => data(await api.delete(`/medicines/forms/${id}`)),
};

export const reportSettings = {
  list: async () => data(await api.get('/settings/report-types')),
  updateAll: async (payload) => data(await api.put('/settings/report-types/all', payload)),
  updateOne: async (code, payload) => data(await api.put(`/settings/report-types/${code}`, payload)),
};

export const shiftSettings = {
  list: async (includeInactive = true) => data(await api.get('/settings/shifts', { params: { include_inactive: includeInactive } })),
  create: async (body) => data(await api.post('/settings/shifts', body)),
  update: async (id, body) => data(await api.put(`/settings/shifts/${id}`, body)),
  remove: async (id) => data(await api.delete(`/settings/shifts/${id}`)),
};

export const paymentMethodSettings = {
  list: async (includeInactive = true) => data(await api.get('/settings/payment-methods', { params: { include_inactive: includeInactive } })),
  create: async (body) => data(await api.post('/settings/payment-methods', body)),
  update: async (id, body) => data(await api.put(`/settings/payment-methods/${id}`, body)),
  remove: async (id) => data(await api.delete(`/settings/payment-methods/${id}`)),
};

export const doctorSettings = {
  list: async (includeInactive = true) => data(await api.get('/settings/doctors', { params: { include_inactive: includeInactive } })),
  create: async (body) => data(await api.post('/settings/doctors', body)),
  update: async (id, body) => data(await api.put(`/settings/doctors/${id}`, body)),
  remove: async (id) => data(await api.delete(`/settings/doctors/${id}`)),
};

export const appSettings = {
  get: async () => data(await api.get('/settings/app')),
  update: async (payload) => {
    const res = data(await api.put('/settings/app', payload));
    applyAppSettings(res);
    return res;
  },
};

export const storageAccountSettings = {
  list: async () => data(await api.get('/settings/storage-accounts')),
  create: async (body) => data(await api.post('/settings/storage-accounts', body)),
  update: async (id, body) => data(await api.put(`/settings/storage-accounts/${id}`, body)),
  remove: async (id) => data(await api.delete(`/settings/storage-accounts/${id}`)),
  test: async (id) => data(await api.post(`/settings/storage-accounts/${id}/test`)),
};

export const systemAssetSettings = {
  list: async () => data(await api.get('/settings/assets')),
  upload: async (code, file) => {
    const fd = new FormData();
    fd.append('file', file, file.name || `${code.toLowerCase()}.png`);
    return data(await api.post(`/settings/assets/${code}/upload`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }));
  },
  reset: async (code) => data(await api.delete(`/settings/assets/${code}`)),
};

export const responseMessageSettings = {
  list: async (search) => data(await api.get('/settings/response-messages', { params: clean({ search }) })),
  create: async (body) => data(await api.post('/settings/response-messages', body)),
  update: async (id, body) => data(await api.put(`/settings/response-messages/${id}`, body)),
  remove: async (id) => data(await api.delete(`/settings/response-messages/${id}`)),
};

export const uiPreferenceSettings = {
  getConfig: async () => data(await api.get('/settings/ui-config')),
  listStyles: async () => data(await api.get('/settings/ui-styles')),
  createStyle: async (body) => data(await api.post('/settings/ui-styles', body)),
  updateStyle: async (id, body) => data(await api.put(`/settings/ui-styles/${id}`, body)),
  deleteStyle: async (id) => data(await api.delete(`/settings/ui-styles/${id}`)),
  listFonts: async () => data(await api.get('/settings/ui-fonts')),
  createFont: async (body) => data(await api.post('/settings/ui-fonts', body)),
  updateFont: async (id, body) => data(await api.put(`/settings/ui-fonts/${id}`, body)),
  deleteFont: async (id) => data(await api.delete(`/settings/ui-fonts/${id}`)),
};

export const socApi = {
  overview: async (hours = 24) => data(await api.get('/soc/overview', { params: { hours } })),
  rateLimits: async () => data(await api.get('/soc/rate-limits')),
  resetRateLimit: async (payload) => data(await api.post('/soc/rate-limits/reset', payload)),
  suspiciousRequests: async (params = {}) => data(await api.get('/soc/suspicious-requests', { params: clean(params) })),
  authAlerts: async (params = {}) => data(await api.get('/soc/auth-alerts', { params: clean(params) })),
  sessions: async (search) => data(await api.get('/soc/sessions', { params: clean({ search }) })),
  revokeSession: async (tokenId) => data(await api.post(`/soc/sessions/${tokenId}/revoke`)),
};

export const telegramSettings = {
  get: async () => data(await api.get('/settings/telegram')),
  update: async (body) => data(await api.put('/settings/telegram', body)),
  registerWebhook: async () => data(await api.post('/settings/telegram/webhook')),
  updateTopic: async (topicId, body) => data(await api.put(`/settings/telegram/topics/${topicId}`, body)),
  testTopic: async (eventKey) => data(await api.post(`/settings/telegram/topics/${eventKey}/test`)),
};

/** Backend field names -> form field names, for showing 422 errors under the right input. */
export const FIELD_NAMES = {
  full_name: 'name',
  patient_code: 'code',
  diagnostic: 'diagnosis',
  pob_province: 'province',
  date_in: 'dateIn',
  date_out: 'dateOut',
  discharge_type_code: 'dischargeType',
  dosage: 'strength',
  form_code: 'formCode',
  category_code: 'category',
  sort_order: 'order',
  min_stock: 'minStock',
  total_qty: 'quantity',
  input_date: 'receivedDate',
  expire_date: 'expiryDate',
  batch_no: 'batchNo',
  payment_code: 'payment',
  doctor_name: 'doctor',
  dispense_date: 'date',
  patient_id: 'patient',
  medicine_id: 'medicine',
  role_code: 'role',
  current_password: 'currentPassword',
  new_password: 'newPassword',
};
