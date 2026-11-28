import React, { useEffect, useState } from 'react';
import { Video, Clock, CheckCircle2, AlertCircle, Plus, Radio } from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { getMeetingHistory, HospitalMeetingRecord } from '../../lib/meetingHistory';
import { GroupVideoMeetingModal } from '../common/GroupVideoMeetingModal';

export const MeetingsHub: React.FC = () => {
  const { currentTenant, currentRole, currentUser } = useHospitalOS();
  const tenantId = currentTenant?.id || '';
  const isDoctor = currentRole === 'doctor';
  const userEmail = (currentUser?.email || '').trim().toLowerCase();

  const [history, setHistory] = useState<HospitalMeetingRecord[]>(() => getMeetingHistory(tenantId));
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRoomCode, setSelectedRoomCode] = useState<string | undefined>(undefined);
  const [joinCodeInput, setJoinCodeInput] = useState('');

  useEffect(() => {
    const refresh = () => setHistory(getMeetingHistory(tenantId));
    refresh();
    window.addEventListener('hospitalos:meeting-history-updated', refresh);
    window.addEventListener('hospitalos:doctor-meeting-alert', refresh);
    window.addEventListener('hospitalos:doctor-meeting-ended', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('hospitalos:meeting-history-updated', refresh);
      window.removeEventListener('hospitalos:doctor-meeting-alert', refresh);
      window.removeEventListener('hospitalos:doctor-meeting-ended', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [tenantId]);

  const liveMeetings = history.filter(m => m.status === 'live');
  const pastMeetings = history.filter(m => m.status === 'ended');

  const handleStartNew = () => {
    setSelectedRoomCode(undefined);
    setIsModalOpen(true);
  };

  const handleJoinRoom = (roomCode: string) => {
    setSelectedRoomCode(roomCode);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-r from-[#112415] via-[#1D3B23] to-[#24482B] text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 text-[#A3E635] text-[10px] font-black uppercase tracking-wider border border-white/15">
            <Video className="w-3 h-3" />
            <span>{isDoctor ? 'Doctor Meetings Portal' : 'Hospital Admin Conference'}</span>
          </div>
          <h2 className="font-display font-black text-2xl text-white">
            {isDoctor ? 'Doctor Group Meetings' : 'Hospital Group Meetings'}
          </h2>
          <p className="text-xs text-white/80">
            {isDoctor
              ? 'Join ongoing hospital video conferences or review past meeting history.'
              : 'Host live video conferences with all doctors in your hospital and track past sessions.'}
          </p>
        </div>

        {!isDoctor ? (
          <button
            type="button"
            onClick={handleStartNew}
            className="px-5 py-3 rounded-2xl bg-[#A3E635] hover:bg-[#bef264] text-[#111D12] text-xs font-black flex items-center gap-2 shadow-md transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Start Group Meeting</span>
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const code = joinCodeInput.trim().toUpperCase();
              if (!code) return;
              handleJoinRoom(code);
            }}
            className="flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="Enter Room Code (e.g. HOSP-XXXX)"
              className="px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white placeholder:text-white/60 text-xs font-mono font-bold uppercase focus:outline-none focus:border-[#A3E635] w-56"
            />
            <button
              type="submit"
              disabled={!joinCodeInput.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#A3E635] hover:bg-[#bef264] disabled:opacity-50 text-[#111D12] text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer"
            >
              <Video className="w-4 h-4" />
              <span>Join with Code</span>
            </button>
          </form>
        )}
      </div>

      {/* Live Ongoing Meetings */}
      {liveMeetings.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-[#1D3B23] flex items-center gap-2">
            <Radio className="w-4 h-4 text-emerald-600 animate-pulse" />
            <span>Live Meeting Going On</span>
          </h3>
          <div className="grid grid-cols-1 gap-3">
            {liveMeetings.map(m => (
              <div
                key={m.id}
                className="p-5 rounded-2xl bg-emerald-50 border-2 border-emerald-400 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase animate-pulse">
                      LIVE NOW
                    </span>
                    <span className="text-xs font-mono font-black text-[#111D12]">Room: {m.roomCode}</span>
                  </div>
                  <p className="text-sm font-black text-[#111D12]">
                    Hosted by {m.hostName} ({m.hospitalName})
                  </p>
                  <p className="text-[11px] text-[#2D4530]">
                    Started at {new Date(m.startedAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleJoinRoom(m.roomCode)}
                  className="px-5 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black flex items-center gap-2 transition cursor-pointer shrink-0"
                >
                  <Video className="w-4 h-4 text-[#A3E635]" />
                  <span>Join Video Conference</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Meeting History */}
      <div className="bg-white rounded-3xl border border-[#CBD6BA] p-6 space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-[#111D12] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#1D3B23]" />
            <span>Meeting History</span>
          </h3>
          <span className="text-[11px] font-bold text-[#2D4530]">
            {pastMeetings.length} Past {pastMeetings.length === 1 ? 'Meeting' : 'Meetings'}
          </span>
        </div>

        {pastMeetings.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-[#FAFBF6] border border-[#CBD6BA]/70 text-xs text-[#2D4530]">
            No past meetings recorded yet for {currentTenant?.name || 'this hospital'}.
          </div>
        ) : (
          <div className="space-y-2.5">
            {pastMeetings.map(m => {
              const attended = Boolean(userEmail && m.joinedByEmails?.includes(userEmail));
              const isMissed = isDoctor && !attended;

              return (
                <div
                  key={m.id}
                  title={isMissed ? 'You missed it' : undefined}
                  className="group relative p-4 rounded-2xl bg-[#FAFBF6] hover:bg-white border border-[#CBD6BA] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-[#111D12]">
                        {m.hostName} · Room {m.roomCode}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-200 text-stone-700 font-bold uppercase">
                        Ended
                      </span>
                    </div>
                    <p className="text-[11px] text-[#2D4530]">
                      Started: {new Date(m.startedAt).toLocaleString()}
                      {m.endedAt ? ` · Ended: ${new Date(m.endedAt).toLocaleTimeString()}` : ''}
                    </p>
                  </div>

                  {isDoctor && (
                    <div className="relative flex items-center">
                      {attended ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-black">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Attended</span>
                        </span>
                      ) : (
                        <div className="relative">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 text-rose-900 border border-rose-300 text-[11px] font-black cursor-help">
                            <AlertCircle className="w-3.5 h-3.5 text-rose-700" />
                            <span>Missed</span>
                          </span>
                          {/* Hover tooltip */}
                          <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute right-0 bottom-full mb-2 px-3 py-1.5 rounded-xl bg-[#111D12] text-white text-[11px] font-bold whitespace-nowrap shadow-lg z-20">
                            You missed it
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <GroupVideoMeetingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        userName={isDoctor ? currentUser?.name || 'Doctor' : 'Hospital Admin'}
        hospitalName={currentTenant?.name || 'Hospital'}
        initialRoomCode={selectedRoomCode}
        targetTenantId={tenantId}
        notifyDoctorsOnStart={!isDoctor}
        participantEmail={currentUser?.email}
      />
    </div>
  );
};
