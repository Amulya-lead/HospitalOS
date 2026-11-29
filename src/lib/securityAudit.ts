import { recordSystemEventInDb } from './supabase';

export interface SuspiciousActivityEntry {
  id: string;
  tenantId: string;
  timestamp: string;
  actor: string;
  severity: 'Critical' | 'High' | 'Medium';
  reason: string;
  module: string;
}

function getKey(tenantId: string): string {
  return `hospitalos_suspicious_activity__${tenantId || 'default'}`;
}

export function getSuspiciousActivities(tenantId: string): SuspiciousActivityEntry[] {
  if (!tenantId) return [];
  try {
    const raw = localStorage.getItem(getKey(tenantId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function recordSuspiciousActivity(params: {
  tenantId: string;
  actor: string;
  severity?: 'Critical' | 'High' | 'Medium';
  reason: string;
  module?: string;
}): SuspiciousActivityEntry | null {
  const tid = params.tenantId?.trim();
  if (!tid || !params.reason?.trim()) return null;

  const entry: SuspiciousActivityEntry = {
    id: `sec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    tenantId: tid,
    timestamp: new Date().toISOString(),
    actor: params.actor || 'Unknown User',
    severity: params.severity || 'High',
    reason: params.reason.trim(),
    module: params.module || 'SECURITY'
  };

  try {
    const existing = getSuspiciousActivities(tid);
    const updated = [entry, ...existing].slice(0, 100);
    localStorage.setItem(getKey(tid), JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('hospitalos:suspicious-activity', { detail: entry }));
  } catch {}

  recordSystemEventInDb({
    id: entry.id,
    module: 'SECURITY',
    title: `Suspicious Activity (${entry.severity})`,
    description: entry.reason,
    severity: entry.severity === 'Critical' ? 'critical' : 'warning',
    actor: entry.actor,
    timestamp: entry.timestamp
  }, tid);

  return entry;
}
