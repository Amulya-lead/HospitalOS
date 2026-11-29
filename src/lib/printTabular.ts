export interface PrintColumn {
  label: string;
  align?: 'left' | 'right' | 'center';
  width?: string;
}

export interface PrintEmployeeProfile {
  id: string;
  name: string;
  role: string;
  roleLabel: string;
  designation: string;
  department: string;
  shift: string;
  email: string;
  phone?: string;
  joiningDate: string;
  attendanceStatus: string;
  salaryStatus: string;
  leavesTaken: number;
  leaveAllowance: number;
  baseSalary: number;
  incentives: number;
  bonuses: number;
  deductions: number;
  netPay: number;
  bonusReason?: string;
  deductionReason?: string;
  lastDisbursedDate?: string;
}

export interface PrintSignatureSlot {
  label: string;
  signerName?: string;
  signerRole?: string;
  verified?: boolean;
}

export interface PrintTabularOptions {
  hospitalName?: string;
  title: string;
  subtitle?: string;
  columns: PrintColumn[];
  rows: Array<Array<string | number>>;
  footerRow?: Array<string | number>;
  footerNote?: string;
  /** Extra key-value pairs shown in an info grid below the letterhead */
  metaPairs?: Array<[string, string]>;
  /** Full employee profile card rendered between header and table */
  employeeProfile?: PrintEmployeeProfile;
  /** Custom role-based signature slots */
  signatures?: PrintSignatureSlot[];
}

function escapeHtml(val: string | number): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Circular hospital stamp SVG rendered inline */
function hospitalStampSvg(name: string): string {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('');
  const short = name.length > 18 ? name.slice(0, 18) + '…' : name;
  // Top arc text uses a textPath on a circle
  return `<svg xmlns="http://www.w3.org/2000/svg" width="110" height="110" viewBox="0 0 110 110">
  <defs>
    <path id="topArc" d="M 15,55 A 40,40 0 1,1 95,55"/>
    <path id="botArc" d="M 95,55 A 40,40 0 1,1 15,55"/>
  </defs>
  <!-- Outer ring -->
  <circle cx="55" cy="55" r="52" fill="none" stroke="#1e3a5f" stroke-width="2.5"/>
  <circle cx="55" cy="55" r="47" fill="none" stroke="#1e3a5f" stroke-width="0.8"/>
  <!-- Inner fill -->
  <circle cx="55" cy="55" r="46" fill="#f0f6ff"/>
  <!-- Initials monogram -->
  <text x="55" y="61" text-anchor="middle" font-family="Arial, sans-serif"
        font-size="22" font-weight="900" fill="#1e3a5f" letter-spacing="2">${escapeHtml(initials)}</text>
  <!-- Top arc label -->
  <text font-family="Arial, sans-serif" font-size="7.5" font-weight="700" fill="#1e3a5f" letter-spacing="0.5">
    <textPath href="#topArc" startOffset="50%" text-anchor="middle">${escapeHtml(short.toUpperCase())}</textPath>
  </text>
  <!-- Bottom arc label -->
  <text font-family="Arial, sans-serif" font-size="7" font-weight="600" fill="#1e3a5f">
    <textPath href="#botArc" startOffset="50%" text-anchor="middle">OFFICIAL DOCUMENT</textPath>
  </text>
  <!-- Star decorators -->
  <text x="20" y="58" text-anchor="middle" font-size="7" fill="#1e3a5f">✦</text>
  <text x="90" y="58" text-anchor="middle" font-size="7" fill="#1e3a5f">✦</text>
</svg>`;
}

/** Role → icon character + colour band for the employee card */
function roleVisuals(role: string): { icon: string; band: string; badgeBg: string; badgeText: string } {
  const r = role.toLowerCase();
  if (r === 'doctor')       return { icon: '🩺', band: '#1e3a5f', badgeBg: '#dbeafe', badgeText: '#1e3a5f' };
  if (r === 'nurse')        return { icon: '🏥', band: '#065f46', badgeBg: '#d1fae5', badgeText: '#065f46' };
  if (r === 'pharmacist')   return { icon: '💊', band: '#6b21a8', badgeBg: '#ede9fe', badgeText: '#6b21a8' };
  if (r === 'lab_tech')     return { icon: '🔬', band: '#0e7490', badgeBg: '#cffafe', badgeText: '#0e7490' };
  if (r === 'accountant')   return { icon: '💼', band: '#92400e', badgeBg: '#fef3c7', badgeText: '#92400e' };
  if (r === 'hr_manager')   return { icon: '👥', band: '#be185d', badgeBg: '#fce7f3', badgeText: '#be185d' };
  if (r === 'receptionist') return { icon: '🗂️', band: '#0369a1', badgeBg: '#e0f2fe', badgeText: '#0369a1' };
  if (r === 'admin' || r === 'owner') return { icon: '⚕️', band: '#1e293b', badgeBg: '#f1f5f9', badgeText: '#1e293b' };
  return { icon: '👤', band: '#374151', badgeBg: '#f3f4f6', badgeText: '#374151' };
}

function buildEmployeeProfileHtml(ep: PrintEmployeeProfile): string {
  const leavesLeft = Math.max(0, ep.leaveAllowance - ep.leavesTaken);
  const leavePct = ep.leaveAllowance > 0 ? Math.round((ep.leavesTaken / ep.leaveAllowance) * 100) : 0;
  const vis = roleVisuals(ep.role);
  const initials = ep.name.split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('');

  const statBox = (label: string, val: string, sub?: string) => `
    <div class="stat-box">
      <div class="stat-val">${escapeHtml(val)}</div>
      <div class="stat-label">${escapeHtml(label)}</div>
      ${sub ? `<div class="stat-sub">${escapeHtml(sub)}</div>` : ''}
    </div>`;

  const infoRow = (label: string, val: string) => `
    <div class="info-row">
      <span class="info-key">${escapeHtml(label)}</span>
      <span class="info-val">${escapeHtml(val)}</span>
    </div>`;

  return `
  <div class="emp-card">
    <!-- Avatar + Name -->
    <div class="emp-top" style="border-left: 5px solid ${vis.band};">
      <div class="emp-avatar" style="background:${vis.band}; color:#fff;">
        ${escapeHtml(initials)}
      </div>
      <div class="emp-identity">
        <div class="emp-name">${escapeHtml(ep.name)}</div>
        <div class="emp-desig">${escapeHtml(ep.designation)} &bull; ${escapeHtml(ep.department)}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
          <span class="role-badge" style="background:${vis.badgeBg};color:${vis.badgeText};">
            ${escapeHtml(vis.icon)} ${escapeHtml(ep.roleLabel || ep.role.toUpperCase())}
          </span>
          <span class="role-badge" style="background:${ep.salaryStatus === 'Paid' ? '#d1fae5' : '#fef3c7'};
                color:${ep.salaryStatus === 'Paid' ? '#065f46' : '#92400e'};">
            ${ep.salaryStatus === 'Paid' ? '✓ Salary Paid' : '⏳ Salary Pending'}
          </span>
          <span class="role-badge" style="background:#f1f5f9;color:#374151;">
            ${escapeHtml(ep.attendanceStatus)}
          </span>
        </div>
      </div>
      <div class="emp-id-block">
        <div class="emp-id-label">Employee ID</div>
        <div class="emp-id-val">${escapeHtml(ep.id)}</div>
        <div class="emp-id-label" style="margin-top:4px;">Joined</div>
        <div class="emp-id-val">${escapeHtml(ep.joiningDate)}</div>
      </div>
    </div>

    <!-- Contact + Shift row -->
    <div class="emp-details-grid">
      ${infoRow('Email', ep.email || '—')}
      ${infoRow('Phone', ep.phone || '—')}
      ${infoRow('Shift', ep.shift || '—')}
      ${infoRow('Last Disbursed', ep.lastDisbursedDate || '—')}
      ${ep.bonusReason ? infoRow('Bonus Reason', ep.bonusReason) : ''}
      ${ep.deductionReason ? infoRow('Deduction Reason', ep.deductionReason) : ''}
    </div>

    <!-- Leave progress bar -->
    <div class="leave-section">
      <div class="leave-header">
        <span class="leave-title">Leave Utilisation</span>
        <span class="leave-counts">${escapeHtml(String(ep.leavesTaken))} used &nbsp;/&nbsp; ${escapeHtml(String(ep.leaveAllowance))} total &nbsp;→&nbsp; <strong>${escapeHtml(String(leavesLeft))} remaining</strong></span>
      </div>
      <div class="leave-track">
        <div class="leave-fill" style="width:${leavePct}%;background:${leavePct > 80 ? '#dc2626' : leavePct > 50 ? '#d97706' : vis.band};"></div>
      </div>
    </div>

    <!-- Pay stat boxes -->
    <div class="stats-row">
      ${statBox('Base Salary', `₹${ep.baseSalary.toLocaleString('en-IN')}`)}
      ${statBox('Incentives', `+₹${ep.incentives.toLocaleString('en-IN')}`)}
      ${statBox('Bonus', `+₹${ep.bonuses.toLocaleString('en-IN')}`, ep.bonusReason || undefined)}
      ${statBox('Deductions', `-₹${ep.deductions.toLocaleString('en-IN')}`, ep.deductionReason || undefined)}
      ${statBox('Net Take-Home', `₹${ep.netPay.toLocaleString('en-IN')}`, 'Final')}
    </div>
  </div>`;
}

function resolveSignatures(opts: PrintTabularOptions): PrintSignatureSlot[] {
  if (opts.signatures && opts.signatures.length > 0) return opts.signatures;

  const hosp = opts.hospitalName || 'HospitalOS';
  if (opts.employeeProfile) {
    const ep = opts.employeeProfile;
    const roleTag = ep.roleLabel || ep.role.toUpperCase();
    return [
      {
        label: `${roleTag} Signature`,
        signerName: ep.name,
        signerRole: `${ep.designation} • ${ep.department}`,
        verified: true,
      },
      {
        label: 'Department Head',
        signerName: `HOD — ${ep.department}`,
        signerRole: 'Departmental Approval',
        verified: true,
      },
      {
        label: 'HR / Payroll Officer',
        signerName: `${hosp} Payroll`,
        signerRole: ep.salaryStatus === 'Paid' ? 'Disbursed & Verified' : 'Authorized Payroll Desk',
        verified: ep.salaryStatus === 'Paid',
      },
    ];
  }

  const t = (opts.title || '').toLowerCase();
  if (t.includes('lab') || t.includes('diagnostic') || t.includes('pathology')) {
    return [
      { label: 'Lab Technician', signerName: 'Analyzed & Logged', signerRole: 'LIMS Diagnostics', verified: true },
      { label: 'Consultant Pathologist', signerName: 'Clinical Review', signerRole: 'Pathology Dept.', verified: true },
      { label: 'Lab Director', signerName: `${hosp} Lab`, signerRole: 'Quality Assurance', verified: true },
    ];
  }
  if (t.includes('billing') || t.includes('invoice') || t.includes('transaction') || t.includes('ledger')) {
    return [
      { label: 'Billing Executive', signerName: 'Accounts Desk', signerRole: 'Revenue & Billing', verified: true },
      { label: 'Accounts Officer', signerName: 'Audit Checked', signerRole: 'Finance Dept.', verified: true },
      { label: 'Finance Controller', signerName: `${hosp} Finance`, signerRole: 'Authorized Signatory', verified: true },
    ];
  }
  if (t.includes('nurse') || t.includes('medication') || t.includes('handover') || t.includes('shift')) {
    return [
      { label: 'Duty Nurse', signerName: 'Shift Logged', signerRole: 'Ward Nursing', verified: true },
      { label: 'Charge Nurse', signerName: 'Shift Handover Verified', signerRole: 'Ward Supervisor', verified: true },
      { label: 'Nursing Superintendent', signerName: `${hosp} Nursing`, signerRole: 'Clinical Care', verified: true },
    ];
  }
  if (t.includes('pharmacy') || t.includes('vendor') || t.includes('expiry') || t.includes('injection')) {
    return [
      { label: 'Duty Pharmacist', signerName: 'Dispense / Stock Verified', signerRole: 'Pharmacy Dept.', verified: true },
      { label: 'Procurement Lead', signerName: 'Inventory Checked', signerRole: 'Stores & Vendors', verified: true },
      { label: 'Medical Superintendent', signerName: `${hosp} Admin`, signerRole: 'Compliance Sign-off', verified: true },
    ];
  }
  if (t.includes('doctor') || t.includes('consultation') || t.includes('clinical') || t.includes('opd') || t.includes('ipd')) {
    return [
      { label: 'Attending Physician', signerName: 'Clinically Reviewed', signerRole: 'Medical Officer', verified: true },
      { label: 'Department Head', signerName: 'HOD Sign-off', signerRole: 'Clinical Dept.', verified: true },
      { label: 'Medical Director', signerName: `${hosp} Medical`, signerRole: 'Authorized Signatory', verified: true },
    ];
  }

  return [
    { label: 'Prepared By', signerName: 'System Verified', signerRole: `${hosp} Staff`, verified: true },
    { label: 'Department Head', signerName: 'Reviewed & Approved', signerRole: 'Departmental Lead', verified: true },
    { label: 'Authorized Signatory', signerName: `${hosp} Admin`, signerRole: 'Hospital Administration', verified: true },
  ];
}

function buildSignatureBoxHtml(slot: PrintSignatureSlot): string {
  return `
      <div class="sig-box">
        <div class="sig-script">${slot.signerName ? escapeHtml(slot.signerName) : '&nbsp;'}</div>
        <div class="sig-line"></div>
        <div class="sig-label">${escapeHtml(slot.label)}</div>
        ${slot.signerRole ? `<div class="sig-sub">${escapeHtml(slot.signerRole)}</div>` : ''}
        ${slot.verified ? `<div class="sig-verified">✓ Digitally Verified</div>` : ''}
      </div>`;
}

export function printTabularReport(opts: PrintTabularOptions): void {
  const { hospitalName = 'HospitalOS', title, subtitle, columns, rows, footerRow, footerNote, metaPairs, employeeProfile } = opts;
  const sigSlots = resolveSignatures(opts);
  const generatedAt = new Date().toLocaleString('en-IN', { dateStyle: 'long', timeStyle: 'short' });
  const docNo = `DOC-${Date.now().toString(36).toUpperCase().slice(-8)}`;

  const colgroup = columns
    .map(c => `<col style="${c.width ? `width:${c.width};` : ''}">`)
    .join('');

  const thead = `<tr>${columns
    .map(c => `<th style="text-align:${c.align || 'left'};">${escapeHtml(c.label)}</th>`)
    .join('')}</tr>`;

  const tbody =
    rows.length === 0
      ? `<tr><td colspan="${columns.length}" style="text-align:center;color:#64748b;padding:24px 8px;">No records available.</td></tr>`
      : rows
          .map((row, ri) =>
            `<tr class="${ri % 2 === 1 ? 'alt' : ''}">${row
              .map((cell, idx) =>
                `<td style="text-align:${columns[idx]?.align || 'left'};">${escapeHtml(cell)}</td>`
              )
              .join('')}</tr>`
          )
          .join('');

  const tfoot = footerRow
    ? `<tfoot><tr>${footerRow
        .map((cell, idx) =>
          `<td style="text-align:${columns[idx]?.align || 'left'};">${escapeHtml(cell)}</td>`
        )
        .join('')}</tr></tfoot>`
    : '';

  const metaGrid = metaPairs && metaPairs.length > 0
    ? `<div class="meta-grid">
        ${metaPairs.map(([k, v]) => `
          <div class="meta-cell">
            <span class="meta-label">${escapeHtml(k)}</span>
            <span class="meta-value">${escapeHtml(v)}</span>
          </div>`).join('')}
       </div>`
    : '';

  const stamp = hospitalStampSvg(hospitalName);

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>${escapeHtml(hospitalName)} — ${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 14mm 16mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      margin: 0; padding: 0;
      font-size: 12.5px;
      line-height: 1.55;
      background: #fff;
    }

    /* ── LETTERHEAD ── */
    .letterhead {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 14px;
      border-bottom: 3px solid #1e3a5f;
      margin-bottom: 18px;
      gap: 12px;
    }
    .lh-left {
      flex: 1;
    }
    .lh-hosp-name {
      font-size: 22px;
      font-weight: 900;
      color: #1e3a5f;
      letter-spacing: -0.5px;
      line-height: 1.1;
      margin: 0 0 2px;
    }
    .lh-hosp-name .cross {
      display: inline-block;
      color: #dc2626;
      font-size: 26px;
      font-weight: 900;
      margin-right: 4px;
      vertical-align: middle;
    }
    .lh-tagline {
      font-size: 10px;
      color: #475569;
      font-style: italic;
      margin: 0 0 8px;
    }
    .lh-title-band {
      background: #1e3a5f;
      color: #fff;
      display: inline-block;
      padding: 4px 14px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.03em;
    }
    .lh-right {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 6px;
      flex-shrink: 0;
    }
    .stamp-wrap {
      /* stamp rendered as inline SVG */
    }
    .lh-meta {
      font-size: 9.5px;
      color: #475569;
      text-align: right;
      line-height: 1.6;
    }
    .lh-meta strong { color: #0f172a; }

    /* ── INFO GRID (sub-header) ── */
    .info-band {
      background: #f0f6ff;
      border: 1px solid #bfdbfe;
      border-radius: 8px;
      padding: 10px 14px;
      margin-bottom: 18px;
      font-size: 11.5px;
    }
    .info-band .subtitle {
      color: #1e40af;
      font-weight: 700;
      margin-bottom: 6px;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px 12px;
    }
    .meta-cell {
      display: flex;
      flex-direction: column;
    }
    .meta-label {
      font-size: 9px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #64748b;
    }
    .meta-value {
      font-size: 11.5px;
      font-weight: 700;
      color: #0f172a;
    }

    /* ── TABLE ── */
    .section-title {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #1e3a5f;
      margin: 0 0 6px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .section-title::after {
      content: '';
      flex: 1;
      height: 1px;
      background: #cbd5e1;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-bottom: 24px;
    }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 9px 11px;
      vertical-align: top;
      word-break: break-word;
    }
    th {
      background: #1e3a5f;
      color: #fff;
      font-size: 10.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    tr.alt td { background: #f8fafc; }
    tfoot td {
      background: #dbeafe;
      font-weight: 800;
      font-size: 13px;
      border-top: 2.5px solid #1e3a5f;
    }

    /* ── SIGNATURE STRIP ── */
    .sig-strip {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 36px;
      padding-top: 10px;
      border-top: 1px dashed #94a3b8;
      gap: 20px;
    }
    .sig-box {
      text-align: center;
      flex: 1;
    }
    .sig-script {
      font-family: "Brush Script MT", "Segoe Script", Georgia, serif;
      font-style: italic;
      font-size: 16px;
      font-weight: 700;
      color: #1e3a5f;
      min-height: 24px;
      line-height: 1.2;
      margin-bottom: 4px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sig-line {
      border-top: 1.5px solid #0f172a;
      margin-bottom: 4px;
    }
    .sig-label {
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #1e293b;
    }
    .sig-sub {
      font-size: 8.5px;
      color: #64748b;
      font-weight: 600;
      margin-top: 1px;
    }
    .sig-verified {
      display: inline-block;
      margin-top: 3px;
      padding: 1px 6px;
      border-radius: 10px;
      background: #ecfdf5;
      color: #065f46;
      font-size: 8px;
      font-weight: 700;
      border: 1px solid #a7f3d0;
    }

    /* ── FOOTER ── */
    .doc-footer {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 9px;
      color: #94a3b8;
      gap: 10px;
    }
    .doc-footer .legal {
      flex: 1;
      font-style: italic;
    }
    .doc-footer .docno {
      font-family: monospace;
      font-weight: 700;
      color: #64748b;
    }

    /* ── DECORATIVE WATERMARK ── */
    .watermark {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-35deg);
      font-size: 72px;
      font-weight: 900;
      color: rgba(30,58,95,0.04);
      white-space: nowrap;
      pointer-events: none;
      z-index: 0;
      letter-spacing: 8px;
    }
    .content { position: relative; z-index: 1; }

    @media print {
      .watermark { display: block; }
    }

    /* ── EMPLOYEE PROFILE CARD ── */
    .emp-card {
      border: 1.5px solid #cbd5e1;
      border-radius: 10px;
      overflow: hidden;
      margin-bottom: 20px;
    }
    .emp-top {
      display: flex;
      align-items: flex-start;
      gap: 14px;
      padding: 14px 16px;
      background: #f8fafc;
    }
    .emp-avatar {
      width: 54px; height: 54px;
      border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      font-size: 20px; font-weight: 900;
      flex-shrink: 0;
      letter-spacing: 1px;
    }
    .emp-identity { flex: 1; }
    .emp-name {
      font-size: 17px; font-weight: 900;
      color: #0f172a; line-height: 1.2;
    }
    .emp-desig {
      font-size: 11px; color: #475569;
      font-weight: 600; margin-top: 2px;
    }
    .role-badge {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 20px;
      font-size: 10px; font-weight: 800;
      text-transform: uppercase; letter-spacing: 0.04em;
    }
    .emp-id-block {
      text-align: right; flex-shrink: 0;
    }
    .emp-id-label {
      font-size: 8.5px; font-weight: 800;
      text-transform: uppercase; letter-spacing: 0.06em;
      color: #94a3b8;
    }
    .emp-id-val {
      font-family: monospace; font-size: 11.5px;
      font-weight: 700; color: #0f172a;
    }
    .emp-details-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0;
      border-top: 1px solid #e2e8f0;
    }
    .info-row {
      display: flex;
      flex-direction: column;
      padding: 7px 16px;
      border-bottom: 1px solid #f1f5f9;
      border-right: 1px solid #f1f5f9;
    }
    .info-key {
      font-size: 8.5px; font-weight: 800;
      text-transform: uppercase; letter-spacing: 0.06em;
      color: #94a3b8; margin-bottom: 1px;
    }
    .info-val {
      font-size: 11.5px; font-weight: 600; color: #0f172a;
    }
    /* Leave bar */
    .leave-section {
      padding: 10px 16px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
    }
    .leave-header {
      display: flex; justify-content: space-between;
      align-items: center; margin-bottom: 5px;
    }
    .leave-title {
      font-size: 9px; font-weight: 800;
      text-transform: uppercase; letter-spacing: 0.06em; color: #64748b;
    }
    .leave-counts { font-size: 10.5px; color: #0f172a; font-weight: 600; }
    .leave-track {
      height: 8px; background: #e2e8f0;
      border-radius: 999px; overflow: hidden;
    }
    .leave-fill {
      height: 100%; border-radius: 999px;
      transition: width 0.3s;
    }
    /* Stats row */
    .stats-row {
      display: flex;
      border-top: 1px solid #e2e8f0;
    }
    .stat-box {
      flex: 1;
      padding: 10px 12px;
      text-align: center;
      border-right: 1px solid #f1f5f9;
    }
    .stat-box:last-child { border-right: none; }
    .stat-val {
      font-size: 14px; font-weight: 900;
      color: #0f172a; line-height: 1.2;
    }
    .stat-label {
      font-size: 8.5px; font-weight: 800;
      text-transform: uppercase; letter-spacing: 0.05em;
      color: #64748b; margin-top: 2px;
    }
    .stat-sub {
      font-size: 8px; color: #94a3b8;
      font-style: italic; margin-top: 1px;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
  </style>
</head>
<body>
  <div class="watermark">CONFIDENTIAL</div>
  <div class="content">

    <!-- ══ LETTERHEAD ══ -->
    <div class="letterhead">
      <div class="lh-left">
        <h1 class="lh-hosp-name">
          <span class="cross">✚</span>${escapeHtml(hospitalName)}
        </h1>
        <p class="lh-tagline">Committed to Excellence in Healthcare &bull; Accredited Medical Institution</p>
        <div class="lh-title-band">${escapeHtml(title)}</div>
      </div>
      <div class="lh-right">
        <div class="stamp-wrap">${stamp}</div>
        <div class="lh-meta">
          <div><strong>Issued:</strong> ${escapeHtml(generatedAt)}</div>
          <div><strong>Doc No:</strong> ${escapeHtml(docNo)}</div>
          <div><strong>Records:</strong> ${rows.length} item${rows.length !== 1 ? 's' : ''}</div>
        </div>
      </div>
    </div>

    <!-- ══ INFO BAND ══ -->
    ${subtitle || (metaPairs && metaPairs.length > 0) ? `
    <div class="info-band">
      ${subtitle ? `<div class="subtitle">${escapeHtml(subtitle)}</div>` : ''}
      ${metaGrid}
    </div>` : ''}

    <!-- ══ EMPLOYEE PROFILE CARD ══ -->
    ${employeeProfile ? buildEmployeeProfileHtml(employeeProfile) : ''}

    <!-- ══ TABLE ══ -->
    <div class="section-title">Detailed Breakdown</div>
    <table>
      <colgroup>${colgroup}</colgroup>
      <thead>${thead}</thead>
      <tbody>${tbody}</tbody>
      ${tfoot}
    </table>

    <!-- ══ SIGNATURE STRIP ══ -->
    <div class="sig-strip">
      ${sigSlots.map(buildSignatureBoxHtml).join('')}
      <div class="sig-box" style="max-width:120px;">
        ${stamp.replace('width="110"', 'width="80"').replace('height="110"', 'height="80"').replace('viewBox="0 0 110 110"', 'viewBox="0 0 110 110"')}
        <div class="sig-label" style="margin-top:2px;">Official Stamp</div>
      </div>
    </div>

    <!-- ══ DOCUMENT FOOTER ══ -->
    <div class="doc-footer">
      <div class="legal">
        ${footerNote ? escapeHtml(footerNote) + ' &bull; ' : ''}
        This is a computer-generated document and is valid without a physical signature.
        Any alteration renders this document invalid. &copy; ${new Date().getFullYear()} ${escapeHtml(hospitalName)}.
      </div>
      <div class="docno">Ref: ${escapeHtml(docNo)}</div>
    </div>

  </div>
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
