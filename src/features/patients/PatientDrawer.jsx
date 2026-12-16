import { ChevronRight, ExternalLink, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { categoryLabelPair, notifyActivity, patients as patientsApi, shiftLabelPair, usage as usageApi } from '@/lib/backend';
import { medLabel } from '@/components/pickers';
import { Badge, Loading, Modal } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { fmtDate, fmtDateTime, fmtDateTimePeriod, fmtTime, toDayStr } from '@/lib/dates';
import { khNum } from '@/lib/khmer';
import EditUsageItemModal from '@/features/usage/EditUsageItemModal';

/** Side drawer showing patient summary & admission history, with consolidated actions. */
export default function PatientDrawer({ patient, onClose, onEdit, onReadmit, onDelete }) {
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

  const totalUsageQty = useMemo(() => usageItems.reduce((s, u) => s + Number(u.quantity || 0), 0), [usageItems]);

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
        {/* Patient overview card */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge color={patient.status === 'ADMITTED' ? 'green' : 'slate'}>{statusLabel}</Badge>
              {patient.bedNo && (
                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 tabular-nums">
                  {tr('គ្រែ', 'Bed')} {patient.bedNo}
                </span>
              )}
              {patient.admissionCount > 1 && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
                  {tr(`លើកទី ${khNum(patient.admissionCount)}`, `Visit #${patient.admissionCount}`)}
                </span>
              )}
              {patient.code && <span className="text-xs text-slate-500 tabular-nums">{patient.code}</span>}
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
            </div>
          </div>

          <dl className="grid grid-cols-2 divide-y divide-slate-100 text-sm">
            <div className="border-r border-slate-100 px-4 py-2.5">
              <dt className="text-[11px] font-medium text-slate-400">{tr('ភេទ / អាយុ', 'Sex / Age')}</dt>
              <dd className="mt-0.5 font-medium text-slate-800 tabular-nums">
                {[sexLabel, patient.age != null && patient.age !== '' ? `${patient.age} ${tr('ឆ្នាំ', 'y')}` : null].filter(Boolean).join(' · ') || '—'}
              </dd>
            </div>
            <div className="px-4 py-2.5">
              <dt className="text-[11px] font-medium text-slate-400">{tr('អាសយដ្ឋាន / ខេត្ត', 'Province')}</dt>
              <dd className="mt-0.5 font-medium text-slate-800">{patient.province || '—'}</dd>
            </div>
            <div className="col-span-2 px-4 py-2.5">
              <dt className="text-[11px] font-medium text-slate-400">{tr('រោគវិនិច្ឆ័យ', 'Diagnosis')}</dt>
              <dd className="mt-0.5 font-medium text-slate-800">{patient.diagnosis || '—'}</dd>
            </div>
            <div className={`px-4 py-2.5 ${patient.dateOut ? 'border-r border-slate-100' : 'col-span-2'}`}>
              <dt className="text-[11px] font-medium text-slate-400">{tr('ថ្ងៃចូល', 'Date in')}</dt>
              <dd className="mt-0.5 text-xs font-medium text-slate-700 tabular-nums">
                {fmtDateTimePeriod(patient.dateIn, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM')) || fmtDateTime(patient.dateIn)}
              </dd>
            </div>
            {patient.dateOut && (
              <div className="px-4 py-2.5">
                <dt className="text-[11px] font-medium text-slate-400">{tr('ថ្ងៃចេញ', 'Date out')}</dt>
                <dd className="mt-0.5 text-xs font-medium text-slate-700 tabular-nums">
                  {fmtDateTimePeriod(patient.dateOut, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM')) || fmtDateTime(patient.dateOut)}
                </dd>
              </div>
            )}
            {patient.note && (
              <div className="col-span-2 px-4 py-2.5">
                <dt className="text-[11px] font-medium text-slate-400">{tr('កំណត់សម្គាល់', 'Note')}</dt>
                <dd className="mt-0.5 text-xs text-slate-700">{patient.note}</dd>
              </div>
            )}
          </dl>
        </div>

        {/* Admission history */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">{tr('ប្រវត្តិចូលសម្រាកព្យាបាល', 'Admission history')}</h3>
            <span className="text-xs text-slate-500 tabular-nums">{admissions.length}</span>
          </div>
          {loading ? (
            <Loading />
          ) : admissions.length ? (
            <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {admissions.map((a) => (
                <div key={a._id} className="px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#1D2971] tabular-nums">
                        {tr(`លើកទី ${khNum(a.admissionNo)}`, `Visit #${a.admissionNo}`)}
                      </span>
                      {a.bedNo && (
                        <span className="text-xs text-slate-500 tabular-nums">
                          · {tr('គ្រែ', 'Bed')} {a.bedNo}
                        </span>
                      )}
                    </div>
                    {a.status === 'ADMITTED' ? (
                      <Badge color="green">{tr('កំពុងព្យាបាល', 'Admitted')}</Badge>
                    ) : (
                      <Badge>{a.dischargeType ? tr(a.dischargeTypeNameKh || a.dischargeType, a.dischargeTypeName || a.dischargeType) : tr('បានចេញ', 'Discharged')}</Badge>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                    <span>
                      {tr('ចូល', 'In')}: <span className="text-slate-700">{fmtDateTimePeriod(a.dateIn, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM'))}</span>
                    </span>
                    {a.dateOut && (
                      <span>
                        {tr('ចេញ', 'Out')}: <span className="text-slate-700">{fmtDateTimePeriod(a.dateOut, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM'))}</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {/* Medicine usage history */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">{tr('ប្រវត្តិការប្រើប្រាស់ឱសថ', 'Medicine usage history')}</h3>
            {usageItems.length > 0 && (
              <span className="text-xs text-slate-500 tabular-nums">
                {tr(`${usageItems.length} មុខ · សរុប ${totalUsageQty}`, `${usageItems.length} item(s) · Total ${totalUsageQty}`)}
              </span>
            )}
          </div>
          {loading ? (
            <Loading />
          ) : usageByDay.length ? (
            <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {usageByDay.map(([day, entries]) => (
                <div key={day}>
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-3.5 py-1.5">
                    <Link
                      to={`/usage?date=${encodeURIComponent(day)}&search=${encodeURIComponent(patient.name || '')}`}
                      onClick={onClose}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 transition hover:text-[#1D2971] hover:underline tabular-nums"
                      title={tr('បើកក្នុងទំព័រការប្រើប្រាស់', 'Open in Usage page')}
                    >
                      <span>{fmtDate(day)}</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {entries.length} {tr('មុខ', 'items')}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 px-3.5 py-1">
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
                          className="-mx-2 flex w-[calc(100%+1rem)] items-start justify-between gap-3 rounded-md px-2 py-2 text-left transition hover:bg-slate-50"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900">
                              <span className="font-semibold text-[#1D2971] tabular-nums">{u.quantity}</span>{' '}
                              <span className="font-normal text-slate-400">/</span>{' '}
                              {medLabel(u.medicine)}{' '}
                              {u.medicine?.form && <span className="text-xs font-normal text-slate-500">{u.medicine.form}</span>}
                            </div>
                            {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
                          </div>
                          <div className="flex shrink-0 items-center gap-1 pt-0.5 text-xs text-slate-400 tabular-nums">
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
            <div className="rounded-xl border border-dashed border-slate-200 px-3.5 py-5 text-center text-xs text-slate-400">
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
      confirmingAuto={confirmingAuto}
      onConfirmAuto={async (dispensingId) => {
        await confirmAutoUsage(dispensingId);
        setEditingUsage(null);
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
