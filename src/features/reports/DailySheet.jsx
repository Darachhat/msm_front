import { useRef, useState } from 'react';
import { medLabel, PeriodPicker } from '@/components/pickers';
import { ReportActions, Sheet, Signatures } from './ReportParts';
import { Empty, ReportSheetSkeleton } from '@/components/ui';
import { useLang } from '@/app/LangContext';
import { periodRange, todayStr } from '@/lib/dates';
import { khDate, khDateParts, pad2 } from '@/lib/khmer';
import { CategorySelect, defaultReportCategory, ReportSortSelect, sortReportItems } from './Reports';
import { reports } from '@/lib/backend';
import useReport from './useReport';

/**
 * Daily medicine sheet per patient (template: ថ្នាំចាក់/ថ្នាំគ្រាប់_ប្រចាំថ្ងៃ).
 * Rows = patients, columns = medicines given that day.
 */
export default function DailySheet() {
  const { tr } = useLang();
  const [pp, setPp] = useState({ period: 'daily', date: todayStr() });
  const [categories, setCategories] = useState(() => defaultReportCategory('DAILY_USAGE', 'INJECTION,NARCOTIC'));
  const [sortBy, setSortBy] = useState('name_asc');
  const [allColumns, setAllColumns] = useState(false);
  const tableRef = useRef(null);
  const { from, to } = periodRange(pp.period, pp.date);
  const { data, loading } = useReport(reports.dailySheet, { from, to, categories, allColumns: allColumns || undefined });
  const kd = khDateParts(from);
  const columns = sortReportItems(data?.columns, sortBy, {
    getMed: (c) => c,
    getUsed: (c) => data?.totals?.[c._id] || 0,
  });

  return (
    <div className="space-y-4">
      <div className="no-print card flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <PeriodPicker period={pp.period} date={pp.date} onChange={setPp} />
          <CategorySelect reportCode="DAILY_USAGE" value={categories} onChange={setCategories} />
          <ReportSortSelect value={sortBy} onChange={setSortBy} modes={['name_asc', 'used_desc', 'sort_order']} />
          <button
            type="button"
            onClick={() => setAllColumns((v) => !v)}
            className={allColumns ? 'btn-primary' : 'btn-secondary'}
          >
            {allColumns ? tr('បង្ហាញតែឱសថបានប្រើ', 'Used medicines only') : tr('បង្ហាញឱសថទាំងអស់', 'Show all medicines')}
          </button>
        </div>
        <ReportActions
          reportCode="DAILY_USAGE"
          tableRef={tableRef}
          filename={`daily-sheet-${categories === 'TABLET' ? 'pills' : categories === 'INJECTION,NARCOTIC' ? 'injections' : categories.toLowerCase().replace(/,/g, '-')}-${from === to ? from : `${from}_${to}`}`}
          printTitle={`${from === to ? from : `${from}_${to}`} -របាយការណ៍ឱសថ បរិក្ខាពេទ្យ សំរាប់ឱសថយាម/ផ្នែកបច្ចេកទេស`}
        />
      </div>

      {loading && !data ? (
        <ReportSheetSkeleton rows={8} cols={7} />
      ) : data ? (
        <Sheet>
          <div className="mb-3 text-center">
            <div className="report-title">របាយការណ៍ឱសថ បរិក្ខាពេទ្យ សំរាប់ឱសថយាម/ផ្នែកបច្ចេកទេស</div>
            <div className="mt-1 flex justify-center gap-8 text-[13px]">
              <span>
                {from === to ? `ថ្ងៃទី ${kd.day} ខែ ${kd.month} ឆ្នាំ ${kd.year}` : `ចាប់ពី${khDate(from)} ដល់${khDate(to)}`}
              </span>
              <span>ផ្នែក ប្រពោធនកម្មសល្យសាស្ត្រ</span>
            </div>
          </div>
          {data.rows.length === 0 && !allColumns ? (
            <Empty>{tr('មិនមានការប្រើប្រាស់នៅថ្ងៃនេះ', 'No usage recorded on this day')}</Empty>
          ) : (
            <table className="report-table" ref={tableRef}>
              <thead>
                <tr>
                  <th>N°</th>
                  <th className="min-w-[140px]">NAME</th>
                  <th>AGE</th>
                  <th>SEX</th>
                  <th className="min-w-[120px]">Diagnostic</th>
                  <th>Province</th>
                  {columns.map((c) => (
                    <th key={c._id} className="highlight">
                      <div className="vertical">{medLabel(c)}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r, i) => (
                  <tr key={r.patient._id}>
                    <td className="num">{i + 1}</td>
                    <td>{r.patient.name}</td>
                    <td className="num">{r.patient.age}</td>
                    <td className="num">{r.patient.sex}</td>
                    <td>{r.patient.diagnosis}</td>
                    <td>{r.patient.province}</td>
                    {columns.map((c) => (
                      <td key={c._id} className="num">
                        {pad2(r.quantities[c._id])}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td colSpan={6} className="text-right">
                    សរុប / Total
                  </td>
                  {columns.map((c) => (
                    <td key={c._id} className="num">
                      {pad2(data.totals[c._id])}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          )}
          <Signatures names={['ប្រធានយាម', 'អ្នកធ្វើតារាង']} align="right" />
        </Sheet>
      ) : null}
    </div>
  );
}
