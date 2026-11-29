import React, { useEffect, useState } from 'react';
import { MessageCircle, X, ArrowRight } from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { getSupabaseClient } from '../../lib/supabase';
import {
  ChatMessageItem,
  appendChatMessage,
  formatDuration,
  getChatKey,
  loadChatGroups,
  loadChatMessages,
  loadChatSettings,
  playWhatsAppChime,
  setPendingChatPeer
} from '../../lib/chatStore';

function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export const WhatsAppChatNotifier: React.FC = () => {
  const { currentTenant, currentRole, currentUser, activeModule, setActiveModule } = useHospitalOS();
  const tenantId = currentTenant?.id || '';
  const myEmail = (currentUser?.email || `${currentRole}@hospital.local`).trim().toLowerCase();

  const [toastQueue, setToastQueue] = useState<ChatMessageItem[]>([]);

  useEffect(() => {
    if (!tenantId || !myEmail) return;

    const triggerToast = (msg: ChatMessageItem) => {
      if (msg.fromEmail.toLowerCase() === myEmail) return;

      if (msg.groupId) {
        const grp = loadChatGroups(tenantId).find(g => g.id === msg.groupId);
        if (!grp || !grp.members.includes(myEmail)) return;
      } else if (msg.toEmail.toLowerCase() !== myEmail) {
        return;
      }

      setToastQueue(prev => {
        if (prev.some(t => t.id === msg.id)) return prev;
        return [msg, ...prev].slice(0, 3);
      });

      const settings = loadChatSettings(tenantId, myEmail);
      if (settings.soundEnabled) {
        playWhatsAppChime();
      }

      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification(
            msg.groupName ? `${msg.fromName} in ${msg.groupName}` : `${msg.fromName} (${msg.fromRole === 'admin' ? 'Director' : msg.fromRole.toUpperCase()})`,
            {
              body: msg.text || (msg.voiceNote ? '🎤 Voice message' : '📎 Attachment')
            }
          );
        } catch {}
      }

      setTimeout(() => {
        setToastQueue(prev => prev.filter(t => t.id !== msg.id));
      }, 8000);
    };

    let lastKnownCount = loadChatMessages(tenantId).length;
    const onStorage = (e: StorageEvent) => {
      if (e.key === getChatKey(tenantId)) {
        const list = loadChatMessages(tenantId);
        if (list.length > lastKnownCount) {
          const newest = list[list.length - 1];
          if (newest) triggerToast(newest);
        }
        lastKnownCount = list.length;
        window.dispatchEvent(new Event('hospitalos:chat-unread-updated'));
      }
    };
    window.addEventListener('storage', onStorage);

    const client = getSupabaseClient();
    const channel = client
      ? client
          .channel(`hospitalos_chat__${tenantId}`)
          .on('broadcast', { event: 'chat-msg' }, ({ payload }: any) => {
            if (!payload || payload.tenantId !== tenantId) return;
            const msg = payload as ChatMessageItem;
            const res = appendChatMessage(tenantId, msg);
            if (res.added) {
              lastKnownCount = res.messages.length;
              triggerToast(msg);
            }
          })
          .subscribe()
      : null;

    return () => {
      window.removeEventListener('storage', onStorage);
      if (channel && client) {
        try { client.removeChannel(channel); } catch {}
      }
    };
  }, [tenantId, myEmail, activeModule]);

  if (toastQueue.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[9998] flex flex-col gap-3 w-[340px] max-w-[calc(100vw-2rem)] pointer-events-none">
      {toastQueue.map(msg => {
        const roleLabel = msg.fromRole === 'admin' ? 'Director' : msg.fromRole.replace('_', ' ').toUpperCase();
        const preview =
          msg.text ||
          (msg.voiceNote
            ? `🎤 Voice message (${formatDuration(msg.voiceNote.durationSec)})`
            : msg.attachments && msg.attachments.length > 0
            ? msg.attachments[0].mimeType.startsWith('image/')
              ? `📷 Photo: ${msg.attachments[0].name}`
              : `📎 File: ${msg.attachments[0].name}`
            : 'New message');

        return (
          <div
            key={msg.id}
            className="pointer-events-auto rounded-2xl bg-white border-2 border-emerald-500/80 shadow-2xl overflow-hidden animate-in slide-in-from-right-5 fade-in duration-200"
          >
            <div className="px-3.5 py-2 bg-gradient-to-r from-[#075E54] via-[#128C7E] to-[#1D3B23] text-white flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-black tracking-wide">
                <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                <span>{msg.groupName ? `Group • ${msg.groupName}` : 'Team Chat • New Message'}</span>
              </div>
              <button
                type="button"
                onClick={() => setToastQueue(prev => prev.filter(t => t.id !== msg.id))}
                className="text-white/80 hover:text-white p-0.5 rounded cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-3.5 flex items-start gap-3">
              <div className="relative shrink-0">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#128C7E] to-[#075E54] text-white font-black text-xs flex items-center justify-center shadow-sm">
                  {getInitials(msg.fromName)}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#25D366] border-2 border-white" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-black text-[#111D12] truncate">{msg.fromName}</p>
                  <span className="text-[10px] font-semibold text-gray-400 shrink-0">
                    {new Date(msg.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-[10px] font-bold uppercase text-emerald-700">{roleLabel}</p>
                <p className="text-xs text-[#2D4530] mt-1 line-clamp-2 break-words">{preview}</p>

                <div className="mt-2.5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingChatPeer(msg.groupId ? `group:${msg.groupId}` : msg.fromEmail);
                      setActiveModule('chat');
                      setToastQueue(prev => prev.filter(t => t.id !== msg.id));
                    }}
                    className="px-3 py-1 rounded-full bg-[#25D366] hover:bg-[#1ebc59] text-white text-[11px] font-black inline-flex items-center gap-1 shadow-xs transition cursor-pointer"
                  >
                    <span>Reply</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
