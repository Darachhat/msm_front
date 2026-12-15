import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { notifyActivity, patients } from '@/lib/backend';
import { Field, Modal } from '@/components/ui';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import { localDateTimeToIso, nowDateTimeLocalStr } from '@/lib/dates';
import { MAX } from '@shared/schemas/index.js';

export default function ReadmitModal({ open, patient, onClose, onSaved }) {
  const { tr } = useLang();
  const toast = useToast();
  const [age, setAge] = useState('');
  const [bedNo, setBedNo] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !patient) return;
    setAge(patient.age ?? '');
    setBedNo(patient.bedNo || '');
    setDiagnosis(patient.diagnosis || '');
    setNote('');
  }, [open, patient]);

  const submit = async (e) => {
    e.preventDefault();
    if (!patient) return;
    setBusy(true);
    try {
      const updated = await patients.readmit(patient._id, {
        dateIn: localDateTimeToIso(nowDateTimeLocalStr()),
        bedNo: bedNo.trim() || null,
        age: age === '' ? null : String(age),
        diagnosis: diagnosis.trim() || null,
        note: note.trim() || null,
      });
      toast(tr('អ្នកជំងឺបានចូលសម្រាកម្តងទៀត', 'Patient re-admitted'));
      notifyActivity();
      onSaved?.(updated);
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tr('ចូលសម្រាកព្យាបាលម្តងទៀត', 'Re-admit patient')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            {tr('បោះបង់', 'Cancel')}
          </button>
          <button className="btn-primary" form="readmit-form" disabled={busy}>
            {tr('បញ្ជាក់ចូលសម្រាក', 'Confirm re-admission')}
          </button>
        </>
      }
    >
      <form id="readmit-form" onSubmit={submit} className="space-y-4">
        {patient && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
            <div className="font-semibold text-slate-900">{patient.name}</div>
            {patient.code && <div className="text-xs text-slate-500">{patient.code}</div>}
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={tr('អាយុ', 'Age')}>
            <input type="number" min="0" max="150" step="1" className="input" value={age} onChange={(e) => setAge(e.target.value)} placeholder={tr('អាយុ', 'Age')} />
          </Field>
          <Field label={tr('លេខគ្រែអ្នកជំងឺ', 'Bed number')}>
            <input className="input" value={bedNo} onChange={(e) => setBedNo(e.target.value)} placeholder={tr('ឧ. B-01', 'e.g. B-01')} maxLength={50} />
          </Field>
          <Field label={tr('រោគវិនិច្ឆ័យ', 'Diagnosis')} className="sm:col-span-2">
            <input className="input" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder={tr('បញ្ចូលរោគវិនិច្ឆ័យ', 'Enter diagnosis')} maxLength={MAX.text} />
          </Field>
        </div>
        <Field label={tr('កំណត់សម្គាល់', 'Note')}>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('កំណត់សម្គាល់បន្ថែម...', 'Additional note...')} maxLength={MAX.text} />
        </Field>
      </form>
    </Modal>
  );
}
