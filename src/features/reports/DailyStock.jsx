import { useRef, useState } from 'react';
import { PeriodPicker } from '@/components/pickers';
import { ReportActions, ReportHeader, Sheet, Signatures } from './ReportParts';
import { ReportSheetSkeleton } from '@/components/ui';
import { useLang } from '@/app/LangContext';
import { periodRange, todayStr } from '@/lib/dates';
import { khDate, khDateParts, pad2 } from '@/lib/khmer';
import { CategorySelect, defaultReportCategory, ReportSortSelect, sortReportItems } from './Reports';
import { reports } from '@/lib/backend';
import useReport from './useReport';

/**
 * Daily stock report (template: របាយការណ៍ស្តុកថ្នាំចាក់/គ្រាប់).
 * ចំនួនសល់ពីមុន + ចំនួនបន្ថែម = ចំនួនសរុប; ចំនួនសរុប − ប្រើប្រាស់ − ផ្សេងៗ = ចំនួនសល់
 */
export default function DailyStock() {
  const { tr } = useLang();
  const [pp, setPp] = useState({ period: 'daily', date: todayStr() });
  const [categories, setCategories] = useState(() => defaultReportCategory('DAILY_STOCK', 'INJECTION,NARCOTIC'));
  const [sortBy, setSortBy] = useState('name_asc');
  const [hideEmpty, setHideEmpty] = useState(false);
  const tableRef = useRef(null);
  const { from, to } = periodRange(pp.period, pp.date);
  const { data, loading } = useReport(reports.stockSummary, { from, to, categories, stockScope: 'DAILY' });
  const kd = khDateParts(from);
  const isPill = categories === 'TABLET';
  const rows = sortReportItems(
    (data?.rows || []).filter((r) => !hideEmpty || r.opening || r.received || r.used || r.writeOff),
    sortBy,
  );

  return (
    <div className="space-y-4">
      <div className="no-print card flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <PeriodPicker period={pp.period} date={pp.date} onChange={setPp} />
          <CategorySelect reportCode="DAILY_STOCK" value={categories} onChange={setCategories} />
          <ReportSortSelect value={sortBy} onChange={setSortBy} />
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-sm text-slate-600 transition hover:bg-slate-100">
            <input type="checkbox" className="accent-[#1D2971]" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} />
            {tr('លាក់ឱសថគ្មានស្តុក', 'Hide empty rows')}
          </label>
        </div>
        <ReportActions
          reportCode="DAILY_STOCK"
          tableRef={tableRef}
          filename={`stock-${isPill ? 'pills' : 'injections'}-${from === to ? from : `${from}_${to}`}`}
          printTitle={`${from === to ? from : `${from}_${to}`} -របាយការណ៍ ចំណូល-ចំណាយ សម្ភារៈបរិក្ខាពេទ្យ-ឱសថ`}
        />
      </div>

      {loading && !data ? (
        <ReportSheetSkeleton rows={10} cols={8} />
      ) : data ? (
        <Sheet>
          <ReportHeader
            kingdom
            title="របាយការណ៍ ចំណូល-ចំណាយ សម្ភារៈបរិក្ខាពេទ្យ-ឱសថប្រចាំថ្ងៃ"
            subtitle={from === to ? `ប្រចាំថ្ងៃទី ${kd.day} ខែ ${kd.month} ឆ្នាំ${kd.year}` : `ចាប់ពី${khDate(from)} ដល់${khDate(to)}`}
          />
          <table className="report-table" ref={tableRef}>
            <thead>
              <tr>
                <th>ល.រ</th>
                <th>សំភារៈ ឱសថ និងបរិក្ខា</th>
                <th>ប្រភេទ</th>
                <th>កំរិត</th>
                <th>ចំនួនសល់ពីមុន</th>
                <th>ចំនួនបន្ថែម</th>
                <th>ចំនួនសរុប</th>
                <th>ចំនួនប្រើប្រាស់</th>
                <th>ចំនួនសល់</th>
                <th>ផ្សេងៗ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.medicine._id}>
                  <td className="num">{i + 1}</td>
                  <td>{r.medicine.name}</td>
                  <td className="num">{isPill ? 'គ្រាប់' : r.medicine.form}</td>
                  <td className="num">{r.medicine.strength}</td>
                  <td className="num">{pad2(Math.max(0, r.opening))}</td>
                  <td className="num">{r.received ? pad2(r.received) : ''}</td>
                  <td className="num">{pad2(Math.max(0, r.opening + r.received))}</td>
                  <td className="num">{r.used ? pad2(r.used) : ''}</td>
                  <td className="num font-semibold">{pad2(Math.max(0, r.closing))}</td>
                  <td className="num">{r.writeOff ? `${tr('កាត់ចេញ', 'Write-off')} ${r.writeOff}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Signatures names={['នាយផ្នែក', 'នាយសាល']} />
        </Sheet>
      ) : null}
    </div>
  );
}
