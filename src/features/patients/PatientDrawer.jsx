import { ChevronRight, ExternalLink, LogOut, Pencil, Pill, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { categoryLabelPair, dischargeTypes, notifyActivity, patients as patientsApi, shiftLabelPair, usage as usageApi } from '@/lib/backend';
import { medLabel } from '@/components/pickers';
import { Badge, Loading, Modal } from '@/components/ui';
import Select from '@/components/ui/Select';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { fmtDate, fmtDateTime, fmtDateTimePeriod, fmtTime, toDayStr } from '@/lib/dates';
import { khNum } from '@/lib/khmer';
import EditUsageItemModal from '@/features/usage/EditUsageItemModal';

/** Side drawer showing patient summary & admission history, with consolidated actions. */
export default function PatientDrawer({
  patient,
  onClose,
  onEdit,
  onReadmit,
  onRecordUsage,
  onDischarge,
  discharging = false,
  narcoticOptions = [],
  onQuickNarcotic,
  onDelete,
}) {
  const { tr } = useLang();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [admissions, setAdmissions] = useState([]);
  const [usageItems, setUsageItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingUsage, setEditingUsage] = useState(null);
  const [confirmingAuto, setConfirmingAuto] = useState(false);

  const loadDetails = useCallback(async () => {
    if (!patient?._id) return;
    setLoading(true);
    try {
      const [admList, usageRes] = await Promise.all([
        patientsApi.admissions(patient._id),
        usageApi.list({ patient: patient._id, limit: 200 }),
      ]);
      setAdmissions(admList);
      setUsageItems(usageRes.items || []);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [patient?._id, toast]);

  useEffect(() => {
    if (patient?._id) loadDetails();
    else {
      setAdmissions([]);
      setUsageItems([]);
      setEditingUsage(null);
    }
  }, [patient?._id, loadDetails]);

  const removeUsage = async (u) => {
    const ok = await confirm({
      title: tr('លុបកំណត់ត្រា', 'Delete record'),
      message: tr('លុបកំណត់ត្រានេះ? ចំនួនឱសថនឹងត្រូវបញ្ចូលទៅស្តុកវិញ។', 'Delete this record? The quantity will be returned to stock.'),
      confirmLabel: tr('លុប', 'Delete'),
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await usageApi.remove(u._id);
      toast(tr('បានលុប', 'Deleted'));
      notifyActivity();
      loadDetails();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const confirmAutoUsage = async (dispensingId) => {
    setConfirmingAuto(true);
    try {
      await usageApi.confirmAutoAssigned({ dispensingIds: [dispensingId] });
      toast(tr('បានបញ្ជាក់', 'Confirmed'));
      notifyActivity();
      loadDetails();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setConfirmingAuto(false);
    }
  };

  const usageByDay = useMemo(() => {
    const map = new Map();
    for (const u of usageItems) {
      const day = toDayStr(u.date);
      if (!map.has(day)) map.set(day, []);
      map.get(day).push(u);
    }
    return Array.from(map.entries());
  }, [usageItems]);

  if (!patient) return null;

  const sexLabel = patient.sex === 'M' ? tr('ប្រុស', 'Male') : tr('ស្រី', 'Female');
  const statusLabel =
    patient.status === 'ADMITTED'
      ? tr('កំពុងព្យាបាល', 'Admitted')
      : patient.dischargeType
        ? tr(patient.dischargeTypeNameKh || patient.dischargeType, patient.dischargeTypeName || patient.dischargeType)
        : tr('បានចេញ', 'Discharged');

  return (
    <>
      <Modal
      open={!!patient}
      onClose={onClose}
      size="md"
      title={patient.name}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {can('patients', 'delete') ? (
            <button type="button" className="btn-secondary text-rose-600 hover:bg-rose-50" onClick={() => onDelete?.(patient)}>
              <Trash2 className="h-4 w-4" /> {tr('លុប', 'Delete')}
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <Link to={`/patients/${patient._id}`} className="btn-secondary" onClick={onClose}>
              <ExternalLink className="h-4 w-4" /> {tr('ទំព័រលម្អិតពេញ', 'Full details')}
            </Link>
            <button type="button" className="btn-secondary" onClick={onClose}>
              {tr('បិទ', 'Close')}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge color={patient.status === 'ADMITTED' ? 'green' : 'slate'}>{statusLabel}</Badge>
              {patient.admissionCount > 1 && (
                <Badge color="blue">{tr(`លើកទី ${khNum(patient.admissionCount)}`, `Visit #${patient.admissionCount}`)}</Badge>
              )}
              {patient.code && <span className="text-xs font-medium text-slate-500 tabular-nums">{patient.code}</span>}
              {patient.bedNo && (
                <span className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200 tabular-nums">
                  {tr('គ្រែ', 'Bed')} {patient.bedNo}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {patient.status !== 'ADMITTED' && can('patients', 'update') && onReadmit && (
                <button type="button" className="btn-secondary px-2.5 py-1 text-xs text-brand-700" onClick={() => onReadmit(patient)}>
                  <RotateCcw className="h-3.5 w-3.5" /> {tr('ចូលសម្រាកម្តងទៀត', 'Re-admit')}
                </button>
              )}
              {can('patients', 'update') && onEdit && (
                <button type="button" className="btn-secondary px-2.5 py-1 text-xs" onClick={() => onEdit(patient)}>
                  <Pencil className="h-3.5 w-3.5" /> {tr('កែប្រែ', 'Edit')}
                </button>
              )}
              {patient.status === 'ADMITTED' && can('usage', 'create') && onRecordUsage && (
                <button type="button" className="btn-primary px-2.5 py-1 text-xs" onClick={() => onRecordUsage(patient)}>
                  <Plus className="h-3.5 w-3.5" /> {tr('កត់ត្រាការប្រើប្រាស់', 'Record usage')}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <div>
              <div className="text-xs text-slate-500">{tr('ភេទ / អាយុ', 'Sex / Age')}</div>
              <div className="font-medium text-slate-800">{[sexLabel, patient.age ?? null].filter((v) => v !== null && v !== '').join(' · ')}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">{tr('រោគវិនិច្ឆ័យ', 'Diagnosis')}</div>
              <div className="font-medium text-slate-800">{patient.diagnosis || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">{tr('អាសយដ្ឋាន / ខេត្ត', 'Province')}</div>
              <div className="font-medium text-slate-800">{patient.province || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">{tr('ថ្ងៃចូល', 'Date in')}</div>
              <div className="text-xs font-medium text-slate-800 tabular-nums">{fmtDateTime(patient.dateIn)}</div>
            </div>
            {patient.dateOut && (
              <div>
                <div className="text-xs text-slate-500">{tr('ថ្ងៃចេញ', 'Date out')}</div>
                <div className="text-xs font-medium text-slate-800 tabular-nums">{fmtDateTime(patient.dateOut)}</div>
              </div>
            )}
            {patient.note && (
              <div className="col-span-2 sm:col-span-3">
                <div className="text-xs text-slate-500">{tr('កំណត់សម្គាល់', 'Note')}</div>
                <div className="text-xs text-slate-700">{patient.note}</div>
              </div>
            )}
          </div>

          {patient.status === 'ADMITTED' && ((can('patients', 'update') && onDischarge) || (can('usage', 'create') && onQuickNarcotic && narcoticOptions.length > 0)) && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
              {can('patients', 'update') && onDischarge && (
                <Select
                  className="min-w-44 flex-1"
                  icon={LogOut}
                  disabled={discharging}
                  value={patient.dischargeType || ''}
                  onChange={(v) => onDischarge(patient, v)}
                  menuWidth={220}
                  options={[
                    { value: '', label: tr('កំពុងសម្រាកព្យាបាល', 'Admitted') },
                    ...dischargeTypes().map((d) => ({ value: d.code, label: tr(d.name_kh, d.name) })),
                  ]}
                />
              )}
              {can('usage', 'create') && onQuickNarcotic && narcoticOptions.length > 0 && (
                <Select
                  className="min-w-44 flex-1"
                  icon={Pill}
                  value=""
                  onChange={(medicineId) => {
                    if (medicineId) onQuickNarcotic(patient, medicineId);
                  }}
                  placeholder={tr('ប្រើឱសថញៀនរហ័ស...', 'Quick narcotic...')}
                  menuWidth={280}
                  options={narcoticOptions}
                />
              )}
            </div>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-800">
            {tr('ប្រវត្តិចូលសម្រាកព្យាបាល', 'Admission history')} ({admissions.length})
          </h3>
          {loading ? (
            <Loading />
          ) : admissions.length ? (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="table">
                <thead>
                  <tr>
                    <th className="w-16">{tr('លើកទី', 'Visit')}</th>
                    <th>{tr('លេខគ្រែ', 'Bed')}</th>
                    <th>{tr('ថ្ងៃចូល', 'Date in')}</th>
                    <th>{tr('ថ្ងៃចេញ', 'Date out')}</th>
                    <th>{tr('ស្ថានភាព', 'Status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {admissions.map((a) => (
                    <tr key={a._id}>
                      <td className="font-semibold tabular-nums">{tr(`លើកទី ${khNum(a.admissionNo)}`, `#${a.admissionNo}`)}</td>
                      <td className="text-xs tabular-nums">{a.bedNo || '—'}</td>
                      <td className="whitespace-nowrap text-xs tabular-nums">
                        {fmtDateTimePeriod(a.dateIn, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM'))}
                      </td>
                      <td className="whitespace-nowrap text-xs tabular-nums">
                        {a.dateOut ? fmtDateTimePeriod(a.dateOut, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM')) : '—'}
                      </td>
                      <td>
                        {a.status === 'ADMITTED' ? (
                          <Badge color="green">{tr('កំពុងព្យាបាល', 'Admitted')}</Badge>
                        ) : (
                          <Badge>{a.dischargeType ? tr(a.dischargeTypeNameKh || a.dischargeType, a.dischargeTypeName || a.dischargeType) : tr('បានចេញ', 'Discharged')}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-800">
            {tr('ប្រវត្តិការប្រើប្រាស់ឱសថ', 'Medicine usage history')} ({usageItems.length})
          </h3>
          {loading ? (
            <Loading />
          ) : usageByDay.length ? (
            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
              {usageByDay.map(([day, entries]) => (
                <div key={day} className="px-3.5 py-2.5">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <Link
                      to={`/usage?date=${encodeURIComponent(day)}&search=${encodeURIComponent(patient.name || '')}`}
                      onClick={onClose}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-[#1D2971] hover:underline tabular-nums"
                      title={tr('បើកក្នុងទំព័រការប្រើប្រាស់', 'Open in Usage page')}
                    >
                      <span>{fmtDate(day)}</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                  <div className="space-y-1">
                    {entries.map((u) => {
                      const shiftLabel = u.shift ? (u.shift === 'DAY' ? tr('ថ្ងៃ', 'Day') : tr(...shiftLabelPair(u.shift))) : '';
                      const sub = [
                        shiftLabel,
                        tr(...categoryLabelPair(u.medicine?.category)),
                        u.doctor && `${tr('គ្រូពេទ្យ', 'Dr.')}: ${u.doctor}`,
                        u.note,
                      ]
                        .filter(Boolean)
                        .join(' · ');
                      return (
                        <button
                          key={u._id}
                          type="button"
                          onClick={() => setEditingUsage(u)}
                          className="-mx-2 flex w-[calc(100%+1rem)] items-start justify-between gap-3 rounded-md px-2 py-1 text-left transition hover:bg-slate-50"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900">
                              <span className="font-semibold text-[#1D2971] tabular-nums">{u.quantity}</span>{' '}
                              <span className="font-normal text-slate-400">/</span>{' '}
                              {medLabel(u.medicine)}{' '}
                              {u.medicine?.form && <span className="text-xs font-normal text-slate-500">{u.medicine.form}</span>}
                            </div>
                            {sub && <div className="text-xs text-slate-500">{sub}</div>}
                          </div>
                          <div className="flex shrink-0 items-center gap-1 text-xs text-slate-400 tabular-nums">
                            <span>{fmtTime(u.date)}</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 px-3.5 py-4 text-center text-xs text-slate-400">
              {tr('មិនទាន់មានប្រវត្តិការប្រើប្រាស់ឱសថទេ', 'No medicine usage history yet')}
            </div>
          )}
        </div>
      </div>
    </Modal>

    <EditUsageItemModal
      item={editingUsage}
      canEdit={can('usage', 'update')}
      canDelete={can('usage', 'delete')}
      canAdd={can('usage', 'create')}
      confirmingAuto={confirmingAuto}
      onConfirmAuto={async (dispensingId) => {
        await confirmAutoUsage(dispensingId);
        setEditingUsage(null);
      }}
      onAddMedicine={(p) => {
        setEditingUsage(null);
        onRecordUsage?.(p);
      }}
      onClose={() => setEditingUsage(null)}
      onRemove={async (u) => {
        setEditingUsage(null);
        await removeUsage(u);
      }}
      onSaved={() => {
        notifyActivity();
        loadDetails();
      }}
    />
    </>
  );
}
