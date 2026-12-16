import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { categoryColor, categoryDefaultForm, medicineCategories, medicineForms, medicines as medicinesApi, notifyActivity, stock } from '@/lib/backend';
import { Badge, DateInput, Empty, Field, Loading, Modal, PageHeader, Pagination, TableLayoutToggle, Tabs, usePaged } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import Select from '@/components/ui/Select';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { useToast } from '@/app/ToastContext';
import { fmtDate, todayStr } from '@/lib/dates';
import { checkForm, serverFieldErrors, useFieldErrors } from '@/lib/validation';
import { MAX, medicineSchema, medicineUpdateSchema } from '@shared/schemas/index.js';
import MedicineStockDetail, { ExpiryBadge } from './MedicineStockDetail';
import StockInForm from './StockInForm';

export default function Medicines() {
  const { tr } = useLang();
  const { can } = useAuth();
  const { tableLayout } = usePreferences();
  const isClassic = tableLayout === 'classic';
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const cats = medicineCategories();
  const catCodes = useMemo(() => (cats.length ? cats.map((c) => c.code) : ['INJECTION', 'TABLET', 'NARCOTIC']), [cats]);
  const category = catCodes.includes(params.category?.toUpperCase()) ? params.category.toUpperCase() : catCodes[0];
  const status = searchParams.get('status') || '';
  const stockScope = (searchParams.get('scope') || 'daily').toUpperCase() === 'WEEKLY' ? 'WEEKLY' : 'DAILY';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [sort, setSort] = useState({ key: 'order', dir: 'asc' });
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [stockIn, setStockIn] = useState(null); // { medicineId?, category? }

  const buildQuery = (overrides = {}) => {
    const next = {};
    const nextScope = overrides.scope !== undefined ? overrides.scope : stockScope.toLowerCase();
    const nextStatus = overrides.status !== undefined ? overrides.status : status;
    if (nextScope === 'weekly') next.scope = 'weekly';
    if (nextStatus) next.status = nextStatus;
    return next;
  };

  const load = () => {
    setLoading(true);
    return medicinesApi
      .list({ active: 'all', withStock: true, stockScope })
      .then(setItems)
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
  }, [stockScope]); // eslint-disable-line react-hooks/exhaustive-deps

  // keep the open detail in sync after reloads, and support ?medicine=<id> deep-link
  const medicineParam = searchParams.get('medicine');
  useEffect(() => {
    if (detail) {
      setDetail(items.find((m) => m._id === detail._id) || null);
    } else if (medicineParam && items.length) {
      const found = items.find((m) => m._id === medicineParam);
      if (found) {
        if (found.category && found.category !== category) {
          navigate(`/medicines/${found.category.toLowerCase()}?medicine=${medicineParam}`, { replace: true });
        } else {
          setDetail(found);
        }
      }
    }
  }, [items, medicineParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = useMemo(() => Object.fromEntries(catCodes.map((c) => [c, items.filter((m) => m.category === c && m.isActive).length])), [items, catCodes]);

  const categoryRows = useMemo(
    () => items.filter((m) => m.category === category && (showInactive || m.isActive)),
    [items, category, showInactive],
  );

  const statusCounts = useMemo(
    () => ({
      '': categoryRows.length,
      IN: categoryRows.filter((m) => m.balance > 0).length,
      LOW: categoryRows.filter((m) => m.status === 'LOW').length,
      OUT: categoryRows.filter((m) => m.status === 'OUT').length,
      EXPIRING: categoryRows.filter((m) => m.expiringQty > 0 || m.expiredQty > 0).length,
    }),
    [categoryRows],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = categoryRows.filter((m) => {
      if (q && !`${m.name} ${m.code || ''} ${m.strength} ${m.form} ${m.note || ''}`.toLowerCase().includes(q)) return false;
      if (status === 'LOW') return m.status === 'LOW';
      if (status === 'OUT') return m.status === 'OUT';
      if (status === 'EXPIRING') return m.expiringQty > 0 || m.expiredQty > 0;
      if (status === 'IN') return m.balance > 0;
      return true;
    });
    const statusRank = (m) => (!m.isActive ? 3 : m.status === 'OUT' ? 0 : m.status === 'LOW' ? 1 : 2);
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sort.key === 'name') return a.name.localeCompare(b.name) * dir;
      if (sort.key === 'usable') return ((a.usable ?? a.balance ?? 0) - (b.usable ?? b.balance ?? 0)) * dir;
      if (sort.key === 'nearestExpiry') {
        if (!a.nearestExpiry && !b.nearestExpiry) return 0;
        if (!a.nearestExpiry) return 1;
        if (!b.nearestExpiry) return -1;
        return a.nearestExpiry.localeCompare(b.nearestExpiry) * dir;
      }
      if (sort.key === 'status') return (statusRank(a) - statusRank(b)) * dir;
      return ((a.order ?? 0) - (b.order ?? 0)) * dir;
    });
  }, [categoryRows, search, status, sort]);
  const { pageRows, pager } = usePaged(rows, 10, [category, search, status, showInactive, sort.key, sort.dir]);

  const toggleSort = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  const SortIcon = ({ col }) =>
    sort.key !== col ? <ArrowUpDown className="h-3 w-3 opacity-40" /> : sort.dir === 'asc' ? <ArrowUp className="h-3 w-3 text-[var(--app-primary,#1D2971)]" /> : <ArrowDown className="h-3 w-3 text-[var(--app-primary,#1D2971)]" />;

  const statusBadge = (m) =>
    !m.isActive ? <Badge>{tr('បានបិទ', 'Inactive')}</Badge> : m.status === 'OUT' ? <Badge color="red">{tr('អស់ស្តុក', 'Out')}</Badge> : m.status === 'LOW' ? <Badge color="amber">{tr('ជិតអស់', 'Low')}</Badge> : <Badge color="green">{tr('គ្រប់គ្រាន់', 'OK')}</Badge>;

  const remove = async (m) => {
    const ok = await confirm({
      title: tr('លុបឱសថ', 'Delete medicine'),
      message: tr(`លុប "${m.name}"? បើធ្លាប់មានស្តុក វានឹងត្រូវបិទ (មិនលុប)។`, `Delete "${m.name}"? If it has stock history it will be deactivated instead.`),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      const data = await medicinesApi.remove(m._id);
      toast(data.deactivated ? tr('បានបិទ', 'Deactivated') : tr('បានលុប', 'Deleted'));
      if (data.deleted && detail?._id === m._id) setDetail(null);
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div>
      <PageHeader
        title={stockScope === 'WEEKLY' ? tr('ស្តុកប្រចាំសប្តាហ៍', 'Weekly stock') : tr('ស្តុកប្រចាំថ្ងៃ', 'Daily stock')}
        subtitle={tr('គ្រប់គ្រងបញ្ជីឱសថ ចំនួនសល់ និងថ្ងៃផុតកំណត់ (ដកចេញតាមលំដាប់ផុតកំណត់មុន)', 'Manage the medicine list, balances and expiry (dispensed first-expiry-first-out)')}
        actions={
          can('medicines', 'create') && (
            <button className="btn-primary" onClick={() => setEditing({ category })}>
              <Plus className="h-4 w-4" /> {tr('បន្ថែមឱសថ', 'Add medicine')}
            </button>
          )
        }
      />

      <Tabs
        value={category}
        onChange={(c) => {
          const qs = new URLSearchParams(buildQuery()).toString();
          navigate(`/medicines/${c.toLowerCase()}${qs ? `?${qs}` : ''}`);
        }}
        tabs={cats.map((c) => ({ value: c.code, label: tr(c.name_kh, c.name), count: counts[c.code] || 0 }))}
      />
      <div className="card">
        <div className="space-y-3 border-b border-slate-200 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="input pl-9"
                placeholder={tr('ស្វែងរកតាមឈ្មោះ កូដ ទម្រង់ ឬកម្រិត...', 'Search by name, code, form, or strength...')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
              {tr('បង្ហាញឱសថដែលបានបិទ', 'Show inactive')}
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { value: '', label: tr('ទាំងអស់', 'All') },
              { value: 'IN', label: tr('មានក្នុងស្តុក', 'In stock'), dot: '#0ca30c' },
              { value: 'LOW', label: tr('ជិតអស់', 'Low stock'), dot: '#fab219' },
              { value: 'OUT', label: tr('អស់ស្តុក', 'Out of stock'), dot: '#d03b3b' },
              { value: 'EXPIRING', label: tr('ជិតផុតកំណត់ / ផុតកំណត់', 'Expiring / expired'), dot: '#ec835a' },
            ].map((opt) => {
              const active = status === opt.value;
              return (
                <button
                  key={opt.value || 'ALL'}
                  type="button"
                  onClick={() => setSearchParams(buildQuery({ status: opt.value }))}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition ${
                    active ? 'bg-[var(--app-primary,#1D2971)] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {opt.dot && <span className="h-2 w-2 rounded-xs" style={{ backgroundColor: opt.dot }} />}
                  <span>{opt.label}</span>
                  <span className={`rounded-md px-1.5 py-0.2 text-[11px] tabular-nums ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                    {statusCounts[opt.value] ?? 0}
                  </span>
                </button>
              );
            })}
            <TableLayoutToggle className="ml-auto" />
          </div>
        </div>
        {loading ? (
          <Loading />
        ) : !rows.length ? (
          <Empty />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                {isClassic ? (
                  <tr>
                    <th className="w-14">
                      <button type="button" onClick={() => toggleSort('order')} className="inline-flex items-center gap-1 hover:text-slate-900">
                        {tr('ល.រ', 'No.')} <SortIcon col="order" />
                      </button>
                    </th>
                    <th>
                      <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 hover:text-slate-900">
                        {tr('ឱសថ', 'Medicine')} <SortIcon col="name" />
                      </button>
                    </th>
                    <th>{tr('កម្រិត', 'Strength')}</th>
                    <th>{tr('ទម្រង់', 'Form')}</th>
                    <th className="text-right">
                      <button type="button" onClick={() => toggleSort('usable')} className="ml-auto inline-flex items-center gap-1 hover:text-slate-900">
                        {tr('ស្តុកប្រើបាន', 'Usable stock')} <SortIcon col="usable" />
                      </button>
                    </th>
                    <th className="text-right">{tr('អប្បបរមា', 'Min')}</th>
                    <th>
                      <button type="button" onClick={() => toggleSort('nearestExpiry')} className="inline-flex items-center gap-1 hover:text-slate-900">
                        {tr('ផុតកំណត់', 'Expiry')} <SortIcon col="nearestExpiry" />
                      </button>
                    </th>
                    <th className="text-right">{tr('ឡូត៍', 'Batches')}</th>
                    <th>
                      <button type="button" onClick={() => toggleSort('status')} className="inline-flex items-center gap-1 hover:text-slate-900">
                        {tr('ស្ថានភាព', 'Status')} <SortIcon col="status" />
                      </button>
                    </th>
                    <th className="w-10"></th>
                  </tr>
                ) : (
                  <tr>
                    <th className="w-14">
                      <button type="button" onClick={() => toggleSort('order')} className="inline-flex items-center gap-1 hover:text-slate-900">
                        {tr('ល.រ', 'No.')} <SortIcon col="order" />
                      </button>
                    </th>
                    <th>
                      <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 hover:text-slate-900">
                        {tr('ឱសថ', 'Medicine')} <SortIcon col="name" />
                      </button>
                    </th>
                    <th className="text-right">
                      <button type="button" onClick={() => toggleSort('usable')} className="ml-auto inline-flex items-center gap-1 hover:text-slate-900">
                        {tr('ស្តុកប្រើបាន', 'Usable stock')} <SortIcon col="usable" />
                      </button>
                    </th>
                    <th>
                      <button type="button" onClick={() => toggleSort('nearestExpiry')} className="inline-flex items-center gap-1 hover:text-slate-900">
                        {tr('ផុតកំណត់ / ឡូត៍', 'Expiry / Batches')} <SortIcon col="nearestExpiry" />
                      </button>
                    </th>
                    <th>
                      <button type="button" onClick={() => toggleSort('status')} className="inline-flex items-center gap-1 hover:text-slate-900">
                        {tr('ស្ថានភាព', 'Status')} <SortIcon col="status" />
                      </button>
                    </th>
                    <th className="w-10"></th>
                  </tr>
                )}
              </thead>
              <tbody>
                {pageRows.map((m) => {
                  const usable = m.usable ?? m.balance ?? 0;
                  const pct = m.minStock > 0 ? Math.min(100, Math.round((usable / (m.minStock * 2)) * 100)) : usable > 0 ? 100 : 0;
                  const barColor = m.status === 'OUT' ? 'bg-rose-500' : m.status === 'LOW' ? 'bg-amber-400' : 'bg-emerald-500';
                  const medSub = [m.form, m.note].filter(Boolean).join(' · ');
                  if (isClassic) {
                    return (
                      <tr key={m._id} className={`cursor-pointer ${m.isActive ? '' : 'opacity-50'}`} onClick={() => setDetail(m)}>
                        <td className="text-xs text-slate-500 tabular-nums">{m.order}</td>
                        <td className="whitespace-nowrap text-sm font-medium text-slate-900">{m.name}</td>
                        <td className="whitespace-nowrap text-xs text-slate-600">{m.strength || '—'}</td>
                        <td className="whitespace-nowrap text-xs text-slate-600">{m.form || '—'}</td>
                        <td className="text-right text-sm font-semibold text-slate-900 tabular-nums">{usable}</td>
                        <td className="text-right text-xs text-slate-500 tabular-nums">{m.minStock}</td>
                        <td className="whitespace-nowrap text-xs text-slate-700 tabular-nums">
                          {m.nearestExpiry ? (
                            <span className="inline-flex items-center gap-1.5">
                              {fmtDate(m.nearestExpiry)} <ExpiryBadge date={m.nearestExpiry} />
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="text-right text-xs text-slate-600 tabular-nums">{m.batches || 0}</td>
                        <td>{statusBadge(m)}</td>
                        <td className="text-right text-slate-400">
                          <ChevronRight className="ml-auto h-4 w-4" />
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={m._id} className={`cursor-pointer ${m.isActive ? '' : 'opacity-50'}`} onClick={() => setDetail(m)}>
                      <td className="text-xs text-slate-500 tabular-nums">{m.order}</td>
                      <td>
                        <div className="text-sm font-medium text-slate-900">
                          {m.name} {m.strength && <span className="text-xs font-normal text-slate-500">{m.strength}</span>}
                        </div>
                        {medSub && <div className="mt-0.5 max-w-md truncate text-xs text-slate-500">{medSub}</div>}
                      </td>
                      <td className="text-right tabular-nums">
                        <div className="text-sm font-semibold text-slate-900">{usable}</div>
                        <div className="mt-1 ml-auto h-1.5 w-24 overflow-hidden rounded-xs bg-slate-100">
                          <div className={`h-full rounded-xs ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-1 flex flex-wrap justify-end gap-1.5 text-xs text-slate-500">
                          <span>{tr('អប្បបរមា', 'min')} {m.minStock}</span>
                          {m.expiringQty > 0 && <span className="text-amber-700">· {tr(`ជិតផុត ${m.expiringQty}`, `${m.expiringQty} expiring`)}</span>}
                          {m.expiredQty > 0 && <span className="text-rose-700">· {tr(`ផុតកំណត់ ${m.expiredQty}`, `${m.expiredQty} expired`)}</span>}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        {m.nearestExpiry || m.batches > 0 ? (
                          <>
                            <div className="flex items-center gap-1.5 text-sm text-slate-700 tabular-nums">
                              <span>{m.nearestExpiry ? fmtDate(m.nearestExpiry) : '—'}</span>
                              {m.nearestExpiry && <ExpiryBadge date={m.nearestExpiry} />}
                            </div>
                            {m.batches > 0 && (
                              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                                {tr(`${m.batches} ឡូត៍`, `${m.batches} batch${m.batches > 1 ? 'es' : ''}`)}
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td>{statusBadge(m)}</td>
                      <td className="text-right text-slate-400">
                        <ChevronRight className="ml-auto h-4 w-4" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination {...pager} />
          </div>
        )}
      </div>
      <MedicineStockDetail
        medicine={detail}
        stockScope={stockScope}
        onClose={() => setDetail(null)}
        onChanged={load}
        onAddStock={(m) => setStockIn({ medicine: m, medicineId: m._id, category: m.category })}
        onEdit={(m) => setEditing(m)}
        onDelete={(m) => remove(m)}
      />
      <MedicineForm
        medicine={editing}
        stockScope={stockScope}
        onClose={() => setEditing(null)}
        onSaved={(updated) => {
          if (updated && detail?._id === updated._id) setDetail((d) => (d ? { ...d, ...updated } : d));
          load();
        }}
      />
      <StockInForm
        open={!!stockIn}
        category={stockIn?.category || category}
        medicine={stockIn?.medicine}
        medicineId={stockIn?.medicineId}
        stockScope={stockScope}
        onClose={() => setStockIn(null)}
        onSaved={load}
      />
    </div>
  );
}

function MedicineForm({ medicine, stockScope = 'DAILY', onClose, onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const [form, setForm] = useState({});
  const isNew = !medicine?._id;
  const [busy, setBusy] = useState(false);
  const { errors, setErrors } = useFieldErrors();

  useEffect(() => {
    setErrors({});
    if (medicine) {
      setForm({
        name: '',
        formCode: categoryDefaultForm(medicine.category),
        strength: '',
        minStock: 10,
        order: '',
        note: '',
        isActive: true,
        initialQty: '',
        receivedDate: todayStr(),
        expiryDate: '',
        batchNo: '',
        source: '',
        isBorrowed: stockScope === 'DAILY',
        ...medicine,
      });
    }
  }, [medicine, stockScope, setErrors]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const body = { ...form, minStock: Number(form.minStock) || 0, order: form.order === '' ? undefined : Number(form.order) };
    const check = checkForm(isNew ? medicineSchema : medicineUpdateSchema, body);
    setErrors(check.errors);
    if (!check.ok) return toast.error(check.message);
    setBusy(true);
    try {
      let saved;
      if (isNew) {
        saved = await medicinesApi.create(body);
        const initQty = Number(form.initialQty || 0);
        if (initQty > 0 && saved?._id) {
          await stock.receive(
            [
              {
                medicine: saved._id,
                quantity: initQty,
                receivedDate: form.receivedDate || todayStr(),
                expiryDate: form.expiryDate || '',
                batchNo: form.batchNo || '',
                source: form.source || '',
                note: form.note || '',
                isBorrowed: !!form.isBorrowed,
              },
            ],
            stockScope,
          );
          notifyActivity();
        }
      } else {
        saved = await medicinesApi.update(medicine, body);
      }
      toast(tr('បានរក្សាទុក', 'Saved'));
      onSaved(saved);
      onClose();
    } catch (err) {
      setErrors(serverFieldErrors(err));
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const hasInitialStock = isNew && Number(form.initialQty || 0) > 0;

  return (
    <Modal
      open={!!medicine}
      onClose={onClose}
      title={isNew ? tr('បន្ថែមឱសថ', 'Add medicine') : tr('កែប្រែឱសថ', 'Edit medicine')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បោះបង់', 'Cancel')}
          </button>
          <button className="btn-primary" form="med-form" disabled={busy}>
            {tr('រក្សាទុក', 'Save')}
          </button>
        </>
      }
    >
      <form id="med-form" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-6">
        <Field label={tr('ឈ្មោះឱសថ', 'Name')} required error={errors.name} className="sm:col-span-4">
          <input className="input" value={form.name || ''} onChange={set('name')} placeholder={tr('បញ្ចូលឈ្មោះឱសថ', 'Enter medicine name')} required maxLength={MAX.name} autoFocus />
        </Field>
        <Field label={tr('ប្រភេទឱសថ', 'Category')} required error={errors.category} className="sm:col-span-2">
          <Select
            value={form.category || ''}
            onChange={(v) => setForm((f) => ({ ...f, category: v, ...(isNew ? { formCode: categoryDefaultForm(v) } : {}) }))}
            menuWidth={240}
            options={medicineCategories().map((c) => ({ value: c.code, label: tr(c.name_kh, c.name), dot: categoryColor(c.code) }))}
          />
        </Field>
        <Field label={tr('ទម្រង់', 'Form')} required error={errors.formCode} className="sm:col-span-3">
          <Select
            value={form.formCode || ''}
            onChange={(v) => setForm((f) => ({ ...f, formCode: v }))}
            placeholder={tr('ជ្រើសរើសទម្រង់', 'Choose a form')}
            options={medicineForms().map((f) => ({ value: f.code, label: f.name, hint: f.name_kh && f.name_kh !== f.name ? f.name_kh : undefined }))}
          />
        </Field>
        <Field label={tr('កម្រិត', 'Strength')} error={errors.strength} className="sm:col-span-3">
          <input className="input" value={form.strength || ''} onChange={set('strength')} maxLength={MAX.short} placeholder="500mg" />
        </Field>
        <Field label={tr('ស្តុកអប្បបរមា', 'Min stock')} error={errors.minStock} className="sm:col-span-3">
          <input type="number" min="0" step="1" className="input" value={form.minStock ?? ''} onChange={set('minStock')} placeholder="10" />
        </Field>
        <Field label={tr('ល.រ', 'Order')} error={errors.order} className="sm:col-span-3">
          <input type="number" min="0" step="1" className="input" value={form.order ?? ''} onChange={set('order')} placeholder="auto" />
        </Field>
        <Field label={tr('កំណត់សម្គាល់', 'Note')} error={errors.note} className="sm:col-span-6">
          <input className="input" value={form.note || ''} onChange={set('note')} placeholder={tr('កំណត់សម្គាល់បន្ថែម...', 'Additional note...')} maxLength={MAX.text} />
        </Field>
        {isNew && (
          <div
            className={`space-y-3 rounded-xl border p-4 sm:col-span-6 ${
              form.isBorrowed && hasInitialStock ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200 bg-slate-50/60'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-800">
                {stockScope === 'WEEKLY'
                  ? tr('ស្តុកដំបូង — ស្តុកប្រចាំសប្តាហ៍ (ជាជម្រើស)', 'Initial weekly stock (optional)')
                  : tr('ស្តុកដំបូង — ស្តុកប្រចាំថ្ងៃ (ជាជម្រើស)', 'Initial daily stock (optional)')}
              </span>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                <input
                  type="checkbox"
                  className="accent-amber-600"
                  checked={!!form.isBorrowed}
                  onChange={set('isBorrowed')}
                />
                <span>{tr('ជាឱសថខ្ចី (ខ្ចីពីខាងក្រៅ)', 'Borrowed medicine')}</span>
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={tr('ចំនួនស្តុកដំបូង', 'Initial quantity')}>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className={`input ${form.isBorrowed && hasInitialStock ? 'border-amber-400' : ''}`}
                  value={form.initialQty ?? ''}
                  onChange={set('initialQty')}
                  placeholder="0"
                />
              </Field>
              {hasInitialStock && (
                <>
                  <Field label={tr('ថ្ងៃបញ្ចូល', 'Received date')}>
                    <DateInput
                      className="w-full"
                      value={form.receivedDate || ''}
                      onChange={(v) => setForm((f) => ({ ...f, receivedDate: v }))}
                    />
                  </Field>
                  <Field label={tr('ថ្ងៃផុតកំណត់', 'Expiry date')}>
                    <DateInput
                      className="w-full"
                      value={form.expiryDate || ''}
                      onChange={(v) => setForm((f) => ({ ...f, expiryDate: v }))}
                      onClear={() => setForm((f) => ({ ...f, expiryDate: '' }))}
                    />
                  </Field>
                  <Field label={tr('លេខឡូត៍', 'Batch no.')}>
                    <input
                      className="input"
                      value={form.batchNo || ''}
                      onChange={set('batchNo')}
                      placeholder={tr('លេខឡូត៍', 'Batch no.')}
                      maxLength={MAX.code}
                    />
                  </Field>
                  <Field label={form.isBorrowed ? tr('ខ្ចីពី / ប្រភព', 'Borrowed from / source') : tr('ប្រភព', 'Source')} className="sm:col-span-2">
                    <input
                      className="input"
                      value={form.source || ''}
                      onChange={set('source')}
                      placeholder={form.isBorrowed ? tr('ផ្នែកផ្សេង / ខាងក្រៅ', 'Other ward / external') : tr('ឱសថស្ថានមន្ទីរពេទ្យ', 'Hospital pharmacy')}
                      maxLength={MAX.label}
                    />
                  </Field>
                </>
              )}
            </div>
          </div>
        )}
        {!isNew && (
          <label className="flex items-center gap-2 text-sm sm:col-span-6">
            <input type="checkbox" checked={!!form.isActive} onChange={set('isActive')} /> {tr('សកម្ម (បង្ហាញក្នុងបញ្ជី)', 'Active (shown in lists)')}
          </label>
        )}
      </form>
    </Modal>
  );
}
