import { Calendar, ChevronRight, Filter, LogOut, Pill, Plus, Search, X } from 'lucide-react';
import Select from '@/components/ui/Select';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { dischargeTypes, notifyActivity, patients } from '@/lib/backend';
import { useMedicines } from '@/components/pickers';
import { Badge, Empty, Loading, PageHeader, Pagination, TableLayoutToggle } from '@/components/ui';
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
      await patients.update(p._id, {
        dischargeType: code,
        ...(code ? { dateOut: p.dateOut || new Date().toISOString() } : {}),
      });
      toast(tr('បានរក្សាទុក', 'Saved'));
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
          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <input
              type="date"
              className="input w-auto pl-9 pr-7"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              title={tr('ច្រោះតាមថ្ងៃចូល', 'Filter by admission date')}
            />
            {dateFilter && (
              <button
                type="button"
                className="absolute right-2 text-slate-400 hover:text-slate-600"
                onClick={() => {
                  setDateFilter('');
                  setPage(1);
                }}
                title={tr('សម្អាតកាលបរិច្ឆេទ', 'Clear date')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <TableLayoutToggle className="ml-auto" />
        </div>

        {loading ? (
          <Loading />
        ) : data.items.length === 0 ? (
          <Empty />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                {isClassic ? (
                  <tr>
                    <th className="w-12">{tr('ល.រ', 'No.')}</th>
                    <th>{tr('លេខកូដ', 'Code')}</th>
                    <th>{tr('អ្នកជំងឺ', 'Patient')}</th>
                    <th>{tr('លេខគ្រែ', 'Bed')}</th>
                    <th>{tr('ភេទ', 'Sex')}</th>
                    <th>{tr('អាយុ', 'Age')}</th>
                    <th>{tr('រោគវិនិច្ឆ័យ', 'Diagnosis')}</th>
                    <th>{tr('ខេត្ត', 'Province')}</th>
                    <th>{tr('ថ្ងៃចូល', 'Date in')}</th>
                    <th>{tr('ថ្ងៃចេញ', 'Date out')}</th>
                    <th>{tr('ស្ថានភាព', 'Status')}</th>
                    {canCreateUsage && <th>{tr('ប្រើឱសថញៀន', 'Use narcotic')}</th>}
                    <th className="w-10"></th>
                  </tr>
                ) : (
                  <tr>
                    <th>{tr('អ្នកជំងឺ', 'Patient')}</th>
                    <th>{tr('ភេទ / អាយុ', 'Sex / Age')}</th>
                    <th>{tr('រោគវិនិច្ឆ័យ / ខេត្ត', 'Diagnosis / Province')}</th>
                    <th>{tr('ថ្ងៃចូល / ចេញ', 'Dates')}</th>
                    <th>{tr('ស្ថានភាព', 'Status')}</th>
                    {canCreateUsage && <th>{tr('ប្រើឱសថញៀន', 'Use narcotic')}</th>}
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
                  if (isClassic) {
                    return (
                      <tr key={p._id} className="cursor-pointer" onClick={() => setDetail(p)}>
                        <td className="text-xs text-slate-500 tabular-nums">{rowNo}</td>
                        <td className="whitespace-nowrap text-xs text-slate-500 tabular-nums">{p.code || '—'}</td>
                        <td className="whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <Link to={`/patients/${p._id}`} className="font-medium text-brand-700 hover:underline" onClick={(e) => e.stopPropagation()}>
                              {p.name}
                            </Link>
                            {p.admissionCount > 1 && (
                              <Badge color="blue">{tr(`លើកទី ${khNum(p.admissionCount)}`, `Visit #${p.admissionCount}`)}</Badge>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap text-xs text-slate-600 tabular-nums">{p.bedNo || '—'}</td>
                        <td className="whitespace-nowrap text-xs text-slate-700">{sexLabel}</td>
                        <td className="whitespace-nowrap text-xs text-slate-700 tabular-nums">{p.age ?? '—'}</td>
                        <td className="max-w-44 truncate text-xs text-slate-800" title={p.diagnosis || ''}>{p.diagnosis || '—'}</td>
                        <td className="whitespace-nowrap text-xs text-slate-500">{p.province || '—'}</td>
                        <td className="whitespace-nowrap text-xs text-slate-700 tabular-nums">
                          {fmtDateTimePeriod(p.dateIn, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM'))}
                        </td>
                        <td className="whitespace-nowrap text-xs text-slate-500 tabular-nums">
                          {p.status !== 'ADMITTED' && p.dateOut ? fmtDateTimePeriod(p.dateOut, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM')) : '—'}
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          {p.status === 'ADMITTED' && can('patients', 'update') ? (
                            <Select
                              className="w-44"
                              icon={LogOut}
                              disabled={savingId === p._id}
                              value={p.dischargeType || ''}
                              onChange={(v) => updateDischarge(p, v)}
                              menuWidth={220}
                              options={[
                                { value: '', label: tr('កំពុងសម្រាកព្យាបាល', 'Admitted') },
                                ...dischargeTypes().map((d) => ({ value: d.code, label: tr(d.name_kh, d.name) })),
                              ]}
                            />
                          ) : (
                            <Badge color={p.status === 'ADMITTED' ? 'green' : 'slate'}>{statusLabel}</Badge>
                          )}
                        </td>
                        {canCreateUsage && (
                          <td onClick={(e) => e.stopPropagation()}>
                            {p.status === 'ADMITTED' && (
                              <Select
                                className="w-44"
                                icon={Pill}
                                value=""
                                onChange={(medicineId) => {
                                  if (medicineId) setQuickUsage({ patient: p, medicineId });
                                }}
                                placeholder={tr('ជ្រើសរើសឱសថញៀន...', 'Select narcotic...')}
                                menuWidth={280}
                                options={narcoticOptions}
                              />
                            )}
                          </td>
                        )}
                        <td className="text-right text-slate-400">
                          <ChevronRight className="ml-auto h-4 w-4" />
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={p._id} className="cursor-pointer" onClick={() => setDetail(p)}>
                      <td className="whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Link to={`/patients/${p._id}`} className="font-medium text-brand-700 hover:underline" onClick={(e) => e.stopPropagation()}>
                            {p.name}
                          </Link>
                          {p.admissionCount > 1 && (
                            <Badge color="blue">{tr(`លើកទី ${khNum(p.admissionCount)}`, `Visit #${p.admissionCount}`)}</Badge>
                          )}
                        </div>
                        {(p.code || p.bedNo) && (
                          <div className="text-xs text-slate-500 tabular-nums">
                            {[p.code, p.bedNo && `${tr('គ្រែ', 'Bed')} ${p.bedNo}`].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap tabular-nums text-slate-700">
                        {[sexLabel, p.age ?? null].filter((v) => v !== null && v !== '').join(' · ')}
                      </td>
                      <td className="max-w-52">
                        {p.diagnosis && (
                          <div className="truncate font-medium text-slate-800" title={p.diagnosis}>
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
                      <td onClick={(e) => e.stopPropagation()}>
                        {p.status === 'ADMITTED' && can('patients', 'update') ? (
                          <Select
                            className="w-44"
                            icon={LogOut}
                            disabled={savingId === p._id}
                            value={p.dischargeType || ''}
                            onChange={(v) => updateDischarge(p, v)}
                            menuWidth={220}
                            options={[
                              { value: '', label: tr('កំពុងសម្រាកព្យាបាល', 'Admitted') },
                              ...dischargeTypes().map((d) => ({ value: d.code, label: tr(d.name_kh, d.name) })),
                            ]}
                          />
                        ) : (
                          <Badge color={p.status === 'ADMITTED' ? 'green' : 'slate'}>{statusLabel}</Badge>
                        )}
                      </td>
                      {canCreateUsage && (
                        <td onClick={(e) => e.stopPropagation()}>
                          {p.status === 'ADMITTED' && (
                            <Select
                              className="w-44"
                              icon={Pill}
                              value=""
                              onChange={(medicineId) => {
                                if (medicineId) setQuickUsage({ patient: p, medicineId });
                              }}
                              placeholder={tr('ជ្រើសរើសឱសថញៀន...', 'Select narcotic...')}
                              menuWidth={280}
                              options={narcoticOptions}
                            />
                          )}
                        </td>
                      )}
                      <td className="text-right text-slate-400">
                        <ChevronRight className="ml-auto h-4 w-4" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={data.page || page} limit={data.limit} total={data.total} onChange={setPage} />
      </div>

      <PatientDrawer
        patient={detail}
        onClose={() => setDetail(null)}
        onEdit={(p) => setEditing(p)}
        onReadmit={(p) => setReadmitting(p)}
        onRecordUsage={(p) => setQuickUsage({ patient: p, medicineId: '' })}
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
