import { ChevronRight, Filter, LogOut, Pill, Plus, Search } from 'lucide-react';
import Select from '@/components/ui/Select';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { dischargeTypes, notifyActivity, patients } from '@/lib/backend';
import { useMedicines } from '@/components/pickers';
import { Badge, DateInput, Empty, PageHeader, Pagination, TableLayoutToggle, TableSkeleton } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { useToast } from '@/app/ToastContext';
import { fmtDateTimePeriod } from '@/lib/dates';
import { khNum } from '@/lib/khmer';
import PatientDrawer from './PatientDrawer';
import PatientForm from './PatientForm';
import ReadmitModal from './ReadmitModal';
import UsageForm from '@/features/usage/UsageForm';

export default function Patients() {
  const { tr } = useLang();
  const { can } = useAuth();
  const { tableLayout } = usePreferences();
  const isClassic = tableLayout === 'classic';
  const toast = useToast();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sex, setSex] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, limit: 10 });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // null | {} | patient
  const [detail, setDetail] = useState(null); // null | patient
  const [readmitting, setReadmitting] = useState(null); // null | patient
  const [quickUsage, setQuickUsage] = useState(null); // null | { patient, medicineId }
  const [savingId, setSavingId] = useState('');
  const canCreateUsage = can('usage', 'create');
  const { items: allMedicines, reload: reloadMedicines } = useMedicines({ withStock: true });
  const narcoticOptions = useMemo(
    () =>
      allMedicines
        .filter((m) => m.isActive !== false && m.category === 'NARCOTIC')
        .map((m) => ({
          value: m._id,
          label: [m.name, m.strength, m.form].filter(Boolean).join(' '),
          hint: `${tr('ស្តុក', 'Stock')}: ${m.usable ?? 0}`,
        })),
    [allMedicines, tr],
  );

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(() => {
    setLoading(true);
    const isAdmissionStatus = statusFilter === 'ADMITTED' || statusFilter === 'DISCHARGED';
    patients
      .list({
        search: query || undefined,
        status: isAdmissionStatus ? statusFilter : undefined,
        sex: sex || undefined,
        dischargeType: statusFilter && !isAdmissionStatus ? statusFilter : undefined,
        date: dateFilter || undefined,
        page,
        limit: 10,
      })
      .then(setData)
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  }, [query, statusFilter, sex, dateFilter, page, toast]);

  useEffect(load, [load]);

  const updateDischarge = async (p, code) => {
    if ((p.dischargeType || '') === code) return;
    const dt = dischargeTypes().find((d) => d.code === code);
    const labelKm = dt ? dt.name_kh : 'កំពុងសម្រាកព្យាបាល';
    const labelEn = dt ? dt.name : 'Still admitted';
    const ok = await confirm({
      title: tr('បញ្ជាក់ការផ្លាស់ប្តូរស្ថានភាពអ្នកជំងឺ', 'Confirm patient status change'),
      message: code
        ? tr(`ប្តូរស្ថានភាពអ្នកជំងឺ "${p.name}" ទៅជា "${labelKm}"?`, `Set patient "${p.name}" discharge type to "${labelEn}"?`)
        : tr(`ប្តូរអ្នកជំងឺ "${p.name}" ទៅជាកំពុងសម្រាកព្យាបាលវិញ?`, `Return patient "${p.name}" to admitted status?`),
      confirmLabel: tr('បញ្ជាក់', 'Confirm'),
      tone: code === 'DEATH' ? 'danger' : 'warning',
    });
    if (!ok) return;
    setSavingId(p._id);
    try {
      const updated = await patients.update(p._id, {
        dischargeType: code,
        ...(code ? { dateOut: p.dateOut || new Date().toISOString() } : {}),
      });
      toast(tr('បានរក្សាទុក', 'Saved'));
      if (updated && detail?._id === p._id) setDetail(updated);
      notifyActivity();
      load();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSavingId('');
    }
  };

  const remove = async (p) => {
    const ok = await confirm({
      title: tr('លុបអ្នកជំងឺ', 'Delete patient'),
      message: tr(`លុបអ្នកជំងឺ "${p.name}"?`, `Delete patient "${p.name}"?`),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await patients.remove(p._id);
      toast(tr('បានលុប', 'Deleted'));
      if (detail?._id === p._id) setDetail(null);
      notifyActivity();
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div>
      <PageHeader
        title={tr('អ្នកជំងឺ', 'Patients')}
        subtitle={tr('បញ្ជីអ្នកជំងឺក្នុងផ្នែក', 'Patients in the department')}
        actions={
          can('patients', 'create') && (
            <button className="btn-primary" onClick={() => setEditing({})}>
              <Plus className="h-4 w-4" /> {tr('បញ្ចូលអ្នកជំងឺ', 'Add patient')}
            </button>
          )
        }
      />

      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" placeholder={tr('ស្វែងរកតាមឈ្មោះ លេខកូដ លេខគ្រែ ឬរោគវិនិច្ឆ័យ...', 'Search by name, ID, bed or diagnosis...')} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select
            className="w-auto min-w-44"
            icon={Filter}
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            menuWidth={220}
            options={[
              { value: '', label: tr('ស្ថានភាពទាំងអស់', 'All statuses') },
              { value: 'ADMITTED', label: tr('កំពុងសម្រាកព្យាបាល', 'Admitted') },
              { value: 'DISCHARGED', label: tr('បានចេញ (ទាំងអស់)', 'Discharged (all)') },
              ...dischargeTypes().map((d) => ({ value: d.code, label: tr(d.name_kh, d.name) })),
            ]}
          />
          <Select
            className="w-auto min-w-36"
            icon={Filter}
            value={sex}
            onChange={(v) => {
              setSex(v);
              setPage(1);
            }}
            options={[
              { value: '', label: tr('ភេទទាំងអស់', 'All sexes') },
              { value: 'M', label: tr('ប្រុស', 'Male') },
              { value: 'F', label: tr('ស្រី', 'Female') },
            ]}
          />
          <DateInput
            value={dateFilter}
            onChange={(v) => {
              setDateFilter(v);
              setPage(1);
            }}
            onClear={() => {
              setDateFilter('');
              setPage(1);
            }}
            title={tr('ច្រោះតាមថ្ងៃចូល', 'Filter by admission date')}
          />
          <TableLayoutToggle className="ml-auto hidden md:inline-flex" />
        </div>

        {loading ? (
          <TableSkeleton rows={6} cols={8} className="border-0 shadow-none" />
        ) : data.items.length === 0 ? (
          <Empty />
        ) : (
          <>
          {/* Mobile card view (< md) */}
          <div className="divide-y divide-slate-200 md:hidden">
            {data.items.map((p) => {
              const sexLabel = p.sex === 'M' ? tr('ប្រុស', 'M') : tr('ស្រី', 'F');
              const statusLabel =
                p.status === 'ADMITTED'
                  ? tr('កំពុងព្យាបាល', 'Admitted')
                  : p.dischargeType
                    ? tr(p.dischargeTypeNameKh || p.dischargeType, p.dischargeTypeName || p.dischargeType)
                    : tr('ចេញ', 'Discharged');
              return (
                <div key={p._id} className="space-y-2.5 p-3.5" onClick={() => setDetail(p)}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {p.bedNo && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                            {tr('គ្រែ', 'Bed')} {p.bedNo}
                          </span>
                        )}
                        <Link
                          to={`/patients/${p._id}`}
                          className="text-sm font-semibold text-slate-900 hover:text-[#1D2971] hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {p.name}
                        </Link>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {sexLabel} · {p.age ?? '—'} {tr('ឆ្នាំ', 'y')}
                        {p.dateIn ? ` · ${fmtDateTimePeriod(p.dateIn, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM'))}` : ''}
                      </div>
                    </div>
                    <Badge color={p.status === 'ADMITTED' ? 'green' : 'slate'}>{statusLabel}</Badge>
                  </div>
                  {p.diagnosis && <div className="line-clamp-2 text-xs text-slate-600">{p.diagnosis}</div>}
                  {p.status === 'ADMITTED' && (can('patients', 'update') || canCreateUsage) && (
                    <div className="flex flex-wrap gap-2 pt-0.5" onClick={(e) => e.stopPropagation()}>
                      {can('patients', 'update') && (
                        <Select
                          className="min-w-[140px] flex-1"
                          icon={LogOut}
                          disabled={savingId === p._id}
                          value={p.dischargeType || ''}
                          onChange={(v) => updateDischarge(p, v)}
                          menuWidth={220}
                          options={[
                            { value: '', label: tr('កំពុងព្យាបាល', 'Admitted') },
                            ...dischargeTypes().map((d) => ({ value: d.code, label: tr(d.name_kh, d.name) })),
                          ]}
                        />
                      )}
                      {canCreateUsage && (
                        <Select
                          className="min-w-[150px] flex-1"
                          icon={Pill}
                          value=""
                          onChange={(medicineId) => {
                            if (medicineId) setQuickUsage({ patient: p, medicineId });
                          }}
                          placeholder={tr('ប្រើឱសថមានសារធាតុញៀន...', 'Narcotic...')}
                          menuWidth={260}
                          options={narcoticOptions}
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop table view (md+) */}
          <div className="table-scroll hidden md:block">
            <table className="table">
              <thead>
                {isClassic ? (
                  <tr>
                    <th className="w-12">{tr('ល.រ', 'No.')}</th>
                    <th className="w-24">{tr('លេខគ្រែ', 'Bed')}</th>
                    <th>{tr('អ្នកជំងឺ', 'Patient')}</th>
                    <th className="w-16">{tr('ភេទ', 'Sex')}</th>
                    <th className="w-14">{tr('អាយុ', 'Age')}</th>
                    <th>{tr('រោគវិនិច្ឆ័យ', 'Diagnosis')}</th>
                    <th>{tr('ថ្ងៃចូល', 'Date in')}</th>
                    <th>{tr('ស្ថានភាព', 'Status')}</th>
                    {canCreateUsage && <th>{tr('ប្រើឱសថមានសារធាតុញៀន', 'Narcotic medicine')}</th>}
                    <th className="w-10"></th>
                  </tr>
                ) : (
                  <tr>
                    <th className="w-12">{tr('ល.រ', 'No.')}</th>
                    <th>{tr('អ្នកជំងឺ', 'Patient')}</th>
                    <th>{tr('ភេទ / អាយុ', 'Sex / Age')}</th>
                    <th>{tr('រោគវិនិច្ឆ័យ / ខេត្ត', 'Diagnosis / Province')}</th>
                    <th>{tr('ថ្ងៃចូល / ចេញ', 'Dates')}</th>
                    <th>{tr('ស្ថានភាព', 'Status')}</th>
                    {canCreateUsage && <th>{tr('ប្រើឱសថមានសារធាតុញៀន', 'Narcotic medicine')}</th>}
                    <th className="w-10"></th>
                  </tr>
                )}
              </thead>
              <tbody>
                {data.items.map((p, idx) => {
                  const sexLabel = p.sex === 'M' ? tr('ប្រុស', 'M') : tr('ស្រី', 'F');
                  const statusLabel =
                    p.status === 'ADMITTED'
                      ? tr('កំពុងព្យាបាល', 'Admitted')
                      : p.dischargeType
                        ? tr(p.dischargeTypeNameKh || p.dischargeType, p.dischargeTypeName || p.dischargeType)
                        : tr('ចេញ', 'Discharged');
                  const rowNo = (page - 1) * (data.limit || 10) + idx + 1;
                  const statusCell = (
                    <td onClick={(e) => e.stopPropagation()} className="whitespace-nowrap">
                      {p.status === 'ADMITTED' && can('patients', 'update') ? (
                        <Select
                          className="w-40"
                          icon={LogOut}
                          disabled={savingId === p._id}
                          value={p.dischargeType || ''}
                          onChange={(v) => updateDischarge(p, v)}
                          menuWidth={220}
                          options={[
                            { value: '', label: tr('កំពុងព្យាបាល', 'Admitted') },
                            ...dischargeTypes().map((d) => ({ value: d.code, label: tr(d.name_kh, d.name) })),
                          ]}
                        />
                      ) : (
                        <Badge color={p.status === 'ADMITTED' ? 'green' : 'slate'}>{statusLabel}</Badge>
                      )}
                    </td>
                  );
                  const usageCell = canCreateUsage ? (
                    <td onClick={(e) => e.stopPropagation()} className="whitespace-nowrap">
                      {p.status === 'ADMITTED' ? (
                        <Select
                          className="w-44"
                          icon={Pill}
                          value=""
                          onChange={(medicineId) => {
                            if (medicineId) setQuickUsage({ patient: p, medicineId });
                          }}
                          placeholder={tr('ជ្រើសរើសឱសថមានសារធាតុញៀន...', 'Select narcotic...')}
                          menuWidth={280}
                          options={narcoticOptions}
                        />
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                  ) : null;
                  if (isClassic) {
                    return (
                      <tr key={p._id} className="cursor-pointer" onClick={() => setDetail(p)}>
                        <td className="text-xs text-slate-500 tabular-nums">{rowNo}</td>
                        <td className="whitespace-nowrap text-xs font-medium text-slate-700 tabular-nums">{p.bedNo || '—'}</td>
                        <td className="whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Link to={`/patients/${p._id}`} className="text-sm font-medium text-slate-900 hover:text-[#1D2971] hover:underline" onClick={(e) => e.stopPropagation()}>
                              {p.name}
                            </Link>
                            {p.admissionCount > 1 && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                                {tr(`លើកទី ${khNum(p.admissionCount)}`, `#${p.admissionCount}`)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap text-xs text-slate-700">{sexLabel}</td>
                        <td className="whitespace-nowrap text-xs text-slate-700 tabular-nums">{p.age ?? '—'}</td>
                        <td className="max-w-44 truncate text-xs text-slate-700" title={p.diagnosis || ''}>{p.diagnosis || '—'}</td>
                        <td className="whitespace-nowrap text-xs text-slate-700 tabular-nums">
                          {fmtDateTimePeriod(p.dateIn, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM'))}
                        </td>
                        {statusCell}
                        {usageCell}
                        <td className="text-right text-slate-400">
                          <ChevronRight className="ml-auto h-4 w-4" />
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={p._id} className="cursor-pointer" onClick={() => setDetail(p)}>
                      <td className="text-xs text-slate-500 tabular-nums">{rowNo}</td>
                      <td className="whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Link to={`/patients/${p._id}`} className="text-sm font-medium text-slate-900 hover:text-[#1D2971] hover:underline" onClick={(e) => e.stopPropagation()}>
                            {p.name}
                          </Link>
                          {p.admissionCount > 1 && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                              {tr(`លើកទី ${khNum(p.admissionCount)}`, `#${p.admissionCount}`)}
                            </span>
                          )}
                        </div>
                        {(p.bedNo || p.code) && (
                          <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                            {[p.bedNo && `${tr('គ្រែ', 'Bed')} ${p.bedNo}`, p.code].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-xs text-slate-700 tabular-nums">
                        {[sexLabel, p.age ?? null].filter((v) => v !== null && v !== '').join(' · ')}
                      </td>
                      <td className="max-w-52">
                        {p.diagnosis && (
                          <div className="truncate text-sm font-medium text-slate-800" title={p.diagnosis}>
                            {p.diagnosis}
                          </div>
                        )}
                        {p.province && <div className="truncate text-xs text-slate-500">{p.province}</div>}
                      </td>
                      <td className="whitespace-nowrap text-xs tabular-nums">
                        <div className="text-slate-700">
                          {tr('ចូល', 'In')} {fmtDateTimePeriod(p.dateIn, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM'))}
                        </div>
                        {p.status !== 'ADMITTED' && p.dateOut && (
                          <div className="text-slate-500">
                            {tr('ចេញ', 'Out')}: {fmtDateTimePeriod(p.dateOut, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM'))}
                          </div>
                        )}
                      </td>
                      {statusCell}
                      {usageCell}
                      <td className="text-right text-slate-400">
                        <ChevronRight className="ml-auto h-4 w-4" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
        <Pagination page={data.page || page} limit={data.limit} total={data.total} onChange={setPage} />
      </div>

      <PatientDrawer
        patient={detail}
        onClose={() => setDetail(null)}
        onEdit={(p) => setEditing(p)}
        onReadmit={(p) => setReadmitting(p)}
        onDelete={(p) => remove(p)}
      />
      <PatientForm
        open={!!editing}
        patient={editing?._id ? editing : null}
        onClose={() => setEditing(null)}
        onSaved={(updated) => {
          if (updated && detail?._id === updated._id) setDetail(updated);
          load();
        }}
      />
      <ReadmitModal
        open={!!readmitting}
        patient={readmitting}
        onClose={() => setReadmitting(null)}
        onSaved={(updated) => {
          if (updated && detail?._id === updated._id) setDetail(updated);
          load();
        }}
      />
      <UsageForm
        open={!!quickUsage}
        patient={quickUsage?.patient}
        defaultMedicine={quickUsage?.medicineId}
        onClose={() => setQuickUsage(null)}
        onSaved={() => {
          reloadMedicines();
          notifyActivity();
        }}
      />
    </div>
  );
}
