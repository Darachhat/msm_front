import { BookOpen, ClipboardList, FileText, LayoutDashboard, Pill, Search, Settings, Users, ZoomIn } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '@/app/LangContext';
import { Modal, PageHeader } from '@/components/ui';
import { useSystemAssets } from '@/lib/assets';

function GuideScreenshot({ src, alt, caption, onZoom }) {
  const { tr } = useLang();
  const [missing, setMissing] = useState(false);

  if (missing) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
        <BookOpen className="mb-2 h-7 w-7 text-slate-400" />
        <p className="text-sm font-medium text-slate-600">{caption}</p>
        <p className="mt-1 font-mono text-xs text-slate-400">public{src}</p>
        <p className="mt-2 text-xs text-slate-500">
          {tr('រូបភាពនឹងបង្ហាញនៅទីនេះនៅពេលមានឯកសារ។', 'Screenshot will appear here once the image file is added.')}
        </p>
      </div>
    );
  }

  return (
    <figure className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
      <button
        type="button"
        onClick={() => onZoom({ src, alt, caption })}
        className="group relative block w-full cursor-zoom-in overflow-hidden bg-white text-left"
      >
        <img src={src} alt={alt} onError={() => setMissing(true)} className="h-auto w-full object-cover transition duration-200 group-hover:scale-[1.01]" />
        <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/75 px-2.5 py-1 text-xs font-medium text-white opacity-0 backdrop-blur-xs transition group-hover:opacity-100">
          <ZoomIn className="h-3.5 w-3.5" /> {tr('ពង្រីក', 'Zoom')}
        </span>
      </button>
      {caption && <figcaption className="border-t border-slate-200 px-3.5 py-2 text-xs text-slate-500">{caption}</figcaption>}
    </figure>
  );
}

export default function UserGuide() {
  const { tr } = useLang();
  const assets = useSystemAssets();
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState('dashboard');
  const [zoomed, setZoomed] = useState(null);

  const sections = useMemo(
    () => [
      {
        id: 'dashboard',
        icon: LayoutDashboard,
        to: '/',
        title: tr('១. ផ្ទាំងគ្រប់គ្រង (Dashboard)', '1. Dashboard Overview'),
        summary: tr(
          'តាមដានស្ថានភាពស្តុកសរុប ឱសថជិតអស់ អស់ស្តុក និងការប្រើប្រាស់ប្រចាំថ្ងៃ។',
          'Monitor overall stock health, low/out-of-stock alerts, near-expiry batches, and daily dispensing trends.',
        ),
        steps: [
          tr('មើលកាតសង្ខេបខាងលើសម្រាប់ចំនួនឱសថសរុប ស្តុកជិតអស់ និងឱសថជិតផុតកំណត់។', 'Check the top summary cards for total medicines, low stock, out of stock, and expiring items.'),
          tr('ចុចលើកាតណាមួយដើម្បីលោតទៅកាន់បញ្ជីឱសថដែលបានត្រងរួចជាស្រេច។', 'Click any status card to jump directly to the filtered Medicines list.'),
        ],
        screenshots: [
          {
            src: assets.GUIDE_DASHBOARD,
            alt: tr('ផ្ទាំងគ្រប់គ្រង', 'Dashboard screen'),
            caption: tr('ផ្ទាំងគ្រប់គ្រងសង្ខេបស្ថានភាពស្តុក និងក្រាហ្វប្រើប្រាស់', 'Dashboard overview with stock KPIs and usage charts'),
          },
        ],
      },
      {
        id: 'medicines',
        icon: Pill,
        to: '/medicines',
        title: tr('២. ការគ្រប់គ្រងឱសថ និងស្តុក (Medicines)', '2. Medicines & Stock Management'),
        summary: tr(
          'គ្រប់គ្រងបញ្ជីឱសថតាមប្រភេទ បញ្ចូលស្តុកថ្មី និងតាមដានលំដាប់ផុតកំណត់ (FEFO)។',
          'Manage medicines by category, add new stock batches, and track First-Expiry-First-Out (FEFO) balances.',
        ),
        steps: [
          tr('ជ្រើសរើសប្រភេទឱសថ (ថ្នាំចាក់ ថ្នាំគ្រាប់ ឱសថមានសារធាតុញៀន) តាមផ្ទាំងខាងលើ។', 'Switch between medicine categories (Injections, Tablets, Narcotics) using the top tabs.'),
          tr('ប្រើប៊ូតុងស្ថានភាព (មានក្នុងស្តុក ជិតអស់ អស់ស្តុក ជិតផុតកំណត់) ឬស្វែងរកតាមឈ្មោះ/កូដ។', 'Filter quickly with status chips (In stock, Low, Out, Expiring) or search by name, code, form, or strength.'),
          tr('ចុចលើជួរឱសថដើម្បីមើលបាច់ស្តុកលម្អិត ឬចុច + ដើម្បីបញ្ចូលស្តុកថ្មី។', 'Click any row to inspect batch expiry details, or click + to record new stock in.'),
        ],
        screenshots: [
          {
            src: assets.GUIDE_MEDICINES,
            alt: tr('បញ្ជីឱសថ', 'Medicines table'),
            caption: tr('តារាងឱសថជាមួយតម្រងស្ថានភាព និងស្តុកប្រើបាន', 'Medicines table with status filter chips, usable stock, and expiry badges'),
          },
        ],
      },
      {
        id: 'patients',
        icon: Users,
        to: '/patients',
        title: tr('៣. អ្នកជំងឺ (Patients)', '3. Patients'),
        summary: tr(
          'កត់ត្រាព័ត៌មានអ្នកជំងឺ និងប្រវត្តិការប្រើប្រាស់ឱសថប្រចាំថ្ងៃរបស់អ្នកជំងឺម្នាក់ៗ។',
          'Manage patient profiles and view each patient’s prescription and dispensing history.',
        ),
        steps: [
          tr('ចុច "បន្ថែមអ្នកជំងឺ" ដើម្បីបង្កើតកំណត់ត្រាថ្មី ឬស្វែងរកតាមឈ្មោះ/លេខកូដ។', 'Click "Add patient" to register a new patient or search by name/code.'),
          tr('ចុចលើអ្នកជំងឺដើម្បីមើលព័ត៌មានលម្អិត និងប្រវត្តិទទួលឱសថ។', 'Click a patient row to open their detail view and medicine usage history.'),
        ],
        screenshots: [
          {
            src: assets.GUIDE_PATIENTS,
            alt: tr('បញ្ជីអ្នកជំងឺ', 'Patients list'),
            caption: tr('ទំព័រគ្រប់គ្រងបញ្ជីអ្នកជំងឺ', 'Patients directory and quick search'),
          },
        ],
      },
      {
        id: 'usage',
        icon: ClipboardList,
        to: '/usage',
        title: tr('៤. ការប្រើប្រាស់ឱសថ (Usage)', '4. Daily Usage & Dispensing'),
        summary: tr(
          'កត់ត្រាការបើកឱសថប្រចាំថ្ងៃជូនអ្នកជំងឺ និងពិនិត្យការចាត់ចែងស្វ័យប្រវត្តិ។',
          'Record daily medicine dispensing per patient and review auto-assigned daily usage.',
        ),
        steps: [
          tr('ប្រើទម្រង់កត់ត្រាការប្រើប្រាស់ដើម្បីជ្រើសរើសអ្នកជំងឺ ឱសថ និងបរិមាណ។', 'Record dispensing entries by selecting patient, medicine, shift, and quantity.'),
          tr('ប្រព័ន្ធនឹងកាត់ស្តុកដោយស្វ័យប្រវត្តិតាមបាច់ដែលផុតកំណត់មុនគេ (FEFO)។', 'Quantities are deducted automatically from the nearest-expiry batch first (FEFO).'),
        ],
        screenshots: [
          {
            src: assets.GUIDE_USAGE,
            alt: tr('ការប្រើប្រាស់ឱសថ', 'Usage page'),
            caption: tr('ទំព័រកត់ត្រា និងតាមដានការប្រើប្រាស់ឱសថ', 'Daily usage tracking and grouped/table views'),
          },
        ],
      },
      {
        id: 'reports',
        icon: FileText,
        to: '/reports',
        title: tr('៥. របាយការណ៍ និងនាំចេញ (Reports)', '5. Reports, Print & Excel Export'),
        summary: tr(
          'បង្កើតរបាយការណ៍ប្រចាំសប្តាហ៍ ប្រចាំថ្ងៃ ឱសថមានសារធាតុញៀន តាមឱសថ និងតាមអ្នកជំងឺ ព្រមទាំងបោះពុម្ព ឬនាំចេញជា Excel។',
          'Generate Weekly Request, Daily Stock, Daily Sheet, Narcotics, By Medicine, and By Patient reports with A4 print and Excel export.',
        ),
        steps: [
          tr('ជ្រើសរើសប្រភេទរបាយការណ៍ពីផ្ទាំងខាងលើ (សំណើប្រចាំសប្តាហ៍ ស្តុកប្រចាំថ្ងៃ ឱសថប្រចាំថ្ងៃ ។ល។)។', 'Select the report tab (Weekly request, Daily stock, Daily sheet, Narcotics, By medicine, or By patient).'),
          tr('កំណត់កាលបរិច្ឆេទ និងប្រភេទឱសថ រួចចុចលើជួរក្នុងតារាងដើម្បីគូសបញ្ជាក់ពេលពិនិត្យ។', 'Choose the date range and medicine category; click any table row to highlight it while reviewing.'),
          tr('ចុច "បោះពុម្ព" ដើម្បីបោះពុម្ពទម្រង់ក្រដាស A4 ឬ "Excel" ដើម្បីទាញយកឯកសារ .xlsx។', 'Click "Print" for formatted A4 landscape printing or "Excel" to download an .xlsx spreadsheet.'),
        ],
        screenshots: [
          {
            src: assets.GUIDE_REPORTS_WEEKLY,
            alt: tr('របាយការណ៍សំណើប្រចាំសប្តាហ៍', 'Weekly request report'),
            caption: tr('សំណើប្រចាំសប្តាហ៍ (/reports/weekly)', 'Weekly Request report (/reports/weekly)'),
          },
          {
            src: assets.GUIDE_REPORTS_STOCK,
            alt: tr('របាយការណ៍ស្តុកប្រចាំថ្ងៃ', 'Daily stock report'),
            caption: tr('ស្តុកប្រចាំថ្ងៃ (/reports/stock)', 'Daily Stock report (/reports/stock)'),
          },
          {
            src: assets.GUIDE_REPORTS_DAILY_SHEET,
            alt: tr('ឱសថប្រចាំថ្ងៃតាមអ្នកជំងឺ', 'Daily sheet report'),
            caption: tr('ឱសថប្រចាំថ្ងៃ តាមអ្នកជំងឺ (/reports/daily-sheet)', 'Daily Sheet per patient (/reports/daily-sheet)'),
          },
          {
            src: assets.GUIDE_REPORTS_NARCOTIC,
            alt: tr('របាយការណ៍ឱសថមានសារធាតុញៀន', 'Narcotics report'),
            caption: tr('ឱសថមានសារធាតុញៀន (/reports/narcotic)', 'Narcotics report (/reports/narcotic)'),
          },
          {
            src: assets.GUIDE_REPORTS_MEDICINE,
            alt: tr('របាយការណ៍តាមឱសថ', 'By medicine report'),
            caption: tr('តាមឱសថ (/reports/medicine)', 'By Medicine report (/reports/medicine)'),
          },
          {
            src: assets.GUIDE_REPORTS_PATIENT,
            alt: tr('របាយការណ៍តាមអ្នកជំងឺ', 'By patient report'),
            caption: tr('តាមអ្នកជំងឺ (/reports/patient)', 'By Patient report (/reports/patient)'),
          },
        ],
      },
      {
        id: 'settings',
        icon: Settings,
        to: '/settings',
        title: tr('៦. ការកំណត់ (Settings)', '6. Settings & Administration'),
        summary: tr(
          'គ្រប់គ្រងអ្នកប្រើប្រាស់ តួនាទី ប្រភេទឱសថ វេនការងារ និងរូបរាងប្រព័ន្ធ។',
          'Configure users, roles/permissions, medicine types, shifts, report settings, and UI theme preferences.',
        ),
        steps: [
          tr('កំណត់គណនី និងសិទ្ធិអ្នកប្រើប្រាស់តាមតួនាទី។', 'Manage user accounts and role-based module permissions.'),
          tr('ប្រើរូបតំណាងកំណត់រូបរាងនៅរបារខាងលើដើម្បីប្ដូរពណ៌ ទំហំអក្សរ និងប្រភេទម៉ឺនុយ។', 'Use the top-bar preferences drawer to customize theme style, font size, and menu layout.'),
        ],
        screenshots: [
          {
            src: assets.GUIDE_SETTINGS,
            alt: tr('ទំព័រការកំណត់', 'Settings page'),
            caption: tr('ការកំណត់ប្រព័ន្ធ និងសិទ្ធិអ្នកប្រើប្រាស់', 'System settings and access control'),
          },
        ],
      },
    ],
    [tr, assets],
  );

  const visibleSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sections;
    return sections.filter(
      (s) => s.title.toLowerCase().includes(q) || s.summary.toLowerCase().includes(q) || s.steps.some((st) => st.toLowerCase().includes(q)),
    );
  }, [sections, query]);

  return (
    <div>
      <PageHeader
        title={tr('មគ្គុទ្ទេសក៍អ្នកប្រើប្រាស់', 'User Guideline')}
        subtitle={tr('សេចក្តីណែនាំលម្អិតអំពីការប្រើប្រាស់ប្រព័ន្ធគ្រប់គ្រងស្តុកឱសថ', 'Step-by-step documentation with screen previews for every module')}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="card sticky top-20 space-y-3 p-4">
            <div className="relative">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="input pl-9"
                placeholder={tr('ស្វែងរកក្នុងមគ្គុទ្ទេសក៍...', 'Search guide...')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <nav className="space-y-1">
              {sections.map(({ id, icon: Icon, title }) => {
                const active = activeId === id;
                return (
                  <a
                    key={id}
                    href={`#${id}`}
                    onClick={() => setActiveId(id)}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active ? 'bg-[var(--app-primary,#1D2971)] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{title}</span>
                  </a>
                );
              })}
            </nav>
          </div>
        </aside>

        <div className="space-y-6 lg:col-span-9">
          {visibleSections.map(({ id, icon: Icon, to, title, summary, steps, screenshots }) => (
            <section key={id} id={id} className="card scroll-mt-20 space-y-4 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[var(--app-primary,#1D2971)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{title}</h2>
                    <p className="text-sm text-slate-500">{summary}</p>
                  </div>
                </div>
                <Link to={to} className="btn-secondary text-xs">
                  {tr('បើកទំព័រនេះ', 'Open page')}
                </Link>
              </div>

              <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
                {steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>

              <div className={`grid grid-cols-1 gap-4 ${screenshots.length > 1 ? 'md:grid-cols-2' : ''}`}>
                {screenshots.map((shot) => (
                  <GuideScreenshot key={shot.src} {...shot} onZoom={setZoomed} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <Modal open={!!zoomed} onClose={() => setZoomed(null)} title={zoomed?.caption || zoomed?.alt} size="xl">
        {zoomed && <img src={zoomed.src} alt={zoomed.alt} className="w-full rounded-lg border border-slate-200" />}
      </Modal>
    </div>
  );
}
