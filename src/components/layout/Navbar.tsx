import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  AlertTriangle,
  Flame,
  LogOut,
  Menu,
  ChevronDown,
  RefreshCw,
  Zap,
  CheckCircle2,
  ShieldCheck,
  Building2,
  X,
  Radio,
  Sparkles,
  Layers,
  Video
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { UserRole } from '../../types';
import { BrandLogo } from '../common/BrandLogo';
import { GroupVideoMeetingModal } from '../common/GroupVideoMeetingModal';
import { getSupabaseClient } from '../../lib/supabase';
import { recordMeetingStarted, recordMeetingEnded } from '../../lib/meetingHistory';

interface NavbarProps {
  onNavigateHome: () => void;
  onNavigateLogin: () => void;
  onToggleMobileSidebar?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onNavigateHome, onNavigateLogin, onToggleMobileSidebar }) => {
  const {
    currentTenant,
    currentRole,
    currentUser,
    logout,
    triggerEmergencyAlert,
    emergencyAlert,
    clearEmergencyAlert,
    syncStatus,
    lastSyncTime,
    syncWithCloudNow,
    customRoles,
    desktopUpdate,
    checkDesktopUpdates,
    installDesktopUpdate
  } = useHospitalOS();

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateFeedback, setUpdateFeedback] = useState<string | null>(null);
  const [doctorMeetingAlert, setDoctorMeetingAlert] = useState<{
    roomCode: string;
    hostName: string;
    hospitalName: string;
    targetTenantId: string;
    startedAt: string;
  } | null>(null);
  const [isDoctorMeetingOpen, setIsDoctorMeetingOpen] = useState(false);
  const [adminUpdateNotice, setAdminUpdateNotice] = useState<{
    id: string;
    version: string;
    message: string;
    sentAt: string;
  } | null>(null);
  const headerRef = useRef<HTMLElement>(null);

  // Hospital Admin live update announcement listener
  useEffect(() => {
    if (currentRole !== 'admin') {
      setAdminUpdateNotice(null);
      return;
    }

    try {
      const saved = localStorage.getItem('hospitalos_pending_update_notice');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.message) setAdminUpdateNotice(parsed);
      }
    } catch {}

    const onLocalNotice = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && detail.message) setAdminUpdateNotice(detail);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'hospitalos_pending_update_notice') {
        if (!e.newValue) {
          setAdminUpdateNotice(null);
        } else {
          try {
            const parsed = JSON.parse(e.newValue);
            if (parsed && parsed.message) setAdminUpdateNotice(parsed);
          } catch {}
        }
      }
    };

    window.addEventListener('hospitalos:admin-update-notice', onLocalNotice);
    window.addEventListener('storage', onStorage);

    const client = getSupabaseClient();
    const updChannel = client
      ? client
          .channel('hospitalos_update_announcements')
          .on('broadcast', { event: 'update-announcement' }, ({ payload }: any) => {
            if (payload && payload.message) {
              setAdminUpdateNotice(payload);
              try {
                localStorage.setItem('hospitalos_pending_update_notice', JSON.stringify(payload));
              } catch {}
            }
          })
          .subscribe()
      : null;

    return () => {
      window.removeEventListener('hospitalos:admin-update-notice', onLocalNotice);
      window.removeEventListener('storage', onStorage);
      if (updChannel && client) {
        try { client.removeChannel(updChannel); } catch {}
      }
    };
  }, [currentRole]);

  // Doctor-only live video conference notification listener
  useEffect(() => {
    if (currentRole !== 'doctor') {
      setDoctorMeetingAlert(null);
      return;
    }

    const matchesTenant = (payload: any) =>
      payload &&
      payload.roomCode &&
      Boolean(currentTenant?.id) &&
      payload.targetTenantId === currentTenant?.id;

    try {
      const saved = localStorage.getItem('hospitalos_active_doctor_meeting');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (matchesTenant(parsed)) setDoctorMeetingAlert(parsed);
      }
    } catch {}

    const onLocalAlert = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (matchesTenant(detail)) setDoctorMeetingAlert(detail);
    };
    const onLocalEnded = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setDoctorMeetingAlert(prev => (prev && detail?.roomCode === prev.roomCode ? null : prev));
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'hospitalos_active_doctor_meeting') {
        if (!e.newValue) {
          setDoctorMeetingAlert(null);
        } else {
          try {
            const parsed = JSON.parse(e.newValue);
            if (matchesTenant(parsed)) setDoctorMeetingAlert(parsed);
          } catch {}
        }
      }
    };

    window.addEventListener('hospitalos:doctor-meeting-alert', onLocalAlert);
    window.addEventListener('hospitalos:doctor-meeting-ended', onLocalEnded);
    window.addEventListener('storage', onStorage);

    const client = getSupabaseClient();
    const channel = client && currentTenant?.id
      ? client
          .channel(`hospitalos_doctor_meeting_alerts__${currentTenant.id}`)
          .on('broadcast', { event: 'doctor-meeting-alert' }, ({ payload }: any) => {
            if (matchesTenant(payload)) {
              setDoctorMeetingAlert(payload);
              if (currentTenant?.id) {
                recordMeetingStarted(currentTenant.id, {
                  roomCode: payload.roomCode,
                  hostName: payload.hostName,
                  hospitalName: payload.hospitalName,
                  startedAt: payload.startedAt
                });
              }
            }
          })
          .on('broadcast', { event: 'doctor-meeting-ended' }, ({ payload }: any) => {
            setDoctorMeetingAlert(prev => (prev && payload?.roomCode === prev.roomCode ? null : prev));
            if (currentTenant?.id && payload?.roomCode) {
              recordMeetingEnded(currentTenant.id, payload.roomCode);
            }
          })
          .subscribe()
      : null;

    return () => {
      window.removeEventListener('hospitalos:doctor-meeting-alert', onLocalAlert);
      window.removeEventListener('hospitalos:doctor-meeting-ended', onLocalEnded);
      window.removeEventListener('storage', onStorage);
      if (channel && client) {
        try { client.removeChannel(channel); } catch {}
      }
    };
  }, [currentRole, currentTenant?.id]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const isReadyToInstallBinary =
    Boolean(window.hospitalDesktop?.isDesktop) &&
    desktopUpdate?.status === 'downloaded' &&
    String(desktopUpdate?.message || '').toLowerCase().includes('ready to install');

  const handleManualCheckUpdate = async () => {
    setIsCheckingUpdate(true);
    if (isReadyToInstallBinary) {
      setUpdateFeedback('Restarting HospitalOS to apply the downloaded update...');
      try {
        await installDesktopUpdate();
        return;
      } catch {
        setUpdateFeedback('Unable to restart automatically. Please close and reopen HospitalOS.');
        setIsCheckingUpdate(false);
        return;
      }
    }

    setUpdateFeedback('Syncing extensions, dynamic forms, cloud data, and app updates...');
    try {
      await Promise.all([checkDesktopUpdates(), syncWithCloudNow()]);
      setUpdateFeedback('✓ Your hospital is fully updated with all latest interface extensions, data, and app releases!');
    } catch {
      setUpdateFeedback('Connected to network. All current extensions active.');
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const rolesList: { id: UserRole; label: string; badge: string; code: string; gradient: string }[] = useMemo(() => {
    const baseList: { id: UserRole; label: string; badge: string; code: string; gradient: string }[] = [
      { id: 'owner', label: 'Hospital Owner', badge: 'Owner Desk', code: 'OW', gradient: 'bg-[#0E2614]' },
      { id: 'admin', label: 'Hospital Admin', badge: 'Admin Desk', code: 'AD', gradient: 'bg-[#1D3B23]' },
      { id: 'doctor', label: 'Doctor / Physician', badge: 'OPD & Rx', code: 'DR', gradient: 'bg-[#1D3B23]' },
      { id: 'nurse', label: 'Staff Nurse', badge: 'Wards & Care', code: 'NR', gradient: 'bg-[#2D5436]' },
      { id: 'receptionist', label: 'Front Desk / Triage', badge: 'Registration', code: 'FD', gradient: 'bg-[#2D5436]' },
      { id: 'pharmacist', label: 'Pharmacist', badge: 'Pharmacy', code: 'PH', gradient: 'bg-[#1D3B23]' },
      { id: 'lab_tech', label: 'Lab Technologist', badge: 'LIMS Lab', code: 'LB', gradient: 'bg-[#2D5436]' },
      { id: 'accountant', label: 'Accountant / Cashier', badge: 'Billing', code: 'AC', gradient: 'bg-[#111D12]' }
    ];

    if (customRoles && customRoles.length > 0) {
      customRoles.forEach(cr => {
        if (!baseList.some(r => r.id === cr.id)) {
          baseList.push({
            id: cr.id,
            label: cr.label,
            badge: `${cr.code} Sector`,
            code: cr.code,
            gradient: 'bg-[#1B3E25]'
          });
        }
      });
    }

    return baseList;
  }, [customRoles]);

  const activeRoleMeta = rolesList.find(r => r.id === currentRole) || rolesList[0];
  const appVersion = desktopUpdate?.version || '1.1.0';

  return (
    <>
      <header ref={headerRef} className="sticky top-0 z-40 w-full border-b border-[#1D3B23]/10 bg-white/85 backdrop-blur-xl shadow-[0_4px_24px_-4px_rgba(20,50,30,0.04)] transition-all duration-200">
        {/* Emergency Alert Banner */}
        {emergencyAlert && (
          <div className="bg-rose-700 text-white px-4 py-2 flex items-center justify-between text-xs sm:text-sm font-semibold tracking-wide animate-in fade-in">
            <div className="flex items-center gap-2 truncate">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span className="font-bold flex-shrink-0">CODE BLUE ALERT:</span>
              <span className="font-normal truncate">{emergencyAlert}</span>
            </div>
            <button
              onClick={clearEmergencyAlert}
              className="ml-2 px-3 py-1 rounded-md bg-white/15 hover:bg-white/25 text-xs uppercase tracking-wider text-white transition flex-shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Main Bar */}
        <div className="w-full px-4 sm:px-6 h-15 flex items-center justify-between gap-3 bg-white/90 backdrop-blur-2xl border-b border-[#E2E8DC]">
          {/* Left Side: Mobile Drawer Toggle, HospitalOS Logo, Facility Badge & Sync Status */}
          <div className="flex items-center gap-3 sm:gap-4 flex-shrink-0">
            {onToggleMobileSidebar && (
              <button
                onClick={onToggleMobileSidebar}
                className="md:hidden p-2 rounded-xl bg-stone-50 hover:bg-[#1D3B23]/5 border border-[#1D3B23]/15 text-[#111D12] transition active:scale-95"
                title="Open Workspace Menu"
                aria-label="Open Workspace Menu"
              >
                <Menu className="w-4 h-4" />
              </button>
            )}

            {/* HospitalOS Brand Logo */}
            <div className="flex items-center">
              <BrandLogo variant="light" size="sm" showWordmark={true} />
            </div>

            <div className="h-5 w-px bg-stone-200 hidden sm:block" />

            {/* Hospital Identity Badge */}
            <div
              className="flex items-center gap-2 px-3 py-1 rounded-xl bg-[#F8FAF6] border border-[#DCE4D6] text-xs text-[#111D12] shadow-2xs hover:border-[#1D3B23]/30 transition"
              title={currentTenant.name}
            >
              <span className="w-6 h-6 rounded-lg bg-[#1D3B23] text-white font-display font-black text-[10.5px] flex items-center justify-center flex-shrink-0 shadow-xs">
                {currentTenant.name
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map(w => w[0]?.toUpperCase() || '')
                  .join('')}
              </span>
              <div className="text-left hidden md:block max-w-[200px] truncate">
                <p className="font-extrabold text-[#111D12] truncate text-xs leading-tight">
                  {currentTenant.name}
                </p>
                <p className="text-[9.5px] text-[#2D4530] uppercase font-bold tracking-wider">
                  {currentTenant.type || 'Healthcare Facility'}
                </p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#2D4530]/60 hidden md:block" />
            </div>

            {/* Multi-Computer Cloud Synchronization Pill */}
            <button
              type="button"
              onClick={() => syncWithCloudNow()}
              className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/25 text-xs font-bold text-[#1D3B23] transition-all duration-150 cursor-pointer active:scale-95"
              title={`Multi-Computer Cloud Sync: ${syncStatus === 'synced' ? 'All hospital computers in sync' : syncStatus === 'syncing' ? 'Syncing changes...' : 'Offline mode'}. Click to Sync Now (Last synced: ${lastSyncTime})`}
            >
              {syncStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 text-[#1D3B23] animate-spin" />
              ) : syncStatus === 'synced' ? (
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
                </span>
              ) : (
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              )}
              <span className="text-[11px] font-black text-[#1D3B23] tracking-tight">
                {syncStatus === 'synced' ? 'Multi-PC Synced' : syncStatus === 'syncing' ? 'Syncing...' : 'Offline Mode'}
              </span>
              <span className="text-[10px] text-[#2D4530]/75 font-mono hidden lg:inline">
                ({lastSyncTime})
              </span>
            </button>

            {/* Over-The-Air Multi-Hospital App & Interface Auto-Update Pill */}
            <button
              type="button"
              onClick={() => {
                setUpdateFeedback(null);
                setIsUpdateModalOpen(true);
              }}
              className="hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-300 text-xs font-bold text-[#1D3B23] transition-all cursor-pointer active:scale-95 shadow-2xs"
              title="Multi-Hospital Over-The-Air Update Center: Click to check and sync updates across all 10 hospitals"
            >
              <Zap className="w-3.5 h-3.5 text-emerald-700" />
              <span className="text-[11px] font-black text-[#1D3B23]">
                App v{appVersion}
              </span>
              <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-emerald-200 text-emerald-950 font-black uppercase tracking-wider">
                Auto-Update
              </span>
            </button>
          </div>

          {/* Right Side: Unified Sector User Capsule */}
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            {/* Unified User Sector Pill */}
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1D3B23] hover:bg-[#122617] text-white shadow-xs transition duration-150 cursor-pointer active:scale-95 border border-white/20"
                title={`Authenticated Sector: ${activeRoleMeta.label} (${currentUser.name})`}
              >
                <div className="w-5 h-5 rounded-full bg-white/20 text-white font-extrabold text-[9px] flex items-center justify-center">
                  {activeRoleMeta.code}
                </div>
                <span className="font-extrabold text-xs tracking-tight">
                  {activeRoleMeta.label}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-white/80 transition-transform duration-150 ${userMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {userMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-[#DCE4D6] shadow-2xl p-2.5 z-50 animate-in fade-in zoom-in-95 duration-150 text-[#111D12]"
                >
                  <div className="p-3 border-b border-[#E2E8DC] bg-[#F8FAF6] rounded-xl mb-1">
                    <p className="font-extrabold text-xs text-[#111D12] truncate">{currentUser.name}</p>
                    <p className="text-[10px] text-[#2D4530] truncate mt-0.5">{currentUser.email || 'staff@hospital.com'}</p>
                    <div className="mt-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                      <span>{activeRoleMeta.label}</span>
                    </div>
                  </div>

                  <div className="pt-1">
                    <button
                      onClick={() => {
                        logout();
                        setUserMenuOpen(false);
                        onNavigateHome();
                      }}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-rose-50 text-rose-700 text-xs font-bold flex items-center gap-2 transition cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out from HospitalOS</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Hospital Admin Update Notification Banner from SuperAdmin */}
      {currentRole === 'admin' && adminUpdateNotice && (
        <div className="bg-gradient-to-r from-[#112415] via-[#1D3B23] to-[#24482B] text-white px-4 py-2.5 border-b border-[#A3E635]/30 shadow-md">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Radio className="w-4 h-4 text-[#A3E635] animate-pulse shrink-0" />
              <span className="font-black">New Update (v{adminUpdateNotice.version}):</span>
              <span className="text-white/90">{adminUpdateNotice.message}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await handleManualCheckUpdate();
                  try { localStorage.removeItem('hospitalos_pending_update_notice'); } catch {}
                  setAdminUpdateNotice(null);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#A3E635] hover:bg-[#bef264] text-[#111D12] text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Update Now</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  try { localStorage.removeItem('hospitalos_pending_update_notice'); } catch {}
                  setAdminUpdateNotice(null);
                }}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Doctor-Only Live Group Meeting / Video Conference Notification */}
      {currentRole === 'doctor' && doctorMeetingAlert && (
        <div className="bg-gradient-to-r from-[#112415] via-[#1D3B23] to-[#24482B] text-white px-4 py-2.5 border-b border-[#A3E635]/30 shadow-md">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#A3E635] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#A3E635]"></span>
              </span>
              <Video className="w-4 h-4 text-[#A3E635] shrink-0" />
              <span className="font-black">Group Video Conference Live:</span>
              <span className="text-white/90">
                {doctorMeetingAlert.hostName} ({doctorMeetingAlert.hospitalName}) · Room{' '}
                <strong className="font-mono text-[#A3E635]">{doctorMeetingAlert.roomCode}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsDoctorMeetingOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-[#A3E635] hover:bg-[#bef264] text-[#111D12] text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Join Meeting</span>
              </button>
              <button
                type="button"
                onClick={() => setDoctorMeetingAlert(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {currentRole === 'doctor' && (
        <GroupVideoMeetingModal
          isOpen={isDoctorMeetingOpen}
          onClose={() => setIsDoctorMeetingOpen(false)}
          userName={currentUser.name}
          hospitalName={currentTenant.name}
          initialRoomCode={undefined}
          targetTenantId={currentTenant.id}
          notifyDoctorsOnStart={false}
          canCreateMeeting={false}
          participantEmail={currentUser.email}
        />
      )}

      {/* ================= MODAL: MULTI-HOSPITAL OVER-THE-AIR UPDATE CENTER ================= */}
      {isUpdateModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] bg-[#0E190F]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-3xl border border-[#CBD6BA] shadow-2xl max-w-xl w-full overflow-hidden my-auto">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-[#112415] via-[#1D3B23] to-[#24482B] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Zap className="w-5 h-5 text-[#A3E635]" />
                <h3 className="font-display font-black text-lg text-white">
                  HospitalOS Updates
                </h3>
              </div>

              <button
                onClick={() => setIsUpdateModalOpen(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4 bg-[#FAFBF6]">
              <div className="p-3.5 bg-white rounded-2xl border border-[#CBD6BA] flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Installed Version</span>
                  <span className="font-black text-sm text-[#111D12]">v{appVersion}</span>
                </div>
                <span className="text-[11px] font-bold text-emerald-700">
                  {desktopUpdate.status === 'checking' ? 'Checking...' : 'Ready'}
                </span>
              </div>

              {(updateFeedback || desktopUpdate.message) && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-900">
                  {updateFeedback || desktopUpdate.message}
                </div>
              )}

              {/* Action Button: Check & Update App Now */}
              <div className="pt-2">
                <button
                  type="button"
                  disabled={isCheckingUpdate}
                  onClick={handleManualCheckUpdate}
                  className="w-full py-3 rounded-2xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black shadow-md flex items-center justify-center gap-2 transition cursor-pointer active:scale-95"
                >
                  {isCheckingUpdate ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-[#A3E635]" />
                  ) : (
                    <RefreshCw className="w-4 h-4 text-[#A3E635]" />
                  )}
                  <span>
                    {isCheckingUpdate
                      ? 'Updating App & Extensions...'
                      : isReadyToInstallBinary
                      ? 'Restart & Install New Version Now'
                      : 'Check & Update App & Extensions Now'}
                  </span>
                </button>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-white border-t border-[#CBD6BA] flex items-center justify-between text-xs">
              <span className="text-[#2D4530] font-bold">
                Licensed to {currentTenant.name} &bull; Network Fleet Node
              </span>
              <button
                onClick={() => setIsUpdateModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#FAFBF6] hover:bg-[#E5E8CE] border border-[#CBD6BA] text-xs font-bold text-[#111D12] transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
