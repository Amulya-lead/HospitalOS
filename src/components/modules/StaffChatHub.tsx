import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MessageSquare,
  Send,
  Shield,
  Lock,
  Users,
  Search,
  Sparkles,
  CheckCheck,
  Paperclip,
  Image as ImageIcon,
  FileText,
  Download,
  X,
  Upload,
  Pin,
  Copy,
  Trash2,
  Smile,
  Mic,
  MoreVertical,
  Settings,
  Plus,
  Check,
  Volume2,
  VolumeX,
  CornerUpRight,
  CornerUpLeft,
  Star,
  CheckSquare
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { getHospitalCredentials, LocalCredential } from '../../lib/localAuth';
import { getSupabaseClient } from '../../lib/supabase';
import {
  ChatAttachment,
  ChatGroup,
  ChatMessageItem,
  ChatReplyRef,
  ChatUserSettings,
  ChatVoiceNote,
  appendChatMessage,
  consumePendingChatPeer,
  formatDuration,
  formatFileSize,
  getChatGroupsKey,
  getChatKey,
  getUnreadCountByPeer,
  loadChatGroups,
  loadChatMessages,
  loadChatSettings,
  markThreadRead,
  saveChatGroups,
  saveChatMessages,
  saveChatSettings
} from '../../lib/chatStore';

const QUICK_PHRASES = [
  'Patient ready for review',
  'Please check updated lab report',
  'Urgent consult requested',
  'Acknowledged, thank you'
];

const EMOJI_PALETTE = [
  '👍', '❤️', '🙏', '✅', '😊', '👏', '🔥', '🎉',
  '🩺', '💊', '🧪', '🏥', '📋', '🚑', '⏰', '📞',
  '⚠️', '❗', '👌', '🤝', '💡', '📄', '📷', '🎤'
];

const QUICK_REACTIONS = ['👍', '❤️', '✅', '🙏'];
const MAX_FILE_BYTES = 2.5 * 1024 * 1024;

function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

function getRoleAvatarStyle(role: string): string {
  switch (role) {
    case 'group':
      return 'from-[#075E54] to-[#128C7E] text-white';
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

function formatDayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export const StaffChatHub: React.FC = () => {
  const { currentTenant, currentRole, currentUser } = useHospitalOS();
  const tenantId = currentTenant?.id || '';
  const myEmail = (currentUser?.email || `${currentRole}@hospital.local`).trim().toLowerCase();

  const [messages, setMessages] = useState<ChatMessageItem[]>(() => loadChatMessages(tenantId));
  const [groups, setGroups] = useState<ChatGroup[]>(() => loadChatGroups(tenantId));
  const [settings, setSettings] = useState<ChatUserSettings>(() => loadChatSettings(tenantId, myEmail));
  const [selectedThreadId, setSelectedThreadId] = useState<string>(() => consumePendingChatPeer());

  const [contactSearch, setContactSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'doctor' | 'staff' | 'groups'>('ALL');
  const [draft, setDraft] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [lightboxImage, setLightboxImage] = useState<ChatAttachment | null>(null);

  // Interactive UI states
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupMembers, setNewGroupMembers] = useState<string[]>([]);

  // Reply, Forward, Star, In-Chat Search, Multi-Select
  const [replyingTo, setReplyingTo] = useState<ChatReplyRef | null>(null);
  const [forwardingMessages, setForwardingMessages] = useState<ChatMessageItem[]>([]);
  const [forwardTargets, setForwardTargets] = useState<string[]>([]);
  const [forwardSearch, setForwardSearch] = useState('');
  const [showInChatSearch, setShowInChatSearch] = useState(false);
  const [inChatQuery, setInChatQuery] = useState('');
  const [starredOnly, setStarredOnly] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<string[]>([]);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordingStartRef = useRef<number>(0);
  const cancelRecordingRef = useRef<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const showQuickToast = (msg: string) => {
    setToastBanner(msg);
    setTimeout(() => setToastBanner(null), 2600);
  };

  useEffect(() => {
    const pending = consumePendingChatPeer();
    if (pending) setSelectedThreadId(pending);
    const onOpenPeer = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) setSelectedThreadId(detail);
    };
    window.addEventListener('hospitalos:open-chat-peer', onOpenPeer);
    return () => window.removeEventListener('hospitalos:open-chat-peer', onOpenPeer);
  }, []);

  useEffect(() => {
    setMessages(loadChatMessages(tenantId));
    setGroups(loadChatGroups(tenantId));
    setSettings(loadChatSettings(tenantId, myEmail));
  }, [tenantId, myEmail]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === getChatKey(tenantId)) setMessages(loadChatMessages(tenantId));
      if (e.key === getChatGroupsKey(tenantId)) setGroups(loadChatGroups(tenantId));
    };
    const onLocalChat = () => setMessages(loadChatMessages(tenantId));
    const onLocalGroups = () => setGroups(loadChatGroups(tenantId));
    window.addEventListener('storage', onStorage);
    window.addEventListener('hospitalos:chat-updated', onLocalChat);
    window.addEventListener('hospitalos:chat-groups-updated', onLocalGroups);

    const client = getSupabaseClient();
    const channel = client && tenantId
      ? client
          .channel(`hospitalos_chat__${tenantId}`)
          .on('broadcast', { event: 'chat-msg' }, ({ payload }: any) => {
            if (!payload || payload.tenantId !== tenantId) return;
            setMessages(prev => {
              if (prev.some(m => m.id === payload.id)) return prev;
              return saveChatMessages(tenantId, [...prev, payload as ChatMessageItem]);
            });
          })
          .on('broadcast', { event: 'chat-group' }, ({ payload }: any) => {
            if (!payload || payload.tenantId !== tenantId) return;
            const grp = payload as ChatGroup;
            setGroups(prev => {
              if (prev.some(g => g.id === grp.id)) return prev;
              const next = [grp, ...prev];
              saveChatGroups(tenantId, next);
              return next;
            });
          })
          .subscribe()
      : null;

    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('hospitalos:chat-updated', onLocalChat);
      window.removeEventListener('hospitalos:chat-groups-updated', onLocalGroups);
      if (channel && client) {
        try { client.removeChannel(channel); } catch {}
      }
    };
  }, [tenantId]);

  const contacts = useMemo(() => {
    return getHospitalCredentials(tenantId).filter(
      c => c.email.trim().toLowerCase() !== myEmail && c.status !== 'No More'
    );
  }, [tenantId, myEmail]);

  const myGroups = useMemo(() => {
    return groups.filter(g => g.members.includes(myEmail));
  }, [groups, myEmail]);

  const canInitiateToPeer = (peer: LocalCredential): boolean => {
    if (currentRole === 'admin' || currentRole === 'doctor') return true;
    if (peer.role === 'admin') {
      return messages.some(
        m => !m.groupId && m.fromEmail.toLowerCase() === peer.email.toLowerCase() && m.toEmail.toLowerCase() === myEmail
      );
    }
    return true;
  };

  type SidebarThread =
    | { kind: 'group'; id: string; group: ChatGroup; title: string; subtitle: string; role: string; pinned: boolean }
    | { kind: 'dm'; id: string; peer: LocalCredential; title: string; subtitle: string; role: string; pinned: boolean };

  const allAvailableThreads = useMemo<SidebarThread[]>(() => {
    const pinnedSet = new Set(settings.pinnedChats.map(x => x.toLowerCase()));
    const list: SidebarThread[] = [];
    for (const g of myGroups) {
      const tid = `group:${g.id}`;
      list.push({
        kind: 'group',
        id: tid,
        group: g,
        title: g.name,
        subtitle: `${g.members.length} members`,
        role: 'group',
        pinned: pinnedSet.has(tid.toLowerCase())
      });
    }
    for (const c of contacts) {
      const roleLabel = c.role === 'admin' ? 'Director' : c.role.replace('_', ' ').toUpperCase();
      list.push({
        kind: 'dm',
        id: c.email.toLowerCase(),
        peer: c,
        title: c.name,
        subtitle: `${roleLabel} • ${c.department}`,
        role: c.role,
        pinned: pinnedSet.has(c.email.toLowerCase())
      });
    }
    list.sort((a, b) => (a.pinned === b.pinned ? 0 : a.pinned ? -1 : 1));
    return list;
  }, [myGroups, contacts, settings.pinnedChats]);

  const sidebarThreads = useMemo<SidebarThread[]>(() => {
    const q = contactSearch.trim().toLowerCase();
    return allAvailableThreads.filter(t => {
      if (roleFilter === 'groups' && t.kind !== 'group') return false;
      if (roleFilter === 'doctor' && (t.kind !== 'dm' || t.peer.role !== 'doctor')) return false;
      if (roleFilter === 'staff' && (t.kind !== 'dm' || t.peer.role === 'doctor')) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.subtitle.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allAvailableThreads, contactSearch, roleFilter]);

  const activeThread = useMemo(
    () => allAvailableThreads.find(t => t.id.toLowerCase() === selectedThreadId.toLowerCase()),
    [allAvailableThreads, selectedThreadId]
  );

  const getLastMessageForThread = (threadId: string): ChatMessageItem | undefined => {
    const tid = threadId.toLowerCase();
    if (tid.startsWith('group:')) {
      const gid = tid.slice(6);
      for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i].groupId?.toLowerCase() === gid) return messages[i];
      }
      return undefined;
    }
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (
        !m.groupId &&
        ((m.fromEmail.toLowerCase() === myEmail && m.toEmail.toLowerCase() === tid) ||
          (m.fromEmail.toLowerCase() === tid && m.toEmail.toLowerCase() === myEmail))
      ) {
        return m;
      }
    }
    return undefined;
  };

  const threadMessages = useMemo(() => {
    if (!activeThread) return [];
    let base: ChatMessageItem[];
    if (activeThread.kind === 'group') {
      const gid = activeThread.group.id.toLowerCase();
      base = messages.filter(m => m.groupId?.toLowerCase() === gid);
    } else {
      const peerEmail = activeThread.peer.email.toLowerCase();
      base = messages.filter(
        m =>
          !m.groupId &&
          ((m.fromEmail.toLowerCase() === myEmail && m.toEmail.toLowerCase() === peerEmail) ||
            (m.fromEmail.toLowerCase() === peerEmail && m.toEmail.toLowerCase() === myEmail))
      );
    }
    if (starredOnly) {
      base = base.filter(m => (m.starredBy || []).includes(myEmail));
    }
    const q = inChatQuery.trim().toLowerCase();
    if (q) {
      base = base.filter(
        m =>
          m.text.toLowerCase().includes(q) ||
          m.fromName.toLowerCase().includes(q) ||
          (m.attachments || []).some(a => a.name.toLowerCase().includes(q))
      );
    }
    return base;
  }, [messages, activeThread, myEmail, starredOnly, inChatQuery]);

  const pinnedThreadMessages = useMemo(
    () => threadMessages.filter(m => m.pinned),
    [threadMessages]
  );

  const displayedMessages = useMemo(() => {
    if (threadMessages.length <= visibleLimit) return threadMessages;
    return threadMessages.slice(threadMessages.length - visibleLimit);
  }, [threadMessages, visibleLimit]);

  useEffect(() => {
    setVisibleLimit(60);
    setShowHeaderMenu(false);
    setShowEmojiPicker(false);
    setReplyingTo(null);
    setSelectMode(false);
    setSelectedMsgIds([]);
    setStarredOnly(false);
    setShowInChatSearch(false);
    setInChatQuery('');
  }, [selectedThreadId]);

  useEffect(() => {
    if (selectedThreadId && tenantId && myEmail) {
      markThreadRead(tenantId, myEmail, selectedThreadId);
    }
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [selectedThreadId, threadMessages.length, tenantId, myEmail]);

  const updateSettings = (patch: Partial<ChatUserSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveChatSettings(tenantId, myEmail, next);
  };

  const togglePinChat = (threadId: string) => {
    const key = threadId.toLowerCase();
    const exists = settings.pinnedChats.some(x => x.toLowerCase() === key);
    const nextPinned = exists
      ? settings.pinnedChats.filter(x => x.toLowerCase() !== key)
      : [key, ...settings.pinnedChats];
    updateSettings({ pinnedChats: nextPinned });
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const added: ChatAttachment[] = [];
    for (const file of Array.from(fileList)) {
      if (file.size > MAX_FILE_BYTES) {
        setUploadError(`"${file.name}" exceeds 2.5 MB limit for instant hospital chat.`);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        added.push({
          id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl
        });
      } catch {
        setUploadError(`Could not attach "${file.name}".`);
      }
    }
    if (added.length > 0) {
      setPendingAttachments(prev => [...prev, ...added].slice(0, 5));
    }
  };

  const broadcastMessage = (item: ChatMessageItem) => {
    const client = getSupabaseClient();
    if (!client) return;
    const ch = client.channel(`hospitalos_chat__${tenantId}`);
    ch.subscribe((st) => {
      if (st === 'SUBSCRIBED') {
        ch.send({ type: 'broadcast', event: 'chat-msg', payload: item });
        setTimeout(() => { try { client.removeChannel(ch); } catch {} }, 1200);
      }
    });
  };

  const sendMessagePayload = (
    rawText: string,
    attachmentsToSend: ChatAttachment[] = [],
    voiceNote?: ChatVoiceNote
  ) => {
    const text = rawText.trim();
    if ((!text && attachmentsToSend.length === 0 && !voiceNote) || !activeThread || !tenantId) return;
    if (activeThread.kind === 'dm' && !canInitiateToPeer(activeThread.peer)) return;

    const item: ChatMessageItem = {
      id: `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      tenantId,
      fromEmail: myEmail,
      fromName: currentUser?.name || currentRole,
      fromRole: currentRole,
      toEmail: activeThread.kind === 'group' ? `group:${activeThread.group.id}` : activeThread.peer.email.toLowerCase(),
      toRole: activeThread.kind === 'group' ? 'group' : activeThread.peer.role,
      groupId: activeThread.kind === 'group' ? activeThread.group.id : undefined,
      groupName: activeThread.kind === 'group' ? activeThread.group.name : undefined,
      text,
      attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
      voiceNote,
      replyTo: replyingTo || undefined,
      sentAt: new Date().toISOString()
    };

    const res = appendChatMessage(tenantId, item);
    setMessages(res.messages);
    markThreadRead(tenantId, myEmail, activeThread.id);
    setReplyingTo(null);
    broadcastMessage(item);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() && pendingAttachments.length === 0) return;
    sendMessagePayload(draft, pendingAttachments);
    setDraft('');
    setPendingAttachments([]);
    setUploadError(null);
    setShowEmojiPicker(false);
  };

  // Voice Note Recording
  const startVoiceRecording = async () => {
    setUploadError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;
      recordingStartRef.current = Date.now();
      setRecordingSec(0);
      setIsRecording(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        if (recordTimerRef.current) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        setIsRecording(false);
        if (cancelRecordingRef.current) return;

        const durationSec = Math.max(1, Math.round((Date.now() - recordingStartRef.current) / 1000));
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > MAX_FILE_BYTES) {
          setUploadError('Voice message is too long (over 2.5 MB).');
          return;
        }
        try {
          const dataUrl = await readFileAsDataUrl(blob);
          sendMessagePayload('', [], {
            dataUrl,
            durationSec,
            mimeType: blob.type || 'audio/webm'
          });
        } catch {
          setUploadError('Could not process voice recording.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSec(Math.round((Date.now() - recordingStartRef.current) / 1000));
      }, 500);
    } catch {
      setUploadError('Microphone access denied or unavailable.');
    }
  };

  const stopVoiceRecording = (cancel = false) => {
    cancelRecordingRef.current = cancel;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      setIsRecording(false);
    }
  };

  // Message Actions: Copy, Delete, Pin, Star, React, Forward
  const handleCopyMessage = (m: ChatMessageItem) => {
    if (!m.text) return;
    navigator.clipboard?.writeText(m.text);
    setCopiedMsgId(m.id);
    setTimeout(() => setCopiedMsgId(null), 1600);
  };

  const handleDeleteMessages = (ids: string[]) => {
    const idSet = new Set(ids);
    const next = saveChatMessages(tenantId, messages.filter(m => !idSet.has(m.id)));
    setMessages(next);
    setSelectedMsgIds([]);
    setSelectMode(false);
    showQuickToast(`Deleted ${ids.length} message${ids.length > 1 ? 's' : ''}.`);
  };

  const handleTogglePinMessage = (msgId: string) => {
    const next = saveChatMessages(
      tenantId,
      messages.map(m => (m.id === msgId ? { ...m, pinned: !m.pinned } : m))
    );
    setMessages(next);
  };

  const handleToggleStarMessage = (msgId: string) => {
    const next = saveChatMessages(
      tenantId,
      messages.map(m => {
        if (m.id !== msgId) return m;
        const list = m.starredBy || [];
        const updated = list.includes(myEmail) ? list.filter(e => e !== myEmail) : [...list, myEmail];
        return { ...m, starredBy: updated };
      })
    );
    setMessages(next);
  };

  const handleToggleReaction = (msgId: string, emoji: string) => {
    const next = saveChatMessages(
      tenantId,
      messages.map(m => {
        if (m.id !== msgId) return m;
        const reactions = { ...(m.reactions || {}) };
        const users = reactions[emoji] ? [...reactions[emoji]] : [];
        if (users.includes(myEmail)) {
          reactions[emoji] = users.filter(u => u !== myEmail);
          if (reactions[emoji].length === 0) delete reactions[emoji];
        } else {
          reactions[emoji] = [...users, myEmail];
        }
        return { ...m, reactions };
      })
    );
    setMessages(next);
  };

  const openForwardModal = (msgs: ChatMessageItem[]) => {
    setForwardingMessages(msgs);
    setForwardTargets([]);
    setForwardSearch('');
  };

  const handleConfirmForward = (e: React.FormEvent) => {
    e.preventDefault();
    if (forwardingMessages.length === 0 || forwardTargets.length === 0) return;
    let currentList = [...messages];

    for (const targetId of forwardTargets) {
      const targetThread = allAvailableThreads.find(t => t.id.toLowerCase() === targetId.toLowerCase());
      if (!targetThread) continue;
      if (targetThread.kind === 'dm' && !canInitiateToPeer(targetThread.peer)) continue;

      for (const orig of forwardingMessages) {
        const fwdItem: ChatMessageItem = {
          id: `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          tenantId,
          fromEmail: myEmail,
          fromName: currentUser?.name || currentRole,
          fromRole: currentRole,
          toEmail: targetThread.kind === 'group' ? `group:${targetThread.group.id}` : targetThread.peer.email.toLowerCase(),
          toRole: targetThread.kind === 'group' ? 'group' : targetThread.peer.role,
          groupId: targetThread.kind === 'group' ? targetThread.group.id : undefined,
          groupName: targetThread.kind === 'group' ? targetThread.group.name : undefined,
          text: orig.text,
          attachments: orig.attachments,
          voiceNote: orig.voiceNote,
          forwarded: true,
          sentAt: new Date().toISOString()
        };
        currentList = [...currentList, fwdItem];
        broadcastMessage(fwdItem);
      }
    }

    setMessages(saveChatMessages(tenantId, currentList));
    showQuickToast(`Forwarded to ${forwardTargets.length} chat${forwardTargets.length > 1 ? 's' : ''}.`);
    setForwardingMessages([]);
    setForwardTargets([]);
    setSelectMode(false);
    setSelectedMsgIds([]);
  };

  const handleClearCurrentChat = () => {
    if (!activeThread) return;
    if (!window.confirm(`Clear all chat history with "${activeThread.title}"?`)) return;
    let remaining: ChatMessageItem[];
    if (activeThread.kind === 'group') {
      const gid = activeThread.group.id.toLowerCase();
      remaining = messages.filter(m => m.groupId?.toLowerCase() !== gid);
    } else {
      const peerEmail = activeThread.peer.email.toLowerCase();
      remaining = messages.filter(
        m =>
          m.groupId ||
          !(
            (m.fromEmail.toLowerCase() === myEmail && m.toEmail.toLowerCase() === peerEmail) ||
            (m.fromEmail.toLowerCase() === peerEmail && m.toEmail.toLowerCase() === myEmail)
          )
      );
    }
    setMessages(saveChatMessages(tenantId, remaining));
    setShowHeaderMenu(false);
    showQuickToast('Chat history cleared.');
  };

  const handleDeleteGroup = () => {
    if (!activeThread || activeThread.kind !== 'group') return;
    if (!window.confirm(`Delete group "${activeThread.title}" and its messages?`)) return;
    const gid = activeThread.group.id.toLowerCase();
    const nextGroups = groups.filter(g => g.id.toLowerCase() !== gid);
    setGroups(nextGroups);
    saveChatGroups(tenantId, nextGroups);
    setMessages(saveChatMessages(tenantId, messages.filter(m => m.groupId?.toLowerCase() !== gid)));
    setSelectedThreadId('');
    setShowHeaderMenu(false);
    showQuickToast(`Deleted group "${activeThread.title}".`);
  };

  const handleExportChat = () => {
    if (!activeThread) return;
    const lines = threadMessages.map(
      m => `[${new Date(m.sentAt).toLocaleString()}] ${m.fromName}: ${m.text || (m.voiceNote ? '(Voice Message)' : '(Attachment)')}`
    );
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeThread.title.replace(/[^a-z0-9]/gi, '_')}_chat.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setShowHeaderMenu(false);
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim() || newGroupMembers.length === 0) return;
    const grp: ChatGroup = {
      id: `grp-${Date.now().toString(36)}`,
      tenantId,
      name: newGroupName.trim(),
      createdBy: myEmail,
      members: Array.from(new Set([myEmail, ...newGroupMembers.map(m => m.toLowerCase())])),
      createdAt: new Date().toISOString()
    };
    const next = [grp, ...groups];
    setGroups(next);
    saveChatGroups(tenantId, next);

    const client = getSupabaseClient();
    if (client) {
      const ch = client.channel(`hospitalos_chat__${tenantId}`);
      ch.subscribe((st) => {
        if (st === 'SUBSCRIBED') {
          ch.send({ type: 'broadcast', event: 'chat-group', payload: grp });
          setTimeout(() => { try { client.removeChannel(ch); } catch {} }, 1000);
        }
      });
    }

    setNewGroupName('');
    setNewGroupMembers([]);
    setShowNewGroupModal(false);
    setSelectedThreadId(`group:${grp.id}`);
  };

  const downloadAttachment = (att: ChatAttachment) => {
    const a = document.createElement('a');
    a.href = att.dataUrl;
    a.download = att.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const wallpaperStyle =
    settings.wallpaper === 'dots'
      ? { backgroundImage: 'radial-gradient(rgba(29, 59, 35, 0.06) 1px, transparent 1px)', backgroundSize: '18px 18px' }
      : settings.wallpaper === 'emerald'
      ? { backgroundColor: '#EEF5EC' }
      : { backgroundColor: '#FFFFFF' };

  return (
    <div className="space-y-4 glide-enter relative">
      <style>{`
        .chat-scroll::-webkit-scrollbar { width: 6px; }
        .chat-scroll::-webkit-scrollbar-track { background: transparent; }
        .chat-scroll::-webkit-scrollbar-thumb { background: rgba(29, 59, 35, 0.22); border-radius: 9999px; }
        .chat-scroll::-webkit-scrollbar-thumb:hover { background: rgba(29, 59, 35, 0.42); }
      `}</style>

      {toastBanner && (
        <div className="fixed top-5 right-5 z-[9998] bg-[#1D3B23] text-white px-4 py-2.5 rounded-2xl shadow-xl border border-white/20 text-xs font-bold flex items-center gap-2">
          <Check className="w-4 h-4 text-[#A3E635]" />
          <span>{toastBanner}</span>
        </div>
      )}

      {/* Top Header */}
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
        <div className="relative z-10 flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowNewGroupModal(true)}
            className="px-3.5 py-2 rounded-2xl bg-[#25D366] hover:bg-[#1ebc59] text-white text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Group</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="px-3.5 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 border border-white/15 transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* Main Split Chat Shell */}
      <div className="grid grid-cols-1 md:grid-cols-12 bg-white rounded-3xl border-2 border-[#CBD6BA] overflow-hidden shadow-lg h-[calc(100vh-15rem)] min-h-[520px] max-h-[760px]">
        {/* Left Contacts & Groups Sidebar */}
        <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#CBD6BA] bg-gradient-to-b from-[#FAFBF6] to-[#F3F6EC] flex flex-col min-h-0">
          <div className="p-4 border-b border-[#CBD6BA]/80 space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-[#1D3B23] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>Chats ({sidebarThreads.length})</span>
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                {(['ALL', 'groups', 'doctor', 'staff'] as const).map(f => (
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
                    {f === 'ALL' ? 'All' : f === 'groups' ? 'Groups' : f === 'doctor' ? 'Docs' : 'Staff'}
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
                placeholder="Search staff, groups, or dept..."
                className="w-full h-9 pl-8 pr-3 rounded-xl bg-white border border-[#CBD6BA] text-xs font-medium text-[#111D12] placeholder:text-gray-400 focus:outline-none focus:border-[#1D3B23] transition"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto scroll-smooth chat-scroll p-3 space-y-1.5 min-h-0">
            {sidebarThreads.length === 0 ? (
              <p className="text-xs text-gray-500 py-10 text-center">No matching chats found.</p>
            ) : (
              sidebarThreads.map(t => {
                const isSelected = selectedThreadId.toLowerCase() === t.id.toLowerCase();
                const allowed = t.kind === 'group' ? true : canInitiateToPeer(t.peer);
                const lastMsg = getLastMessageForThread(t.id);
                const unreadCount = isSelected ? 0 : getUnreadCountByPeer(tenantId, myEmail, t.id);
                const lastPreview = lastMsg
                  ? lastMsg.text ||
                    (lastMsg.voiceNote
                      ? `🎤 Voice (${formatDuration(lastMsg.voiceNote.durationSec)})`
                      : lastMsg.attachments?.[0]?.mimeType.startsWith('image/')
                      ? '📷 Photo'
                      : `📎 ${lastMsg.attachments?.[0]?.name || 'File'}`)
                  : '';

                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedThreadId(t.id)}
                    className={`w-full text-left p-3 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center gap-3 group ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#1D3B23] to-[#264E2E] text-white border-[#1D3B23] shadow-md translate-x-0.5'
                        : 'bg-white hover:bg-[#EFF4E5] text-[#111D12] border-[#CBD6BA]/70 hover:border-[#1D3B23]/40'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div
                        className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${getRoleAvatarStyle(
                          t.role
                        )} flex items-center justify-center font-black text-xs shadow-xs`}
                      >
                        {t.kind === 'group' ? <Users className="w-4 h-4" /> : getInitials(t.title)}
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-black truncate flex items-center gap-1">
                          {t.pinned && <Pin className={`w-3 h-3 shrink-0 ${isSelected ? 'text-[#A3E635]' : 'text-[#1D3B23]'}`} />}
                          <span className="truncate">{t.title}</span>
                        </p>
                        {lastMsg && (
                          <span className={`text-[9.5px] font-semibold shrink-0 ${isSelected ? 'text-white/75' : 'text-gray-400'}`}>
                            {new Date(lastMsg.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                      <p className={`text-[10px] font-bold uppercase truncate ${isSelected ? 'text-[#A3E635]' : 'text-[#2D4530]'}`}>
                        {t.subtitle}
                      </p>
                      {lastPreview && (
                        <p className={`text-[11px] truncate mt-0.5 ${isSelected ? 'text-white/80' : 'text-gray-500'}`}>
                          {lastMsg?.fromEmail.toLowerCase() === myEmail ? 'You: ' : ''}
                          {lastPreview}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {unreadCount > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#25D366] text-white text-[10px] font-black flex items-center justify-center shadow-xs">
                          {unreadCount}
                        </span>
                      )}
                      {!allowed && (
                        <Lock className={`w-3.5 h-3.5 ${isSelected ? 'text-white/70' : 'text-amber-600'}`} />
                      )}
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          togglePinChat(t.id);
                        }}
                        className={`p-1 rounded-lg opacity-0 group-hover:opacity-100 transition cursor-pointer ${
                          isSelected ? 'hover:bg-white/15 text-white' : 'hover:bg-[#E5E8CE] text-[#1D3B23]'
                        }`}
                        title={t.pinned ? 'Unpin chat' : 'Pin chat'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Conversation Thread */}
        <div
          className="md:col-span-8 flex flex-col min-h-0 bg-[#F8FAF5] relative"
          onDragOver={e => {
            if (!activeThread || (activeThread.kind === 'dm' && !canInitiateToPeer(activeThread.peer))) return;
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={e => {
            e.preventDefault();
            setIsDragging(false);
            if (!activeThread || (activeThread.kind === 'dm' && !canInitiateToPeer(activeThread.peer))) return;
            handleFilesSelected(e.dataTransfer.files);
          }}
        >
          {isDragging && (
            <div className="absolute inset-0 z-30 bg-[#1D3B23]/85 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-2 pointer-events-none">
              <Upload className="w-10 h-10 text-[#A3E635]" />
              <p className="text-sm font-black">Drop images, documents, or files to attach</p>
            </div>
          )}

          {!activeThread ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#2D4530] space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-[#E5E8CE] border border-[#CBD6BA] flex items-center justify-center shadow-xs">
                <MessageSquare className="w-8 h-8 text-[#1D3B23]" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-black text-[#111D12]">Select a chat or create a group</p>
                <p className="text-xs max-w-sm text-[#2D4530]/80">
                  Send messages, forward notes, record voice messages, react with emojis, and share files within {currentTenant?.name}.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Active Header */}
              <div className="px-5 py-3.5 border-b border-[#CBD6BA] bg-white flex items-center justify-between gap-3 shrink-0 shadow-2xs relative">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${getRoleAvatarStyle(
                      activeThread.role
                    )} flex items-center justify-center font-black text-xs shadow-xs shrink-0`}
                  >
                    {activeThread.kind === 'group' ? <Users className="w-4 h-4" /> : getInitials(activeThread.title)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-[#111D12] truncate">{activeThread.title}</p>
                    <p className="text-[11px] font-bold text-[#2D4530] truncate">{activeThread.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStarredOnly(v => !v)}
                    className={`p-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      starredOnly
                        ? 'bg-amber-50 border-amber-300 text-amber-700'
                        : 'bg-white border-transparent hover:bg-[#F5F8ED] text-[#1D3B23]'
                    }`}
                    title={starredOnly ? 'Showing starred messages' : 'Filter starred messages'}
                  >
                    <Star className={`w-4 h-4 ${starredOnly ? 'fill-amber-500 text-amber-500' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowInChatSearch(v => !v);
                      setInChatQuery('');
                    }}
                    className={`p-2 rounded-xl border transition cursor-pointer ${
                      showInChatSearch
                        ? 'bg-[#E5E8CE] border-[#CBD6BA] text-[#1D3B23]'
                        : 'bg-white border-transparent hover:bg-[#F5F8ED] text-[#1D3B23]'
                    }`}
                    title="Search in conversation"
                  >
                    <Search className="w-4 h-4" />
                  </button>

                  <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-black">
                    <Shield className="w-3 h-3" />
                    <span>Hospital Scoped</span>
                  </span>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowHeaderMenu(v => !v)}
                      className="p-2 rounded-xl hover:bg-[#F5F8ED] text-[#1D3B23] transition cursor-pointer"
                      title="Chat options"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {showHeaderMenu && (
                      <div className="absolute right-0 mt-1 w-56 bg-white rounded-2xl border border-[#CBD6BA] shadow-xl py-1.5 z-40 text-xs font-bold text-[#111D12]">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectMode(v => !v);
                            setSelectedMsgIds([]);
                            setShowHeaderMenu(false);
                          }}
                          className="w-full px-3.5 py-2 hover:bg-[#F5F8ED] flex items-center gap-2 text-left cursor-pointer"
                        >
                          <CheckSquare className="w-3.5 h-3.5 text-[#1D3B23]" />
                          <span>{selectMode ? 'Exit Multi-Select' : 'Select Multiple Messages'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            togglePinChat(activeThread.id);
                            setShowHeaderMenu(false);
                          }}
                          className="w-full px-3.5 py-2 hover:bg-[#F5F8ED] flex items-center gap-2 text-left cursor-pointer"
                        >
                          <Pin className="w-3.5 h-3.5 text-[#1D3B23]" />
                          <span>{activeThread.pinned ? 'Unpin Chat' : 'Pin Chat to Top'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleExportChat}
                          className="w-full px-3.5 py-2 hover:bg-[#F5F8ED] flex items-center gap-2 text-left cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[#1D3B23]" />
                          <span>Export Chat (.txt)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowHeaderMenu(false);
                            setShowSettingsModal(true);
                          }}
                          className="w-full px-3.5 py-2 hover:bg-[#F5F8ED] flex items-center gap-2 text-left cursor-pointer"
                        >
                          <Settings className="w-3.5 h-3.5 text-[#1D3B23]" />
                          <span>Chat Settings</span>
                        </button>
                        <div className="my-1 border-t border-[#CBD6BA]/60" />
                        <button
                          type="button"
                          onClick={handleClearCurrentChat}
                          className="w-full px-3.5 py-2 hover:bg-rose-50 text-rose-700 flex items-center gap-2 text-left cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear Chat History</span>
                        </button>
                        {activeThread.kind === 'group' && (
                          <button
                            type="button"
                            onClick={handleDeleteGroup}
                            className="w-full px-3.5 py-2 hover:bg-rose-50 text-rose-700 flex items-center gap-2 text-left cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Group</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* In-Chat Search Bar */}
              {showInChatSearch && (
                <div className="px-4 py-2 bg-[#FAFBF6] border-b border-[#CBD6BA] flex items-center gap-2 shrink-0">
                  <Search className="w-3.5 h-3.5 text-[#2D4530]" />
                  <input
                    type="text"
                    autoFocus
                    value={inChatQuery}
                    onChange={e => setInChatQuery(e.target.value)}
                    placeholder="Search messages or filenames in this chat..."
                    className="flex-1 bg-transparent text-xs font-medium text-[#111D12] focus:outline-none"
                  />
                  {inChatQuery && (
                    <button type="button" onClick={() => setInChatQuery('')} className="text-gray-500 hover:text-black cursor-pointer">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Multi-Select Action Bar */}
              {selectMode && (
                <div className="px-4 py-2 bg-[#1D3B23] text-white flex items-center justify-between gap-2 text-xs shrink-0">
                  <span className="font-black">{selectedMsgIds.length} selected</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={selectedMsgIds.length === 0}
                      onClick={() => openForwardModal(threadMessages.filter(m => selectedMsgIds.includes(m.id)))}
                      className="px-3 py-1 rounded-full bg-[#25D366] hover:bg-[#1ebc59] disabled:opacity-40 text-white font-black flex items-center gap-1 cursor-pointer"
                    >
                      <CornerUpRight className="w-3.5 h-3.5" />
                      <span>Forward</span>
                    </button>
                    <button
                      type="button"
                      disabled={selectedMsgIds.length === 0}
                      onClick={() => handleDeleteMessages(selectedMsgIds)}
                      className="px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectMode(false);
                        setSelectedMsgIds([]);
                      }}
                      className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Pinned Message Banner */}
              {pinnedThreadMessages.length > 0 && (
                <div className="px-4 py-2 bg-[#FFFBEB] border-b border-amber-200 flex items-center justify-between gap-2 text-xs shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Pin className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span className="font-black text-amber-900 shrink-0">Pinned:</span>
                    <span className="truncate text-amber-900 font-medium">
                      {pinnedThreadMessages[pinnedThreadMessages.length - 1].text || '(Attachment / Voice note)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePinMessage(pinnedThreadMessages[pinnedThreadMessages.length - 1].id)}
                    className="text-[10.5px] font-black text-amber-800 hover:underline shrink-0 cursor-pointer"
                  >
                    Unpin
                  </button>
                </div>
              )}

              {/* Scrollable Messages Viewport */}
              <div
                className="flex-1 overflow-y-auto scroll-smooth chat-scroll p-5 space-y-3 min-h-0"
                style={wallpaperStyle}
              >
                {threadMessages.length > visibleLimit && (
                  <div className="flex justify-center pb-2">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit(v => v + 60)}
                      className="px-3.5 py-1 rounded-full bg-white border border-[#CBD6BA] text-[11px] font-bold text-[#1D3B23] hover:bg-[#E5E8CE] transition cursor-pointer shadow-2xs"
                    >
                      Load earlier messages ({threadMessages.length - visibleLimit} older)
                    </button>
                  </div>
                )}

                {displayedMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-2">
                    <span className="px-3.5 py-1.5 rounded-full bg-white border border-[#CBD6BA] text-xs font-bold text-[#2D4530] shadow-2xs">
                      {starredOnly
                        ? 'No starred messages in this conversation.'
                        : inChatQuery
                        ? 'No messages match your search.'
                        : `Start your conversation in ${activeThread.title}`}
                    </span>
                  </div>
                ) : (
                  displayedMessages.map((m, idx) => {
                    const isMine = m.fromEmail.toLowerCase() === myEmail;
                    const reactionEntries = Object.entries(m.reactions || {}).filter(([, users]) => users.length > 0);
                    const isStarred = (m.starredBy || []).includes(myEmail);
                    const isMsgSelected = selectedMsgIds.includes(m.id);
                    const dayLabel = formatDayLabel(m.sentAt);
                    const prevDayLabel = idx > 0 ? formatDayLabel(displayedMessages[idx - 1].sentAt) : null;
                    const showDayPill = idx === 0 || dayLabel !== prevDayLabel;

                    return (
                      <React.Fragment key={m.id}>
                        {showDayPill && (
                          <div className="flex justify-center py-1">
                            <span className="px-3 py-0.5 rounded-full bg-white/90 border border-[#CBD6BA] text-[10px] font-black text-[#2D4530] shadow-2xs">
                              {dayLabel}
                            </span>
                          </div>
                        )}

                        <div
                          className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'} ${
                            isMsgSelected ? 'bg-emerald-500/10 rounded-2xl p-1 -m-1' : ''
                          }`}
                          onClick={() => {
                            if (!selectMode) return;
                            setSelectedMsgIds(prev =>
                              prev.includes(m.id) ? prev.filter(id => id !== m.id) : [...prev, m.id]
                            );
                          }}
                        >
                          <div className={`flex items-end gap-2 max-w-[84%] ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                            {selectMode && (
                              <input
                                type="checkbox"
                                checked={isMsgSelected}
                                onChange={() => {}}
                                className="w-4 h-4 accent-[#1D3B23] mb-2 shrink-0 cursor-pointer"
                              />
                            )}

                            {!isMine && (
                              <div
                                className={`w-7 h-7 rounded-xl bg-gradient-to-br ${getRoleAvatarStyle(
                                  m.fromRole
                                )} flex items-center justify-center font-black text-[10px] shrink-0 shadow-2xs`}
                              >
                                {getInitials(m.fromName)}
                              </div>
                            )}

                            <div
                              className={`relative rounded-2xl px-4 py-2.5 text-xs shadow-xs transition-all space-y-2 ${
                                isMine
                                  ? 'bg-gradient-to-br from-[#1D3B23] to-[#264E2E] text-white rounded-br-sm'
                                  : 'bg-white text-[#111D12] border border-[#CBD6BA] rounded-bl-sm'
                              } ${m.pinned ? 'ring-2 ring-amber-400' : ''}`}
                            >
                              {m.forwarded && (
                                <p className={`text-[10px] italic font-bold flex items-center gap-1 ${isMine ? 'text-[#A3E635]' : 'text-emerald-700'}`}>
                                  <CornerUpRight className="w-3 h-3" />
                                  <span>Forwarded</span>
                                </p>
                              )}

                              {activeThread.kind === 'group' && !isMine && (
                                <p className="text-[10px] font-black text-emerald-700">{m.fromName}</p>
                              )}

                              {/* Quoted Reply */}
                              {m.replyTo && (
                                <div
                                  className={`px-2.5 py-1.5 rounded-xl border-l-4 text-[11px] ${
                                    isMine
                                      ? 'bg-white/10 border-[#A3E635] text-white/90'
                                      : 'bg-[#F5F8ED] border-[#1D3B23] text-[#2D4530]'
                                  }`}
                                >
                                  <p className="font-black text-[10px]">{m.replyTo.fromName}</p>
                                  <p className="truncate max-w-[220px]">{m.replyTo.text}</p>
                                </div>
                              )}

                              {/* Voice Note */}
                              {m.voiceNote && (
                                <div className={`flex items-center gap-2.5 p-2 rounded-xl border ${isMine ? 'bg-white/10 border-white/20' : 'bg-[#F5F8ED] border-[#CBD6BA]'}`}>
                                  <Mic className={`w-4 h-4 shrink-0 ${isMine ? 'text-[#A3E635]' : 'text-[#1D3B23]'}`} />
                                  <audio controls src={m.voiceNote.dataUrl} className="h-8 max-w-[210px]" />
                                  <span className={`text-[10px] font-mono font-bold shrink-0 ${isMine ? 'text-white/80' : 'text-[#2D4530]'}`}>
                                    {formatDuration(m.voiceNote.durationSec)}
                                  </span>
                                </div>
                              )}

                              {/* Attachments */}
                              {m.attachments && m.attachments.length > 0 && (
                                <div className="space-y-2">
                                  {m.attachments.map(att => {
                                    if (att.mimeType.startsWith('image/')) {
                                      return (
                                        <div key={att.id} className="relative group/img rounded-xl overflow-hidden border border-black/10">
                                          <img
                                            src={att.dataUrl}
                                            alt={att.name}
                                            onClick={() => !selectMode && setLightboxImage(att)}
                                            className="max-h-56 w-auto rounded-xl object-cover cursor-pointer hover:opacity-95 transition"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => downloadAttachment(att)}
                                            className="absolute bottom-2 right-2 p-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white opacity-0 group-hover/img:opacity-100 transition cursor-pointer"
                                            title={`Download ${att.name}`}
                                          >
                                            <Download className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      );
                                    }
                                    return (
                                      <div
                                        key={att.id}
                                        className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border ${
                                          isMine
                                            ? 'bg-white/10 border-white/20 text-white'
                                            : 'bg-[#F8FAF5] border-[#CBD6BA] text-[#111D12]'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isMine ? 'bg-white/15' : 'bg-[#E5E8CE]'}`}>
                                            <FileText className="w-4 h-4" />
                                          </div>
                                          <div className="min-w-0">
                                            <p className="text-[11px] font-bold truncate">{att.name}</p>
                                            <p className={`text-[9.5px] ${isMine ? 'text-white/70' : 'text-gray-500'}`}>
                                              {formatFileSize(att.size)}
                                            </p>
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => downloadAttachment(att)}
                                          className={`p-1.5 rounded-lg transition cursor-pointer shrink-0 ${
                                            isMine ? 'hover:bg-white/20 text-white' : 'hover:bg-[#E5E8CE] text-[#1D3B23]'
                                          }`}
                                          title="Download file"
                                        >
                                          <Download className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {m.text && <p className="leading-relaxed whitespace-pre-wrap break-words">{m.text}</p>}

                              <div className={`flex items-center justify-end gap-1.5 text-[9.5px] font-semibold ${isMine ? 'text-white/75' : 'text-gray-400'}`}>
                                {isStarred && <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />}
                                {m.pinned && <Pin className="w-2.5 h-2.5 text-amber-400" />}
                                <span>{new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                {isMine && <CheckCheck className="w-3 h-3 text-[#A3E635]" />}
                              </div>
                            </div>

                            {/* Hover Quick Actions Bar */}
                            {!selectMode && (
                              <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 bg-white border border-[#CBD6BA] rounded-full px-1.5 py-0.5 shadow-sm shrink-0">
                                {QUICK_REACTIONS.map(em => (
                                  <button
                                    key={em}
                                    type="button"
                                    onClick={() => handleToggleReaction(m.id, em)}
                                    className="hover:scale-125 transition text-xs px-0.5 cursor-pointer"
                                    title={`React ${em}`}
                                  >
                                    {em}
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReplyingTo({
                                      id: m.id,
                                      fromName: m.fromName,
                                      text: m.text || (m.voiceNote ? '🎤 Voice message' : '📎 Attachment')
                                    })
                                  }
                                  className="p-1 text-[#1D3B23] hover:bg-[#F5F8ED] rounded-full cursor-pointer"
                                  title="Reply"
                                >
                                  <CornerUpLeft className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openForwardModal([m])}
                                  className="p-1 text-[#1D3B23] hover:bg-[#F5F8ED] rounded-full cursor-pointer"
                                  title="Forward message"
                                >
                                  <CornerUpRight className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleStarMessage(m.id)}
                                  className={`p-1 rounded-full cursor-pointer ${isStarred ? 'text-amber-500 bg-amber-50' : 'text-[#1D3B23] hover:bg-[#F5F8ED]'}`}
                                  title={isStarred ? 'Unstar' : 'Star message'}
                                >
                                  <Star className={`w-3 h-3 ${isStarred ? 'fill-amber-400' : ''}`} />
                                </button>
                                {m.text && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopyMessage(m)}
                                    className="p-1 text-[#1D3B23] hover:bg-[#F5F8ED] rounded-full cursor-pointer"
                                    title="Copy message"
                                  >
                                    {copiedMsgId === m.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleTogglePinMessage(m.id)}
                                  className={`p-1 rounded-full cursor-pointer ${m.pinned ? 'text-amber-600 bg-amber-50' : 'text-[#1D3B23] hover:bg-[#F5F8ED]'}`}
                                  title={m.pinned ? 'Unpin message' : 'Pin message'}
                                >
                                  <Pin className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMessages([m.id])}
                                  className="p-1 text-rose-600 hover:bg-rose-50 rounded-full cursor-pointer"
                                  title="Delete message"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Emoji Reactions Display */}
                          {reactionEntries.length > 0 && (
                            <div className={`flex items-center gap-1 mt-1 ${isMine ? 'mr-2' : 'ml-9'}`}>
                              {reactionEntries.map(([em, users]) => (
                                <button
                                  key={em}
                                  type="button"
                                  onClick={() => handleToggleReaction(m.id, em)}
                                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border shadow-2xs cursor-pointer ${
                                    users.includes(myEmail)
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                      : 'bg-white border-[#CBD6BA] text-[#111D12]'
                                  }`}
                                >
                                  {em} {users.length}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </React.Fragment>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer / Reply Quote / Voice / Emoji / Attachments */}
              {activeThread.kind === 'group' || canInitiateToPeer(activeThread.peer) ? (
                <div className="border-t border-[#CBD6BA] bg-white p-3.5 space-y-2.5 shrink-0 relative">
                  {replyingTo && (
                    <div className="px-3 py-2 rounded-xl bg-[#F5F8ED] border-l-4 border-[#1D3B23] flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-black text-[#1D3B23] text-[10.5px]">Replying to {replyingTo.fromName}</p>
                        <p className="text-[#2D4530] truncate">{replyingTo.text}</p>
                      </div>
                      <button type="button" onClick={() => setReplyingTo(null)} className="text-gray-500 hover:text-black cursor-pointer">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {uploadError && (
                    <div className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold flex items-center justify-between">
                      <span>{uploadError}</span>
                      <button type="button" onClick={() => setUploadError(null)} className="cursor-pointer">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {pendingAttachments.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {pendingAttachments.map(att => (
                        <div
                          key={att.id}
                          className="relative flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#F5F8ED] border border-[#CBD6BA] text-[11px] font-bold text-[#111D12] shrink-0"
                        >
                          {att.mimeType.startsWith('image/') ? (
                            <img src={att.dataUrl} alt={att.name} className="w-7 h-7 rounded-lg object-cover" />
                          ) : (
                            <FileText className="w-4 h-4 text-[#1D3B23]" />
                          )}
                          <span className="max-w-[120px] truncate">{att.name}</span>
                          <button
                            type="button"
                            onClick={() => setPendingAttachments(prev => prev.filter(p => p.id !== att.id))}
                            className="p-0.5 rounded-full hover:bg-black/10 text-gray-500 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {showEmojiPicker && (
                    <div className="absolute bottom-20 left-4 z-30 bg-white border-2 border-[#CBD6BA] rounded-2xl shadow-xl p-3 w-64 grid grid-cols-8 gap-1">
                      {EMOJI_PALETTE.map(em => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setDraft(prev => `${prev}${em}`)}
                          className="text-lg hover:bg-[#F5F8ED] rounded-lg p-1 transition cursor-pointer"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {QUICK_PHRASES.map(phrase => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => sendMessagePayload(phrase)}
                        className="px-2.5 py-1 rounded-full bg-[#F5F8ED] hover:bg-[#E5E8CE] border border-[#CBD6BA] text-[10.5px] font-bold text-[#1D3B23] whitespace-nowrap transition cursor-pointer"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>

                  {isRecording ? (
                    <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-rose-50 border-2 border-rose-300">
                      <div className="flex items-center gap-2.5 text-rose-800 text-xs font-black">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping" />
                        <span>Recording Voice Message... {formatDuration(recordingSec)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => stopVoiceRecording(true)}
                          className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => stopVoiceRecording(false)}
                          className="px-4 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#1ebc59] text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send Voice</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSendMessage} className="flex items-center gap-1.5 sm:gap-2">
                      <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={e => {
                          handleFilesSelected(e.target.files);
                          e.target.value = '';
                        }}
                      />
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        className="hidden"
                        onChange={e => {
                          handleFilesSelected(e.target.files);
                          e.target.value = '';
                        }}
                      />

                      <button
                        type="button"
                        onClick={() => setShowEmojiPicker(v => !v)}
                        className="h-11 w-10 rounded-2xl bg-[#F5F8ED] hover:bg-[#E5E8CE] border border-[#CBD6BA] text-[#1D3B23] flex items-center justify-center transition cursor-pointer shrink-0"
                        title="Insert emoji"
                      >
                        <Smile className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="h-11 w-10 rounded-2xl bg-[#F5F8ED] hover:bg-[#E5E8CE] border border-[#CBD6BA] text-[#1D3B23] flex items-center justify-center transition cursor-pointer shrink-0"
                        title="Send image"
                      >
                        <ImageIcon className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="h-11 w-10 rounded-2xl bg-[#F5F8ED] hover:bg-[#E5E8CE] border border-[#CBD6BA] text-[#1D3B23] flex items-center justify-center transition cursor-pointer shrink-0"
                        title="Attach document or any file"
                      >
                        <Paperclip className="w-4 h-4" />
                      </button>

                      <input
                        type="text"
                        value={draft}
                        onChange={e => setDraft(e.target.value)}
                        placeholder={`Message ${activeThread.title}...`}
                        className="flex-1 h-11 px-4 rounded-2xl bg-[#F8FAF5] focus:bg-white border border-[#CBD6BA] text-xs font-medium text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 transition"
                      />

                      {!draft.trim() && pendingAttachments.length === 0 ? (
                        <button
                          type="button"
                          onClick={startVoiceRecording}
                          className="h-11 px-4 rounded-2xl bg-[#25D366] hover:bg-[#1ebc59] text-white text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer shrink-0"
                          title="Record voice message"
                        >
                          <Mic className="w-4 h-4" />
                          <span className="hidden sm:inline">Voice</span>
                        </button>
                      ) : (
                        <button
                          type="submit"
                          className="h-11 px-5 rounded-2xl bg-gradient-to-r from-[#1D3B23] to-[#264E2E] hover:from-[#122617] hover:to-[#1D3B23] text-white text-xs font-black flex items-center gap-1.5 shadow-md transition active:scale-[0.98] cursor-pointer shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send</span>
                        </button>
                      )}
                    </form>
                  )}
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

      {/* FORWARD MESSAGE MODAL */}
      {forwardingMessages.length > 0 && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/45 flex items-center justify-center p-4" onClick={() => setForwardingMessages([])}>
          <div className="w-full max-w-md bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 max-h-[88vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#CBD6BA] pb-3">
              <h3 className="font-display font-black text-base text-[#111D12]">
                Forward {forwardingMessages.length} Message{forwardingMessages.length > 1 ? 's' : ''}
              </h3>
              <button onClick={() => setForwardingMessages([])} className="p-1 rounded-lg hover:bg-stone-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleConfirmForward} className="space-y-3 text-xs flex-1 flex flex-col min-h-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={forwardSearch}
                  onChange={e => setForwardSearch(e.target.value)}
                  placeholder="Search colleagues or groups..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-[#CBD6BA] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>
              <div className="flex-1 overflow-y-auto border border-[#CBD6BA] rounded-2xl p-2 space-y-1 max-h-60">
                {allAvailableThreads
                  .filter(t => t.kind === 'group' || canInitiateToPeer(t.peer))
                  .filter(t => !forwardSearch.trim() || t.title.toLowerCase().includes(forwardSearch.trim().toLowerCase()))
                  .map(t => {
                    const checked = forwardTargets.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className={`flex items-center justify-between p-2 rounded-xl cursor-pointer transition ${
                          checked ? 'bg-[#E5E8CE]' : 'hover:bg-[#FAFBF6]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#111D12] truncate">{t.title}</p>
                          <p className="text-[10px] text-[#2D4530] uppercase truncate">{t.subtitle}</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setForwardTargets(prev =>
                              prev.includes(t.id) ? prev.filter(x => x !== t.id) : [...prev, t.id]
                            );
                          }}
                          className="w-4 h-4 accent-[#1D3B23]"
                        />
                      </label>
                    );
                  })}
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setForwardingMessages([])} className="px-4 py-2 rounded-xl border border-[#CBD6BA] font-bold cursor-pointer">Cancel</button>
                <button
                  type="submit"
                  disabled={forwardTargets.length === 0}
                  className="px-5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1ebc59] disabled:opacity-50 text-white font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <CornerUpRight className="w-3.5 h-3.5" />
                  <span>Forward ({forwardTargets.length})</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* NEW GROUP MODAL */}
      {showNewGroupModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/45 flex items-center justify-center p-4" onClick={() => setShowNewGroupModal(false)}>
          <div className="w-full max-w-md bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 max-h-[88vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#CBD6BA] pb-3">
              <h3 className="font-display font-black text-base text-[#111D12]">Create Hospital Group Chat</h3>
              <button onClick={() => setShowNewGroupModal(false)} className="p-1 rounded-lg hover:bg-stone-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateGroup} className="space-y-4 text-xs flex-1 flex flex-col min-h-0">
              <div>
                <label className="block font-bold mb-1">Group Name *</label>
                <input
                  required
                  value={newGroupName}
                  onChange={e => setNewGroupName(e.target.value)}
                  placeholder="e.g., ICU Duty Team, Cardiology OPD, Night Shift..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>
              <div className="flex-1 min-h-0 flex flex-col">
                <label className="block font-bold mb-1.5">Select Members ({newGroupMembers.length} selected)</label>
                <div className="flex-1 overflow-y-auto border border-[#CBD6BA] rounded-2xl p-2 space-y-1 max-h-56">
                  {contacts
                    .filter(c => canInitiateToPeer(c))
                    .map(c => {
                      const checked = newGroupMembers.includes(c.email.toLowerCase());
                      return (
                        <label
                          key={c.email}
                          className={`flex items-center justify-between p-2 rounded-xl cursor-pointer transition ${
                            checked ? 'bg-[#E5E8CE]' : 'hover:bg-[#FAFBF6]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-[#111D12] truncate">{c.name}</p>
                            <p className="text-[10px] text-[#2D4530] uppercase">{c.role === 'admin' ? 'Director' : c.role} &bull; {c.department}</p>
                          </div>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const email = c.email.toLowerCase();
                              setNewGroupMembers(prev =>
                                prev.includes(email) ? prev.filter(x => x !== email) : [...prev, email]
                              );
                            }}
                            className="w-4 h-4 accent-[#1D3B23]"
                          />
                        </label>
                      );
                    })}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setShowNewGroupModal(false)} className="px-4 py-2 rounded-xl border border-[#CBD6BA] font-bold cursor-pointer">Cancel</button>
                <button
                  type="submit"
                  disabled={!newGroupName.trim() || newGroupMembers.length === 0}
                  className="px-5 py-2 rounded-xl bg-[#1D3B23] disabled:opacity-50 text-white font-black cursor-pointer"
                >
                  Create Group
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* CHAT SETTINGS MODAL */}
      {showSettingsModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/45 flex items-center justify-center p-4" onClick={() => setShowSettingsModal(false)}>
          <div className="w-full max-w-md bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#CBD6BA] pb-3">
              <h3 className="font-display font-black text-base text-[#111D12]">Team Chat Settings</h3>
              <button onClick={() => setShowSettingsModal(false)} className="p-1 rounded-lg hover:bg-stone-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between p-3 rounded-2xl bg-[#FAFBF6] border border-[#CBD6BA]">
                <div className="flex items-center gap-2.5">
                  {settings.soundEnabled ? <Volume2 className="w-4 h-4 text-[#1D3B23]" /> : <VolumeX className="w-4 h-4 text-gray-400" />}
                  <div>
                    <p className="font-black text-[#111D12]">WhatsApp Notification Chime</p>
                    <p className="text-[10.5px] text-[#2D4530]">Play sound when new messages arrive</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                  className={`px-3 py-1 rounded-full font-black text-[11px] cursor-pointer ${
                    settings.soundEnabled ? 'bg-[#25D366] text-white' : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {settings.soundEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="space-y-2">
                <p className="font-black text-[#111D12]">Chat Wallpaper Theme</p>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'dots', label: 'Clinical Dots' },
                    { id: 'clean', label: 'Clean White' },
                    { id: 'emerald', label: 'Emerald Tint' }
                  ] as const).map(w => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => updateSettings({ wallpaper: w.id })}
                      className={`py-2 px-3 rounded-xl border font-bold text-[11px] cursor-pointer ${
                        settings.wallpaper === w.id
                          ? 'bg-[#1D3B23] text-white border-[#1D3B23]'
                          : 'bg-white text-[#111D12] border-[#CBD6BA] hover:bg-[#FAFBF6]'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="px-5 py-2 rounded-xl bg-[#1D3B23] text-white text-xs font-black cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* IMAGE LIGHTBOX MODAL */}
      {lightboxImage && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center gap-3" onClick={e => e.stopPropagation()}>
            <img src={lightboxImage.dataUrl} alt={lightboxImage.name} className="max-h-[80vh] rounded-2xl shadow-2xl object-contain" />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => downloadAttachment(lightboxImage)}
                className="px-4 py-2 rounded-full bg-[#25D366] hover:bg-[#1ebc59] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download {lightboxImage.name}</span>
              </button>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-black cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
