export interface PrintColumn {
  label: string;
  align?: 'left' | 'right' | 'center';
  width?: string;
}

export interface PrintTabularOptions {
  hospitalName?: string;
  title: string;
  subtitle?: string;
  columns: PrintColumn[];
  rows: Array<Array<string | number>>;
  footerRow?: Array<string | number>;
}

function escapeHtml(val: string | number): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printTabularReport(opts: PrintTabularOptions): void {
  const { hospitalName = 'HospitalOS', title, subtitle, columns, rows, footerRow } = opts;
  const generatedAt = new Date().toLocaleString();

  const colgroup = columns
    .map(c => `<col style="${c.width ? `width:${c.width};` : ''}">`)
    .join('');

  const thead = `<tr>${columns
    .map(
      c =>
        `<th style="text-align:${c.align || 'left'};">${escapeHtml(c.label)}</th>`
    )
    .join('')}</tr>`;

  const tbody =
    rows.length === 0
      ? `<tr><td colspan="${columns.length}" style="text-align:center;color:#64748b;padding:18px;">No records available.</td></tr>`
      : rows
          .map(
            row =>
              `<tr>${row
                .map(
                  (cell, idx) =>
                    `<td style="text-align:${columns[idx]?.align || 'left'};">${escapeHtml(cell)}</td>`
                )
                .join('')}</tr>`
          )
          .join('');

  const tfoot = footerRow
    ? `<tfoot><tr>${footerRow
        .map(
          (cell, idx) =>
            `<td style="text-align:${columns[idx]?.align || 'left'};">${escapeHtml(cell)}</td>`
        )
        .join('')}</tr></tfoot>`
    : '';

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      font-size: 11px;
      line-height: 1.4;
      background: #ffffff;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 8px;
      margin-bottom: 12px;
    }
    .header h1 {
      margin: 0;
      font-size: 16px;
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .header .sub {
      margin: 2px 0 0;
      font-size: 11px;
      color: #475569;
    }
    .meta {
      text-align: right;
      font-size: 10px;
      color: #475569;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    thead {
      display: table-header-group;
    }
    tr {
      page-break-inside: avoid;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      vertical-align: top;
      word-break: break-word;
    }
    th {
      background: #f1f5f9;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: #0f172a;
    }
    tfoot td {
      background: #f8fafc;
      font-weight: 800;
      border-top: 2px solid #0f172a;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${escapeHtml(hospitalName)} &mdash; ${escapeHtml(title)}</h1>
      ${subtitle ? `<p class="sub">${escapeHtml(subtitle)}</p>` : ''}
    </div>
    <div class="meta">
      <div>Printed: ${escapeHtml(generatedAt)}</div>
      <div>Rows: ${rows.length}</div>
    </div>
  </div>
  <table>
    <colgroup>${colgroup}</colgroup>
    <thead>${thead}</thead>
    <tbody>${tbody}</tbody>
    ${tfoot}
  </table>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const trigger = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) document.body.removeChild(iframe);
      }, 1000);
    }
  };

  if (iframe.contentWindow?.document.readyState === 'complete') {
    setTimeout(trigger, 120);
  } else {
    iframe.onload = () => setTimeout(trigger, 120);
  }
}
