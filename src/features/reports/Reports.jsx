import { Image } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader, Tabs } from '@/components/ui';
import Select from '@/components/ui/Select';
import { categoryColor, medicineCategories } from '@/lib/backend';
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
    { value: 'weekly', label: tr('ចំណូលចំណាយ និងសំណើឱសថ', 'Weekly request'), el: <WeeklyReport /> },
    { value: 'stock', label: tr('ចំណូល-ចំណាយ សម្ភារៈបរិក្ខាពេទ្យ-ឱសថប្រចាំថ្ងៃ', 'Daily stock'), el: <DailyStock /> },
    { value: 'daily-sheet', label: tr('ឱសថ បរិក្ខាពេទ្យ សំរាប់ឱសថយាម/ផ្នែកបច្ចេកទេស', 'Daily sheet (per patient)'), el: <DailySheet /> },
    { value: 'narcotic', label: tr('ប្រើប្រាស់ឱសថមានសារធាតុញៀន', 'Narcotics'), el: <NarcoticReport /> },
    { value: 'medicine', label: tr('ប្រើប្រាស់ឱសថ', 'By medicine'), el: <MedicineReport /> },
    { value: 'patient', label: tr('ប្រើប្រាស់ឱសថតាមអ្នកជំងឺ', 'By patient'), el: <PatientReport /> },
  ];
  const current = tabs.find((t) => t.value === tab) || tabs[0];
  return (
    <ReportLogoProvider value={showLogo}>
      <div>
        <PageHeader
          title={tr('របាយការណ៍', 'Reports')}
          subtitle={tr('គណនាដោយស្វ័យប្រវត្តិ — បោះពុម្ព ឬនាំចេញជា Excel', 'Calculated automatically — print or export to Excel')}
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
        <Tabs tabs={tabs} value={current.value} onChange={(v) => navigate(`/reports/${v}`)} />
        {current.el}
      </div>
    </ReportLogoProvider>
  );
}

/** Category choices used by the reports. Narcotics are injections, so they are included there. */
export const REPORT_CATEGORIES = [
  { value: 'INJECTION,NARCOTIC', km: 'ថ្នាំចាក់', en: 'Injections' },
  { value: 'TABLET', km: 'ថ្នាំគ្រាប់', en: 'Pills' },
  { value: 'NARCOTIC', km: 'ឱសថមានសារធាតុញៀន', en: 'Narcotics' },
  { value: 'INJECTION,TABLET,NARCOTIC', km: 'ទាំងអស់', en: 'All' },
];

export function reportCategoryOptions() {
  const cats = medicineCategories();
  const extra = cats.filter((c) => !['INJECTION', 'TABLET', 'NARCOTIC'].includes(c.code));
  const allCodes = (cats.length ? cats.map((c) => c.code) : ['INJECTION', 'TABLET', 'NARCOTIC']).join(',');
  return [
    { value: 'INJECTION,NARCOTIC', km: 'ថ្នាំចាក់', en: 'Injections', dot: categoryColor('INJECTION') },
    { value: 'TABLET', km: 'ថ្នាំគ្រាប់', en: 'Pills', dot: categoryColor('TABLET') },
    { value: 'NARCOTIC', km: 'ឱសថមានសារធាតុញៀន', en: 'Narcotics', dot: categoryColor('NARCOTIC') },
    ...extra.map((c) => ({ value: c.code, km: c.name_kh, en: c.name, dot: categoryColor(c.code) })),
    { value: allCodes, km: 'ទាំងអស់', en: 'All', dot: '#94a3b8' },
  ];
}

export function CategorySelect({ value, onChange, options }) {
  const { tr } = useLang();
  const list = options || reportCategoryOptions();
  return (
    <Select
      className="w-auto min-w-38"
      value={value}
      onChange={onChange}
      aria-label={tr('ប្រភេទឱសថ', 'Medicine type')}
      options={list.map((o) => ({ value: o.value, label: tr(o.km, o.en), dot: o.dot || '#94a3b8' }))}
    />
  );
}

export const categoryKm = (value) => reportCategoryOptions().find((c) => c.value === value)?.km || '';
