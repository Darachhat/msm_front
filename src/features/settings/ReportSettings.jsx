import { Clock, FileSpreadsheet, Printer, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { loadReference, reportSettings } from '@/lib/backend';
import { allReportCategoryOptions } from '@/features/reports/Reports';
import { TableSkeleton } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { useToast } from '@/app/ToastContext';

const REPORTS_WITH_CATEGORIES = new Set([
  'WEEKLY_USAGE_REQUEST',
  'DAILY_STOCK',
  'DAILY_USAGE',
  'MEDICINE_USAGE',
  'PATIENT_USAGE',
]);

export default function ReportSettings() {
  const { tr } = useLang();
  const { can } = useAuth();
  const { tableLayout } = usePreferences();
  const isClassic = tableLayout === 'classic';
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [allTime, setAllTime] = useState('07:30');
  const [allPrint, setAllPrint] = useState(true);
  const [allExcel, setAllExcel] = useState(true);
  const [savingCode, setSavingCode] = useState('');
  const editable = can('reportSettings', 'update');

  const load = () => {
    setLoading(true);
    reportSettings
      .list()
      .then((list) => {
        setRows(list);
        if (list.length) {
          setAllTime(list[0].day_start_time || '00:00');
          setAllPrint(list.every((r) => r.allow_print !== false));
          setAllExcel(list.every((r) => r.allow_excel !== false));
        }
      })
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const applyAll = async (e) => {
    e.preventDefault();
    setSavingCode('ALL');
    try {
      const updated = await reportSettings.updateAll({
        day_start_time: allTime,
        allow_print: allPrint,
        allow_excel: allExcel,
      });
      setRows(updated);
      await loadReference().catch(() => {});
      toast(tr('បានកំណត់សម្រាប់របាយការណ៍ទាំងអស់', 'Applied to all reports'));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSavingCode('');
    }
  };

  const saveOne = async (r, overrides = {}) => {
    const next = { ...r, ...overrides };
    setSavingCode(r.code);
    try {
      const payload = {
        day_start_time: next.day_start_time || '00:00',
        allow_print: next.allow_print !== false,
        allow_excel: next.allow_excel !== false,
      };
      if (REPORTS_WITH_CATEGORIES.has(r.code) && 'category_options' in overrides) {
        payload.category_options = next.category_options;
      } else if (REPORTS_WITH_CATEGORIES.has(r.code)) {
        payload.category_options = next.category_options ?? null;
      }
      const updated = await reportSettings.updateOne(r.code, payload);
      setRows((prev) => prev.map((x) => (x.code === r.code ? updated : x)));
      await loadReference().catch(() => {});
      toast(tr('បានរក្សាទុក', 'Saved'));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSavingCode('');
    }
  };

  const allCatOpts = allReportCategoryOptions();

  const toggleCategory = (r, optValue) => {
    const allValues = allCatOpts.map((o) => o.value);
    const current = Array.isArray(r.category_options) && r.category_options.length ? r.category_options : allValues;
    const has = current.includes(optValue);
    if (has && current.length <= 1) {
      toast.error(tr('ត្រូវជ្រើសរើសយ៉ាងតិច ១ ប្រភេទ', 'At least one category must stay selected'));
      return;
    }
    const next = has ? current.filter((v) => v !== optValue) : allValues.filter((v) => current.includes(v) || v === optValue);
    const normalized = next.length === allValues.length ? null : next;
    saveOne(r, { category_options: normalized });
  };

  if (loading) return <TableSkeleton rows={6} cols={5} />;

  return (
    <div className="space-y-6">
      {/* Apply one cutoff time & visibility flags to all reports */}
      <form onSubmit={applyAll} className="card flex flex-wrap items-end justify-between gap-4 p-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <Clock className="h-4 w-4 text-[#1D2971]" />
            {tr('ម៉ោងចាប់ផ្តើមថ្ងៃ និងការនាំចេញរបាយការណ៍ (UTC+7)', 'Report day start time & export options (UTC+7)')}
          </div>
          <p className="text-sm text-slate-500">
            {tr(
              `ឧទាហរណ៍៖ បើដាក់ ${allTime} របាយការណ៍ថ្ងៃនេះ នឹងរាប់ទិន្នន័យចាប់ពីម៉ោង ${allTime} ថ្ងៃនេះ ដល់ ${allTime} ថ្ងៃស្អែក (រក្សាទុកជា UTC)`,
              `Example: with ${allTime}, today's report counts from ${allTime} today to ${allTime} tomorrow (stored in UTC)`,
            )}
          </p>
        </div>
        {editable && (
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={allPrint} onChange={(e) => setAllPrint(e.target.checked)} />
              <Printer className="h-4 w-4 text-slate-500" />
              {tr('បង្ហាញបោះពុម្ព', 'Show Print')}
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={allExcel} onChange={(e) => setAllExcel(e.target.checked)} />
              <FileSpreadsheet className="h-4 w-4 text-slate-500" />
              {tr('បង្ហាញ Excel', 'Show Excel')}
            </label>
            <input
              type="time"
              className="input w-36 tabular-nums"
              value={allTime}
              onChange={(e) => setAllTime(e.target.value)}
              required
            />
            <button className="btn-primary" disabled={savingCode === 'ALL'}>
              <Save className="h-4 w-4" /> {tr('អនុវត្តសម្រាប់ទាំងអស់', 'Apply to all')}
            </button>
          </div>
        )}
      </form>

      {/* Per-report configuration */}
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>{tr('របាយការណ៍', 'Report')}</th>
              {isClassic && <th>{tr('ការពិពណ៌នា', 'Description')}</th>}
              <th>{tr('ប្រភេទឱសថលើរបាយការណ៍', 'Report category filters')}</th>
              <th className="w-40">{tr('ម៉ោងចាប់ផ្តើម (UTC+7)', 'Start time (UTC+7)')}</th>
              <th className="w-24 text-center">{tr('បោះពុម្ព', 'Print')}</th>
              <th className="w-24 text-center">Excel</th>
              {editable && <th className="w-32"></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.code}>
                {isClassic ? (
                  <>
                    <td className="whitespace-nowrap text-sm font-medium text-slate-900">{tr(r.name_kh || r.name, r.name)}</td>
                    <td className="text-xs text-slate-500">{r.description || '—'}</td>
                  </>
                ) : (
                  <td>
                    <div className="text-sm font-medium text-slate-900">{tr(r.name_kh || r.name, r.name)}</div>
                    {r.description && <div className="mt-0.5 text-xs text-slate-500">{r.description}</div>}
                  </td>
                )}
                <td>
                  {REPORTS_WITH_CATEGORIES.has(r.code) ? (
                    <div className="flex flex-wrap gap-1.5">
                      {allCatOpts.map((o) => {
                        const activeList = Array.isArray(r.category_options) && r.category_options.length ? r.category_options : allCatOpts.map((x) => x.value);
                        const checked = activeList.includes(o.value);
                        return (
                          <label
                            key={o.value}
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-xs transition ${
                              checked
                                ? 'border-slate-300 bg-white font-medium text-slate-800'
                                : 'border-slate-200 bg-slate-50/60 text-slate-400'
                            } ${!editable || savingCode === r.code ? 'pointer-events-none opacity-60' : 'hover:border-slate-400'}`}
                          >
                            <input
                              type="checkbox"
                              className="h-3.5 w-3.5 accent-[#1D2971]"
                              disabled={!editable || savingCode === r.code}
                              checked={checked}
                              onChange={() => toggleCategory(r, o.value)}
                            />
                            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: o.dot || '#94a3b8' }} />
                            <span className="whitespace-nowrap">{tr(o.km, o.en)}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
                <td>
                  <input
                    type="time"
                    className="input w-32 tabular-nums"
                    disabled={!editable}
                    value={r.day_start_time || '00:00'}
                    onChange={(e) =>
                      setRows((prev) => prev.map((x) => (x.code === r.code ? { ...x, day_start_time: e.target.value } : x)))
                    }
                  />
                </td>
                <td className="text-center">
                  <input
                    type="checkbox"
                    disabled={!editable || savingCode === r.code}
                    checked={r.allow_print !== false}
                    onChange={(e) => saveOne(r, { allow_print: e.target.checked })}
                    aria-label={tr('បង្ហាញបោះពុម្ព', 'Show Print')}
                  />
                </td>
                <td className="text-center">
                  <input
                    type="checkbox"
                    disabled={!editable || savingCode === r.code}
                    checked={r.allow_excel !== false}
                    onChange={(e) => saveOne(r, { allow_excel: e.target.checked })}
                    aria-label={tr('បង្ហាញ Excel', 'Show Excel')}
                  />
                </td>
                {editable && (
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn-secondary whitespace-nowrap"
                      disabled={savingCode === r.code}
                      onClick={() => saveOne(r)}
                    >
                      <Save className="h-4 w-4" /> {tr('រក្សាទុក', 'Save')}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
