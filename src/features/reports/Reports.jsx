import { Image } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader, Tabs } from '@/components/ui';
import Select from '@/components/ui/Select';
import { categoryColor, medicineCategories, reportTypeConfig } from '@/lib/backend';
import { useLang } from '@/app/LangContext';
import { ReportLogoProvider } from './ReportParts';
import DailySheet from './DailySheet';
import DailyStock from './DailyStock';
import MedicineReport from './MedicineReport';
import NarcoticReport from './NarcoticReport';
import PatientReport from './PatientReport';
import WeeklyReport from './WeeklyReport';

export default function Reports() {
  const { tr } = useLang();
  const { tab = 'weekly' } = useParams();
  const navigate = useNavigate();
  const [showLogo, setShowLogo] = useState(() => {
    try {
      return localStorage.getItem('msm_report_logo') !== 'false';
    } catch {
      return true;
    }
  });
  const toggleLogo = (checked) => {
    setShowLogo(checked);
    try {
      localStorage.setItem('msm_report_logo', String(checked));
    } catch {
      /* ignore */
    }
  };
  const tabs = [
    { value: 'weekly', label: tr('ចំណូល-ចំណាយឱសថប្រចាំសប្តាហ៍', 'Weekly request'), el: <WeeklyReport /> },
    { value: 'stock', label: tr('ចំណូល-ចំណាយឱសថប្រចាំថ្ងៃ', 'Daily stock'), el: <DailyStock /> },
    { value: 'daily-sheet', label: tr('ឱសថយាម/ផ្នែកបច្ចេកទេស', 'Daily sheet (per patient)'), el: <DailySheet /> },
    { value: 'narcotic', label: tr('ឱសថមានសារធាតុញៀន', 'Narcotics'), el: <NarcoticReport /> },
    { value: 'medicine', label: tr('ចំនួនឱសថសរុប', 'Total medicines'), el: <MedicineReport /> },
    { value: 'patient', label: tr('ឱសថអ្នកជំងឺនីមួយៗ', 'By patient'), el: <PatientReport /> },
  ];
  const current = tabs.find((t) => t.value === tab) || tabs[0];
  return (
    <ReportLogoProvider value={showLogo}>
      <div>
        <PageHeader
          title={tr('របាយការណ៍ឱសថ', 'Reports')}
          actions={
            <button
              type="button"
              role="switch"
              aria-checked={showLogo}
              onClick={() => toggleLogo(!showLogo)}
              className={`no-print inline-flex items-center gap-2.5 rounded-xl border px-3 py-1.5 text-sm font-medium transition ${
                showLogo
                  ? 'border-[#1D2971]/25 bg-brand-50/70 text-[#1D2971]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Image className="h-4 w-4" />
              <span>{tr('បង្ហាញឡូហ្គោលើរបាយការណ៍', 'Show logo on report')}</span>
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  showLogo ? 'bg-[#1D2971]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                    showLogo ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </span>
            </button>
          }
        />
        <Tabs tabs={tabs} value={current.value} onChange={(v) => navigate(`/reports/${v}`)} compact />
        {current.el}
      </div>
    </ReportLogoProvider>
  );
}

/** Category choices used by the reports. Narcotics are injections, so they are included there. */
export const REPORT_CATEGORIES = [
  { value: 'INJECTION,NARCOTIC', km: 'ថ្នាំចាក់ (រួមទាំងឱសថញៀន)', en: 'Injections (incl. Narcotics)' },
  { value: 'TABLET', km: 'ថ្នាំគ្រាប់', en: 'Pills' },
  { value: 'NARCOTIC', km: 'ឱសថមានសារធាតុញៀន', en: 'Narcotics' },
  { value: 'INJECTION,TABLET,NARCOTIC', km: 'ទាំងអស់', en: 'All' },
];

export function allReportCategoryOptions() {
  const cats = medicineCategories();
  const extra = cats.filter((c) => !['INJECTION', 'TABLET', 'NARCOTIC'].includes(c.code));
  return [
    { value: 'INJECTION,NARCOTIC', km: 'ថ្នាំចាក់ (រួមទាំងឱសថញៀន)', en: 'Injections (incl. Narcotics)', dot: categoryColor('INJECTION') },
    { value: 'TABLET', km: 'ថ្នាំគ្រាប់', en: 'Pills', dot: categoryColor('TABLET') },
    { value: 'NARCOTIC', km: 'ឱសថមានសារធាតុញៀន', en: 'Narcotics', dot: categoryColor('NARCOTIC') },
    ...extra.map((c) => ({ value: c.code, km: c.name_kh, en: c.name, dot: categoryColor(c.code) })),
    { value: 'ALL', km: 'ទាំងអស់', en: 'All', dot: '#94a3b8' },
  ];
}

export function reportCategoryOptions(reportCode) {
  const all = allReportCategoryOptions();
  if (!reportCode) return all;
  const configured = reportTypeConfig(reportCode)?.category_options;
  if (!Array.isArray(configured) || !configured.length) return all;
  const allowed = new Set(configured);
  const filtered = all.filter((o) => allowed.has(o.value));
  return filtered.length ? filtered : all;
}

export function defaultReportCategory(reportCode, preferred = 'INJECTION,NARCOTIC') {
  const opts = reportCategoryOptions(reportCode);
  if (opts.some((o) => o.value === preferred)) return preferred;
  return opts[0]?.value || preferred;
}

export function CategorySelect({ reportCode, value, onChange, options }) {
  const { tr } = useLang();
  const list = options || reportCategoryOptions(reportCode);
  if (list.length <= 1) return null;
  return (
    <Select
      className="w-auto min-w-44"
      menuWidth={260}
      value={value}
      onChange={onChange}
      aria-label={tr('ប្រភេទឱសថ', 'Medicine type')}
      options={list.map((o) => ({ value: o.value, label: tr(o.km, o.en), dot: o.dot || '#94a3b8' }))}
    />
  );
}

export const categoryKm = (value) => allReportCategoryOptions().find((c) => c.value === value)?.km || '';
