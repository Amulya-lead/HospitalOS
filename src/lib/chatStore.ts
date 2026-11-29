export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
}

export interface ChatVoiceNote {
  dataUrl: string;
  durationSec: number;
  mimeType: string;
}

export interface ChatReplyRef {
  id: string;
  fromName: string;
  text: string;
}

export interface ChatMessageItem {
  id: string;
  tenantId: string;
  fromEmail: string;
  fromName: string;
  fromRole: string;
  toEmail: string; // peer email OR 'group:<groupId>'
  toRole: string;
  groupId?: string;
  groupName?: string;
  text: string;
  attachments?: ChatAttachment[];
  voiceNote?: ChatVoiceNote;
  pinned?: boolean;
  forwarded?: boolean;
  starredBy?: string[];
  replyTo?: ChatReplyRef;
  reactions?: Record<string, string[]>;
  sentAt: string;
}

export interface ChatGroup {
  id: string;
  tenantId: string;
  name: string;
  createdBy: string;
  members: string[]; // lowercase emails
  createdAt: string;
}

export interface ChatUserSettings {
  soundEnabled: boolean;
  wallpaper: 'dots' | 'clean' | 'emerald';
  pinnedChats: string[]; // peerEmail or 'group:<id>'
}

const PENDING_PEER_KEY = 'hospitalos_pending_chat_peer';

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export function getChatKey(tenantId: string): string {
  return `hospitalos_chat__${tenantId || 'default'}`;
}

export function getChatGroupsKey(tenantId: string): string {
  return `hospitalos_chat_groups__${tenantId || 'default'}`;
}

function getReadMapKey(tenantId: string, myEmail: string): string {
  return `hospitalos_chat_read__${tenantId || 'default'}__${(myEmail || '').trim().toLowerCase()}`;
}

function getSettingsKey(tenantId: string, myEmail: string): string {
  return `hospitalos_chat_settings__${tenantId || 'default'}__${(myEmail || '').trim().toLowerCase()}`;
}

export function loadChatMessages(tenantId: string): ChatMessageItem[] {
  if (!tenantId) return [];
  try {
    const raw = localStorage.getItem(getChatKey(tenantId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function saveChatMessages(tenantId: string, list: ChatMessageItem[]): ChatMessageItem[] {
  const trimmed = list.slice(-300);
  try {
    localStorage.setItem(getChatKey(tenantId), JSON.stringify(trimmed));
  } catch {
    try {
      localStorage.setItem(getChatKey(tenantId), JSON.stringify(trimmed.slice(-80)));
    } catch {}
  }
  try {
    window.dispatchEvent(new Event('hospitalos:chat-updated'));
    window.dispatchEvent(new Event('hospitalos:chat-unread-updated'));
  } catch {}
  return trimmed;
}

export function appendChatMessage(tenantId: string, item: ChatMessageItem): { added: boolean; messages: ChatMessageItem[] } {
  const existing = loadChatMessages(tenantId);
  if (existing.some(m => m.id === item.id)) {
    return { added: false, messages: existing };
  }
  const saved = saveChatMessages(tenantId, [...existing, item]);
  return { added: true, messages: saved };
}

export function loadChatGroups(tenantId: string): ChatGroup[] {
  if (!tenantId) return [];
  try {
    const raw = localStorage.getItem(getChatGroupsKey(tenantId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function saveChatGroups(tenantId: string, groups: ChatGroup[]): void {
  if (!tenantId) return;
  try {
    localStorage.setItem(getChatGroupsKey(tenantId), JSON.stringify(groups));
    window.dispatchEvent(new Event('hospitalos:chat-groups-updated'));
  } catch {}
}

export function loadChatSettings(tenantId: string, myEmail: string): ChatUserSettings {
  const defaults: ChatUserSettings = {
    soundEnabled: true,
    wallpaper: 'dots',
    pinnedChats: []
  };
  if (!tenantId || !myEmail) return defaults;
  try {
    const raw = localStorage.getItem(getSettingsKey(tenantId, myEmail));
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...defaults, ...parsed, pinnedChats: Array.isArray(parsed?.pinnedChats) ? parsed.pinnedChats : [] };
    }
  } catch {}
  return defaults;
}

export function saveChatSettings(tenantId: string, myEmail: string, settings: ChatUserSettings): void {
  if (!tenantId || !myEmail) return;
  try {
    localStorage.setItem(getSettingsKey(tenantId, myEmail), JSON.stringify(settings));
  } catch {}
}

export function getChatReadMap(tenantId: string, myEmail: string): Record<string, string> {
  if (!tenantId || !myEmail) return {};
  try {
    const raw = localStorage.getItem(getReadMapKey(tenantId, myEmail));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

export function markThreadRead(tenantId: string, myEmail: string, threadId: string): void {
  if (!tenantId || !myEmail || !threadId) return;
  const tid = threadId.trim().toLowerCase();
  const map = getChatReadMap(tenantId, myEmail);
  map[tid] = new Date().toISOString();
  try {
    localStorage.setItem(getReadMapKey(tenantId, myEmail), JSON.stringify(map));
    window.dispatchEvent(new Event('hospitalos:chat-unread-updated'));
  } catch {}
}

export function getUnreadCountByPeer(tenantId: string, myEmail: string, threadId: string): number {
  const me = (myEmail || '').trim().toLowerCase();
  const tid = (threadId || '').trim().toLowerCase();
  if (!tenantId || !me || !tid) return 0;
  const readMap = getChatReadMap(tenantId, me);
  const lastReadAt = readMap[tid] ? Date.parse(readMap[tid]) : 0;
  const msgs = loadChatMessages(tenantId);
  let count = 0;

  if (tid.startsWith('group:')) {
    const gid = tid.slice(6);
    for (const m of msgs) {
      if (m.groupId?.toLowerCase() === gid && m.fromEmail.toLowerCase() !== me) {
        const sentMs = Date.parse(m.sentAt) || 0;
        if (sentMs > lastReadAt) count++;
      }
    }
    return count;
  }

  for (const m of msgs) {
    if (!m.groupId && m.fromEmail.toLowerCase() === tid && m.toEmail.toLowerCase() === me) {
      const sentMs = Date.parse(m.sentAt) || 0;
      if (sentMs > lastReadAt) count++;
    }
  }
  return count;
}

export function getTotalUnreadChatCount(tenantId: string, myEmail: string): number {
  const me = (myEmail || '').trim().toLowerCase();
  if (!tenantId || !me) return 0;
  const readMap = getChatReadMap(tenantId, me);
  const msgs = loadChatMessages(tenantId);
  const myGroupIds = new Set(
    loadChatGroups(tenantId)
      .filter(g => g.members.includes(me))
      .map(g => g.id.toLowerCase())
  );
  let count = 0;
  for (const m of msgs) {
    if (m.fromEmail.toLowerCase() === me) continue;
    if (m.groupId) {
      if (!myGroupIds.has(m.groupId.toLowerCase())) continue;
      const key = `group:${m.groupId.toLowerCase()}`;
      const lastReadAt = readMap[key] ? Date.parse(readMap[key]) : 0;
      if ((Date.parse(m.sentAt) || 0) > lastReadAt) count++;
    } else if (m.toEmail.toLowerCase() === me) {
      const peer = m.fromEmail.toLowerCase();
      const lastReadAt = readMap[peer] ? Date.parse(readMap[peer]) : 0;
      if ((Date.parse(m.sentAt) || 0) > lastReadAt) count++;
    }
  }
  return count;
}

export function setPendingChatPeer(threadId: string): void {
  try {
    sessionStorage.setItem(PENDING_PEER_KEY, threadId.trim().toLowerCase());
    window.dispatchEvent(new CustomEvent('hospitalos:open-chat-peer', { detail: threadId.trim().toLowerCase() }));
  } catch {}
}

export function consumePendingChatPeer(): string {
  try {
    const val = sessionStorage.getItem(PENDING_PEER_KEY) || '';
    if (val) sessionStorage.removeItem(PENDING_PEER_KEY);
    return val;
  } catch {
    return '';
  }
}

export function playWhatsAppChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    playTone(880, now, 0.12);
    playTone(1174.66, now + 0.1, 0.16);
    setTimeout(() => {
      try { ctx.close(); } catch {}
    }, 500);
  } catch {}
}
