import { createContext, useContext } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { ORG } from '@/config/org';
import { useLang } from '@/app/LangContext';
import { reportTypeConfig } from '@/lib/backend';
import { useSystemAsset } from '@/lib/assets';
import { exportTableToExcel } from '@/lib/exportExcel';

const ReportLogoContext = createContext(false);
export const ReportLogoProvider = ReportLogoContext.Provider;
export const useReportLogo = () => useContext(ReportLogoContext);

/** Header block used on the printed reports (same layout as the paper templates). */
export function ReportHeader({ kingdom = false, title, subtitle, refNo, left = 'full', logo }) {
  const defaultLogo = useReportLogo();
  const logoSrc = useSystemAsset('APP_LOGO', '/logo.png');
  const showLogo = logo ?? defaultLogo;
  return (
    <div className="mb-3">
      {kingdom && (
        <div className="moul mb-2 text-center leading-7">
          <div className="text-[15px]">{ORG.kingdom}</div>
          <div className="text-[14px]">{ORG.motto}</div>
        </div>
      )}
      <div className="inline-block text-left">
        {showLogo && (
          <div className="mb-2 flex justify-center">
            <img src={logoSrc} alt={ORG.hospital} className="h-14 w-14 object-contain" />
          </div>
        )}
        <div className="moul leading-6 text-[13px]">
          {left === 'full' && <div>{ORG.ministry}</div>}
          <div>{ORG.hospital}</div>
          <div>{ORG.department}</div>
          {refNo && <div className="font-sans">លេខ៖{refNo}</div>}
        </div>
      </div>
      {title && <h2 className="report-title mt-2 text-center">{title}</h2>}
      {subtitle && <div className="mt-1 text-center text-[13px]">{subtitle}</div>}
    </div>
  );
}

/** Row of signature captions under a report (stepped from lower-left to top-right). */
export function Signatures({ names, place, align = 'between' }) {
  const step = names.length <= 2 ? 40 : names.length <= 3 ? 32 : 16;
  const alignCls = align === 'right' ? 'justify-end gap-28' : 'justify-between gap-4';
  return (
    <div className={`mt-6 flex items-start ${alignCls} px-8 text-center text-[13px]`}>
      {names.map((n, i) => (
        <div key={i} style={{ marginTop: `${(names.length - 1 - i) * step}px` }} className={`min-w-[100px] pb-16 ${i === 0 ? 'moul' : ''}`}>
          {i === names.length - 1 && place && <div className="mb-1">{place}</div>}
          <div>{n}</div>
        </div>
      ))}
    </div>
  );
}

export function ReportActions({ reportCode, tableRef, extraSheets, filename, printTitle, children }) {
  const { tr } = useLang();
  const cfg = reportCode ? reportTypeConfig(reportCode) : null;
  const allowPrint = cfg?.allow_print !== false;
  const allowExcel = cfg?.allow_excel !== false;
  const handlePrint = () => {
    if (!printTitle) return window.print();
    const prev = document.title;
    document.title = printTitle;
    const restore = () => {
      document.title = prev;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
    setTimeout(restore, 1000);
  };
  const handleExcel = () => {
    const resolved = extraSheets?.map((s) => ({ table: s.ref?.current, name: s.name })) || [];
    return exportTableToExcel(tableRef.current, filename, 'Report', resolved);
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      {children}
      {tableRef && allowExcel && (
        <button type="button" className="btn-secondary" onClick={handleExcel}>
          <FileSpreadsheet className="h-4 w-4" /> Excel
        </button>
      )}
      {allowPrint && (
        <button type="button" className="btn-primary" onClick={handlePrint}>
          <Printer className="h-4 w-4" /> {tr('បោះពុម្ព', 'Print')}
        </button>
      )}
    </div>
  );
}

/** White "paper" wrapper for a report; scrolls horizontally on small screens. */
export function Sheet({ children }) {
  const { tr } = useLang();
  const handleClick = (e) => {
    if (e.target.closest('input, button, a, select, textarea, label')) return;
    const row = e.target.closest('.report-table tbody tr');
    if (!row) return;
    const table = row.closest('.report-table');
    const wasActive = row.classList.contains('row-active');
    table?.querySelectorAll('tbody tr.row-active').forEach((r) => r.classList.remove('row-active'));
    if (!wasActive) row.classList.add('row-active');
  };
  return (
    <div>
      <div className="no-print mb-1.5 text-center text-[11px] text-slate-400 md:hidden">
        {tr('← អូសឆ្វេង-ស្តាំ ដើម្បីមើលតារាងរបាយការណ៍ពេញ →', '← Swipe horizontally to view full report sheet →')}
      </div>
      <div className="print-area table-scroll-x bg-white" onClick={handleClick}>
        <div className="report-sheet min-w-[900px]">{children}</div>
      </div>
    </div>
  );
}
