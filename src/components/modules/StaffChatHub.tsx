import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  Send,
  Shield,
  Lock,
  Users,
  Search,
  Sparkles,
  CheckCheck
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { getHospitalCredentials, LocalCredential } from '../../lib/localAuth';
import { getSupabaseClient } from '../../lib/supabase';
import {
  ChatMessageItem,
  appendChatMessage,
  consumePendingChatPeer,
  getChatKey,
  getUnreadCountByPeer,
  loadChatMessages,
  markThreadRead
} from '../../lib/chatStore';

const QUICK_PHRASES = [
  'Patient ready for review',
  'Please check updated lab report',
  'Urgent consult requested',
  'Acknowledged, thank you'
];

function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

function getRoleAvatarStyle(role: string): string {
  switch (role) {
    case 'admin':
      return 'from-[#112415] to-[#285731] text-[#A3E635]';
    case 'doctor':
      return 'from-emerald-700 to-teal-600 text-white';
    case 'nurse':
      return 'from-sky-700 to-cyan-600 text-white';
    case 'pharmacist':
      return 'from-violet-700 to-purple-600 text-white';
    case 'lab_tech':
      return 'from-amber-600 to-orange-600 text-white';
    case 'accountant':
    case 'owner':
      return 'from-slate-800 to-slate-600 text-white';
    default:
      return 'from-[#1D3B23] to-[#39786B] text-white';
  }
}

export const StaffChatHub: React.FC = () => {
  const { currentTenant, currentRole, currentUser } = useHospitalOS();
  const tenantId = currentTenant?.id || '';
  const myEmail = (currentUser?.email || `${currentRole}@hospital.local`).trim().toLowerCase();

  const [messages, setMessages] = useState<ChatMessageItem[]>(() => loadChatMessages(tenantId));
  const [selectedPeerEmail, setSelectedPeerEmail] = useState<string>(() => consumePendingChatPeer());
  const [contactSearch, setContactSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'doctor' | 'staff'>('ALL');
  const [draft, setDraft] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const pending = consumePendingChatPeer();
    if (pending) setSelectedPeerEmail(pending);
    const onOpenPeer = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) setSelectedPeerEmail(detail);
    };
    window.addEventListener('hospitalos:open-chat-peer', onOpenPeer);
    return () => window.removeEventListener('hospitalos:open-chat-peer', onOpenPeer);
  }, []);

  const contacts = useMemo(() => {
    const creds = getHospitalCredentials(tenantId).filter(
      c => c.email.trim().toLowerCase() !== myEmail && c.status !== 'No More'
    );
    return creds;
  }, [tenantId, myEmail]);

  const filteredContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    return contacts.filter(c => {
      const matchesRole =
        roleFilter === 'ALL' ||
        (roleFilter === 'doctor' ? c.role === 'doctor' : c.role !== 'doctor');
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        (c.department || '').toLowerCase().includes(q);
      return matchesRole && matchesSearch;
    });
  }, [contacts, contactSearch, roleFilter]);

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
      return messages.some(
        m => m.fromEmail.toLowerCase() === peer.email.toLowerCase() && m.toEmail.toLowerCase() === myEmail
      );
    }
    return true;
  };

  const getLastMessageForPeer = (peerEmail: string): ChatMessageItem | undefined => {
    const p = peerEmail.toLowerCase();
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (
        (m.fromEmail.toLowerCase() === myEmail && m.toEmail.toLowerCase() === p) ||
        (m.fromEmail.toLowerCase() === p && m.toEmail.toLowerCase() === myEmail)
      ) {
        return m;
      }
    }
    return undefined;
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

  useEffect(() => {
    if (selectedPeerEmail && tenantId && myEmail) {
      markThreadRead(tenantId, myEmail, selectedPeerEmail);
    }
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [selectedPeerEmail, threadMessages.length, tenantId, myEmail]);

  const sendText = (rawText: string) => {
    const text = rawText.trim();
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

    const res = appendChatMessage(tenantId, item);
    setMessages(res.messages);
    markThreadRead(tenantId, myEmail, selectedPeer.email);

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
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    sendText(draft);
    setDraft('');
  };

  return (
    <div className="space-y-4 glide-enter">
      {/* Custom smooth scrollbar styles for chat panes */}
      <style>{`
        .chat-scroll::-webkit-scrollbar {
          width: 6px;
        }
        .chat-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .chat-scroll::-webkit-scrollbar-thumb {
          background: rgba(29, 59, 35, 0.22);
          border-radius: 9999px;
        }
        .chat-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(29, 59, 35, 0.42);
        }
      `}</style>

      {/* Stylish Top Header */}
      <div className="relative overflow-hidden p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-[#0F2214] via-[#1D3B23] to-[#264E2E] text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="pointer-events-none absolute -right-10 -top-10 w-44 h-44 rounded-full bg-emerald-400/15 blur-2xl" />
        <div className="relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 text-[#A3E635] text-[10px] font-black uppercase tracking-wider border border-white/15">
            <Sparkles className="w-3 h-3" />
            <span>Hospital Internal Communication</span>
          </div>
          <h2 className="font-display font-black text-2xl text-white mt-1.5 tracking-tight">
            Team Chat &bull; {currentTenant?.name}
          </h2>
        </div>
        <div className="relative z-10 flex items-center gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-bold text-white/95 bg-white/10 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/15">
            <span className="w-2 h-2 rounded-full bg-[#A3E635] animate-pulse" />
            {currentRole === 'admin'
              ? 'Director: Direct chat with all roles'
              : currentRole === 'doctor'
              ? 'Doctor: Chat with Director & all staff'
              : 'Staff: Team chat enabled'}
          </span>
        </div>
      </div>

      {/* Main Split Chat Shell with Fixed Scrollable Heights */}
      <div className="grid grid-cols-1 md:grid-cols-12 bg-white rounded-3xl border-2 border-[#CBD6BA] overflow-hidden shadow-lg h-[calc(100vh-15rem)] min-h-[500px] max-h-[740px]">
        {/* Left Contacts Sidebar */}
        <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#CBD6BA] bg-gradient-to-b from-[#FAFBF6] to-[#F3F6EC] flex flex-col min-h-0">
          <div className="p-4 border-b border-[#CBD6BA]/80 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-[#1D3B23] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>Hospital Staff ({filteredContacts.length})</span>
              </span>
              <div className="flex items-center gap-1">
                {(['ALL', 'doctor', 'staff'] as const).map(f => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setRoleFilter(f)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase transition cursor-pointer ${
                      roleFilter === f
                        ? 'bg-[#1D3B23] text-white'
                        : 'bg-white text-[#2D4530] border border-[#CBD6BA] hover:bg-[#E5E8CE]'
                    }`}
                  >
                    {f === 'ALL' ? 'All' : f === 'doctor' ? 'Doctors' : 'Staff'}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#2D4530]/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={contactSearch}
                onChange={e => setContactSearch(e.target.value)}
                placeholder="Search name, role, or dept..."
                className="w-full h-9 pl-8 pr-3 rounded-xl bg-white border border-[#CBD6BA] text-xs font-medium text-[#111D12] placeholder:text-gray-400 focus:outline-none focus:border-[#1D3B23] transition"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto scroll-smooth chat-scroll p-3 space-y-1.5 min-h-0">
            {filteredContacts.length === 0 ? (
              <p className="text-xs text-gray-500 py-10 text-center">No matching staff contacts found.</p>
            ) : (
              filteredContacts.map(c => {
                const allowed = canInitiateToPeer(c);
                const isSelected = selectedPeerEmail.toLowerCase() === c.email.toLowerCase();
                const roleLabel = c.role === 'admin' ? 'Director' : c.role.replace('_', ' ').toUpperCase();
                const lastMsg = getLastMessageForPeer(c.email);
                const unreadCount = isSelected ? 0 : getUnreadCountByPeer(tenantId, myEmail, c.email);

                return (
                  <button
                    key={c.email}
                    type="button"
                    onClick={() => setSelectedPeerEmail(c.email)}
                    className={`w-full text-left p-3 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center gap-3 group ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#1D3B23] to-[#264E2E] text-white border-[#1D3B23] shadow-md translate-x-0.5'
                        : 'bg-white hover:bg-[#EFF4E5] text-[#111D12] border-[#CBD6BA]/70 hover:border-[#1D3B23]/40'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div
                        className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${getRoleAvatarStyle(
                          c.role
                        )} flex items-center justify-center font-black text-xs shadow-xs`}
                      >
                        {getInitials(c.name)}
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-black truncate">{c.name}</p>
                        {lastMsg && (
                          <span className={`text-[9.5px] font-semibold shrink-0 ${isSelected ? 'text-white/75' : 'text-gray-400'}`}>
                            {new Date(lastMsg.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                      <p className={`text-[10px] font-bold uppercase truncate ${isSelected ? 'text-[#A3E635]' : 'text-[#2D4530]'}`}>
                        {roleLabel} &bull; {c.department}
                      </p>
                      {lastMsg && (
                        <p className={`text-[11px] truncate mt-0.5 ${isSelected ? 'text-white/80' : 'text-gray-500'}`}>
                          {lastMsg.fromEmail.toLowerCase() === myEmail ? 'You: ' : ''}
                          {lastMsg.text}
                        </p>
                      )}
                    </div>

                    {unreadCount > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#25D366] text-white text-[10px] font-black flex items-center justify-center shadow-xs shrink-0">
                        {unreadCount}
                      </span>
                    )}

                    {!allowed && (
                      <Lock className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white/70' : 'text-amber-600'}`} />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Conversation Thread */}
        <div className="md:col-span-8 flex flex-col min-h-0 bg-[#F8FAF5]">
          {!selectedPeer ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#2D4530] space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-[#E5E8CE] border border-[#CBD6BA] flex items-center justify-center shadow-xs">
                <MessageSquare className="w-8 h-8 text-[#1D3B23]" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-black text-[#111D12]">Select a colleague to start messaging</p>
                <p className="text-xs max-w-sm text-[#2D4530]/80">
                  Real-time encrypted channel strictly scoped to {currentTenant?.name}.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Active Peer Header */}
              <div className="px-5 py-3.5 border-b border-[#CBD6BA] bg-white flex items-center justify-between gap-3 shrink-0 shadow-2xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${getRoleAvatarStyle(
                      selectedPeer.role
                    )} flex items-center justify-center font-black text-xs shadow-xs shrink-0`}
                  >
                    {getInitials(selectedPeer.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-[#111D12] truncate">{selectedPeer.name}</p>
                    <p className="text-[11px] font-bold text-[#2D4530] truncate">
                      {selectedPeer.role === 'admin' ? 'Director' : selectedPeer.role.replace('_', ' ').toUpperCase()} &bull; {selectedPeer.department}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-black shrink-0">
                  <Shield className="w-3 h-3" />
                  <span>Hospital Scoped</span>
                </span>
              </div>

              {/* Scrollable Messages Viewport */}
              <div
                className="flex-1 overflow-y-auto scroll-smooth chat-scroll p-5 space-y-3 min-h-0"
                style={{
                  backgroundImage: 'radial-gradient(rgba(29, 59, 35, 0.06) 1px, transparent 1px)',
                  backgroundSize: '18px 18px'
                }}
              >
                {threadMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-2">
                    <span className="px-3.5 py-1.5 rounded-full bg-white border border-[#CBD6BA] text-xs font-bold text-[#2D4530] shadow-2xs">
                      Start your conversation with {selectedPeer.name}
                    </span>
                  </div>
                ) : (
                  threadMessages.map(m => {
                    const isMine = m.fromEmail.toLowerCase() === myEmail;
                    return (
                      <div key={m.id} className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}>
                        {!isMine && (
                          <div
                            className={`w-7 h-7 rounded-xl bg-gradient-to-br ${getRoleAvatarStyle(
                              selectedPeer.role
                            )} flex items-center justify-center font-black text-[10px] shrink-0 shadow-2xs`}
                          >
                            {getInitials(selectedPeer.name)}
                          </div>
                        )}
                        <div
                          className={`max-w-[76%] rounded-2xl px-4 py-2.5 text-xs shadow-xs transition-all ${
                            isMine
                              ? 'bg-gradient-to-br from-[#1D3B23] to-[#264E2E] text-white rounded-br-sm'
                              : 'bg-white text-[#111D12] border border-[#CBD6BA] rounded-bl-sm'
                          }`}
                        >
                          <p className="leading-relaxed whitespace-pre-wrap break-words">{m.text}</p>
                          <div
                            className={`mt-1 flex items-center justify-end gap-1 text-[9.5px] font-semibold ${
                              isMine ? 'text-white/75' : 'text-gray-400'
                            }`}
                          >
                            <span>{new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            {isMine && <CheckCheck className="w-3 h-3 text-[#A3E635]" />}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer / Quick Replies */}
              {canInitiateToPeer(selectedPeer) ? (
                <div className="border-t border-[#CBD6BA] bg-white p-3.5 space-y-2.5 shrink-0">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {QUICK_PHRASES.map(phrase => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => sendText(phrase)}
                        className="px-2.5 py-1 rounded-full bg-[#F5F8ED] hover:bg-[#E5E8CE] border border-[#CBD6BA] text-[10.5px] font-bold text-[#1D3B23] whitespace-nowrap transition cursor-pointer"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={draft}
                      onChange={e => setDraft(e.target.value)}
                      placeholder={`Write a message to ${selectedPeer.name}...`}
                      className="flex-1 h-11 px-4 rounded-2xl bg-[#F8FAF5] focus:bg-white border border-[#CBD6BA] text-xs font-medium text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 transition"
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim()}
                      className="h-11 px-5 rounded-2xl bg-gradient-to-r from-[#1D3B23] to-[#264E2E] hover:from-[#122617] hover:to-[#1D3B23] disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition active:scale-[0.98] cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              ) : (
                <div className="p-4 border-t border-amber-200 bg-amber-50 text-amber-900 text-xs font-bold flex items-center justify-center gap-2 shrink-0">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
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
