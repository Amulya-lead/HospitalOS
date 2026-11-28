import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Copy,
  Check,
  Users,
  MessageSquare,
  Send,
  X,
  Plus
} from 'lucide-react';
import { getSupabaseClient } from '../../lib/supabase';
import { recordMeetingStarted, recordMeetingJoined, recordMeetingEnded } from '../../lib/meetingHistory';

interface ParticipantStream {
  peerId: string;
  displayName: string;
  hospitalName: string;
  stream: MediaStream | null;
  micEnabled: boolean;
  camEnabled: boolean;
}

interface ChatMessage {
  id: string;
  sender: string;
  hospital: string;
  text: string;
  time: string;
}

interface GroupVideoMeetingModalProps {
  isOpen: boolean;
  onClose: () => void;
  userName: string;
  hospitalName: string;
  initialRoomCode?: string;
  targetTenantId?: string;
  notifyDoctorsOnStart?: boolean;
  canCreateMeeting?: boolean;
  canJoinMeeting?: boolean;
  participantEmail?: string;
}

const RTC_CONFIG: RTCConfiguration = {
  iceCandidatePoolSize: 4,
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ]
};

const MEDIA_CONSTRAINTS: MediaStreamConstraints = {
  video: {
    width: { ideal: 640, max: 640 },
    height: { ideal: 360, max: 360 },
    frameRate: { ideal: 20, max: 24 }
  },
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true
  }
};

const RemoteVideoTile: React.FC<{ participant: ParticipantStream }> = ({ participant }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current && participant.stream) {
      videoRef.current.srcObject = participant.stream;
    }
  }, [participant.stream]);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-[#0F1F13] border border-[#2D5436] aspect-video flex items-center justify-center shadow-lg">
      {participant.stream && participant.camEnabled ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center gap-2 text-white/80">
          <div className="w-14 h-14 rounded-full bg-[#1D3B23] border border-emerald-400/40 flex items-center justify-center text-lg font-black text-[#A3E635]">
            {participant.displayName.slice(0, 2).toUpperCase()}
          </div>
          <span className="text-xs font-bold">{participant.displayName}</span>
        </div>
      )}
      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between px-2.5 py-1 rounded-xl bg-black/60 backdrop-blur-sm text-white text-[11px]">
        <div className="truncate font-bold">
          {participant.displayName} <span className="text-emerald-300 font-medium">· {participant.hospitalName}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {participant.micEnabled ? (
            <Mic className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <MicOff className="w-3.5 h-3.5 text-rose-400" />
          )}
        </div>
      </div>
    </div>
  );
};

export const GroupVideoMeetingModal: React.FC<GroupVideoMeetingModalProps> = ({
  isOpen,
  onClose,
  userName,
  hospitalName,
  initialRoomCode,
  targetTenantId,
  notifyDoctorsOnStart = true,
  canCreateMeeting = true,
  canJoinMeeting = true,
  participantEmail
}) => {
  const [roomCode, setRoomCode] = useState(() => initialRoomCode || `HOSP-${Math.random().toString(36).substring(2, 6).toUpperCase()}`);
  const [joinCodeInput, setJoinCodeInput] = useState(initialRoomCode || '');
  const [inCall, setInCall] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [participants, setParticipants] = useState<ParticipantStream[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const peerIdRef = useRef(`peer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const channelRef = useRef<any>(null);

  useEffect(() => {
    if (initialRoomCode) {
      setRoomCode(initialRoomCode);
      setJoinCodeInput(initialRoomCode);
    }
  }, [initialRoomCode]);

  const cleanupCall = () => {
    peersRef.current.forEach(pc => {
      try {
        pc.getSenders().forEach(sender => {
          try {
            if (sender.track) {
              sender.track.enabled = false;
              sender.track.stop();
            }
          } catch {}
        });
        pc.close();
      } catch {}
    });
    peersRef.current.clear();

    const stopStream = (stream: MediaStream | null) => {
      if (!stream) return;
      stream.getTracks().forEach(t => {
        try {
          t.enabled = false;
          t.stop();
        } catch {}
      });
    };

    if (localVideoRef.current) {
      try {
        const attached = localVideoRef.current.srcObject as MediaStream | null;
        stopStream(attached);
        localVideoRef.current.pause();
        localVideoRef.current.srcObject = null;
        localVideoRef.current.load();
      } catch {}
    }

    stopStream(localStreamRef.current);
    localStreamRef.current = null;

    stopStream(screenStreamRef.current);
    screenStreamRef.current = null;
    if (channelRef.current) {
      try {
        channelRef.current.send({
          type: 'broadcast',
          event: 'peer-leave',
          payload: { peerId: peerIdRef.current }
        });
        const client = getSupabaseClient();
        client?.removeChannel(channelRef.current);
      } catch {}
      channelRef.current = null;
    }
    if (notifyDoctorsOnStart) {
      if (targetTenantId) recordMeetingEnded(targetTenantId, roomCode);
      try {
        localStorage.removeItem('hospitalos_active_doctor_meeting');
        window.dispatchEvent(new CustomEvent('hospitalos:doctor-meeting-ended', { detail: { roomCode } }));
        const client = getSupabaseClient();
        if (client && targetTenantId) {
          const alertCh = client.channel(`hospitalos_doctor_meeting_alerts__${targetTenantId}`);
          alertCh.subscribe((st) => {
            if (st === 'SUBSCRIBED') {
              alertCh.send({ type: 'broadcast', event: 'doctor-meeting-ended', payload: { roomCode } });
              setTimeout(() => { try { client.removeChannel(alertCh); } catch {} }, 800);
            }
          });
        }
      } catch {}
    }
    pendingIceRef.current.clear();
    setParticipants([]);
    setScreenSharing(false);
    setInCall(false);
  };

  useEffect(() => {
    if (!isOpen && inCall) {
      cleanupCall();
    }
  }, [isOpen, inCall]);

  useEffect(() => {
    return () => {
      cleanupCall();
    };
  }, []);

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [inCall, camOn, screenSharing]);

  const createPeerConnection = (
    targetPeerId: string,
    targetName: string,
    targetHospital: string,
    channel: any,
    isInitiator: boolean
  ) => {
    const existing = peersRef.current.get(targetPeerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    peersRef.current.set(targetPeerId, pc);

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        const sender = pc.addTrack(track, localStreamRef.current!);
        if (track.kind === 'video') {
          try {
            const params = sender.getParameters();
            if (!params.encodings || params.encodings.length === 0) {
              params.encodings = [{}];
            }
            params.encodings[0].maxBitrate = 350000;
            sender.setParameters(params).catch(() => {});
          } catch {}
        }
      });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        channel.send({
          type: 'broadcast',
          event: 'webrtc-ice',
          payload: {
            from: peerIdRef.current,
            to: targetPeerId,
            candidate: event.candidate
          }
        });
      }
    };

    pc.ontrack = (event) => {
      const remoteStream = event.streams[0] || new MediaStream([event.track]);
      setParticipants(prev => {
        const idx = prev.findIndex(p => p.peerId === targetPeerId);
        const updated: ParticipantStream = {
          peerId: targetPeerId,
          displayName: targetName,
          hospitalName: targetHospital,
          stream: remoteStream,
          micEnabled: true,
          camEnabled: true
        };
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], ...updated };
          return copy;
        }
        return [...prev, updated];
      });
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected') {
        try { pc.restartIce(); } catch {}
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        setParticipants(prev => prev.filter(p => p.peerId !== targetPeerId));
        peersRef.current.delete(targetPeerId);
        pendingIceRef.current.delete(targetPeerId);
      }
    };

    if (isInitiator) {
      pc.createOffer()
        .then(offer => pc.setLocalDescription(offer).then(() => offer))
        .then(offer => {
          channel.send({
            type: 'broadcast',
            event: 'webrtc-offer',
            payload: {
              from: peerIdRef.current,
              fromName: userName,
              fromHospital: hospitalName,
              to: targetPeerId,
              sdp: offer
            }
          });
        })
        .catch(() => {});
    }

    return pc;
  };

  const startOrJoinMeeting = async (targetCode: string) => {
    const cleanCode = targetCode.trim().toUpperCase() || roomCode;
    setRoomCode(cleanCode);
    setStatusNote(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia(MEDIA_CONSTRAINTS);
      localStreamRef.current = stream;
      setMicOn(true);
      setCamOn(true);
    } catch {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({ video: false, audio: MEDIA_CONSTRAINTS.audio });
        localStreamRef.current = audioOnly;
        setMicOn(true);
        setCamOn(false);
        setStatusNote('Camera unavailable — joined in audio mode.');
      } catch {
        localStreamRef.current = null;
        setMicOn(false);
        setCamOn(false);
        setStatusNote('No microphone/camera detected — joined in listen & chat mode.');
      }
    }

    const client = getSupabaseClient();
    if (!client) {
      setStatusNote('Cloud signaling unavailable — running local preview.');
      setInCall(true);
      return;
    }

    const scopedRoomChannel = `hospitalos_meeting_${targetTenantId || 'default'}_${cleanCode}`;
    const channel = client.channel(scopedRoomChannel, {
      config: { broadcast: { self: false } }
    });
    channelRef.current = channel;

    channel
      .on('broadcast', { event: 'peer-join' }, ({ payload }: any) => {
        if (!payload || payload.peerId === peerIdRef.current) return;
        setParticipants(prev =>
          prev.some(p => p.peerId === payload.peerId)
            ? prev
            : [
                ...prev,
                {
                  peerId: payload.peerId,
                  displayName: payload.displayName || 'Participant',
                  hospitalName: payload.hospitalName || 'HospitalOS',
                  stream: null,
                  micEnabled: true,
                  camEnabled: true
                }
              ]
        );
        createPeerConnection(
          payload.peerId,
          payload.displayName || 'Participant',
          payload.hospitalName || 'HospitalOS',
          channel,
          true
        );
      })
      .on('broadcast', { event: 'webrtc-offer' }, async ({ payload }: any) => {
        if (!payload || payload.to !== peerIdRef.current) return;
        const pc = createPeerConnection(
          payload.from,
          payload.fromName || 'Participant',
          payload.fromHospital || 'HospitalOS',
          channel,
          false
        );
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        const queued = pendingIceRef.current.get(payload.from) || [];
        for (const cand of queued) {
          try { await pc.addIceCandidate(new RTCIceCandidate(cand)); } catch {}
        }
        pendingIceRef.current.delete(payload.from);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        channel.send({
          type: 'broadcast',
          event: 'webrtc-answer',
          payload: {
            from: peerIdRef.current,
            to: payload.from,
            sdp: answer
          }
        });
      })
      .on('broadcast', { event: 'webrtc-answer' }, async ({ payload }: any) => {
        if (!payload || payload.to !== peerIdRef.current) return;
        const pc = peersRef.current.get(payload.from);
        if (pc && pc.signalingState !== 'stable') {
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          const queued = pendingIceRef.current.get(payload.from) || [];
          for (const cand of queued) {
            try { await pc.addIceCandidate(new RTCIceCandidate(cand)); } catch {}
          }
          pendingIceRef.current.delete(payload.from);
        }
      })
      .on('broadcast', { event: 'webrtc-ice' }, async ({ payload }: any) => {
        if (!payload || payload.to !== peerIdRef.current || !payload.candidate) return;
        const pc = peersRef.current.get(payload.from);
        if (pc && pc.remoteDescription) {
          try { await pc.addIceCandidate(new RTCIceCandidate(payload.candidate)); } catch {}
        } else {
          const list = pendingIceRef.current.get(payload.from) || [];
          list.push(payload.candidate);
          pendingIceRef.current.set(payload.from, list);
        }
      })
      .on('broadcast', { event: 'peer-leave' }, ({ payload }: any) => {
        if (!payload?.peerId) return;
        const pc = peersRef.current.get(payload.peerId);
        if (pc) {
          try { pc.close(); } catch {}
          peersRef.current.delete(payload.peerId);
        }
        setParticipants(prev => prev.filter(p => p.peerId !== payload.peerId));
      })
      .on('broadcast', { event: 'chat-message' }, ({ payload }: any) => {
        if (!payload) return;
        setMessages(prev => [...prev, payload as ChatMessage]);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          channel.send({
            type: 'broadcast',
            event: 'peer-join',
            payload: {
              peerId: peerIdRef.current,
              displayName: userName,
              hospitalName
            }
          });
        }
      });

    setInCall(true);

    // Notify ONLY Doctors across the hospital that a group meeting is live
    if (notifyDoctorsOnStart) {
      if (targetTenantId) {
        recordMeetingStarted(targetTenantId, {
          roomCode: cleanCode,
          hostName: userName,
          hospitalName
        });
      }
      const alertPayload = {
        roomCode: cleanCode,
        hostName: userName,
        hospitalName,
        targetTenantId: targetTenantId || 'ALL',
        startedAt: new Date().toISOString()
      };
      try {
        localStorage.setItem('hospitalos_active_doctor_meeting', JSON.stringify(alertPayload));
        window.dispatchEvent(new CustomEvent('hospitalos:doctor-meeting-alert', { detail: alertPayload }));
      } catch {}
      if (client && targetTenantId) {
        const alertCh = client.channel(`hospitalos_doctor_meeting_alerts__${targetTenantId}`);
        alertCh.subscribe((st) => {
          if (st === 'SUBSCRIBED') {
            alertCh.send({
              type: 'broadcast',
              event: 'doctor-meeting-alert',
              payload: alertPayload
            });
            setTimeout(() => { try { client.removeChannel(alertCh); } catch {} }, 1500);
          }
        });
      }
    } else if (targetTenantId && participantEmail) {
      recordMeetingJoined(targetTenantId, cleanCode, participantEmail);
    }
  };

  const toggleMic = () => {
    const next = !micOn;
    localStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = next; });
    setMicOn(next);
  };

  const toggleCam = () => {
    const next = !camOn;
    localStreamRef.current?.getVideoTracks().forEach(t => { t.enabled = next; });
    setCamOn(next);
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach(t => t.stop());
      screenStreamRef.current = null;
      const camTrack = localStreamRef.current?.getVideoTracks()[0];
      if (camTrack) {
        peersRef.current.forEach(pc => {
          const sender = pc.getSenders().find(s => s.track?.kind === 'video');
          if (sender) sender.replaceTrack(camTrack);
        });
      }
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      setScreenSharing(false);
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      screenStreamRef.current = displayStream;
      peersRef.current.forEach(pc => {
        const sender = pc.getSenders().find(s => s.track?.kind === 'video');
        if (sender) sender.replaceTrack(screenTrack);
      });
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = displayStream;
      }
      screenTrack.onended = () => {
        setScreenSharing(false);
      };
      setScreenSharing(true);
    } catch {}
  };

  const handleCopyInvite = () => {
    const inviteText = `HospitalOS Group Meeting Code: ${roomCode}`;
    navigator.clipboard?.writeText(inviteText).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    const msg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: userName,
      hospital: hospitalName,
      text: txt,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setMessages(prev => [...prev, msg]);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'chat-message',
      payload: msg
    });
    setChatInput('');
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#FAFBF6] rounded-3xl border border-[#CBD6BA] shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-[#112415] via-[#1D3B23] to-[#24482B] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center">
              <Video className="w-5 h-5 text-[#A3E635]" />
            </div>
            <div>
              <h3 className="font-display font-black text-lg text-white">
                HospitalOS Group Video Conference
              </h3>
              <p className="text-xs text-white/80">
                {inCall
                  ? `Room: ${roomCode} · ${participants.length + 1} Connected`
                  : canCreateMeeting && !canJoinMeeting
                  ? 'Start a live video conference for your hospital doctors'
                  : !canCreateMeeting && canJoinMeeting
                  ? 'Enter the room code to join the live meeting'
                  : 'Start an instant group meeting or join with a room code'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {inCall && (
              <button
                type="button"
                onClick={handleCopyInvite}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#A3E635]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Code Copied' : `Code: ${roomCode}`}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                cleanupCall();
                onClose();
              }}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!inCall ? (
          <div className={`p-8 grid gap-6 bg-[#FAFBF6] ${canCreateMeeting && canJoinMeeting ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-md mx-auto w-full'}`}>
            {canCreateMeeting && (
              <div className="p-6 rounded-2xl bg-white border border-[#CBD6BA] space-y-4 shadow-xs">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-[#1D3B23] text-[11px] font-black uppercase">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Host New Meeting</span>
                </div>
                <h4 className="font-display font-black text-base text-[#111D12]">
                  Start Instant Hospital Video Call
                </h4>
                <p className="text-xs text-[#2D4530]">
                  Launch a live room and share the room code with your hospital doctors.
                </p>
                <div className="p-3 rounded-xl bg-[#F5F8ED] border border-[#CBD6BA] flex items-center justify-between">
                  <span className="text-xs font-mono font-black text-[#1D3B23]">{roomCode}</span>
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="text-xs font-bold text-[#1D3B23] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => startOrJoinMeeting(roomCode)}
                  className="w-full py-3 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Video className="w-4 h-4 text-[#A3E635]" />
                  <span>Start Group Meeting Now</span>
                </button>
              </div>
            )}

            {canJoinMeeting && (
              <div className="p-6 rounded-2xl bg-white border border-[#CBD6BA] space-y-4 shadow-xs">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E5E8CE] text-[#111D12] text-[11px] font-black uppercase">
                  <Users className="w-3.5 h-3.5" />
                  <span>Join Existing Room</span>
                </div>
                <h4 className="font-display font-black text-base text-[#111D12]">
                  Enter Meeting Room Code
                </h4>
                <p className="text-xs text-[#2D4530]">
                  Enter the room code shared by Hospital Admin to join the live meeting.
                </p>
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. HOSP-A1B2"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA] text-xs font-mono font-bold text-[#111D12] uppercase focus:outline-none focus:border-[#1D3B23]"
                />
                <button
                  type="button"
                  disabled={!joinCodeInput.trim()}
                  onClick={() => startOrJoinMeeting(joinCodeInput)}
                  className="w-full py-3 rounded-xl bg-[#2D5436] hover:bg-[#1D3B23] disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>Join Group Meeting</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0 bg-[#0A140D]">
            {statusNote && (
              <div className="px-4 py-2 bg-amber-900/60 text-amber-100 text-xs font-semibold text-center border-b border-amber-700/50">
                {statusNote}
              </div>
            )}

            <div className="flex-1 flex min-h-0 overflow-hidden">
              {/* Video Grid */}
              <div className="flex-1 p-4 overflow-y-auto">
                <div className={`grid gap-3 ${participants.length === 0 ? 'grid-cols-1 max-w-2xl mx-auto' : participants.length === 1 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
                  {/* Local Video */}
                  <div className="relative rounded-2xl overflow-hidden bg-[#0F1F13] border-2 border-[#A3E635]/50 aspect-video flex items-center justify-center shadow-lg">
                    {(camOn || screenSharing) && localStreamRef.current ? (
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-white/80">
                        <div className="w-14 h-14 rounded-full bg-[#1D3B23] border border-[#A3E635]/50 flex items-center justify-center text-lg font-black text-[#A3E635]">
                          {userName.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="text-xs font-bold">{userName} (You)</span>
                      </div>
                    )}
                    <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between px-2.5 py-1 rounded-xl bg-black/60 backdrop-blur-sm text-white text-[11px]">
                      <span className="font-bold truncate">
                        {userName} (You) · <span className="text-[#A3E635]">{hospitalName}</span>
                      </span>
                      {micOn ? <Mic className="w-3.5 h-3.5 text-emerald-400" /> : <MicOff className="w-3.5 h-3.5 text-rose-400" />}
                    </div>
                  </div>

                  {/* Remote Participants */}
                  {participants.map(p => (
                    <RemoteVideoTile key={p.peerId} participant={p} />
                  ))}
                </div>
              </div>

              {/* Group Chat Drawer */}
              {chatOpen && (
                <div className="w-80 bg-white border-l border-[#CBD6BA] flex flex-col">
                  <div className="p-3 border-b border-[#CBD6BA] font-black text-xs text-[#111D12] flex items-center justify-between">
                    <span>Meeting Chat</span>
                    <button onClick={() => setChatOpen(false)} className="text-gray-500 hover:text-gray-800 cursor-pointer">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex-1 p-3 space-y-2.5 overflow-y-auto text-xs">
                    {messages.length === 0 ? (
                      <p className="text-gray-400 text-center py-6">No messages yet.</p>
                    ) : (
                      messages.map(m => (
                        <div key={m.id} className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/70 space-y-0.5">
                          <div className="flex items-center justify-between text-[10px] font-bold text-[#1D3B23]">
                            <span>{m.sender} ({m.hospital})</span>
                            <span className="text-gray-400">{m.time}</span>
                          </div>
                          <p className="text-[#111D12]">{m.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleSendChat} className="p-2.5 border-t border-[#CBD6BA] flex items-center gap-1.5">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={e => setChatInput(e.target.value)}
                      placeholder="Type a message..."
                      className="flex-1 px-3 py-2 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA] text-xs focus:outline-none focus:border-[#1D3B23]"
                    />
                    <button
                      type="submit"
                      className="p-2 rounded-xl bg-[#1D3B23] text-white hover:bg-[#122617] cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* Bottom Controls */}
            <div className="p-4 bg-[#112415] border-t border-white/10 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={toggleMic}
                className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${micOn ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-rose-600 text-white'}`}
              >
                {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                <span>{micOn ? 'Mute' : 'Unmute'}</span>
              </button>

              <button
                type="button"
                onClick={toggleCam}
                className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${camOn ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-rose-600 text-white'}`}
              >
                {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                <span>{camOn ? 'Stop Video' : 'Start Video'}</span>
              </button>

              <button
                type="button"
                onClick={toggleScreenShare}
                className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${screenSharing ? 'bg-[#A3E635] text-[#111D12]' : 'bg-white/10 hover:bg-white/20 text-white'}`}
              >
                <MonitorUp className="w-4 h-4" />
                <span>{screenSharing ? 'Stop Share' : 'Share Screen'}</span>
              </button>

              <button
                type="button"
                onClick={() => setChatOpen(c => !c)}
                className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${chatOpen ? 'bg-[#A3E635] text-[#111D12]' : 'bg-white/10 hover:bg-white/20 text-white'}`}
              >
                <MessageSquare className="w-4 h-4" />
                <span>Chat</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  cleanupCall();
                  onClose();
                }}
                className="px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-2 transition cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                <span>Leave Meeting</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
