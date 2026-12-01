import { Filter, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { categoryColor, categoryDefaultForm, medicineCategories, medicineForms, medicines as medicinesApi } from '@/lib/backend';
import { Badge, Empty, Field, Loading, Modal, PageHeader, Pagination, Tabs, usePaged } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import Select from '@/components/ui/Select';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { fmtDate } from '@/lib/dates';
import { checkForm, serverFieldErrors, useFieldErrors } from '@/lib/validation';
import { MAX, medicineSchema, medicineUpdateSchema } from '@shared/schemas/index.js';
import MedicineStockDetail, { ExpiryBadge } from './MedicineStockDetail';
import StockInForm from './StockInForm';

export default function Medicines() {
  const { tr } = useLang();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const cats = medicineCategories();
  const catCodes = useMemo(() => (cats.length ? cats.map((c) => c.code) : ['INJECTION', 'TABLET', 'NARCOTIC']), [cats]);
  const category = catCodes.includes(params.category?.toUpperCase()) ? params.category.toUpperCase() : catCodes[0];
  const status = searchParams.get('status') || '';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [stockIn, setStockIn] = useState(null); // { medicineId?, category? }

  const load = () => {
    setLoading(true);
    return medicinesApi
      .list({ active: 'all', withStock: true })
      .then(setItems)
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((m) => {
      if (m.category !== category) return false;
      if (!showInactive && !m.isActive) return false;
      if (q && !`${m.name} ${m.strength} ${m.form}`.toLowerCase().includes(q)) return false;
      if (status === 'LOW') return m.status === 'LOW';
      if (status === 'OUT') return m.status === 'OUT';
      if (status === 'EXPIRING') return m.expiringQty > 0 || m.expiredQty > 0;
      if (status === 'IN') return m.balance > 0;
      return true;
    });
  }, [items, category, search, status, showInactive]);
  const { pageRows, pager } = usePaged(rows, 10, [category, search, status, showInactive]);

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
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div>
      <PageHeader
        title={tr('ឱសថ', 'Medicines')}
        subtitle={tr('គ្រប់គ្រងបញ្ជីឱសថ ចំនួនសល់ និងថ្ងៃផុតកំណត់ (ដកចេញតាមលំដាប់ផុតកំណត់មុន)', 'Manage the medicine list, balances and expiry (dispensed first-expiry-first-out)')}
        actions={
          <>
            {can('stock', 'create') && (
              <button className="btn-secondary" onClick={() => setStockIn({})}>
                <Plus className="h-4 w-4" /> {tr('បញ្ចូលស្តុកថ្មី', 'Insert new stock')}
              </button>
            )}
            {can('medicines', 'create') && (
              <button className="btn-primary" onClick={() => setEditing({ category })}>
                <Plus className="h-4 w-4" /> {tr('បន្ថែមឱសថ', 'Add medicine')}
              </button>
            )}
          </>
        }
      />
      <Tabs
        value={category}
        onChange={(c) => navigate(`/medicines/${c.toLowerCase()}${status ? `?status=${status}` : ''}`)}
        tabs={cats.map((c) => ({ value: c.code, label: tr(c.name_kh, c.name), count: counts[c.code] || 0 }))}
      />
      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" placeholder={tr('ស្វែងរកឱសថ...', 'Search medicine...')} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select
            className="w-auto min-w-44"
            icon={Filter}
            value={status}
            onChange={(v) => setSearchParams(v ? { status: v } : {})}
            options={[
              { value: '', label: tr('ទាំងអស់', 'All') },
              { value: 'IN', label: tr('មានក្នុងស្តុក', 'In stock'), dot: '#0ca30c' },
              { value: 'LOW', label: tr('ជិតអស់', 'Low stock'), dot: '#fab219' },
              { value: 'OUT', label: tr('អស់ស្តុក', 'Out of stock'), dot: '#d03b3b' },
              { value: 'EXPIRING', label: tr('ជិតផុតកំណត់ / ផុតកំណត់', 'Near expiry / expired'), dot: '#ec835a' },
            ]}
          />
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
            {tr('បង្ហាញឱសថដែលបានបិទ', 'Show inactive')}
          </label>
        </div>
        {loading ? (
          <Loading />
        ) : !rows.length ? (
          <Empty />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-12">{tr('ល.រ', 'No.')}</th>
                  <th>{tr('ឱសថ', 'Medicine')}</th>
                  <th>{tr('ទម្រង់ / កម្រិត', 'Form / Strength')}</th>
                  <th className="w-44 text-right">{tr('ចំនួនសល់', 'Stock balance')}</th>
                  <th>{tr('ផុតកំណត់ឆាប់បំផុត', 'Nearest expiry')}</th>
                  <th>{tr('ស្ថានភាព', 'Status')}</th>
                  <th className="w-36"></th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((m) => {
                  const pct = m.minStock > 0 ? Math.min(100, Math.round(((m.usable ?? m.balance) / (m.minStock * 2)) * 100)) : m.balance > 0 ? 100 : 0;
                  const barColor = m.status === 'OUT' ? 'bg-rose-500' : m.status === 'LOW' ? 'bg-amber-400' : 'bg-emerald-500';
                  return (
                    <tr key={m._id} className={`cursor-pointer ${m.isActive ? '' : 'opacity-50'}`} onClick={() => setDetail(m)}>
                      <td className="text-slate-400 tabular-nums">{m.order}</td>
                      <td>
                        <div className="font-medium text-slate-900">{m.name}</div>
                        {m.note && <div className="max-w-xs truncate text-xs text-slate-400">{m.note}</div>}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {m.form && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{m.form}</span>}
                          {m.strength && <span className="text-xs text-slate-600">{m.strength}</span>}
                        </div>
                      </td>
                      <td className="text-right tabular-nums">
                        <div className="flex items-baseline justify-end gap-1.5">
                          <span className="text-sm font-semibold text-slate-900">{m.balance}</span>
                          <span className="text-xs text-slate-400">/ {tr('អប្បបរមា', 'min')} {m.minStock}</span>
                        </div>
                        <div className="mt-1 ml-auto h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                        {m.expiredQty > 0 && <div className="mt-0.5 text-xs font-normal text-rose-600">{tr(`ផុតកំណត់ ${m.expiredQty}`, `${m.expiredQty} expired`)}</div>}
                      </td>
                      <td>
                        {m.nearestExpiry ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm tabular-nums">{fmtDate(m.nearestExpiry)}</span>
                            <ExpiryBadge date={m.nearestExpiry} />
                            {m.batches > 0 && <span className="text-xs text-slate-400">({m.batches})</span>}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td>{statusBadge(m)}</td>
                      <td className="text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        {can('stock', 'create') && m.isActive && (
                          <button
                            className="btn-icon text-[#102D71] hover:bg-blue-50"
                            onClick={() => setStockIn({ medicineId: m._id, category: m.category })}
                            title={tr('បញ្ចូលស្តុក', 'Add stock')}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        )}
                        {can('medicines', 'update') && (
                          <button className="btn-icon" onClick={() => setEditing(m)} title={tr('កែប្រែ', 'Edit')}>
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        {can('medicines', 'delete') && m.isActive && (
                          <button className="btn-icon hover:text-rose-600" onClick={() => remove(m)} title={tr('លុប', 'Delete')}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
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
      <MedicineForm medicine={editing} onClose={() => setEditing(null)} onSaved={load} />
      <MedicineStockDetail medicine={detail} onClose={() => setDetail(null)} onChanged={load} onAddStock={(m) => setStockIn({ medicineId: m._id, category: m.category })} />
      <StockInForm open={!!stockIn} category={stockIn?.category || category} medicineId={stockIn?.medicineId} onClose={() => setStockIn(null)} onSaved={load} />
    </div>
  );
}

function MedicineForm({ medicine, onClose, onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const [form, setForm] = useState({});
  const isNew = !medicine?._id;
  const { errors, setErrors } = useFieldErrors();

  useEffect(() => {
    setErrors({});
    if (medicine) setForm({ name: '', formCode: categoryDefaultForm(medicine.category), strength: '', minStock: 10, order: '', note: '', isActive: true, ...medicine });
  }, [medicine, setErrors]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const body = { ...form, minStock: Number(form.minStock) || 0, order: form.order === '' ? undefined : Number(form.order) };
    const check = checkForm(isNew ? medicineSchema : medicineUpdateSchema, body);
    setErrors(check.errors);
    if (!check.ok) return toast.error(check.message);
    try {
      if (isNew) await medicinesApi.create(body);
      else await medicinesApi.update(medicine, body);
      toast(tr('បានរក្សាទុក', 'Saved'));
      onSaved();
      onClose();
    } catch (err) {
      setErrors(serverFieldErrors(err));
      toast.error(errMsg(err));
    }
  };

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
          <button className="btn-primary" form="med-form">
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
        <Field label={tr('ទម្រង់', 'Form')} required error={errors.formCode} className="sm:col-span-2">
          <Select
            value={form.formCode || ''}
            onChange={(v) => setForm((f) => ({ ...f, formCode: v }))}
            placeholder={tr('ជ្រើសរើសទម្រង់', 'Choose a form')}
            options={medicineForms().map((f) => ({ value: f.code, label: f.name, hint: f.name_kh && f.name_kh !== f.name ? f.name_kh : undefined }))}
          />
        </Field>
        <Field label={tr('កម្រិត', 'Strength')} error={errors.strength} className="sm:col-span-2">
          <input className="input" value={form.strength || ''} onChange={set('strength')} maxLength={MAX.short} placeholder="500mg" />
        </Field>
        <Field label={tr('ស្តុកអប្បបរមា', 'Min stock')} error={errors.minStock} className="sm:col-span-1">
          <input type="number" min="0" step="1" className="input" value={form.minStock ?? ''} onChange={set('minStock')} placeholder="10" />
        </Field>
        <Field label={tr('ល.រ', 'Order')} error={errors.order} className="sm:col-span-1">
          <input type="number" min="0" step="1" className="input" value={form.order ?? ''} onChange={set('order')} placeholder="auto" />
        </Field>
        <Field label={tr('កំណត់សម្គាល់', 'Note')} error={errors.note} className="sm:col-span-6">
          <input className="input" value={form.note || ''} onChange={set('note')} placeholder={tr('កំណត់សម្គាល់បន្ថែម...', 'Additional note...')} maxLength={MAX.text} />
        </Field>
        {!isNew && (
          <label className="flex items-center gap-2 text-sm sm:col-span-6">
            <input type="checkbox" checked={!!form.isActive} onChange={set('isActive')} /> {tr('សកម្ម (បង្ហាញក្នុងបញ្ជី)', 'Active (shown in lists)')}
          </label>
        )}
      </form>
    </Modal>
  );
}
