import { getSupabaseClient } from './supabase';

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

export interface WhatsAppApiConfig {
  provider: 'none' | 'meta_cloud' | 'ultramsg';
  phoneNumberId?: string;
  accessToken?: string;
  instanceId?: string;
  ultraToken?: string;
}

export function loadWhatsAppApiConfig(tenantId: string): WhatsAppApiConfig {
  try {
    const raw = localStorage.getItem(`hospitalos_whatsapp_api__${tenantId || 'default'}`);
    if (raw) return JSON.parse(raw);
  } catch { }
  return { provider: 'none' };
}

export function saveWhatsAppApiConfig(tenantId: string, cfg: WhatsAppApiConfig): void {
  try {
    localStorage.setItem(`hospitalos_whatsapp_api__${tenantId || 'default'}`, JSON.stringify(cfg));
  } catch { }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      resolve(res.includes(',') ? res.split(',')[1] : res);
    };
    reader.onerror = () => reject(new Error('Failed to encode PDF'));
    reader.readAsDataURL(blob);
  });
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm + '='.repeat((4 - (norm.length % 4)) % 4);
  const bin = atob(pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

const PUBLIC_WEB_URL_STORAGE_KEY = 'hospitalos_public_web_url';

function normalizeHttpsOrigin(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withProto);
    if (u.protocol !== 'https:') return null;
    if (/^(localhost|127\.0\.0\.1)$/i.test(u.hostname)) return null;
    return u.origin;
  } catch {
    return null;
  }
}

export function getPublicShareOrigin(): string | null {
  if (typeof window === 'undefined') return null;
  const currentOrigin = normalizeHttpsOrigin(window.location.origin || '');
  if (currentOrigin) {
    try {
      localStorage.setItem(PUBLIC_WEB_URL_STORAGE_KEY, currentOrigin);
    } catch {}
    return currentOrigin;
  }

  const metaEnv = (import.meta as any).env || {};
  const envWebUrl = normalizeHttpsOrigin(String(metaEnv.VITE_PUBLIC_WEB_URL || ''));
  if (envWebUrl) {
    return envWebUrl;
  }

  try {
    const saved = normalizeHttpsOrigin(localStorage.getItem(PUBLIC_WEB_URL_STORAGE_KEY) || '');
    if (saved) return saved;
  } catch {}

  return null;
}

export function buildShareablePdfUrl(
  opts: PdfReportOptions,
  safeName: string
): string | null {
  const origin = getPublicShareOrigin();
  if (!origin) return null;
  try {
    const compact = {
      h: opts.hospitalName,
      t: opts.title,
      s: opts.subtitle,
      m: opts.metaPairs,
      c: opts.columns.map(col => [col.label, col.widthPct, col.align === 'right' ? 1 : 0]),
      r: opts.rows.slice(0, 30),
      f: opts.footerNote,
      n: safeName
    };
    const token = toBase64Url(JSON.stringify(compact));
    if (token.length > 3500) return null;
    return `${origin}/?pdf=${token}`;
  } catch {
    return null;
  }
}

export function decodeShareablePdfPayload(
  token: string
): (PdfReportOptions & { filename: string }) | null {
  try {
    const parsed = JSON.parse(fromBase64Url(token));
    if (!parsed || !parsed.t || !Array.isArray(parsed.c) || !Array.isArray(parsed.r)) {
      return null;
    }
    return {
      hospitalName: String(parsed.h || 'HospitalOS'),
      title: String(parsed.t),
      subtitle: parsed.s ? String(parsed.s) : undefined,
      metaPairs: Array.isArray(parsed.m) ? parsed.m : undefined,
      columns: parsed.c.map((col: any) => ({
        label: String(col[0] || ''),
        widthPct: Number(col[1] || 25),
        align: col[2] ? 'right' : 'left'
      })),
      rows: parsed.r,
      footerNote: parsed.f ? String(parsed.f) : undefined,
      filename: String(parsed.n || 'HospitalOS_Report.pdf')
    };
  } catch {
    return null;
  }
}

export async function uploadPdfToSupabaseStorage(
  blob: Blob,
  safeName: string,
  tenantId?: string
): Promise<{ publicUrl: string | null; errorMsg: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { publicUrl: null, errorMsg: 'Supabase client not configured' };
  }
  const safeTenant = (tenantId || localStorage.getItem('hospital_current_tenant_id') || 'default')
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanFile = safeName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectPath = `${safeTenant}/${Date.now()}_${cleanFile}`;

  try {
    const { error } = await supabase.storage
      .from('reports')
      .upload(objectPath, blob, {
        contentType: 'application/pdf',
        cacheControl: '3600',
        upsert: true
      });
    if (error) {
      return { publicUrl: null, errorMsg: error.message };
    }
    const { data } = supabase.storage.from('reports').getPublicUrl(objectPath);
    return { publicUrl: data?.publicUrl || null, errorMsg: null };
  } catch (err: any) {
    return { publicUrl: null, errorMsg: err?.message || 'Storage upload failed' };
  }
}

function buildWhatsAppSummaryText(
  opts: PdfReportOptions,
  safeName: string,
  directPdfUrl?: string | null
): string {
  const lines: string[] = [
    `*${opts.hospitalName}*`,
    `*${opts.title}*`
  ];
  if (opts.subtitle) lines.push(opts.subtitle);
  if (opts.metaPairs && opts.metaPairs.length > 0) {
    lines.push('');
    for (const [k, v] of opts.metaPairs) {
      lines.push(`• *${k}:* ${v}`);
    }
  }
  if (opts.rows && opts.rows.length > 0) {
    lines.push('');
    for (const r of opts.rows.slice(0, 15)) {
      const cols = r.map(c => String(c ?? '').trim()).filter(Boolean);
      if (cols.length >= 2) {
        lines.push(`- ${cols[0]}: *${cols[1]}*${cols.length > 2 ? ` (${cols[cols.length - 1]})` : ''}`);
      } else if (cols.length === 1) {
        lines.push(`- ${cols[0]}`);
      }
    }
  }
  if (opts.footerNote) {
    lines.push('');
    lines.push(opts.footerNote);
  }
  const shareUrl = directPdfUrl || buildShareablePdfUrl(opts, safeName);
  lines.push('');
  if (shareUrl) {
    lines.push(`Open / Download PDF (${safeName}):`);
    lines.push(shareUrl);
  } else {
    lines.push(`Report PDF: ${safeName}`);
  }
  return lines.join('\n');
}

export async function sharePdfToWhatsApp(
  opts: PdfReportOptions & { rawPhone?: string; filename: string; tenantId?: string }
): Promise<'sent_via_api' | 'opened_pdf_link' | 'needs_setup'> {
  const blob = generateTabularPdfBlob(opts);
  const safeName = opts.filename.endsWith('.pdf') ? opts.filename : `${opts.filename}.pdf`;
  let digits = (opts.rawPhone || '').replace(/\D/g, '');
  if (!digits) {
    const entered = window.prompt('Enter patient WhatsApp phone number (10-digit mobile or with country code):', '');
    digits = (entered || '').replace(/\D/g, '');
  }
  const waNumber = digits.length === 10 ? `91${digits}` : digits;

  if (!waNumber) {
    return 'needs_setup';
  }

  const cfg = loadWhatsAppApiConfig(opts.tenantId || localStorage.getItem('hospital_current_tenant_id') || 'default');

  // 1. Direct 1-click PDF delivery via Meta WhatsApp Cloud API
  if (cfg.provider === 'meta_cloud' && cfg.phoneNumberId && cfg.accessToken) {
    try {
      const form = new FormData();
      form.append('messaging_product', 'whatsapp');
      form.append('type', 'application/pdf');
      form.append('file', new File([blob], safeName, { type: 'application/pdf' }));

      const uploadRes = await fetch(`https://graph.facebook.com/v19.0/${cfg.phoneNumberId}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfg.accessToken}` },
        body: form
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok || !uploadData.id) {
        throw new Error(uploadData?.error?.message || 'Media upload failed');
      }

      const msgRes = await fetch(`https://graph.facebook.com/v19.0/${cfg.phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: waNumber,
          type: 'document',
          document: {
            id: uploadData.id,
            filename: safeName
          }
        })
      });
      if (!msgRes.ok) {
        const err = await msgRes.json();
        throw new Error(err?.error?.message || 'Message send failed');
      }
      alert(`PDF "${safeName}" sent directly to +${waNumber} on WhatsApp!`);
      return 'sent_via_api';
    } catch (err: any) {
      alert(`WhatsApp API error: ${err?.message || 'Failed to send PDF'}`);
      return 'needs_setup';
    }
  }

  // 2. Direct 1-click PDF delivery via UltraMsg
  if (cfg.provider === 'ultramsg' && cfg.instanceId && cfg.ultraToken) {
    try {
      const base64 = await blobToBase64(blob);
      const body = new URLSearchParams({
        token: cfg.ultraToken,
        to: `+${waNumber}`,
        filename: safeName,
        document: base64
      });
      const res = await fetch(`https://api.ultramsg.com/${cfg.instanceId}/messages/document`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      });
      if (!res.ok) throw new Error('UltraMsg send failed');
      alert(`PDF "${safeName}" sent directly to +${waNumber} on WhatsApp!`);
      return 'sent_via_api';
    } catch (err: any) {
      alert(`UltraMsg API error: ${err?.message || 'Failed to send PDF'}`);
      return 'needs_setup';
    }
  }

  // 3. Direct Supabase Storage upload -> real clickable PDF link in WhatsApp (works from .exe, localhost, and web)
  downloadPdfBlob(blob, safeName);

  const isElectronApp = typeof navigator !== 'undefined' && /electron/i.test(navigator.userAgent);
  const preOpenedTab = !isElectronApp ? window.open('', '_blank') : null;
  if (preOpenedTab && !preOpenedTab.closed) {
    try {
      preOpenedTab.document.write(
        '<div style="font-family:system-ui,sans-serif;padding:32px;text-align:center;color:#1D3B23"><h3>Preparing PDF link &amp; opening WhatsApp...</h3><p>Please wait a moment.</p></div>'
      );
    } catch {}
  }

  const resolvedTenant = opts.tenantId || localStorage.getItem('hospital_current_tenant_id') || 'default';
  const { publicUrl: supabasePdfUrl, errorMsg: storageErr } = await uploadPdfToSupabaseStorage(
    blob,
    safeName,
    resolvedTenant
  );

  const waMessage = buildWhatsAppSummaryText(opts, safeName, supabasePdfUrl);
  const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const waUrl = isMobile
    ? `https://wa.me/${waNumber}?text=${encodeURIComponent(waMessage)}`
    : `https://web.whatsapp.com/send?phone=${waNumber}&text=${encodeURIComponent(waMessage)}`;

  let openedOk = false;
  if (preOpenedTab && !preOpenedTab.closed) {
    try {
      preOpenedTab.location.replace(waUrl);
      openedOk = true;
    } catch {}
  }
  if (!openedOk) {
    const win = window.open(waUrl, '_blank', 'noopener,noreferrer');
    openedOk = Boolean(win);
  }

  // Brief, polished in-app toast
  const toast = document.createElement('div');
  toast.style.cssText = [
    'position:fixed',
    'bottom:28px',
    'left:50%',
    'transform:translateX(-50%)',
    'background:#1D3B23',
    'color:#fff',
    'padding:12px 22px',
    'border-radius:14px',
    'font-size:13px',
    'font-family:inherit',
    'font-weight:700',
    'box-shadow:0 6px 24px rgba(0,0,0,0.28)',
    'z-index:99999',
    'display:flex',
    'align-items:center',
    'gap:10px',
    'max-width:520px',
    'line-height:1.4'
  ].join(';');
  const msgSpan = document.createElement('span');
  if (supabasePdfUrl) {
    msgSpan.textContent = `PDF link ready in WhatsApp (+${waNumber})! Click Send so patient can tap & open ${safeName}.`;
  } else {
    msgSpan.textContent = `${safeName} downloaded! Supabase upload skipped (${storageErr || 'create public "reports" bucket'}).`;
  }
  toast.appendChild(msgSpan);

  if (!openedOk) {
    const fallbackLink = document.createElement('a');
    fallbackLink.href = waUrl;
    fallbackLink.target = '_blank';
    fallbackLink.rel = 'noopener noreferrer';
    fallbackLink.textContent = 'Open WhatsApp';
    fallbackLink.style.cssText = 'background:#25D366;color:#062411;padding:6px 12px;border-radius:10px;text-decoration:none;font-weight:900;white-space:nowrap;';
    toast.appendChild(fallbackLink);
  }

  document.body.appendChild(toast);
  setTimeout(() => { try { document.body.removeChild(toast); } catch { } }, 7500);
  return 'opened_pdf_link';
}
