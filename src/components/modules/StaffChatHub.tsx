import React, { useEffect, useMemo, useState } from 'react';
import { MessageSquare, Send, Shield, Lock, Users } from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { getHospitalCredentials, LocalCredential } from '../../lib/localAuth';
import { getSupabaseClient } from '../../lib/supabase';

interface ChatMessageItem {
  id: string;
  tenantId: string;
  fromEmail: string;
  fromName: string;
  fromRole: string;
  toEmail: string;
  toRole: string;
  text: string;
  sentAt: string;
}

function getChatKey(tenantId: string): string {
  return `hospitalos_chat__${tenantId || 'default'}`;
}

function loadChatMessages(tenantId: string): ChatMessageItem[] {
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

export const StaffChatHub: React.FC = () => {
  const { currentTenant, currentRole, currentUser } = useHospitalOS();
  const tenantId = currentTenant?.id || '';
  const myEmail = (currentUser?.email || `${currentRole}@hospital.local`).trim().toLowerCase();

  const [messages, setMessages] = useState<ChatMessageItem[]>(() => loadChatMessages(tenantId));
  const [selectedPeerEmail, setSelectedPeerEmail] = useState<string>('');
  const [draft, setDraft] = useState('');

  const contacts = useMemo(() => {
    const creds = getHospitalCredentials(tenantId).filter(
      c => c.email.trim().toLowerCase() !== myEmail && c.status !== 'No More'
    );
    return creds;
  }, [tenantId, myEmail]);

  useEffect(() => {
    setMessages(loadChatMessages(tenantId));
  }, [tenantId]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === getChatKey(tenantId)) {
        setMessages(loadChatMessages(tenantId));
      }
    };
    const onLocalChat = () => setMessages(loadChatMessages(tenantId));
    window.addEventListener('storage', onStorage);
    window.addEventListener('hospitalos:chat-updated', onLocalChat);

    const client = getSupabaseClient();
    const channel = client && tenantId
      ? client
          .channel(`hospitalos_chat__${tenantId}`)
          .on('broadcast', { event: 'chat-msg' }, ({ payload }: any) => {
            if (!payload || payload.tenantId !== tenantId) return;
            setMessages(prev => {
              if (prev.some(m => m.id === payload.id)) return prev;
              const next = [...prev, payload as ChatMessageItem].slice(-300);
              try { localStorage.setItem(getChatKey(tenantId), JSON.stringify(next)); } catch {}
              return next;
            });
          })
          .subscribe()
      : null;

    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('hospitalos:chat-updated', onLocalChat);
      if (channel && client) {
        try { client.removeChannel(channel); } catch {}
      }
    };
  }, [tenantId]);

  const selectedPeer: LocalCredential | undefined = useMemo(
    () => contacts.find(c => c.email.toLowerCase() === selectedPeerEmail.toLowerCase()),
    [contacts, selectedPeerEmail]
  );

  // Rule: Director (admin) can chat with anyone. Doctors can initiate chat with Director or anyone.
  // Other roles can chat with each other, and reply if Director messaged them, but cannot initiate chat to Director.
  const canInitiateToPeer = (peer: LocalCredential): boolean => {
    if (currentRole === 'admin' || currentRole === 'doctor') return true;
    if (peer.role === 'admin') {
      // Allow reply only if Director already initiated conversation with this user
      return messages.some(
        m => m.fromEmail.toLowerCase() === peer.email.toLowerCase() && m.toEmail.toLowerCase() === myEmail
      );
    }
    return true;
  };

  const threadMessages = useMemo(() => {
    if (!selectedPeer) return [];
    const peerEmail = selectedPeer.email.toLowerCase();
    return messages.filter(
      m =>
        (m.fromEmail.toLowerCase() === myEmail && m.toEmail.toLowerCase() === peerEmail) ||
        (m.fromEmail.toLowerCase() === peerEmail && m.toEmail.toLowerCase() === myEmail)
    );
  }, [messages, selectedPeer, myEmail]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !selectedPeer || !tenantId) return;
    if (!canInitiateToPeer(selectedPeer)) return;

    const item: ChatMessageItem = {
      id: `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      tenantId,
      fromEmail: myEmail,
      fromName: currentUser?.name || currentRole,
      fromRole: currentRole,
      toEmail: selectedPeer.email.toLowerCase(),
      toRole: selectedPeer.role,
      text,
      sentAt: new Date().toISOString()
    };

    const next = [...messages, item].slice(-300);
    setMessages(next);
    try {
      localStorage.setItem(getChatKey(tenantId), JSON.stringify(next));
      window.dispatchEvent(new Event('hospitalos:chat-updated'));
    } catch {}

    const client = getSupabaseClient();
    if (client) {
      const ch = client.channel(`hospitalos_chat__${tenantId}`);
      ch.subscribe((st) => {
        if (st === 'SUBSCRIBED') {
          ch.send({ type: 'broadcast', event: 'chat-msg', payload: item });
          setTimeout(() => { try { client.removeChannel(ch); } catch {} }, 1000);
        }
      });
    }

    setDraft('');
  };

  return (
    <div className="space-y-4">
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#112415] via-[#1D3B23] to-[#24482B] text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 text-[#A3E635] text-[10px] font-black uppercase tracking-wider border border-white/15">
            <MessageSquare className="w-3 h-3" />
            <span>Hospital Internal Communication</span>
          </div>
          <h2 className="font-display font-black text-2xl text-white mt-1">
            Team Chat &bull; {currentTenant?.name}
          </h2>
        </div>
        <span className="text-xs font-bold text-white/80 bg-white/10 px-3.5 py-1.5 rounded-xl border border-white/15">
          {currentRole === 'admin'
            ? 'Director: Direct chat with all roles'
            : currentRole === 'doctor'
            ? 'Doctor: Chat with Director & all staff'
            : 'Staff: Team chat enabled'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white rounded-3xl border border-[#CBD6BA] overflow-hidden shadow-xs min-h-[480px]">
        {/* Contacts List */}
        <div className="border-r border-[#CBD6BA] bg-[#FAFBF6] p-4 space-y-2 overflow-y-auto max-h-[560px]">
          <div className="flex items-center justify-between pb-2 border-b border-[#CBD6BA]">
            <span className="text-xs font-black uppercase text-[#1D3B23] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>Hospital Staff ({contacts.length})</span>
            </span>
          </div>

          {contacts.length === 0 ? (
            <p className="text-xs text-gray-500 py-8 text-center">No other staff accounts registered yet.</p>
          ) : (
            contacts.map(c => {
              const allowed = canInitiateToPeer(c);
              const isSelected = selectedPeerEmail.toLowerCase() === c.email.toLowerCase();
              const roleLabel = c.role === 'admin' ? 'Director' : c.role.replace('_', ' ').toUpperCase();

              return (
                <button
                  key={c.email}
                  type="button"
                  onClick={() => setSelectedPeerEmail(c.email)}
                  className={`w-full text-left p-3 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-[#1D3B23] text-white border-[#1D3B23]'
                      : 'bg-white hover:bg-[#F5F8ED] text-[#111D12] border-[#CBD6BA]/80'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-black truncate">{c.name}</p>
                    <p className={`text-[10px] font-bold uppercase ${isSelected ? 'text-[#A3E635]' : 'text-[#2D4530]'}`}>
                      {roleLabel} &bull; {c.department}
                    </p>
                  </div>
                  {!allowed && (
                    <Lock className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white/70' : 'text-amber-600'}`} />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Conversation Panel */}
        <div className="md:col-span-2 flex flex-col max-h-[560px]">
          {!selectedPeer ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#2D4530] space-y-2">
              <MessageSquare className="w-10 h-10 text-[#1D3B23]/40" />
              <p className="text-sm font-black text-[#111D12]">Select a staff member to start chatting</p>
              <p className="text-xs max-w-sm">
                Messages are strictly isolated to {currentTenant?.name}.
              </p>
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-[#CBD6BA] bg-[#FAFBF6] flex items-center justify-between">
                <div>
                  <p className="text-sm font-black text-[#111D12]">{selectedPeer.name}</p>
                  <p className="text-[11px] font-bold text-[#2D4530]">
                    {selectedPeer.role === 'admin' ? 'Director' : selectedPeer.role.toUpperCase()} &bull; {selectedPeer.email}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                  <Shield className="w-3 h-3" />
                  <span>Hospital Scoped</span>
                </span>
              </div>

              <div className="flex-1 p-4 space-y-2.5 overflow-y-auto bg-white">
                {threadMessages.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-10">No messages yet.</p>
                ) : (
                  threadMessages.map(m => {
                    const isMine = m.fromEmail.toLowerCase() === myEmail;
                    return (
                      <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[75%] rounded-2xl px-3.5 py-2.5 text-xs space-y-1 ${
                            isMine
                              ? 'bg-[#1D3B23] text-white'
                              : 'bg-[#F5F8ED] text-[#111D12] border border-[#CBD6BA]'
                          }`}
                        >
                          <p>{m.text}</p>
                          <p className={`text-[9.5px] ${isMine ? 'text-white/70' : 'text-gray-500'}`}>
                            {new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {canInitiateToPeer(selectedPeer) ? (
                <form onSubmit={handleSendMessage} className="p-3.5 border-t border-[#CBD6BA] bg-[#FAFBF6] flex items-center gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    placeholder={`Message ${selectedPeer.name}...`}
                    className="flex-1 h-10 px-3.5 rounded-xl bg-white border border-[#CBD6BA] text-xs font-medium text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    className="h-10 px-4 rounded-xl bg-[#1D3B23] hover:bg-[#122617] disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              ) : (
                <div className="p-3.5 border-t border-amber-200 bg-amber-50 text-amber-900 text-xs font-bold flex items-center justify-center gap-2">
                  <Lock className="w-4 h-4 text-amber-700" />
                  <span>Only Doctors can initiate direct chats with the Director. You can reply once the Director messages you.</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
