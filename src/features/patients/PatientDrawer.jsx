import { ExternalLink, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { patients as patientsApi } from '@/lib/backend';
import { Badge, Loading, Modal } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { fmtDateTime, fmtDateTimePeriod } from '@/lib/dates';
import { khNum } from '@/lib/khmer';

/** Side drawer showing patient summary & admission history, with consolidated actions. */
export default function PatientDrawer({ patient, onClose, onEdit, onReadmit, onRecordUsage, onDelete }) {
  const { tr } = useLang();
  const { can } = useAuth();
  const toast = useToast();
  const [admissions, setAdmissions] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadAdmissions = useCallback(async () => {
    if (!patient?._id) return;
    setLoading(true);
    try {
      const list = await patientsApi.admissions(patient._id);
      setAdmissions(list);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [patient?._id, toast]);

  useEffect(() => {
    if (patient?._id) loadAdmissions();
    else setAdmissions([]);
  }, [patient?._id, loadAdmissions]);

  if (!patient) return null;

  const sexLabel = patient.sex === 'M' ? tr('ប្រុស', 'Male') : tr('ស្រី', 'Female');
  const statusLabel =
    patient.status === 'ADMITTED'
      ? tr('កំពុងព្យាបាល', 'Admitted')
      : patient.dischargeType
        ? tr(patient.dischargeTypeNameKh || patient.dischargeType, patient.dischargeTypeName || patient.dischargeType)
        : tr('បានចេញ', 'Discharged');

  return (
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
      </div>
    </Modal>
  );
}
