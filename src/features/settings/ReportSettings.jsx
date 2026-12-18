import { Check, Clock, FileSpreadsheet, FileText, Printer, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { loadReference, reportSettings } from '@/lib/backend';
import { allReportCategoryOptions } from '@/features/reports/Reports';
import { TableSkeleton } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';

const REPORTS_WITH_CATEGORIES = new Set([
  'WEEKLY_USAGE_REQUEST',
  'DAILY_STOCK',
  'DAILY_USAGE',
  'MEDICINE_USAGE',
  'PATIENT_USAGE',
]);

function ToggleSwitch({ checked, onChange, disabled, icon: Icon, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
        checked
          ? 'border-slate-300 bg-white text-slate-800 shadow-2xs'
          : 'border-slate-200 bg-slate-50/70 text-slate-400 hover:text-slate-600'
      }`}
    >
      {Icon && <Icon className={`h-3.5 w-3.5 ${checked ? 'text-[#1D2971]' : 'text-slate-400'}`} />}
      <span>{label}</span>
      <span
        className={`relative ml-0.5 inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#1D2971]' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-2xs transition-transform ${
            checked ? 'translate-x-3.5' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  );
}

export default function ReportSettings() {
  const { tr } = useLang();
  const { can } = useAuth();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [savedTimes, setSavedTimes] = useState({});
  const [loading, setLoading] = useState(true);
  const [allTime, setAllTime] = useState('07:00');
  const [allPrint, setAllPrint] = useState(true);
  const [allExcel, setAllExcel] = useState(true);
  const [savingCode, setSavingCode] = useState('');
  const editable = can('reportSettings', 'update');

  const syncSavedTimes = (list) => {
    setSavedTimes(Object.fromEntries(list.map((r) => [r.code, r.day_start_time || '00:00'])));
  };

  const load = () => {
    setLoading(true);
    reportSettings
      .list()
      .then((list) => {
        setRows(list);
        syncSavedTimes(list);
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
      syncSavedTimes(updated);
      await loadReference().catch(() => {});
      toast.success(tr('បានកំណត់សម្រាប់របាយការណ៍ទាំងអស់', 'Applied to all reports'));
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
      setSavedTimes((prev) => ({ ...prev, [r.code]: updated.day_start_time || '00:00' }));
      await loadReference().catch(() => {});
      toast.success(tr('បានរក្សាទុក', 'Saved'));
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
    <div className="space-y-5">
      {/* Global defaults bar */}
      <form onSubmit={applyAll} className="card flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#1D2971]">
            <Clock className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              {tr('ការកំណត់រួមសម្រាប់របាយការណ៍ទាំងអស់ (UTC+7)', 'Global Report Defaults (UTC+7)')}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {tr(
                `ម៉ោងចាប់ផ្តើម ${allTime} នឹងរាប់ទិន្នន័យចាប់ពីម៉ោង ${allTime} ថ្ងៃនេះ ដល់ ${allTime} ថ្ងៃស្អែក`,
                `Start time ${allTime} counts data from ${allTime} today to ${allTime} tomorrow`,
              )}
            </p>
          </div>
        </div>

        {editable && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1">
              <span className="text-xs text-slate-500">{tr('ម៉ោងចាប់ផ្តើម', 'Start')}</span>
              <input
                type="time"
                className="bg-transparent text-xs font-semibold text-slate-800 tabular-nums outline-none"
                value={allTime}
                onChange={(e) => setAllTime(e.target.value)}
                required
              />
            </div>
            <ToggleSwitch
              checked={allPrint}
              onChange={setAllPrint}
              disabled={savingCode === 'ALL'}
              icon={Printer}
              label={tr('បោះពុម្ព', 'Print')}
            />
            <ToggleSwitch
              checked={allExcel}
              onChange={setAllExcel}
              disabled={savingCode === 'ALL'}
              icon={FileSpreadsheet}
              label="Excel"
            />
            <button type="submit" className="btn-primary py-1.5 text-xs" disabled={savingCode === 'ALL'}>
              <Save className="h-3.5 w-3.5" />
              {savingCode === 'ALL' ? tr('កំពុងអនុវត្ត...', 'Applying...') : tr('អនុវត្តទាំងអស់', 'Apply all')}
            </button>
          </div>
        )}
      </form>

      {/* Per-report clean cards */}
      <div className="space-y-3">
        {rows.map((r, idx) => {
          const isBusy = savingCode === r.code;
          const timeVal = r.day_start_time || '00:00';
          const timeDirty = savedTimes[r.code] !== timeVal;
          const hasCats = REPORTS_WITH_CATEGORIES.has(r.code);
          const activeList = Array.isArray(r.category_options) && r.category_options.length ? r.category_options : allCatOpts.map((x) => x.value);

          return (
            <div
              key={r.code}
              className={`card p-4 transition ${isBusy ? 'opacity-70' : ''}`}
            >
              {/* Header row: report title + inline controls */}
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-600 tabular-nums">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-[#1D2971]" />
                      <h4 className="truncate text-sm font-semibold text-slate-900">
                        {tr(r.name_kh || r.name, r.name)}
                      </h4>
                    </div>
                    {r.description && <p className="mt-0.5 text-xs text-slate-500">{r.description}</p>}
                  </div>
                </div>

                {/* Right controls: time + print switch + excel switch + save (only if time changed) */}
                <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                  <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="time"
                      className="bg-transparent text-xs font-medium text-slate-800 tabular-nums outline-none disabled:text-slate-400"
                      disabled={!editable || isBusy}
                      value={timeVal}
                      onChange={(e) =>
                        setRows((prev) => prev.map((x) => (x.code === r.code ? { ...x, day_start_time: e.target.value } : x)))
                      }
                    />
                  </div>

                  {editable && timeDirty && (
                    <button
                      type="button"
                      className="btn-primary px-2.5 py-1.5 text-xs"
                      disabled={isBusy}
                      onClick={() => saveOne(r)}
                    >
                      <Save className="h-3.5 w-3.5" /> {tr('រក្សាទុក', 'Save')}
                    </button>
                  )}

                  <ToggleSwitch
                    checked={r.allow_print !== false}
                    onChange={(v) => saveOne(r, { allow_print: v })}
                    disabled={!editable || isBusy}
                    icon={Printer}
                    label={tr('បោះពុម្ព', 'Print')}
                  />

                  <ToggleSwitch
                    checked={r.allow_excel !== false}
                    onChange={(v) => saveOne(r, { allow_excel: v })}
                    disabled={!editable || isBusy}
                    icon={FileSpreadsheet}
                    label="Excel"
                  />
                </div>
              </div>

              {/* Category filter chips strip */}
              {hasCats && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <span className="mr-1 text-xs font-medium text-slate-500">
                    {tr('ប្រភេទឱសថ៖', 'Categories:')}
                  </span>
                  {allCatOpts.map((o) => {
                    const checked = activeList.includes(o.value);
                    return (
                      <button
                        key={o.value}
                        type="button"
                        disabled={!editable || isBusy}
                        onClick={() => toggleCategory(r, o.value)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          checked
                            ? 'border-[#1D2971] bg-slate-50 font-medium text-slate-900'
                            : 'border-slate-200 bg-white text-slate-400 hover:border-slate-300 hover:text-slate-600'
                        }`}
                      >
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: o.dot || '#94a3b8' }} />
                        <span>{tr(o.km, o.en)}</span>
                        {checked && <Check className="h-3 w-3 text-[#1D2971]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
