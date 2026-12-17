import { useMemo, useState } from 'react';
import { medLabel, PeriodPicker, useMedicines } from '@/components/pickers';
import Select from '@/components/ui/Select';
import { ReportActions, ReportHeader, Sheet, Signatures } from './ReportParts';
import { ReportSheetSkeleton } from '@/components/ui';
import { ORG } from '@/config/org';
import { useLang } from '@/app/LangContext';
import { fmtDate, periodRange, todayStr } from '@/lib/dates';
import { khDateParts, pad2 } from '@/lib/khmer';
import { reports } from '@/lib/backend';
import useReport from './useReport';

const MIN_ROWS = 15;

/**
 * Narcotic register (template: របាយការណ៍ថ្នាំបំបាត់ការឈឺចាប់មានសារធាតុញៀន).
 * One sheet per narcotic medicine (Fentanyl, Morphine...).
 */
export default function NarcoticReport() {
  const { tr } = useLang();
  const [pp, setPp] = useState({ period: 'daily', date: todayStr() });
  const [medicine, setMedicine] = useState('');
  const [hideEmpty, setHideEmpty] = useState(false);
  const { items: narcotics } = useMedicines({ categories: 'NARCOTIC' });
  const { from, to } = periodRange(pp.period, pp.date);
  const { data, loading } = useReport(reports.narcotic, { from, to, medicine: medicine || undefined });

  const sheets = useMemo(() => {
    if (!data) return [];
    const meds = medicine ? narcotics.filter((m) => m._id === medicine) : narcotics;
    return meds.map((m) => ({ medicine: m, items: data.items.filter((i) => i.medicine?._id === m._id) }));
  }, [data, narcotics, medicine]);

  const end = khDateParts(to);

  return (
    <div className="space-y-4">
      <div className="no-print card flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <PeriodPicker period={pp.period} date={pp.date} onChange={setPp} />
          <Select
            className="w-auto min-w-44"
            value={medicine}
            onChange={setMedicine}
            options={[{ value: '', label: tr('ឱសថមានសារធាតុញៀនទាំងអស់', 'All narcotics') }, ...narcotics.map((m) => ({ value: m._id, label: medLabel(m), hint: m.form }))]}
          />
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-sm text-slate-600 transition hover:bg-slate-100">
            <input type="checkbox" className="accent-[#1D2971]" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} />
            {tr('លាក់ជួរទទេ', 'Hide empty rows')}
          </label>
        </div>
        <ReportActions reportCode="NARCOTIC_USAGE" printTitle={`${pp.date} -របាយការណ៍ប្រើប្រាស់ឱសថមានសារធាតុញៀន`} />
      </div>

      {loading && !data ? (
        <ReportSheetSkeleton rows={8} cols={7} />
      ) : (
        sheets.map(({ medicine: m, items }, idx) => {
          const total = items.reduce((s, i) => s + i.quantity, 0);
          const blanks = hideEmpty ? 0 : Math.max(0, MIN_ROWS - items.length);
          return (
            <div key={m._id} className={idx > 0 ? 'page-break' : ''}>
              <Sheet>
                <ReportHeader left="short" refNo={ORG.narcoticRefNo} />
                <h2 className="report-title mb-2 text-center">
                  របាយការណ៍ប្រើប្រាស់ឱសថមានសារធាតុញៀន {m.name} {m.strength} {m.form?.toLowerCase()}
                </h2>
                <table className="report-table">
                  <thead>
                    <tr>
                      <th>ល.រ</th>
                      <th>ថ្ងៃ/ទី/ខែ</th>
                      <th className="min-w-[140px]">ឈ្មោះអ្នកជំងឺ</th>
                      <th>អាយុ</th>
                      <th>ភេទ</th>
                      <th>អាស័យដ្ឋាន</th>
                      <th>ចំនួនប្រើ</th>
                      <th className="min-w-[200px]">រោគវិនិច្ឆ័យ</th>
                      <th>ឈ្មោះគ្រូពេទ្យ</th>
                      <th className="min-w-[90px]">ហត្ថលេខា</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((i, n) => (
                      <tr key={i._id}>
                        <td className="num">{n + 1}</td>
                        <td className="num">{fmtDate(i.date)}</td>
                        <td>{i.patient?.name}</td>
                        <td className="num">{i.patient?.age}</td>
                        <td className="num">{i.patient?.sex === 'M' ? 'ប' : i.patient?.sex === 'F' ? 'ស' : ''}</td>
                        <td>{i.patient?.province}</td>
                        <td className="num">{pad2(i.quantity)}</td>
                        <td>{i.patient?.diagnosis}</td>
                        <td>{i.doctor}</td>
                        <td></td>
                      </tr>
                    ))}
                    {Array.from({ length: blanks }, (_, b) => (
                      <tr key={`b${b}`}>
                        <td className="num">{items.length + b + 1}</td>
                        {Array.from({ length: 9 }, (__, c) => (
                          <td key={c}>&nbsp;</td>
                        ))}
                      </tr>
                    ))}
                    <tr>
                      <td colSpan={10} className="text-center">
                        ចំនួនប្រើប្រាស់សរុបៈ {pad2(total)}អំពូល
                      </td>
                    </tr>
                  </tbody>
                </table>
                <Signatures
                  place={`ថ្ងៃទី${end.day} ខែ${end.month} ឆ្នាំ${end.year}`}
                  names={['នាយកមន្ទីរពេទ្យ', 'បានពិនិត្យដោយមន្ត្រីគ្រប់គ្រងឱសថ', 'ហត្ថលេខានាយផ្នែក']}
                />
              </Sheet>
            </div>
          );
        })
      )}
    </div>
  );
}
