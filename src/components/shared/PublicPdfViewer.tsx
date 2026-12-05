import React, { useEffect, useMemo } from 'react';
import { Download, Printer, ExternalLink, FileText, ShieldCheck } from 'lucide-react';
import {
  decodeShareablePdfPayload,
  generateTabularPdfBlob,
  downloadPdfBlob
} from '../../lib/pdfGenerator';
import { printTabularReport } from '../../lib/printTabular';

interface PublicPdfViewerProps {
  token: string;
}

export const PublicPdfViewer: React.FC<PublicPdfViewerProps> = ({ token }) => {
  const payload = useMemo(() => decodeShareablePdfPayload(token), [token]);

  const pdfBlob = useMemo(() => {
    if (!payload) return null;
    return generateTabularPdfBlob(payload);
  }, [payload]);

  const pdfUrl = useMemo(() => {
    if (!pdfBlob) return '';
    return URL.createObjectURL(pdfBlob);
  }, [pdfBlob]);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  if (!payload || !pdfBlob) {
    return (
      <div className="min-h-screen bg-[#E7F0E9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#CBD6BA] shadow-lg p-7 text-center space-y-3">
          <FileText className="w-10 h-10 text-[#1D3B23] mx-auto" />
          <h2 className="text-lg font-black text-[#111D12]">Invalid or Incomplete Report Link</h2>
          <p className="text-xs text-[#2D4530]">
            This PDF link appears damaged or truncated. Please request a fresh copy from the hospital desk.
          </p>
          <a
            href="/"
            className="inline-block px-5 py-2 rounded-xl bg-[#1D3B23] text-white text-xs font-bold"
          >
            Go to HospitalOS Home
          </a>
        </div>
      </div>
    );
  }

  const handleDownload = () => {
    downloadPdfBlob(pdfBlob, payload.filename);
  };

  const handlePrint = () => {
    printTabularReport({
      hospitalName: payload.hospitalName,
      title: payload.title,
      subtitle: payload.subtitle,
      metaPairs: payload.metaPairs,
      columns: payload.columns.map(c => ({
        label: c.label,
        width: `${c.widthPct}%`,
        align: c.align
      })),
      rows: payload.rows,
      footerNote: payload.footerNote
    });
  };

  return (
    <div className="min-h-screen bg-[#EEF3EC] py-6 px-3 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Top Action Bar */}
        <div className="bg-[#1D3B23] text-white rounded-2xl p-4 sm:p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
              <FileText className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <p className="text-xs font-bold text-emerald-200 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{payload.hospitalName}</span>
              </p>
              <h1 className="text-base sm:text-lg font-black leading-snug">{payload.title}</h1>
              {payload.subtitle && (
                <p className="text-[11px] text-emerald-100/90 mt-0.5">{payload.subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#072112] text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open PDF</span>
            </a>
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 rounded-xl bg-white text-[#1D3B23] hover:bg-stone-100 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Clean Structured View (Works cleanly on every mobile & desktop screen) */}
        <div className="bg-white rounded-2xl border border-[#CBD6BA] shadow-sm p-4 sm:p-6 space-y-4">
          {payload.metaPairs && payload.metaPairs.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3.5 rounded-xl bg-[#FAFBF6] border border-[#DCE4D6] text-xs">
              {payload.metaPairs.map(([k, v], i) => (
                <div key={i}>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#2D4530]/75 block">{k}</span>
                  <span className="font-bold text-[#111D12]">{v}</span>
                </div>
              ))}
            </div>
          )}

          <div className="border border-[#DCE4D6] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#E5E8CE] text-[#111D12] text-[10.5px] font-black uppercase">
                <tr>
                  {payload.columns.map((c, i) => (
                    <th key={i} className={`py-2.5 px-3 ${c.align === 'right' ? 'text-right' : ''}`}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {payload.rows.map((row, rIdx) => (
                  <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-[#FAFBF6]' : 'bg-white'}>
                    {payload.columns.map((c, cIdx) => (
                      <td
                        key={cIdx}
                        className={`py-2.5 px-3 font-medium text-[#111D12] ${c.align === 'right' ? 'text-right' : ''}`}
                      >
                        {String(row[cIdx] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {payload.footerNote && (
            <p className="text-xs font-semibold text-[#2D4530] bg-[#F4F7EE] px-3.5 py-2.5 rounded-xl border border-[#DCE4D6]">
              {payload.footerNote}
            </p>
          )}
        </div>

        {/* Embedded A4 PDF Preview on Desktop */}
        <div className="hidden md:block bg-white rounded-2xl border border-[#CBD6BA] shadow-sm overflow-hidden">
          <div className="px-4 py-2.5 bg-[#FAFBF6] border-b border-[#DCE4D6] flex items-center justify-between text-xs font-bold text-[#2D4530]">
            <span>Official A4 PDF Document Preview ({payload.filename})</span>
          </div>
          <iframe
            src={pdfUrl}
            title={payload.filename}
            className="w-full h-[640px] border-0"
          />
        </div>
      </div>
    </div>
  );
};
