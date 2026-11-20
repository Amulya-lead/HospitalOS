import React, { useState, useEffect, useRef } from 'react';
import {
  Activity,
  AlertTriangle,
  Flame,
  LogOut,
  Bell,
  Menu,
  ChevronDown,
  RefreshCw
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { UserRole } from '../../types';
import { BrandLogo } from '../common/BrandLogo';

interface NavbarProps {
  onNavigateHome: () => void;
  onNavigateLogin: () => void;
  onToggleMobileSidebar?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onNavigateHome, onNavigateLogin, onToggleMobileSidebar }) => {
  const {
    currentTenant,
    currentRole,
    setCurrentRole,
    currentUser,
    logout,
    triggerEmergencyAlert,
    emergencyAlert,
    clearEmergencyAlert,
    events,
    syncStatus,
    lastSyncTime,
    syncWithCloudNow
  } = useHospitalOS();

  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setRoleDropdownOpen(false);
        setNotificationsOpen(false);
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const rolesList: { id: UserRole; label: string; badge: string; code: string; gradient: string }[] = [
    { id: 'admin', label: 'Hospital Admin', badge: 'Admin Desk', code: 'AD', gradient: 'bg-[#1D3B23]' },
    { id: 'doctor', label: 'Doctor / Physician', badge: 'OPD & Rx', code: 'DR', gradient: 'bg-[#1D3B23]' },
    { id: 'nurse', label: 'Staff Nurse', badge: 'Wards & Care', code: 'NR', gradient: 'bg-[#2D5436]' },
    { id: 'receptionist', label: 'Front Desk / Triage', badge: 'Registration', code: 'FD', gradient: 'bg-[#2D5436]' },
    { id: 'pharmacist', label: 'Pharmacist', badge: 'Pharmacy', code: 'PH', gradient: 'bg-[#1D3B23]' },
    { id: 'lab_tech', label: 'Lab Technologist', badge: 'LIMS Lab', code: 'LB', gradient: 'bg-[#2D5436]' },
    { id: 'accountant', label: 'Accountant / Cashier', badge: 'Billing', code: 'AC', gradient: 'bg-[#111D12]' }
  ];

  const activeRoleMeta = rolesList.find(r => r.id === currentRole) || rolesList[0];

  const handleRoleSelect = (role: UserRole) => {
    setCurrentRole(role);
    setRoleDropdownOpen(false);
  };

  return (
    <>
      <header ref={headerRef} className="sticky top-0 z-40 w-full border-b-2 border-[#CBD6BA] bg-white/95  shadow-xs transition-all duration-200">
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
        <div className="w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left Side: Mobile Drawer Toggle, Brand Logo & Hospital Switcher */}
          <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
            {onToggleMobileSidebar && (
              <button
                onClick={onToggleMobileSidebar}
                className="md:hidden p-2 rounded-xl bg-hospital-50/80 hover:bg-hospital-300/80 border border-hospital-300/80 text-hospital-900 transition active:scale-95"
                title="Open Workspace Menu"
                aria-label="Open Workspace Menu"
              >
                <Menu className="w-4 h-4" />
              </button>
            )}

          <div className="h-6 w-px bg-hospital-300/80 hidden sm:block" />

          {/* Hospital Identity Badge (Static - Hospital Scoped) */}
          <div
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white border-2 border-[#1D3B23]/20 text-xs text-[#111D12] shadow-xs"
            title={currentTenant.name}
          >
            <span className="w-7 h-7 rounded-lg bg-[#1D3B23] text-white font-display font-extrabold text-[11px] flex items-center justify-center flex-shrink-0 shadow-xs">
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
              <p className="text-[10px] text-[#2D4530] uppercase font-bold tracking-wider">
                {currentTenant.type || 'Hospital Facility'}
              </p>
            </div>
          </div>

          {/* Multi-Computer Cloud Synchronization Pill */}
          <button
            type="button"
            onClick={() => syncWithCloudNow()}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-[#F5F7EC] transition shadow-xs cursor-pointer active:scale-95"
            title={`Multi-Computer Cloud Sync: ${syncStatus === 'synced' ? 'All hospital computers in sync' : syncStatus === 'syncing' ? 'Syncing changes...' : 'Offline mode'}. Click to Sync Now (Last synced: ${lastSyncTime})`}
          >
            {syncStatus === 'syncing' ? (
              <RefreshCw className="w-3.5 h-3.5 text-[#1D3B23] animate-spin" />
            ) : syncStatus === 'synced' ? (
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
              </span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            )}
            <span className="text-[11px] font-black text-[#1D3B23]">
              {syncStatus === 'synced' ? 'Multi-PC Synced' : syncStatus === 'syncing' ? 'Syncing...' : 'Offline Mode'}
            </span>
            <span className="text-[10px] text-[#2D4530]/70 font-mono hidden lg:inline">
              ({lastSyncTime})
            </span>
          </button>
        </div>

        {/* Right Side: Role Selector, Code Blue Button, User Menu & Notifications */}
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          {/* Authenticated Role Badge (Locked per User Credentials - No Role Switching) */}
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border-2 border-[#1D3B23]/20 text-xs text-[#111D12] shadow-xs"
            title={`Signed in as ${activeRoleMeta.label}`}
          >
            <span className={`w-5 h-5 rounded-md ${activeRoleMeta.gradient} text-white text-[9px] font-display font-extrabold flex items-center justify-center flex-shrink-0`}>
              {activeRoleMeta.code}
            </span>
            <span className="font-extrabold text-[#111D12] text-xs hidden sm:inline">
              {activeRoleMeta.label}
            </span>
          </div>

            {/* Notifications Stream */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotificationsOpen(!notificationsOpen);
                  setRoleDropdownOpen(false);
                  setUserMenuOpen(false);
                }}
                className="relative p-2 rounded-xl bg-white/90 hover:bg-hospital-50 border border-hospital-300/90 hover:border-hospital-300 text-hospital-800 hover:text-[#1D4840] shadow-sm transition-all duration-200 active:scale-95"
                title="Hospital Event Notifications"
              >
                <Bell className="w-4 h-4" />
                {events.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-hospital-500 ring-2 ring-white" />
                )}
              </button>

              {notificationsOpen && (
                <div
                  className="absolute right-0 mt-2 w-80 dropdown-surface p-3 z-50 glide-enter"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-hospital-50 text-xs font-extrabold text-hospital-900">
                    <span>Hospital System Logs</span>
                    <span className="text-[10px] text-hospital-800 font-semibold">{events.length} events</span>
                  </div>

                  <div className="space-y-1.5 mt-2 max-h-72 overflow-y-auto">
                    {events.slice(0, 6).map(evt => (
                      <div
                        key={evt.id}
                        className="p-2 rounded-lg bg-hospital-50 border border-hospital-50 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-hospital-900 text-xs truncate">{evt.title}</span>
                          <span className="text-[10px] text-hospital-700">{evt.timestamp}</span>
                        </div>
                        <p className="text-[11px] text-hospital-800 mt-0.5">{evt.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile & Logout */}
            <div className="relative">
              <button
                onClick={() => {
                  setUserMenuOpen(!userMenuOpen);
                  setRoleDropdownOpen(false);
                  setNotificationsOpen(false);
                }}
                className="flex items-center gap-1.5 p-1 rounded-xl hover:bg-hospital-50/80 transition-all duration-200 active:scale-95"
                title="User Account"
              >
                <div className="w-8 h-8 rounded-lg bg-hospital-100 text-[#1D4840] flex items-center justify-center font-bold text-xs border border-hospital-300/80">
                  {currentUser.name[0]}
                </div>
                <ChevronDown className={`w-3 h-3 text-hospital-700 hidden sm:block transition-transform duration-200 ${userMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {userMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-56 dropdown-surface p-2 z-50 animate-in fade-in"
                >
                  <div className="p-2 border-b border-hospital-50">
                    <p className="font-bold text-xs text-hospital-950 truncate">{currentUser.name}</p>
                    <p className="text-[10px] text-hospital-700 truncate">{currentUser.title}</p>
                  </div>

                  <div className="pt-1 space-y-0.5">
                    <button
                      onClick={() => {
                        logout();
                        setUserMenuOpen(false);
                        onNavigateHome();
                      }}
                      className="w-full text-left p-2 rounded-lg hover:bg-hospital-50 text-hospital-600 text-xs font-semibold flex items-center gap-2 transition"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
    </>
  );
};
