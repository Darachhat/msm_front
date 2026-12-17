import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { categoryColor, categoryLabelPair, medicines as medicinesApi, patients as patientsApi } from '@/lib/backend';
import { useLang } from '@/app/LangContext';
import { fmtDate, periodRange, shiftPeriod, todayStr } from '@/lib/dates';
import Combobox from '@/components/ui/Combobox';
import { DateInput } from '@/components/ui';

export const medLabel = (m) => [m?.name, m?.strength].filter(Boolean).join(' ');

/** Loads the medicine list once (optionally with stock balances). */
export function useMedicines({ categories, withStock = false, stockScope, enabled = true } = {}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const load = useCallback(() => {
    setLoading(true);
    return medicinesApi
      .list({ categories, withStock, stockScope })
      .then(setItems)
      .finally(() => setLoading(false));
  }, [categories, withStock, stockScope]);
  useEffect(() => {
    if (!enabled) return;
    load();
  }, [load, enabled]);
  return { items, loading, reload: load };
}

export function MedicineSelect({ medicines, value, onChange, showStock = false, invalid, autoFocus }) {
  const { tr } = useLang();
  const options = medicines.map((m) => ({
    value: m._id,
    label: `${medLabel(m)}${m.form ? ` (${m.form})` : ''}`,
    hint: [tr(...categoryLabelPair(m.category)), showStock && `${tr('សល់', 'Balance')}: ${m.usable ?? m.balance ?? 0}`].filter(Boolean).join(' · '),
    dot: categoryColor(m.category),
  }));
  return <Combobox options={options} value={value} onChange={onChange} invalid={invalid} autoFocus={autoFocus} placeholder={tr('ជ្រើសរើសឱសថ...', 'Select medicine...')} />;
}

export function PatientSelect({ value, onChange, selectedLabel, status }) {
  const { tr } = useLang();
  const search = useCallback(
    (q) =>
      patientsApi.list({ search: q, status, limit: 30 }).then((r) =>
        r.items.map((p) => ({
          value: p._id,
          label: p.name,
          hint: [p.code, p.bedNo && `${tr('គ្រែ', 'Bed')} ${p.bedNo}`, p.sex === 'M' ? tr('ប្រុស', 'M') : tr('ស្រី', 'F'), p.age && `${p.age}${tr('ឆ្នាំ', 'y')}`, p.diagnosis].filter(Boolean).join(' · '),
          patient: p,
        })),
      ),
    [status, tr],
  );
  return <Combobox onSearch={search} value={value} onChange={onChange} selectedLabel={selectedLabel} placeholder={tr('ស្វែងរកអ្នកជំងឺ...', 'Search patient...')} />;
}

/** Daily / Weekly / Monthly selector with prev/next arrows. */
export function PeriodPicker({ period, date, onChange, periods = ['daily', 'weekly', 'monthly'] }) {
  const { tr } = useLang();
  const labels = { daily: tr('ប្រចាំថ្ងៃ', 'Daily'), weekly: tr('ប្រចាំសប្តាហ៍', 'Weekly'), monthly: tr('ប្រចាំខែ', 'Monthly') };
  const { from, to } = periodRange(period, date);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {periods.length > 1 && (
        <div className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
          {periods.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChange({ period: p, date })}
              className={`h-full rounded-md px-3 text-xs font-medium transition ${
                period === p
                  ? 'bg-[var(--app-primary,#1D2971)] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {labels[p]}
            </button>
          ))}
        </div>
      )}
      <div className="inline-flex h-9 items-center overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs transition focus-within:border-[#1D2971] focus-within:ring-2 focus-within:ring-[#1D2971]/15">
        <button
          type="button"
          className="inline-flex h-full w-8 items-center justify-center border-r border-slate-200/80 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900 active:bg-slate-100"
          onClick={() => onChange({ period, date: shiftPeriod(period, date, -1) })}
          aria-label="Previous"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <DateInput
          bare
          value={date}
          displayText={period !== 'daily' ? `${fmtDate(from)} – ${fmtDate(to)}` : undefined}
          onChange={(v) => v && onChange({ period, date: v })}
        />
        <button
          type="button"
          className="inline-flex h-full w-8 items-center justify-center border-l border-slate-200/80 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900 active:bg-slate-100"
          onClick={() => onChange({ period, date: shiftPeriod(period, date, 1) })}
          aria-label="Next"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      {date !== todayStr() && (
        <button
          type="button"
          className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900"
          onClick={() => onChange({ period, date: todayStr() })}
        >
          {tr('ថ្ងៃនេះ', 'Today')}
        </button>
      )}
    </div>
  );
}
