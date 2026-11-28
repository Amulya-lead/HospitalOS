export interface HospitalMeetingRecord {
  id: string;
  roomCode: string;
  hostName: string;
  hospitalName: string;
  tenantId: string;
  startedAt: string;
  endedAt?: string;
  status: 'live' | 'ended';
  joinedByEmails: string[];
}

function getHistoryKey(tenantId: string): string {
  return `hospitalos_meeting_history__${tenantId || 'default'}`;
}

function emitHistoryUpdated(tenantId: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('hospitalos:meeting-history-updated', { detail: { tenantId } }));
  }
}

export function getMeetingHistory(tenantId: string): HospitalMeetingRecord[] {
  if (!tenantId) return [];
  try {
    const raw = localStorage.getItem(getHistoryKey(tenantId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function saveMeetingHistory(tenantId: string, list: HospitalMeetingRecord[]): void {
  if (!tenantId) return;
  try {
    localStorage.setItem(getHistoryKey(tenantId), JSON.stringify(list.slice(0, 50)));
  } catch {}
  emitHistoryUpdated(tenantId);
}

export function recordMeetingStarted(
  tenantId: string,
  info: { roomCode: string; hostName: string; hospitalName: string; startedAt?: string }
): void {
  if (!tenantId || !info.roomCode) return;
  const current = getMeetingHistory(tenantId);
  const existing = current.find(m => m.roomCode === info.roomCode && m.status === 'live');
  if (existing) return;

  const next: HospitalMeetingRecord = {
    id: `mtg-${Date.now().toString(36)}`,
    roomCode: info.roomCode,
    hostName: info.hostName || 'Hospital Admin',
    hospitalName: info.hospitalName || 'Hospital',
    tenantId,
    startedAt: info.startedAt || new Date().toISOString(),
    status: 'live',
    joinedByEmails: []
  };
  saveMeetingHistory(tenantId, [next, ...current]);
}

export function recordMeetingJoined(tenantId: string, roomCode: string, userEmail?: string): void {
  if (!tenantId || !roomCode || !userEmail) return;
  const cleanEmail = userEmail.trim().toLowerCase();
  const current = getMeetingHistory(tenantId);
  let changed = false;
  const updated = current.map(m => {
    if (m.roomCode === roomCode) {
      const joined = new Set((m.joinedByEmails || []).map(e => e.toLowerCase()));
      if (!joined.has(cleanEmail)) {
        joined.add(cleanEmail);
        changed = true;
        return { ...m, joinedByEmails: Array.from(joined) };
      }
    }
    return m;
  });
  if (changed) saveMeetingHistory(tenantId, updated);
}

export function recordMeetingEnded(tenantId: string, roomCode: string): void {
  if (!tenantId || !roomCode) return;
  const current = getMeetingHistory(tenantId);
  let changed = false;
  const updated = current.map(m => {
    if (m.roomCode === roomCode && m.status === 'live') {
      changed = true;
      return { ...m, status: 'ended' as const, endedAt: new Date().toISOString() };
    }
    return m;
  });
  if (changed) saveMeetingHistory(tenantId, updated);
}
