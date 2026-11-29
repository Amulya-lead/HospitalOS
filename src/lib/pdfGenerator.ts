export interface PdfColumn {
  label: string;
  widthPct: number;
  align?: 'left' | 'right';
}

export interface PdfReportOptions {
  hospitalName: string;
  title: string;
  subtitle?: string;
  metaPairs?: Array<[string, string]>;
  columns: PdfColumn[];
  rows: Array<Array<string | number>>;
  footerNote?: string;
}

function pdfEscape(str: string): string {
  // Strip non-ASCII characters (like ₹) to ASCII-safe equivalents for standard Type1 Helvetica
  const ascii = String(str ?? '')
    .replace(/₹/g, 'Rs.')
    .replace(/•/g, '-')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = String(text ?? '').trim();
  if (!clean) return [''];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current ? current.length + 1 : 0) + w.length <= maxChars) {
      current = current ? `${current} ${w}` : w;
    } else {
      if (current) lines.push(current);
      current = w.length > maxChars ? w.slice(0, maxChars) : w;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

/**
 * Generates a clean, crisp, single- or multi-page A4 PDF (PDF 1.4) Blob client-side with zero dependencies.
 */
export function generateTabularPdfBlob(opts: PdfReportOptions): Blob {
  const pageW = 595.28; // A4 pt
  const pageH = 841.89;
  const margin = 40;
  const contentW = pageW - margin * 2;

  const pagesCmds: string[][] = [];
  let cmds: string[] = [];
  let y = pageH - margin;

  const startNewPage = (isFirst: boolean) => {
    if (!isFirst) {
      pagesCmds.push(cmds);
    }
    cmds = [];
    y = pageH - margin;

    // Header band
    cmds.push('0.114 0.231 0.137 rg'); // #1D3B23
    cmds.push(`${margin} ${y - 46} ${contentW} 46 re f`);
    cmds.push('1 1 1 rg');
    cmds.push(`BT /F2 15 Tf ${margin + 14} ${y - 22} Td (${pdfEscape(opts.hospitalName)}) Tj ET`);
    cmds.push(`BT /F1 9.5 Tf ${margin + 14} ${y - 37} Td (${pdfEscape(opts.title)}) Tj ET`);
    const dateStr = `Date: ${new Date().toLocaleDateString()}`;
    cmds.push(`BT /F1 8.5 Tf ${pageW - margin - 105} ${y - 22} Td (${pdfEscape(dateStr)}) Tj ET`);
    y -= 60;

    if (isFirst && opts.subtitle) {
      cmds.push('0.18 0.27 0.19 rg');
      for (const line of wrapText(opts.subtitle, 92)) {
        cmds.push(`BT /F1 9 Tf ${margin} ${y} Td (${pdfEscape(line)}) Tj ET`);
        y -= 13;
      }
      y -= 4;
    }

    if (isFirst && opts.metaPairs && opts.metaPairs.length > 0) {
      const boxH = Math.ceil(opts.metaPairs.length / 2) * 18 + 10;
      cmds.push('0.96 0.97 0.94 rg');
      cmds.push(`${margin} ${y - boxH} ${contentW} ${boxH} re f`);
      cmds.push('0.80 0.84 0.73 RG 0.7 w');
      cmds.push(`${margin} ${y - boxH} ${contentW} ${boxH} re S`);

      let my = y - 15;
      for (let i = 0; i < opts.metaPairs.length; i += 2) {
        const [k1, v1] = opts.metaPairs[i];
        cmds.push('0.07 0.11 0.07 rg');
        cmds.push(`BT /F2 8.5 Tf ${margin + 10} ${my} Td (${pdfEscape(k1)}: ) Tj ET`);
        cmds.push(`BT /F1 8.5 Tf ${margin + 88} ${my} Td (${pdfEscape(v1)}) Tj ET`);
        if (opts.metaPairs[i + 1]) {
          const [k2, v2] = opts.metaPairs[i + 1];
          const midX = margin + contentW / 2 + 6;
          cmds.push(`BT /F2 8.5 Tf ${midX} ${my} Td (${pdfEscape(k2)}: ) Tj ET`);
          cmds.push(`BT /F1 8.5 Tf ${midX + 78} ${my} Td (${pdfEscape(v2)}) Tj ET`);
        }
        my -= 18;
      }
      y -= boxH + 12;
    }

    // Draw table header
    cmds.push('0.90 0.91 0.81 rg'); // #E5E8CE
    cmds.push(`${margin} ${y - 20} ${contentW} 20 re f`);
    cmds.push('0.114 0.231 0.137 RG 0.8 w');
    cmds.push(`${margin} ${y - 20} ${contentW} 20 re S`);
    cmds.push('0.07 0.11 0.07 rg');

    let colX = margin;
    for (const col of opts.columns) {
      const colW = (col.widthPct / 100) * contentW;
      const textX = col.align === 'right' ? Math.max(colX + 4, colX + colW - col.label.length * 4.8 - 6) : colX + 6;
      cmds.push(`BT /F2 8 Tf ${textX.toFixed(1)} ${y - 13} Td (${pdfEscape(col.label.toUpperCase())}) Tj ET`);
      colX += colW;
    }
    y -= 20;
  };

  startNewPage(true);

  // Table rows
  for (let rIdx = 0; rIdx < opts.rows.length; rIdx++) {
    const row = opts.rows[rIdx];
    const wrappedCells = opts.columns.map((col, cIdx) => {
      const colW = (col.widthPct / 100) * contentW;
      const maxChars = Math.max(8, Math.floor((colW - 10) / 4.6));
      return wrapText(String(row[cIdx] ?? ''), maxChars);
    });
    const maxLines = Math.max(1, ...wrappedCells.map(lines => lines.length));
    const rowH = maxLines * 12 + 8;

    if (y - rowH < margin + 50) {
      startNewPage(false);
    }

    if (rIdx % 2 === 1) {
      cmds.push('0.98 0.99 0.97 rg');
      cmds.push(`${margin} ${y - rowH} ${contentW} ${rowH} re f`);
    }
    cmds.push('0.80 0.84 0.73 RG 0.5 w');
    cmds.push(`${margin} ${y - rowH} ${contentW} ${rowH} re S`);

    let colX = margin;
    for (let cIdx = 0; cIdx < opts.columns.length; cIdx++) {
      const col = opts.columns[cIdx];
      const colW = (col.widthPct / 100) * contentW;
      if (cIdx > 0) {
        cmds.push(`${colX.toFixed(1)} ${y} m ${colX.toFixed(1)} ${y - rowH} l S`);
      }
      const lines = wrappedCells[cIdx];
      cmds.push('0.07 0.11 0.07 rg');
      lines.forEach((line, lIdx) => {
        const textX =
          col.align === 'right'
            ? Math.max(colX + 4, colX + colW - line.length * 4.5 - 6)
            : colX + 6;
        const textY = y - 13 - lIdx * 12;
        cmds.push(`BT /F1 8.5 Tf ${textX.toFixed(1)} ${textY.toFixed(1)} Td (${pdfEscape(line)}) Tj ET`);
      });
      colX += colW;
    }

    y -= rowH;
  }

  if (opts.footerNote) {
    y -= 16;
    if (y < margin + 25) {
      startNewPage(false);
    }
    cmds.push('0.18 0.27 0.19 rg');
    for (const line of wrapText(opts.footerNote, 94)) {
      cmds.push(`BT /F2 8.5 Tf ${margin} ${y} Td (${pdfEscape(line)}) Tj ET`);
      y -= 12;
    }
  }

  // Page footer
  cmds.push('0.45 0.50 0.45 rg');
  cmds.push(`BT /F1 7.5 Tf ${margin} ${margin - 18} Td (${pdfEscape(`Generated by ${opts.hospitalName} | Official Clinical PDF`)}) Tj ET`);
  pagesCmds.push(cmds);

  // Assemble PDF 1.4 objects
  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const font1Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const font2Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds: number[] = [];
  const pagesPlaceholderId = addObj(''); // filled after page objects

  for (const pCmds of pagesCmds) {
    const streamData = pCmds.join('\n');
    const contentId = addObj(`<< /Length ${streamData.length} >>\nstream\n${streamData}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesPlaceholderId} 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 ${font1Id} 0 R /F2 ${font2Id} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[pagesPlaceholderId - 1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesPlaceholderId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${offsets[i].toString().padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function downloadPdfBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function sharePdfToWhatsApp(
  opts: PdfReportOptions & { rawPhone?: string; filename: string }
): Promise<'downloaded_and_opened'> {
  const blob = generateTabularPdfBlob(opts);
  const safeName = opts.filename.endsWith('.pdf') ? opts.filename : `${opts.filename}.pdf`;

  downloadPdfBlob(blob, safeName);
  const digits = (opts.rawPhone || '').replace(/\D/g, '');
  const waNumber = digits.length === 10 ? `91${digits}` : digits;

  const metaLines = (opts.metaPairs || []).map(([k, v]) => `${k}: ${v}`).join('\n');
  const rowLines = opts.rows
    .slice(0, 15)
    .map(r => `• ${r.filter(c => String(c ?? '').trim() !== '').join(' | ')}`)
    .join('\n');
  const summaryText = [
    `*${opts.hospitalName}*`,
    `*${opts.title}*`,
    opts.subtitle ? opts.subtitle : '',
    metaLines,
    rowLines ? `\n${rowLines}` : '',
    opts.footerNote ? `\n${opts.footerNote}` : '',
    `\n(PDF saved: ${safeName})`
  ]
    .filter(Boolean)
    .join('\n');

  const waUrl = waNumber
    ? `https://web.whatsapp.com/send?phone=${waNumber}&text=${encodeURIComponent(summaryText)}`
    : `https://web.whatsapp.com/send?text=${encodeURIComponent(summaryText)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
  return 'downloaded_and_opened';
}
