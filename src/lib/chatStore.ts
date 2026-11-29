export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
}

export interface ChatMessageItem {
  id: string;
  tenantId: string;
  fromEmail: string;
  fromName: string;
  fromRole: string;
  toEmail: string;
  toRole: string;
  text: string;
  attachments?: ChatAttachment[];
  sentAt: string;
}

const PENDING_PEER_KEY = 'hospitalos_pending_chat_peer';

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getChatKey(tenantId: string): string {
  return `hospitalos_chat__${tenantId || 'default'}`;
}

function getReadMapKey(tenantId: string, myEmail: string): string {
  return `hospitalos_chat_read__${tenantId || 'default'}__${(myEmail || '').trim().toLowerCase()}`;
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

export function appendChatMessage(tenantId: string, item: ChatMessageItem): { added: boolean; messages: ChatMessageItem[] } {
  const existing = loadChatMessages(tenantId);
  if (existing.some(m => m.id === item.id)) {
    return { added: false, messages: existing };
  }
  const next = [...existing, item].slice(-300);
  try {
    localStorage.setItem(getChatKey(tenantId), JSON.stringify(next));
  } catch {
    // Fallback if storage quota is tight due to large attachments: keep latest 80 messages
    try {
      localStorage.setItem(getChatKey(tenantId), JSON.stringify(next.slice(-80)));
    } catch {}
  }
  try {
    window.dispatchEvent(new Event('hospitalos:chat-updated'));
    window.dispatchEvent(new Event('hospitalos:chat-unread-updated'));
  } catch {}
  return { added: true, messages: next };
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

export function markThreadRead(tenantId: string, myEmail: string, peerEmail: string): void {
  if (!tenantId || !myEmail || !peerEmail) return;
  const peer = peerEmail.trim().toLowerCase();
  const map = getChatReadMap(tenantId, myEmail);
  map[peer] = new Date().toISOString();
  try {
    localStorage.setItem(getReadMapKey(tenantId, myEmail), JSON.stringify(map));
    window.dispatchEvent(new Event('hospitalos:chat-unread-updated'));
  } catch {}
}

export function getUnreadCountByPeer(tenantId: string, myEmail: string, peerEmail: string): number {
  const me = (myEmail || '').trim().toLowerCase();
  const peer = (peerEmail || '').trim().toLowerCase();
  if (!tenantId || !me || !peer) return 0;
  const readMap = getChatReadMap(tenantId, me);
  const lastReadAt = readMap[peer] ? Date.parse(readMap[peer]) : 0;
  const msgs = loadChatMessages(tenantId);
  let count = 0;
  for (const m of msgs) {
    if (m.fromEmail.toLowerCase() === peer && m.toEmail.toLowerCase() === me) {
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
  let count = 0;
  for (const m of msgs) {
    if (m.toEmail.toLowerCase() === me && m.fromEmail.toLowerCase() !== me) {
      const peer = m.fromEmail.toLowerCase();
      const lastReadAt = readMap[peer] ? Date.parse(readMap[peer]) : 0;
      const sentMs = Date.parse(m.sentAt) || 0;
      if (sentMs > lastReadAt) count++;
    }
  }
  return count;
}

export function setPendingChatPeer(peerEmail: string): void {
  try {
    sessionStorage.setItem(PENDING_PEER_KEY, peerEmail.trim().toLowerCase());
    window.dispatchEvent(new CustomEvent('hospitalos:open-chat-peer', { detail: peerEmail.trim().toLowerCase() }));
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
