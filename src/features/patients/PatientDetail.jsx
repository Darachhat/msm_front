import { ArrowLeft, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { errMsg } from '@/lib/api';
import { categoryLabelPair, notifyActivity, patients, paymentMethod, shiftLabelPair, usage as usageApi } from '@/lib/backend';
import { medLabel } from '@/components/pickers';
import { Badge, Empty, Loading } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { PAYMENT_LABELS, useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { fmtDate, fmtDateTime, fmtDateTimePeriod, toDayStr } from '@/lib/dates';
import { khNum } from '@/lib/khmer';
import PatientForm from './PatientForm';
import ReadmitModal from './ReadmitModal';
import { CAT_BADGE } from '@/features/usage/Usage';
import EditUsageItemModal from '@/features/usage/EditUsageItemModal';
import UsageForm from '@/features/usage/UsageForm';

export default function PatientDetail() {
  const { id } = useParams();
  const { tr } = useLang();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [patient, setPatient] = useState(null);
  const [admissions, setAdmissions] = useState([]);
  const [usage, setUsage] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [readmitOpen, setReadmitOpen] = useState(false);
  const [usageOpen, setUsageOpen] = useState(false);
  const [editingUsageItem, setEditingUsageItem] = useState(null);

  const load = useCallback(async () => {
    try {
      const [p, adm, u] = await Promise.all([
        patients.get(id),
        patients.admissions(id).catch(() => []),
        can('usage') ? usageApi.list({ patient: id, limit: 1000 }) : Promise.resolve({ items: [] }),
      ]);
      setPatient(p);
      setAdmissions(adm);
      setUsage(u.items);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [id, can, toast]);
  useEffect(() => {
    load();
  }, [load]);

  // totals per medicine and entries grouped by day
  const { totals, days } = useMemo(() => {
    const t = new Map();
    const d = new Map();
    for (const u of usage) {
      const key = u.medicine?._id;
      if (!t.has(key)) t.set(key, { medicine: u.medicine, quantity: 0 });
      t.get(key).quantity += u.quantity;
      const day = toDayStr(u.date);
      if (!d.has(day)) d.set(day, []);
      d.get(day).push(u);
    }
    return { totals: [...t.values()].sort((a, b) => b.quantity - a.quantity), days: [...d.entries()] };
  }, [usage]);

  const remove = async (u) => {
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
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  if (loading) return <Loading />;
  if (!patient) return <Empty />;

  const info = [
    [tr('ភេទ', 'Sex'), patient.sex === 'M' ? tr('ប្រុស', 'Male') : tr('ស្រី', 'Female')],
    [tr('អាយុ', 'Age'), patient.age ?? ''],
    [tr('លេខគ្រែអ្នកជំងឺ', 'Bed number'), patient.bedNo || ''],
    [tr('រោគវិនិច្ឆ័យ', 'Diagnosis'), patient.diagnosis || ''],
    [tr('អាសយដ្ឋាន', 'Province'), patient.province || ''],
    [tr('ថ្ងៃចូល', 'Date in'), fmtDateTime(patient.dateIn)],
    [tr('ថ្ងៃចេញ', 'Date out'), patient.dateOut ? fmtDateTime(patient.dateOut) : ''],
    ...(patient.dischargeType ? [[tr('ប្រភេទនៃការចេញ', 'Discharge type'), tr(patient.dischargeTypeNameKh || patient.dischargeType, patient.dischargeTypeName || patient.dischargeType)]] : []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/patients" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" /> {tr('អ្នកជំងឺ', 'Patients')}
          </Link>
          <h1 className="flex items-center gap-3 text-xl font-semibold">
            {patient.name}
            {patient.status === 'ADMITTED' ? <Badge color="green">{tr('កំពុងព្យាបាល', 'Admitted')}</Badge> : <Badge>{tr('បានចេញ', 'Discharged')}</Badge>}
          </h1>
          {patient.code && <div className="text-sm text-slate-500">{patient.code}</div>}
        </div>
        <div className="flex gap-2">
          {patient.status !== 'ADMITTED' && can('patients', 'update') && (
            <button className="btn-secondary" onClick={() => setReadmitOpen(true)}>
              <RotateCcw className="h-4 w-4" /> {tr('ចូលសម្រាកម្តងទៀត', 'Re-admit')}
            </button>
          )}
          {can('patients', 'update') && (
            <button className="btn-secondary" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" /> {tr('កែប្រែ', 'Edit')}
            </button>
          )}
          {patient.status === 'ADMITTED' && can('usage', 'create') && (
            <button className="btn-primary" onClick={() => setUsageOpen(true)}>
              <Plus className="h-4 w-4" /> {tr('កត់ត្រាការប្រើប្រាស់', 'Record usage')}
            </button>
          )}
        </div>
      </div>

      <div className="card grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 lg:grid-cols-6">
        {info.map(([k, v]) => (
          <div key={k}>
            <div className="text-xs text-slate-500">{k}</div>
            <div className="font-medium">{v}</div>
          </div>
        ))}
      </div>

      {admissions.length > 0 && (
        <div className="card">
          <div className="border-b border-slate-200 px-4 py-3 font-semibold">
            {tr('ប្រវត្តិចូលសម្រាកព្យាបាល', 'Admission history')} ({admissions.length})
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-16">{tr('លើកទី', 'Visit')}</th>
                  <th>{tr('លេខគ្រែ', 'Bed')}</th>
                  <th>{tr('ថ្ងៃចូល', 'Date in')}</th>
                  <th>{tr('ថ្ងៃចេញ', 'Date out')}</th>
                  <th>{tr('ស្ថានភាព', 'Status')}</th>
                  <th>{tr('រោគវិនិច្ឆ័យ', 'Diagnosis')}</th>
                  <th>{tr('កំណត់សម្គាល់', 'Note')}</th>
                </tr>
              </thead>
              <tbody>
                {admissions.map((a) => (
                  <tr key={a._id}>
                    <td className="font-semibold tabular-nums">{tr(`លើកទី ${khNum(a.admissionNo)}`, `#${a.admissionNo}`)}</td>
                    <td className="whitespace-nowrap text-xs tabular-nums">{a.bedNo || ''}</td>
                    <td className="whitespace-nowrap text-xs tabular-nums">
                      {fmtDateTimePeriod(a.dateIn, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM'))}
                    </td>
                    <td className="whitespace-nowrap text-xs tabular-nums">
                      {a.dateOut ? fmtDateTimePeriod(a.dateOut, tr('ព្រឹក', 'AM'), tr('រសៀល', 'PM')) : ''}
                    </td>
                    <td>
                      {a.status === 'ADMITTED' ? (
                        <Badge color="green">{tr('កំពុងព្យាបាល', 'Admitted')}</Badge>
                      ) : (
                        <Badge>{a.dischargeType ? tr(a.dischargeTypeNameKh || a.dischargeType, a.dischargeTypeName || a.dischargeType) : tr('បានចេញ', 'Discharged')}</Badge>
                      )}
                    </td>
                    <td>{a.diagnosis}</td>
                    <td className="text-xs text-slate-500">{a.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="card">
          <div className="border-b border-slate-200 px-4 py-3 font-semibold">{tr('សរុបឱសថបានប្រើ', 'Total medicines used')}</div>
          {totals.length ? (
            <table className="table">
              <tbody>
                {totals.map((t) => (
                  <tr key={t.medicine?._id}>
                    <td>
                      {medLabel(t.medicine)} <span className="text-xs text-slate-500">{t.medicine?.form}</span>
                    </td>
                    <td className="text-right font-semibold tabular-nums">{t.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty />
          )}
        </div>

        <div className="card lg:col-span-2">
          <div className="border-b border-slate-200 px-4 py-3 font-semibold">{tr('ប្រវត្តិការប្រើប្រាស់', 'Usage history')}</div>
          {days.length ? (
            <div className="divide-y divide-slate-200">
              {days.map(([day, entries]) => (
                <div key={day} className="px-4 py-3">
                  <div className="mb-2 text-sm font-semibold text-slate-600">{fmtDate(day)}</div>
                  <div className="space-y-1">
                    {entries.map((u) => (
                      <div key={u._id} className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex min-w-0 items-center gap-2">
                          <Badge color={CAT_BADGE[u.medicine?.category] || 'slate'}>{tr(...categoryLabelPair(u.medicine?.category))}</Badge>
                          <span className="truncate">{medLabel(u.medicine)}</span>
                          {u.shift && <Badge color="slate">{u.shift === 'DAY' ? tr('ថ្ងៃ', 'Day') : tr(...shiftLabelPair(u.shift))}</Badge>}
                          {u.isAutoAssigned && <Badge color={u.autoConfirmed ? 'green' : 'violet'}>{tr('ស្វ័យប្រវត្តិ', 'Auto')}</Badge>}
                          {u.doctor && <span className="truncate text-xs text-slate-500">· {u.doctor}</span>}
                          {(paymentMethod(u.payment) || PAYMENT_LABELS[u.payment]) && (
                            <span className="truncate text-xs text-slate-500">
                              · {paymentMethod(u.payment) ? tr(paymentMethod(u.payment).name_kh, paymentMethod(u.payment).name) : tr(...PAYMENT_LABELS[u.payment].short)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold tabular-nums">× {u.quantity}</span>
                          {can('usage', 'update') && (
                            <button className="btn-icon h-7 w-7" onClick={() => setEditingUsageItem(u)} aria-label="Edit">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('usage', 'delete') && (
                            <button className="btn-icon h-7 w-7 hover:text-rose-600" onClick={() => remove(u)} aria-label="Delete">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty />
          )}
        </div>
      </div>

      <PatientForm open={editOpen} patient={patient} onClose={() => setEditOpen(false)} onSaved={load} />
      <ReadmitModal open={readmitOpen} patient={patient} onClose={() => setReadmitOpen(false)} onSaved={load} />
      <UsageForm
        open={usageOpen}
        patient={patient}
        onClose={() => setUsageOpen(false)}
        onSaved={() => {
          notifyActivity();
          load();
        }}
      />
      <EditUsageItemModal
        item={editingUsageItem}
        canDelete={can('usage', 'delete')}
        onClose={() => setEditingUsageItem(null)}
        onRemove={async (u) => {
          setEditingUsageItem(null);
          await remove(u);
        }}
        onSaved={() => {
          notifyActivity();
          load();
        }}
      />
    </div>
  );
}
