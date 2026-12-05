export type StampPresetStyle =
  | 'classic_round'
  | 'emerald_seal'
  | 'double_ring'
  | 'square_official'
  | 'custom_image'
  | 'none';

export interface HospitalStampConfig {
  style: StampPresetStyle;
  topText?: string;
  bottomText?: string;
  centerMonogram?: string;
  color?: string;
  customImageDataUrl?: string;
}

export interface StampPresetInfo {
  id: StampPresetStyle;
  name: string;
  description: string;
  defaultColor: string;
}

export const STAMP_PRESETS: StampPresetInfo[] = [
  {
    id: 'classic_round',
    name: 'Classic Navy Seal',
    description: 'Traditional round hospital ink stamp',
    defaultColor: '#1e3a5f'
  },
  {
    id: 'emerald_seal',
    name: 'Clinical Emerald Seal',
    description: 'HospitalOS dark emerald clinical seal',
    defaultColor: '#1D3B23'
  },
  {
    id: 'double_ring',
    name: 'Royal Burgundy Seal',
    description: 'Starred double-border authority seal',
    defaultColor: '#7f1d1d'
  },
  {
    id: 'square_official',
    name: 'Rectangular Ink Stamp',
    description: 'Clean rectangular verified office stamp',
    defaultColor: '#1e3a5f'
  },
  {
    id: 'custom_image',
    name: 'Custom Uploaded Stamp',
    description: 'Upload your scanned hospital seal / stamp PNG',
    defaultColor: '#1D3B23'
  },
  {
    id: 'none',
    name: 'No Stamp',
    description: 'Hide stamp (for pre-stamped hospital letterhead)',
    defaultColor: '#64748b'
  }
];

function stampStorageKey(tenantId?: string): string {
  const tid = tenantId || (typeof localStorage !== 'undefined' ? localStorage.getItem('hospital_current_tenant_id') : null) || 'default';
  return `hospitalos_official_stamp__${tid}`;
}

export function loadHospitalStampConfig(tenantId?: string): HospitalStampConfig {
  try {
    const raw = localStorage.getItem(stampStorageKey(tenantId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.style) {
        return parsed as HospitalStampConfig;
      }
    }
  } catch {}
  return {
    style: 'classic_round',
    bottomText: 'OFFICIAL DOCUMENT',
    color: '#1e3a5f'
  };
}

export function saveHospitalStampConfig(tenantId: string, cfg: HospitalStampConfig): void {
  try {
    localStorage.setItem(stampStorageKey(tenantId), JSON.stringify(cfg));
  } catch {}
}

function escapeStampText(val: string | number): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getDefaultInitials(name: string): string {
  return (name || 'HO')
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('') || 'HO';
}

/**
 * Renders the Hospital Admin-configured official stamp markup (SVG or uploaded image).
 * Returns an empty string when style === 'none'.
 */
export function renderHospitalStampMarkup(
  hospitalName: string,
  config?: HospitalStampConfig,
  sizePx = 110,
  instanceId = 'main'
): string {
  const cfg = config || loadHospitalStampConfig();
  if (cfg.style === 'none') return '';

  if (cfg.style === 'custom_image' && cfg.customImageDataUrl) {
    return `<img src="${escapeStampText(cfg.customImageDataUrl)}" alt="Official Hospital Stamp" style="width:${sizePx}px;height:${sizePx}px;object-fit:contain;display:inline-block;opacity:0.92;" />`;
  }

  const rawTop = (cfg.topText || hospitalName || 'HospitalOS').trim();
  const topLabel = (rawTop.length > 20 ? `${rawTop.slice(0, 20)}...` : rawTop).toUpperCase();
  const bottomLabel = (cfg.bottomText || 'OFFICIAL DOCUMENT').trim().slice(0, 22).toUpperCase();
  const monogram = (cfg.centerMonogram || getDefaultInitials(rawTop)).trim().slice(0, 4).toUpperCase();
  const presetMeta = STAMP_PRESETS.find(p => p.id === cfg.style);
  const strokeColor = cfg.color || presetMeta?.defaultColor || '#1e3a5f';

  if (cfg.style === 'square_official') {
    const h = Math.round(sizePx * 0.62);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${h}" viewBox="0 0 150 92">
  <rect x="3" y="3" width="144" height="86" rx="8" fill="#ffffff" fill-opacity="0.88" stroke="${escapeStampText(strokeColor)}" stroke-width="3"/>
  <rect x="8" y="8" width="134" height="76" rx="5" fill="none" stroke="${escapeStampText(strokeColor)}" stroke-width="1" stroke-dasharray="3,2"/>
  <text x="75" y="29" text-anchor="middle" font-family="Arial, sans-serif" font-size="10.5" font-weight="900" fill="${escapeStampText(strokeColor)}" letter-spacing="0.6">${escapeStampText(topLabel)}</text>
  <line x1="18" y1="36" x2="132" y2="36" stroke="${escapeStampText(strokeColor)}" stroke-width="1"/>
  <text x="75" y="57" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="900" fill="${escapeStampText(strokeColor)}" letter-spacing="3">${escapeStampText(monogram)}</text>
  <line x1="18" y1="64" x2="132" y2="64" stroke="${escapeStampText(strokeColor)}" stroke-width="1"/>
  <text x="75" y="77" text-anchor="middle" font-family="Arial, sans-serif" font-size="8.5" font-weight="800" fill="${escapeStampText(strokeColor)}" letter-spacing="1">${escapeStampText(bottomLabel)}</text>
</svg>`;
  }

  const fillBg =
    cfg.style === 'emerald_seal'
      ? '#ecfdf5'
      : cfg.style === 'double_ring'
        ? '#fef2f2'
        : '#f0f6ff';

  const topArcId = `topArc_${instanceId}_${sizePx}`;
  const botArcId = `botArc_${instanceId}_${sizePx}`;
  const dashedRing =
    cfg.style === 'double_ring' || cfg.style === 'emerald_seal'
      ? `<circle cx="55" cy="55" r="32" fill="none" stroke="${escapeStampText(strokeColor)}" stroke-width="0.9" stroke-dasharray="2.5,2"/>`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 110 110">
  <defs>
    <path id="${topArcId}" d="M 15,55 A 40,40 0 1,1 95,55"/>
    <path id="${botArcId}" d="M 95,55 A 40,40 0 1,1 15,55"/>
  </defs>
  <circle cx="55" cy="55" r="52" fill="none" stroke="${escapeStampText(strokeColor)}" stroke-width="2.5"/>
  <circle cx="55" cy="55" r="47" fill="none" stroke="${escapeStampText(strokeColor)}" stroke-width="0.9"/>
  <circle cx="55" cy="55" r="46" fill="${fillBg}"/>
  ${dashedRing}
  <text x="55" y="61" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" font-weight="900" fill="${escapeStampText(strokeColor)}" letter-spacing="2">${escapeStampText(monogram)}</text>
  <text font-family="Arial, sans-serif" font-size="7.5" font-weight="700" fill="${escapeStampText(strokeColor)}" letter-spacing="0.5">
    <textPath href="#${topArcId}" startOffset="50%" text-anchor="middle">${escapeStampText(topLabel)}</textPath>
  </text>
  <text font-family="Arial, sans-serif" font-size="7" font-weight="600" fill="${escapeStampText(strokeColor)}">
    <textPath href="#${botArcId}" startOffset="50%" text-anchor="middle">${escapeStampText(bottomLabel)}</textPath>
  </text>
  <text x="20" y="58" text-anchor="middle" font-size="7" fill="${escapeStampText(strokeColor)}">✦</text>
  <text x="90" y="58" text-anchor="middle" font-size="7" fill="${escapeStampText(strokeColor)}">✦</text>
</svg>`;
}
