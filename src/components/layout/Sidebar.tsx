import React, { useState, useEffect } from 'react';
import {
  Users,
  Stethoscope,
  FlaskConical,
  Pill,
  BedDouble,
  CreditCard,
  ShieldAlert,
  DollarSign,
  ShieldCheck,
  X,
  Wallet,
  Cloud,
  Clock,
  FileText,
  Syringe,
  AlertOctagon,
  Hourglass,
  Receipt,
  Sliders,
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  LayoutGrid,
  Sun,
  MapPin,
  Activity,
  Heart,
  Video,
  MessageSquare,
  ScanLine
} from 'lucide-react';
import { useHospitalOS, NavigationModule } from '../../context/HospitalOSContext';
import { getMeetingHistory } from '../../lib/meetingHistory';
import { getTotalUnreadChatCount } from '../../lib/chatStore';
import { BarcodeScannerModal } from '../shared/BarcodeScannerModal';

interface SidebarItem {
  id: NavigationModule;
  label: string;
  sublabel: string;
  icon: React.ElementType;
  badge?: string;
  badgeColor?: string;
}

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const DESK_ICON_ACCENTS: Partial<Record<NavigationModule, { active: string; idle: string; card: string }>> = {
  admin_payroll: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  form_builder: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  doctors: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  patients: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  operations: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  pharmacy: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  injections: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  drug_safety: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  expiry_tracker: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  lims: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  billing: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  daily_transactions: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  insurance: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  salaries: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  medication_schedule: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  shift_handover: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  super_admin: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  },
  deletion_audit: {
    active: 'bg-rose-900 text-white',
    idle: 'bg-rose-50 text-rose-900 border border-rose-200 group-hover:bg-rose-100',
    card: 'bg-white border-2 border-rose-900 text-[#111D12]'
  },
  governance_customizer: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-emerald-50/80 text-[#1D3B23] border border-emerald-200/60 group-hover:bg-emerald-100/80',
    card: 'bg-white border-2 border-[#1D3B23] text-[#111D12]'
  }
};

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen = false, onCloseMobile }) => {
  const { activeModule, setActiveModule, metrics, currentRole, currentUser, currentTenant, getAllowedModulesForRole, injections } = useHospitalOS();

  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hospital_os_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleCollapse = () => {
    setIsCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('hospital_os_sidebar_collapsed', String(next));
      } catch { }
      return next;
    });
  };

  const allowedModules = getAllowedModulesForRole(currentRole);
  const isLabRole = currentRole === 'lab_tech' || allowedModules.includes('lims');
  const [hasLiveMeeting, setHasLiveMeeting] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    const checkLive = () => {
      const tid = currentTenant?.id || '';
      const live = getMeetingHistory(tid).some(m => m.status === 'live');
      setHasLiveMeeting(live);
    };
    const checkUnread = () => {
      const tid = currentTenant?.id || '';
      const myEmail = (currentUser?.email || `${currentRole}@hospital.local`).trim().toLowerCase();
      setUnreadChatCount(getTotalUnreadChatCount(tid, myEmail));
    };
    const onTriggerScanner = () => {
      if (isLabRole) setScannerOpen(true);
    };
    checkLive();
    checkUnread();
    window.addEventListener('hospitalos:open-barcode-scanner', onTriggerScanner);
    window.addEventListener('hospitalos:meeting-history-updated', checkLive);
    window.addEventListener('hospitalos:doctor-meeting-alert', checkLive);
    window.addEventListener('hospitalos:doctor-meeting-ended', checkLive);
    window.addEventListener('hospitalos:chat-updated', checkUnread);
    window.addEventListener('hospitalos:chat-unread-updated', checkUnread);
    window.addEventListener('storage', checkLive);
    window.addEventListener('storage', checkUnread);
    return () => {
      window.removeEventListener('hospitalos:open-barcode-scanner', onTriggerScanner);
      window.removeEventListener('hospitalos:meeting-history-updated', checkLive);
      window.removeEventListener('hospitalos:doctor-meeting-alert', checkLive);
      window.removeEventListener('hospitalos:doctor-meeting-ended', checkLive);
      window.removeEventListener('hospitalos:chat-updated', checkUnread);
      window.removeEventListener('hospitalos:chat-unread-updated', checkUnread);
      window.removeEventListener('storage', checkLive);
      window.removeEventListener('storage', checkUnread);
    };
  }, [currentTenant?.id, currentUser?.email, currentRole, isLabRole]);

  const allNavItems: SidebarItem[] = [
    {
      id: 'admin_payroll',
      label: 'Director Governance Hub',
      sublabel: 'Issue Sector Credentials',
      icon: ShieldCheck,
      badge: 'Director Desk',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'group_meeting',
      label: 'Group Meeting',
      sublabel: 'Host Doctor Video Conference',
      icon: Video,
      badge: hasLiveMeeting ? 'LIVE' : 'Video',
      badgeColor: hasLiveMeeting ? 'bg-emerald-600 text-white animate-pulse' : 'bg-[#1D3B23] text-white'
    },
    {
      id: 'chat',
      label: 'Team Chat',
      sublabel: currentRole === 'admin' ? 'Message Any Role' : currentRole === 'doctor' ? 'Director & Staff Chat' : 'Staff Messaging',
      icon: MessageSquare,
      badge: unreadChatCount > 0 ? `${unreadChatCount} New` : 'Live',
      badgeColor: unreadChatCount > 0 ? 'bg-[#25D366] text-white animate-pulse' : 'bg-[#1D3B23] text-white'
    },
    {
      id: 'form_builder',
      label: 'Dynamic Forms Studio',
      sublabel: 'Customize Patient, Rx & Role Forms',
      icon: Sliders,
      badge: 'Director Studio',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'salaries',
      label: (currentRole === 'owner' || currentRole === 'hr_manager') ? 'Staff Payroll & Leaves' : 'My Payroll & Leaves',
      sublabel: (currentRole === 'owner' || currentRole === 'hr_manager') ? 'Pay Salaries, Bonus, Deduct & Leaves' : 'Salary Status, Leaves, Bonus & Deductions',
      icon: Wallet,
      badge: (currentRole === 'owner' || currentRole === 'hr_manager') ? 'All Roles' : 'My Status',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'doctors',
      label: 'Doctor OPD Desk',
      sublabel: 'Consultation & Prescriptions',
      icon: Stethoscope,
      badge: `${metrics.activeDoctors} Doctors`,
      badgeColor: 'bg-[#E5E8CE] text-[#111D12]'
    },
    {
      id: 'patients',
      label: currentRole === 'doctor' ? 'My Assigned Patients' : 'Patient Records & EMR',
      sublabel: currentRole === 'nurse' ? 'All Ward Bedside Charts' : 'Patient Directory & Vitals',
      icon: Users,
      badge: `${metrics.totalPatientsToday}`,
      badgeColor: 'bg-[#E5E8CE] text-[#111D12]'
    },
    {
      id: 'meetings',
      label: 'Meetings',
      sublabel: 'Live Calls & History',
      icon: Video,
      badge: hasLiveMeeting ? 'LIVE' : 'History',
      badgeColor: hasLiveMeeting ? 'bg-emerald-600 text-white animate-pulse' : 'bg-[#E5E8CE] text-[#111D12]'
    },
    {
      id: 'operations',
      label: 'Hospital Beds & Operations',
      sublabel: 'Add Beds, Wards & Allocations',
      icon: BedDouble,
      badge: `${metrics.availableBeds} Available`,
      badgeColor: 'bg-[#E5E8CE] text-[#111D12]'
    },
    {
      id: 'medication_schedule',
      label: 'Nurse Medication Schedule',
      sublabel: 'Patient Medicine Timetable & Doses',
      icon: Clock,
      badge: 'Timetable',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'shift_handover',
      label: 'Nurse Shift Handover',
      sublabel: 'SBAR Duty Handover Notes',
      icon: FileText,
      badge: 'SBAR Protocol',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'pharmacy',
      label: 'Pharmacy & Medicines',
      sublabel: 'Stock, Issue & Medicine List',
      icon: Pill,
      badge: `${metrics.pendingPrescriptions > 0 ? `${metrics.pendingPrescriptions} Reorder` : 'Normal'}`,
      badgeColor: metrics.pendingPrescriptions > 0 ? 'bg-[#CBD6BA] text-[#111D12]' : 'bg-[#E5E8CE] text-[#111D12]'
    },
    {
      id: 'injections',
      label: 'Injections & IV Drips',
      sublabel: 'Vials, Injections & Drips',
      icon: Syringe,
      badge: `${injections && injections.length > 0 ? `${injections.length} Vials` : 'In Stock'}`,
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'drug_safety',
      label: 'Drug Allergy & Safety Check',
      sublabel: 'Patient Allergy & Safety Check',
      icon: AlertOctagon,
      badge: 'Safety Check',
      badgeColor: 'bg-amber-100 text-amber-900 border border-amber-300'
    },
    {
      id: 'expiry_tracker',
      label: 'Near-Expiry & Returns',
      sublabel: 'Expiring Medicines & Returns',
      icon: Hourglass,
      badge: 'Return Slips',
      badgeColor: 'bg-[#E5E8CE] text-[#111D12]'
    },
    {
      id: 'vendor_trade',
      label: 'Purchases',
      sublabel: 'Sales & Purchase History',
      icon: Receipt,
    },
    {
      id: 'lims',
      label: 'Laboratory (LIMS)',
      sublabel: 'Test Orders & Results',
      icon: FlaskConical
    },
    {
      id: 'billing',
      label: 'Billing & Cashier',
      sublabel: 'Invoices & Receipts',
      icon: CreditCard
    },
    {
      id: 'daily_transactions',
      label: 'Daily Cashier & Ledger',
      sublabel: 'Day-by-Day Revenue & Cash/Card',
      icon: Receipt,
      badge: 'Owner Only',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'insurance',
      label: 'Insurance & Claims',
      sublabel: 'TPA Pre-authorizations',
      icon: ShieldAlert
    },
    {
      id: 'super_admin',
      label: 'Super Admin Network',
      sublabel: 'Multi-Hospital SaaS Governance',
      icon: ShieldCheck
    },
    {
      id: 'deletion_audit',
      label: 'Deleted Records Vault',
      sublabel: 'Anti-Fraud & Cash Audit Surveillance',
      icon: ShieldAlert,
      badge: 'Admin Only',
      badgeColor: 'bg-rose-700 text-white'
    },
    {
      id: 'governance_customizer',
      label: 'Daily Patient Backups',
      sublabel: 'Day-to-Day Backup & Restore',
      icon: Database,
      badge: 'Admin Only',
      badgeColor: 'bg-[#1D3B23] text-white'
    }
  ];

  // Strictly filter only allowed modules for this role
  const visibleNavItems = allNavItems.filter(item => allowedModules.includes(item.id));

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-[#0E190F]/50 md:hidden animate-in fade-in"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed md:sticky top-0 md:top-15 left-0 z-50 md:z-30 h-full md:h-[calc(100vh-3.75rem)] ${isCollapsed ? 'w-20 md:w-20' : 'w-80 md:w-80 lg:w-84'
          } flex-shrink-0 border-r border-[#E2E8DC] bg-white/95 backdrop-blur-2xl flex flex-col justify-between shadow-sm transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
          }`}
      >
        {/* Top Nav Modules */}
        <div className="p-3 space-y-3 overflow-y-auto">
          {/* Header Row: Label & Collapse Toggle */}
          <div className="flex items-center justify-between pb-2 border-b border-[#E2E8DC] px-1">
            {!isCollapsed ? (
              <div className="flex items-center justify-between w-full">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530] flex items-center gap-1.5">
                  Clinical Workspaces
                </span>
                <div className="flex items-center gap-1">
                  <div className="p-1 rounded-md text-[#2D4530]/60">
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </div>
                  <button
                    onClick={toggleCollapse}
                    className="hidden md:flex p-1.5 rounded-lg text-[#2D4530] hover:text-[#111D12] hover:bg-stone-100 transition cursor-pointer"
                    title="Collapse Sidebar"
                    aria-label="Collapse Sidebar"
                  >
                    <PanelLeftClose className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={onCloseMobile}
                    className="md:hidden p-1.5 rounded-lg text-[#2D4530] hover:text-[#111D12] hover:bg-stone-100 transition"
                    aria-label="Close Menu"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full flex justify-center">
                <button
                  onClick={toggleCollapse}
                  className="hidden md:flex p-1.5 rounded-lg text-[#2D4530] hover:text-[#111D12] hover:bg-stone-100 transition cursor-pointer"
                  title="Expand Sidebar"
                  aria-label="Expand Sidebar"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <nav className="space-y-1.5">
            {/* Quick Camera Barcode Scanner - Only shown in Laboratory (LIMS) role */}
            {isLabRole && (
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                title={isCollapsed ? 'Scan Barcode — Camera Scanner' : undefined}
                className={`group relative w-full text-left rounded-2xl flex items-center transition-all duration-200 text-xs cursor-pointer shadow-sm ${
                  isCollapsed
                    ? 'justify-center p-2.5 bg-[#1D3B23] text-white hover:bg-[#2D5436]'
                    : 'px-3 py-2.5 justify-between bg-gradient-to-r from-[#1D3B23] to-[#2D5436] hover:from-[#152a19] hover:to-[#22412b] text-white border-2 border-emerald-500/50 hover:shadow-md'
                }`}
              >
                <div className={`flex items-center min-w-0 ${isCollapsed ? 'justify-center' : 'gap-2.5'}`}>
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-200 ${
                      isCollapsed ? 'bg-white/20 text-white' : 'bg-white/20 text-white group-hover:bg-white/30'
                    }`}
                  >
                    <ScanLine className="w-4 h-4 text-emerald-300 animate-pulse" />
                  </div>

                  {!isCollapsed && (
                    <div className="min-w-0 pr-1 text-left">
                      <p className="truncate leading-snug text-xs font-black text-white flex items-center gap-1.5">
                        <span>Scan Barcode</span>
                        <span className="px-1.5 py-0.2 rounded-md bg-emerald-400/25 text-emerald-200 text-[9px] font-bold uppercase tracking-wider">
                          Live
                        </span>
                      </p>
                      <p className="text-[10px] truncate leading-tight font-medium mt-0.5 text-emerald-200">
                        Camera Scanner · Specimen &amp; Report
                      </p>
                    </div>
                  )}
                </div>

                {!isCollapsed && (
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[9.5px] font-black bg-emerald-400 text-[#0c2415] shadow-xs uppercase tracking-wider">
                      SCAN
                    </span>
                  </div>
                )}
              </button>
            )}
            {visibleNavItems.map(item => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveModule(item.id);
                    onCloseMobile?.();
                  }}
                  title={isCollapsed ? `${item.label} — ${item.sublabel}` : undefined}
                  className={`group relative w-full text-left rounded-2xl flex items-center transition-all duration-200 text-xs cursor-pointer ${isCollapsed ? 'justify-center p-2.5' : 'px-3 py-2.5 justify-between'
                    } ${isActive
                      ? 'bg-white text-[#111D12] font-black border-2 border-[#1D3B23] shadow-md'
                      : 'bg-white/70 hover:bg-white text-[#2D4530] hover:text-[#111D12] border border-[#DCE4D6]/80 hover:border-[#CBD6BA] shadow-2xs hover:shadow-xs'
                    }`}
                >
                  {/* Active Left Indicator Pill */}
                  {isActive && !isCollapsed && (
                    <span className="absolute -left-[3px] top-1/2 -translate-y-1/2 w-1.5 h-6 rounded-r-full bg-[#1D3B23]" />
                  )}

                  <div className={`flex items-center min-w-0 ${isCollapsed ? 'justify-center' : 'gap-2.5'}`}>
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-200 ${isActive
                        ? 'bg-[#1D3B23] text-white shadow-xs'
                        : 'bg-[#F4F7EE] text-[#1D3B23] group-hover:bg-[#E8EFE3] border border-[#CBD6BA]/50'
                        }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    {!isCollapsed && (
                      <div className="min-w-0 pr-1 text-left">
                        <p className={`truncate leading-snug text-xs tracking-tight ${isActive ? 'font-extrabold text-[#111D12]' : 'font-semibold text-[#111D12]'
                          }`}>
                          {item.label}
                        </p>
                        <p className={`text-[10px] truncate leading-tight font-medium mt-0.5 ${isActive ? 'text-[#1D3B23] font-bold' : 'text-[#2D4530]/75'
                          }`}>
                          {item.sublabel}
                        </p>
                      </div>
                    )}
                  </div>

                  {!isCollapsed && (
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {item.badge && (
                        <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold whitespace-nowrap tabular-nums shadow-2xs transition-colors ${isActive
                          ? 'bg-[#1D3B23] text-white'
                          : item.badgeColor?.includes('rose')
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}>
                          {item.badge}
                        </span>
                      )}
                      <ChevronRight className={`w-3.5 h-3.5 transition-transform duration-200 ${isActive ? 'text-[#1D3B23] translate-x-0.5' : 'text-[#2D4530]/40 group-hover:text-[#111D12]'
                        }`} />
                    </div>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Healthcare Promotional Card, Role Governance & Weather Footer */}
        {!isCollapsed ? (
          <div className="p-3 space-y-2.5">
            {/* Promotional Healthcare Card - Matches Reference Image */}
            <div className="rounded-2xl overflow-hidden border border-[#DCE4D6] bg-gradient-to-b from-[#F4F7EE] to-white shadow-xs transition-all duration-300 hover:shadow-md group">
              <div className="relative h-28 w-full overflow-hidden bg-emerald-950/5">
                <img
                  src="/images/healthcare-card.webp"
                  alt="Healthcare"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-white via-white/70 to-transparent" />
                <div className="absolute top-2.5 left-3">
                  <div className="w-7 h-7 rounded-lg bg-[#1D3B23] text-white flex items-center justify-center shadow-xs">
                    <Heart className="w-3.5 h-3.5 text-emerald-200 fill-emerald-200/40" />
                  </div>
                </div>
                <div className="absolute bottom-2.5 left-3 right-3 text-left">
                  <h4 className="font-display font-black text-xs text-[#111D12] leading-tight">
                    Better Care. Healthier Tomorrow.
                  </h4>
                  <p className="text-[10px] text-[#2D4530] font-semibold italic mt-0.5">
                    Together for a healthier community.
                  </p>
                </div>
              </div>
            </div>

            {/* Role Governance Capsule */}
            <div className="p-2.5 rounded-2xl bg-white border border-[#DCE4D6] shadow-2xs flex items-center justify-between cursor-pointer hover:border-[#1D3B23]/40 transition">
              <div className="flex items-center gap-2 text-xs">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
                </span>
                <ShieldCheck className="w-3.5 h-3.5 text-[#1D3B23] flex-shrink-0" />
                <div className="text-left">
                  <span className="font-black text-[#111D12] text-[10px] uppercase tracking-wider block">Role Governance</span>
                  <span className="text-[9.5px] text-[#2D4530] font-medium block">Pharmacy: formulary dispensing &amp; ledger</span>
                </div>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-[#2D4530]/50" />
            </div>

            {/* Weather & Location Footer */}
            <div className="px-3 py-1.5 rounded-xl bg-[#F8FAF6] border border-[#DCE4D6] flex items-center justify-between text-[11px] text-[#2D4530]">
              <span className="flex items-center gap-1.5 font-bold text-[#111D12]">
                <Sun className="w-3.5 h-3.5 text-amber-500" /> 30°C <span className="font-normal text-[#2D4530]">Sunny</span>
              </span>
              <span className="flex items-center gap-1 font-semibold text-[#2D4530]">
                <MapPin className="w-3 h-3 text-emerald-700" /> Hyderabad
              </span>
            </div>
          </div>
        ) : (
          <div className="p-2 mb-2 flex flex-col items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-white border border-[#DCE4D6] flex items-center justify-center text-[#1D3B23] shadow-xs cursor-pointer hover:bg-emerald-50 transition" title="HospitalOS Clinical Governance">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
        )}
      </aside>

      {/* Barcode Scanner Modal (Labs role only) */}
      {isLabRole && (
        <BarcodeScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} />
      )}
    </>
  );
};
