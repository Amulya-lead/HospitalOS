import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldCheck,
  Building2,
  Users,
  Search,
  Plus,
  KeyRound,
  CheckCircle2,
  Trash2,
  Copy,
  Lock,
  Eye,
  EyeOff,
  Stethoscope,
  BedDouble,
  Pill,
  FlaskConical,
  CreditCard,
  UserCheck,
  Building,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  Sliders,
  Activity,
  Crown,
  Shield,
  ShieldPlus,
  Sparkles,
  X,
  Edit3,
  MapPin,
  Phone,
  Bell,
  MessageSquare,
  Printer,
  Stamp,
  Upload
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { UserRole, CustomRoleDefinition, NavigationModule } from '../../types';
import { ALL_AVAILABLE_MODULES } from '../../lib/dynamicGovernance';
import { getSuspiciousActivities, SuspiciousActivityEntry } from '../../lib/securityAudit';
import { ChatMessageItem, formatDuration, loadChatMessages } from '../../lib/chatStore';
import { printTabularReport } from '../../lib/printTabular';
import { loadWhatsAppApiConfig, saveWhatsAppApiConfig, WhatsAppApiConfig } from '../../lib/pdfGenerator';
import {
  HospitalStampConfig,
  STAMP_PRESETS,
  loadHospitalStampConfig,
  saveHospitalStampConfig,
  renderHospitalStampMarkup
} from '../../lib/hospitalStamp';
import {
  getLocalCredentials,
  addLocalCredential,
  updateLocalCredential,
  deleteLocalCredential,
  resetLocalUserPassword,
  LocalCredential,
  StaffAccountStatus,
  getLocalHospitals,
  addLocalHospital,
  syncSharedDb,
  pushSharedDb
} from '../../lib/localAuth';

export const HospitalAdminDashboard: React.FC = () => {
  const { currentTenant, currentRole, tenants, setCurrentTenantId, setActiveModule, staff, addStaffMember, customRoles, addCustomRole, deleteCustomRole } = useHospitalOS();

  const [search, setSearch] = useState('');
  const [selectedSector, setSelectedSector] = useState<string>('ALL');
  const [toast, setToast] = useState<string | null>(null);

  // Sector Credential Creation Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<UserRole>('owner');
  const [newStaffDept, setNewStaffDept] = useState('Hospital Board of Trustees');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffPhone, setNewStaffPhone] = useState('');
  const [newStaffAddress, setNewStaffAddress] = useState('');
  const [newStaffEmergency, setNewStaffEmergency] = useState('');
  const [newStaffQualification, setNewStaffQualification] = useState('');

  // Edit Staff & Credential Modal
  const [editingCred, setEditingCred] = useState<LocalCredential | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('doctor');
  const [editDept, setEditDept] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editEmergency, setEditEmergency] = useState('');
  const [editQualification, setEditQualification] = useState('');
  const [editStatus, setEditStatus] = useState<StaffAccountStatus>('Active');
  const [editNewPassword, setEditNewPassword] = useState('');

  // Add Custom Role Type Modal
  const [isAddRoleModalOpen, setIsAddRoleModalOpen] = useState(false);
  const [newRoleLabel, setNewRoleLabel] = useState('');
  const [newRoleCode, setNewRoleCode] = useState('');
  const [newRoleDept, setNewRoleDept] = useState('');
  const [newRoleSalary, setNewRoleSalary] = useState('65000');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [newRoleModules, setNewRoleModules] = useState<NavigationModule[]>([
    'patients',
    'doctors',
    'billing'
  ]);

  // Password Reset Modal
  const [resetModalEmail, setResetModalEmail] = useState<string | null>(null);
  const [newResetPassword, setNewResetPassword] = useState('');

  // Delete Credential Confirmation Modal
  const [deleteTargetCred, setDeleteTargetCred] = useState<LocalCredential | null>(null);

  // Version counter to force re-render on credential updates
  const [refreshKey, setRefreshKey] = useState(0);
  const [suspiciousEvents, setSuspiciousEvents] = useState<SuspiciousActivityEntry[]>(() =>
    getSuspiciousActivities(currentTenant?.id || '')
  );
  const [receivedUpdates, setReceivedUpdates] = useState<Array<{
    id: string;
    version: string;
    title: string;
    message: string;
    sentAt?: string;
    receivedAt?: string;
    status?: string;
  }>>(() => {
    try {
      const raw = localStorage.getItem('hospitalos_received_update_history');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [monitoredChats, setMonitoredChats] = useState<ChatMessageItem[]>(() =>
    loadChatMessages(currentTenant?.id || '')
  );
  const [chatMonitorSearch, setChatMonitorSearch] = useState('');
  const [waConfig, setWaConfig] = useState<WhatsAppApiConfig>(() =>
    loadWhatsAppApiConfig(currentTenant?.id || '')
  );

  // Admin-Only Official Stamp Chooser Modal
  const [isStampModalOpen, setIsStampModalOpen] = useState(false);
  const [stampConfig, setStampConfig] = useState<HospitalStampConfig>(() =>
    loadHospitalStampConfig(currentTenant?.id || '')
  );

  useEffect(() => {
    setStampConfig(loadHospitalStampConfig(currentTenant?.id || ''));
  }, [currentTenant?.id]);

  useEffect(() => {
    syncSharedDb().then(() => setRefreshKey(k => k + 1));
  }, []);

  useEffect(() => {
    const tid = currentTenant?.id || '';
    const reload = () => setSuspiciousEvents(getSuspiciousActivities(tid));
    const reloadChats = () => setMonitoredChats(loadChatMessages(tid));
    const reloadUpdates = () => {
      try {
        const raw = localStorage.getItem('hospitalos_received_update_history');
        setReceivedUpdates(raw ? JSON.parse(raw) : []);
      } catch {
        setReceivedUpdates([]);
      }
    };
    reload();
    reloadChats();
    reloadUpdates();
    window.addEventListener('hospitalos:suspicious-activity', reload);
    window.addEventListener('hospitalos:update-notification', reloadUpdates);
    window.addEventListener('hospitalos:chat-updated', reloadChats);
    window.addEventListener('storage', reload);
    window.addEventListener('storage', reloadChats);
    window.addEventListener('storage', reloadUpdates);
    return () => {
      window.removeEventListener('hospitalos:suspicious-activity', reload);
      window.removeEventListener('hospitalos:update-notification', reloadUpdates);
      window.removeEventListener('hospitalos:chat-updated', reloadChats);
      window.removeEventListener('storage', reload);
      window.removeEventListener('storage', reloadChats);
      window.removeEventListener('storage', reloadUpdates);
    };
  }, [currentTenant?.id]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // Fetch credentials strictly isolated for the current hospital
  const hospitalCredentials = useMemo(() => {
    if (!currentTenant?.id) return [];
    const all = getLocalCredentials();
    return all.filter(c => c.tenantId === currentTenant.id);
  }, [currentTenant?.id, refreshKey]);

  // Filtered by search and sector
  const filteredCredentials = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hospitalCredentials.filter(c => {
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q);
      const matchesSector = selectedSector === 'ALL' || c.role === selectedSector;
      return matchesSearch && matchesSector;
    });
  }, [hospitalCredentials, search, selectedSector]);

  const handleGeneratePassword = () => {
    const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let res = '';
    for (let i = 0; i < 8; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewStaffPassword(`${newStaffRole}_${res}`);
  };

  const handleCreateCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim() || !newStaffEmail.trim() || !newStaffPassword.trim()) {
      showToast('Please fill in all required fields.');
      return;
    }

    const cred: LocalCredential = {
      name: newStaffName.trim(),
      role: newStaffRole,
      department: newStaffDept.trim() || `${newStaffRole.toUpperCase()} Department`,
      email: newStaffEmail.trim().toLowerCase(),
      passwordHash: newStaffPassword.trim(),
      phone: newStaffPhone.trim(),
      address: newStaffAddress.trim(),
      emergencyContact: newStaffEmergency.trim(),
      qualification: newStaffQualification.trim(),
      status: 'Active',
      tenantId: currentTenant?.id || 'hosp-city-care'
    };

    addLocalCredential(cred);

    // Also register in HospitalOSContext staff so they appear in Payroll & Leaves desk
    addStaffMember({
      name: cred.name,
      role: cred.role,
      department: cred.department,
      email: cred.email,
      phone: cred.phone || '',
      baseSalary: 45000,
      leavesTaken: 0,
      leaveAllowance: 18,
      bonuses: 0,
      deductions: 0,
      salaryStatus: 'Pending'
    });

    await pushSharedDb();
    setRefreshKey(k => k + 1);
    setIsCreateModalOpen(false);
    showToast(`Encrypted credentials created for ${cred.name}!`);

    // Reset form
    setNewStaffName('');
    setNewStaffDept('');
    setNewStaffEmail('');
    setNewStaffPassword('');
    setNewStaffPhone('');
    setNewStaffAddress('');
    setNewStaffEmergency('');
    setNewStaffQualification('');
  };

  const openEditCredModal = (c: LocalCredential) => {
    setEditingCred(c);
    setEditName(c.name || '');
    setEditRole(c.role);
    setEditDept(c.department || '');
    setEditEmail(c.email || '');
    setEditPhone(c.phone || '');
    setEditAddress(c.address || '');
    setEditEmergency(c.emergencyContact || '');
    setEditQualification(c.qualification || '');
    setEditStatus(c.status || 'Active');
    setEditNewPassword('');
  };

  const handleEditCredSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCred || !editName.trim() || !editEmail.trim()) return;
    const updates: Partial<LocalCredential> = {
      name: editName.trim(),
      role: editRole,
      department: editDept.trim() || 'General',
      email: editEmail.trim().toLowerCase(),
      phone: editPhone.trim(),
      address: editAddress.trim(),
      emergencyContact: editEmergency.trim(),
      qualification: editQualification.trim(),
      status: editStatus
    };
    if (editNewPassword.trim()) {
      updates.passwordHash = editNewPassword.trim();
    }
    updateLocalCredential(editingCred.email, updates);
    await pushSharedDb();
    setRefreshKey(k => k + 1);
    setEditingCred(null);
    showToast(`Updated profile & status for ${updates.name}.`);
  };

  const handleStatusChange = async (c: LocalCredential, nextStatus: StaffAccountStatus) => {
    updateLocalCredential(c.email, { status: nextStatus });
    await pushSharedDb();
    setRefreshKey(k => k + 1);
    showToast(`${c.name} status updated to ${nextStatus}.`);
  };

  const confirmDeleteCredential = async () => {
    if (!deleteTargetCred) return;
    const targetEmail = deleteTargetCred.email;
    const targetName = deleteTargetCred.name;
    deleteLocalCredential(targetEmail);
    await pushSharedDb();
    setRefreshKey(k => k + 1);
    setDeleteTargetCred(null);
    showToast(`Permanently revoked credentials for ${targetName} (${targetEmail}).`);
  };

  const handleCopyCredentials = (c: LocalCredential) => {
    const text = `Hospital: ${currentTenant?.name || 'HospitalOS'}\nStaff: ${c.name}\nSector: ${c.role.toUpperCase()}\nLogin Email: ${c.email}\nStatus: ${c.status || 'Active'}\n(Password is encrypted — use Reset if employee needs a new password)`;
    navigator.clipboard.writeText(text);
    showToast(`Copied login info for ${c.name} (passwords remain encrypted).`);
  };

  const handleCreateCustomRoleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleLabel.trim() || !newRoleCode.trim()) {
      showToast('Please provide a role title and code.');
      return;
    }
    const roleId = newRoleLabel.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
    const roleDef: CustomRoleDefinition = {
      id: roleId,
      label: newRoleLabel.trim(),
      code: newRoleCode.trim().toUpperCase().substring(0, 4),
      department: newRoleDept.trim() || `${newRoleLabel.trim()} Department`,
      baseSalary: parseFloat(newRoleSalary) || 60000,
      description: newRoleDesc.trim() || `Custom hospital role: ${newRoleLabel.trim()}`,
      allowedModules: newRoleModules.length > 0 ? newRoleModules : ['patients', 'doctors'],
      createdAt: new Date().toISOString()
    };
    addCustomRole(roleDef);
    setIsAddRoleModalOpen(false);
    setNewRoleLabel('');
    setNewRoleCode('');
    setNewRoleDept('');
    setNewRoleDesc('');
    showToast(`Custom Role "${roleDef.label}" (${roleDef.code}) created successfully!`);
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'owner':
        return { label: 'Hospital Owner', code: 'OW', icon: Crown, color: 'bg-[#0E2614] text-white' };
      case 'admin':
        return { label: 'Director', code: 'DR', icon: ShieldCheck, color: 'bg-[#1D3B23] text-white' };
      case 'doctor':
        return { label: 'Doctor OPD', code: 'DR', icon: Stethoscope, color: 'bg-[#1D3B23] text-white' };
      case 'nurse':
        return { label: 'Ward Nurse', code: 'NR', icon: BedDouble, color: 'bg-[#2D5436] text-white' };
      case 'receptionist':
        return { label: 'Front Desk', code: 'FD', icon: Users, color: 'bg-[#3A6B45] text-white' };
      case 'pharmacist':
        return { label: 'Pharmacy', code: 'PH', icon: Pill, color: 'bg-[#1D3B23] text-white' };
      case 'lab_tech':
        return { label: 'Lab LIMS', code: 'LB', icon: FlaskConical, color: 'bg-[#2D5436] text-white' };
      case 'accountant':
        return { label: 'Accounts & Billing', code: 'AC', icon: CreditCard, color: 'bg-[#111D12] text-white' };
      default: {
        const custom = customRoles?.find(cr => cr.id === role);
        if (custom) {
          return { label: custom.label, code: custom.code, icon: Shield, color: 'bg-[#1E3E26] text-white' };
        }
        return { label: String(role).toUpperCase(), code: String(role).substring(0, 2).toUpperCase(), icon: UserCheck, color: 'bg-[#1D3B23] text-white' };
      }
    }
  };

  return (
    <div className="space-y-6 glide-enter text-[#111D12]">
      {/* Toast Alert */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-[#0E1D11]/95 backdrop-blur-xl text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-emerald-500/30 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span className="text-xs font-bold">{toast}</span>
          <button onClick={() => setToast(null)} className="text-white/70 hover:text-white ml-2 text-xs font-black cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Hospital Identity & Admin Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-white via-[#FCFDFB]/95 to-[#F3F7EE]/90 border border-[#1D3B23]/15 shadow-[0_12px_40px_-12px_rgba(20,50,30,0.08)] p-7 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 glidable">
        {/* Background Hospital Hero Graphic with Soft Architectural Fade */}
        <div className="absolute right-0 top-0 bottom-0 w-full md:w-3/5 pointer-events-none select-none overflow-hidden">
          <img
            src="/images/hospital-hero.webp"
            alt="Hospital Architecture"
            className="w-full h-full object-cover object-right opacity-30 mix-blend-multiply"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/85 to-transparent" />
        </div>

        {/* Ambient Decorative Assets */}
        <img src="/images/medical-cross.webp" alt="" className="absolute -top-8 right-1/4 w-36 h-36 opacity-15 pointer-events-none select-none blur-[0.5px]" style={{ mixBlendMode: 'multiply' }} />
        <img src="/images/ecg-wave.svg" alt="" className="absolute left-1/4 bottom-0 w-72 opacity-20 pointer-events-none select-none" />

        {/* Ambient Decorative Lighting Aura */}
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-gradient-to-bl from-emerald-500/10 via-[#1D3B23]/5 to-transparent blur-2xl pointer-events-none" />
        <div className="absolute -bottom-16 left-1/3 w-48 h-48 rounded-full bg-gradient-to-t from-teal-500/08 to-transparent blur-xl pointer-events-none" />

        <div className="space-y-2.5 relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[#1D3B23] text-[11px] font-black uppercase tracking-wider shadow-xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
            </span>
            <ShieldCheck className="w-3.5 h-3.5 text-[#1D3B23]" />
            <span>Director Governance Desk</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[#0E1D11] tracking-tight">
            {currentTenant?.name || 'Director Office'}
          </h1>
          <p className="text-xs sm:text-sm text-[#2D4530] font-medium max-w-2xl leading-relaxed">
            Provision and govern sector credentials for doctors, ward nurses, receptionists, pharmacists, lab technologists, and cashiers across your facility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 relative z-10">
          <button
            onClick={() => {
              setIsCreateModalOpen(true);
              handleGeneratePassword();
            }}
            className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#1D3B23] via-[#285731] to-[#1D3B23] hover:from-[#132817] hover:to-[#1D3B23] text-white text-xs font-extrabold tracking-wide flex items-center gap-2.5 shadow-xl shadow-[#1D3B23]/25 hover:shadow-2xl hover:shadow-[#1D3B23]/35 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all duration-300 border border-white/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Issue Sector Credential</span>
          </button>

          <button
            onClick={() => setIsAddRoleModalOpen(true)}
            className="px-5 py-3.5 rounded-2xl bg-white border border-[#1D3B23]/20 hover:bg-[#1D3B23]/5 text-[#111D12] text-xs font-black tracking-wide flex items-center gap-2 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-300 cursor-pointer"
          >
            <ShieldPlus className="w-4 h-4 text-[#1D3B23]" />
            <span>+ Create Custom Role</span>
          </button>

          {currentRole === 'admin' && (
            <button
              type="button"
              onClick={() => {
                setStampConfig(loadHospitalStampConfig(currentTenant?.id || ''));
                setIsStampModalOpen(true);
              }}
              className="px-5 py-3.5 rounded-2xl bg-white border border-[#1D3B23]/20 hover:bg-[#1D3B23]/5 text-[#111D12] text-xs font-black tracking-wide flex items-center gap-2 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-300 cursor-pointer"
              title="Choose official stamp for all printed prescriptions, lab reports & invoices"
            >
              <Stamp className="w-4 h-4 text-[#1D3B23]" />
              <span>Official Stamp</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="group relative p-5 rounded-2xl bg-white/90 backdrop-blur-md border border-[#1D3B23]/10 shadow-[0_4px_20px_-4px_rgba(20,50,30,0.05)] hover:shadow-xl hover:shadow-[#1D3B23]/10 hover:-translate-y-1 transition-all duration-300 overflow-hidden space-y-2">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#1D3B23]/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">Staff Accounts</span>
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#1D3B23] to-[#254F2E] text-white flex items-center justify-center shadow-sm shadow-[#1D3B23]/20">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-2xl sm:text-3xl font-black text-[#0E1D11] tracking-tight">{hospitalCredentials.length}</p>
          <div className="flex items-center gap-1.5 text-[10px] text-emerald-800 font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span>Authorized personnel</span>
          </div>
        </div>

        <div className="group relative p-5 rounded-2xl bg-white/90 backdrop-blur-md border border-[#1D3B23]/10 shadow-[0_4px_20px_-4px_rgba(20,50,30,0.05)] hover:shadow-xl hover:shadow-[#1D3B23]/10 hover:-translate-y-1 transition-all duration-300 overflow-hidden space-y-2">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#2D5436]/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">Facility License</span>
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#2D5436] to-[#1D3B23] text-white flex items-center justify-center shadow-sm shadow-[#2D5436]/20">
              <Building className="w-4 h-4" />
            </div>
          </div>
          <p className="font-mono text-sm sm:text-base font-black text-[#0E1D11] truncate">{currentTenant?.licenseNumber || 'REG-CARE-8842'}</p>
          <div className="flex items-center gap-1.5 text-[10px] text-emerald-800 font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span>Registered &amp; Active</span>
          </div>
        </div>

        <div className="group relative p-5 rounded-2xl bg-white/90 backdrop-blur-md border border-[#1D3B23]/10 shadow-[0_4px_20px_-4px_rgba(20,50,30,0.05)] hover:shadow-xl hover:shadow-[#1D3B23]/10 hover:-translate-y-1 transition-all duration-300 overflow-hidden space-y-2">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-emerald-600/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">Hospital Status</span>
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-sm shadow-emerald-600/20">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-sm sm:text-base font-black text-[#0E1D11]">Active &amp; Operational</p>
          <div className="flex items-center gap-1.5 text-[10px] text-emerald-800 font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>All Desks Online</span>
          </div>
        </div>

        <div className="group relative p-5 rounded-2xl bg-white/90 backdrop-blur-md border border-[#1D3B23]/10 shadow-[0_4px_20px_-4px_rgba(20,50,30,0.05)] hover:shadow-xl hover:shadow-[#1D3B23]/10 hover:-translate-y-1 transition-all duration-300 overflow-hidden space-y-2">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#111D12]/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">Accreditation</span>
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#111D12] to-[#1D3B23] text-white flex items-center justify-center shadow-sm shadow-[#111D12]/20">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-sm sm:text-base font-black text-[#0E1D11]">NABH Standards</p>
          <div className="flex items-center gap-1.5 text-[10px] text-[#2D4530] font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span>Certified Healthcare Quality</span>
          </div>
        </div>
      </div>

      {/* Sector Credentials Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-4 p-3.5 sm:p-4 rounded-2xl bg-white/90 backdrop-blur-xl border border-[#1D3B23]/15 shadow-sm">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#1D3B23]" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 text-xs text-[#111D12] font-semibold transition-all duration-200 outline-none"
          />
        </div>

        {/* Sector Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 self-start lg:self-auto">
          {[
            { id: 'ALL', label: 'All Sectors' },
            { id: 'owner', label: 'Owner' },
            { id: 'admin', label: 'Admin' },
            { id: 'doctor', label: 'Doctors' },
            { id: 'nurse', label: 'Nurses' },
            { id: 'receptionist', label: 'Front Desk' },
            { id: 'pharmacist', label: 'Pharmacy' },
            { id: 'lab_tech', label: 'LIMS Lab' },
            { id: 'accountant', label: 'Billing' },
            ...(customRoles || []).map(cr => ({ id: cr.id, label: cr.label }))
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setSelectedSector(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                selectedSector === tab.id
                  ? 'bg-gradient-to-r from-[#1D3B23] to-[#254F2E] text-white shadow-md shadow-[#1D3B23]/25 scale-[1.02]'
                  : 'bg-[#1D3B23]/5 hover:bg-[#1D3B23]/10 text-[#2D4530] hover:text-[#0E1D11]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Clinical & Operational Roles Section (If defined) */}
      {customRoles && customRoles.length > 0 && (
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-emerald-950/[0.03] via-white to-emerald-950/[0.02] border border-emerald-900/15 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldPlus className="w-4 h-4 text-emerald-800" />
              <h3 className="font-display font-black text-xs text-[#0E1D11] uppercase tracking-wider">
                Configured Custom Roles ({customRoles.length})
              </h3>
            </div>
            <span className="text-[10px] text-[#2D4530] font-semibold">Managed by Hospital Administration</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {customRoles.map(cr => (
              <div
                key={cr.id}
                className="p-3.5 rounded-2xl bg-white border border-[#1D3B23]/15 shadow-xs flex items-start justify-between gap-3 group hover:border-[#1D3B23]/30 transition-all"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#1D3B23] text-white font-mono text-[10px] font-black tracking-wide">
                      {cr.code}
                    </span>
                    <span className="font-bold text-xs text-[#0E1D11] truncate">{cr.label}</span>
                  </div>
                  <p className="text-[10.5px] text-[#2D4530] font-medium truncate">{cr.department || 'Clinical Sector'}</p>
                  <p className="text-[10px] text-emerald-800 font-bold">
                    ₹{cr.baseSalary?.toLocaleString()}/mo • {cr.allowedModules.length} Modules Authorized
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`Remove custom role "${cr.label}"?`)) {
                      deleteCustomRole(cr.id);
                      showToast(`Removed custom role "${cr.label}".`);
                    }
                  }}
                  className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                  title={`Delete ${cr.label} role`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sector Credentials Table */}
      <div className="bg-white/95 backdrop-blur-xl rounded-3xl border border-[#1D3B23]/15 shadow-[0_12px_40px_-12px_rgba(20,50,30,0.06)] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#1D3B23]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-white via-[#FCFDFB] to-[#F8FAF5]">
          <div>
            <h2 className="font-display font-black text-lg text-[#0E1D11] tracking-tight">
              Hospital Sector Credentials Registry
            </h2>
            <p className="text-xs text-[#2D4530] font-medium mt-0.5">
              Share login credentials with each department staff member to allow immediate access to their designated sector.
            </p>
          </div>
          <span className="text-xs font-black text-emerald-900 bg-emerald-50 px-3.5 py-1 rounded-full border border-emerald-200/80 shadow-xs self-start sm:self-auto">
            {filteredCredentials.length} Credentials
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAF5] text-[#2D4530] uppercase font-bold tracking-wider text-[10.5px] border-b border-[#1D3B23]/10">
              <tr>
                <th className="py-3.5 px-5">Staff Member &amp; Sector</th>
                <th className="py-3.5 px-5">Department / Room</th>
                <th className="py-3.5 px-5">Login Email</th>
                <th className="py-3.5 px-5">Password</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D3B23]/08">
              {filteredCredentials.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#2D4530]">
                    <div className="max-w-sm mx-auto space-y-2">
                      <p className="font-bold text-sm text-[#111D12]">No credentials found for this sector.</p>
                      <p className="text-xs text-[#2D4530]">
                        Click &quot;Issue Sector Credential&quot; above to create login access for doctors, nurses, receptionists, or staff.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredCredentials.map(c => {
                  const meta = getRoleBadge(c.role);
                  const empStatus: StaffAccountStatus = c.status || 'Active';
                  const statusTone =
                    empStatus === 'Active'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : empStatus === 'On Leave'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200';

                  return (
                    <tr key={c.email} className="hover:bg-gradient-to-r hover:from-[#F8FAF5] hover:via-white hover:to-[#F8FAF5] transition-all duration-200">
                      <td className="py-4 px-5">
                        <div className="flex items-start gap-3.5">
                          <span className={`w-9 h-9 rounded-2xl ${meta.color} font-display font-extrabold text-[11px] flex items-center justify-center flex-shrink-0 shadow-sm ring-1 ring-white/20`}>
                            {meta.code}
                          </span>
                          <div className="space-y-0.5 min-w-0">
                            <p className="font-extrabold text-[#0E1D11] text-xs tracking-tight">{c.name}</p>
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[9.5px] font-bold uppercase bg-[#1D3B23]/5 border border-[#1D3B23]/10 text-[#1D3B23]">
                              {meta.label}
                            </span>
                            {(c.phone || c.address || c.qualification) && (
                              <div className="pt-1 space-y-0.5 text-[10.5px] text-[#2D4530]">
                                {c.phone && (
                                  <p className="flex items-center gap-1"><Phone className="w-3 h-3 text-[#1D3B23]" /><span>{c.phone}</span></p>
                                )}
                                {c.address && (
                                  <p className="flex items-center gap-1 truncate max-w-[220px]" title={c.address}>
                                    <MapPin className="w-3 h-3 text-[#1D3B23] shrink-0" />
                                    <span className="truncate">{c.address}</span>
                                  </p>
                                )}
                                {c.qualification && (
                                  <p className="text-[10px] font-semibold text-emerald-800">{c.qualification}</p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-5 font-semibold text-[#2D4530]">
                        <div>{c.department || 'General'}</div>
                        {c.emergencyContact && (
                          <div className="text-[10px] text-gray-500 mt-0.5">ICE: {c.emergencyContact}</div>
                        )}
                      </td>

                      <td className="py-4 px-5 font-mono font-bold text-[#0E1D11]">
                        {c.email}
                      </td>

                      <td className="py-4 px-5">
                        <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[11px] text-[#1D3B23] bg-[#F8FAF5] px-2.5 py-1 rounded-xl border border-[#1D3B23]/15">
                          <Lock className="w-3 h-3 text-emerald-700" />
                          <span>Encrypted</span>
                        </span>
                      </td>

                      <td className="py-4 px-5">
                        <select
                          value={empStatus}
                          onChange={(e) => handleStatusChange(c, e.target.value as StaffAccountStatus)}
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border shadow-xs outline-none cursor-pointer ${statusTone}`}
                          title="Update employee status"
                        >
                          <option value="Active">Active</option>
                          <option value="On Leave">On Leave</option>
                          <option value="Suspended">Suspended</option>
                          <option value="No More">No More</option>
                        </select>
                      </td>

                      <td className="py-4 px-5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditCredModal(c)}
                            className="px-2.5 py-1.5 rounded-xl bg-white border border-[#1D3B23]/15 hover:bg-[#1D3B23]/5 text-[#111D12] text-[11px] font-bold flex items-center gap-1 transition-all shadow-xs cursor-pointer"
                            title="Edit staff details & status"
                          >
                            <Edit3 className="w-3 h-3 text-[#1D3B23]" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCopyCredentials(c)}
                            className="px-2.5 py-1.5 rounded-xl bg-white border border-[#1D3B23]/15 hover:bg-[#1D3B23]/5 text-[#111D12] text-[11px] font-bold flex items-center gap-1 transition-all shadow-xs cursor-pointer"
                            title="Copy login email"
                          >
                            <Copy className="w-3 h-3 text-[#1D3B23]" />
                            <span>Copy</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setResetModalEmail(c.email);
                              setNewResetPassword('');
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-white border border-[#1D3B23]/15 hover:bg-[#1D3B23]/5 text-[#111D12] text-[11px] font-bold transition-all shadow-xs cursor-pointer"
                            title="Reset password"
                          >
                            Reset
                          </button>

                          {c.email.toLowerCase() !== 'admin@hospital.com' && (
                            <button
                              type="button"
                              onClick={() => setDeleteTargetCred(c)}
                              className="px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-[11px] font-bold flex items-center gap-1 transition-all shadow-xs cursor-pointer"
                              title={`Revoke & delete access for ${c.name}`}
                            >
                              <Trash2 className="w-3 h-3 text-rose-600" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Received SuperAdmin Update Notifications History */}
      <div className="bg-white/95 backdrop-blur-xl rounded-3xl border border-[#CBD6BA] shadow-[0_12px_40px_-12px_rgba(29,59,35,0.08)] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#CBD6BA]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#F4F7EE] via-white to-white">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-[#1D3B23]" />
            <div>
              <h2 className="font-display font-black text-base text-[#0E1D11] tracking-tight">
                Received Update Notifications History
              </h2>
              <p className="text-xs text-[#2D4530] font-medium mt-0.5">
                Log of release announcements and update notices received from SuperAdmin.
              </p>
            </div>
          </div>
          <span className="text-xs font-black text-[#1D3B23] bg-[#E5E8CE] px-3.5 py-1 rounded-full border border-[#CBD6BA] self-start sm:self-auto">
            {receivedUpdates.length} Notices
          </span>
        </div>

        {receivedUpdates.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#2D4530]">
            No update notifications received from SuperAdmin yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAFBF6] text-[#2D4530] uppercase font-bold tracking-wider text-[10.5px] border-b border-[#CBD6BA]/60">
                <tr>
                  <th className="py-3 px-5">Received At</th>
                  <th className="py-3 px-5">Version</th>
                  <th className="py-3 px-5">Title</th>
                  <th className="py-3 px-5">Message</th>
                  <th className="py-3 px-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD6BA]/40">
                {receivedUpdates.slice(0, 25).map((u, idx) => (
                  <tr key={`${u.id}_${idx}`} className="hover:bg-[#F8FAF5] transition">
                    <td className="py-3 px-5 font-mono text-[11px] text-[#111D12] whitespace-nowrap">
                      {new Date(u.receivedAt || u.sentAt || Date.now()).toLocaleString()}
                    </td>
                    <td className="py-3 px-5 font-mono font-bold text-[#1D3B23]">v{u.version}</td>
                    <td className="py-3 px-5 font-bold text-[#111D12]">{u.title}</td>
                    <td className="py-3 px-5 text-[#2D4530] max-w-md">{u.message}</td>
                    <td className="py-3 px-5 text-right">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                        u.status === 'Applied'
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          : 'bg-amber-100 text-amber-900 border-amber-300'
                      }`}>
                        {u.status || 'Received'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Suspicious Activities & Security Alerts Registry */}
      <div className="bg-white/95 backdrop-blur-xl rounded-3xl border border-rose-200/80 shadow-[0_12px_40px_-12px_rgba(120,20,30,0.08)] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-rose-50/70 via-white to-white">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-rose-700" />
            <div>
              <h2 className="font-display font-black text-base text-[#0E1D11] tracking-tight">
                Suspicious Activities &amp; Security Alerts
              </h2>
              <p className="text-xs text-[#2D4530] font-medium mt-0.5">
                Failed logins, blocked access attempts, and sensitive security events for {currentTenant?.name || 'this hospital'}.
              </p>
            </div>
          </div>
          <span className="text-xs font-black text-rose-900 bg-rose-100 px-3.5 py-1 rounded-full border border-rose-200 self-start sm:self-auto">
            {suspiciousEvents.length} Events
          </span>
        </div>

        {suspiciousEvents.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#2D4530]">
            No suspicious activities recorded for {currentTenant?.name || 'this hospital'}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAFBF6] text-[#2D4530] uppercase font-bold tracking-wider text-[10.5px] border-b border-rose-100">
                <tr>
                  <th className="py-3 px-5">Timestamp</th>
                  <th className="py-3 px-5">Actor</th>
                  <th className="py-3 px-5">Severity</th>
                  <th className="py-3 px-5">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100/70">
                {suspiciousEvents.slice(0, 25).map(ev => (
                  <tr key={ev.id} className="hover:bg-rose-50/40 transition">
                    <td className="py-3 px-5 font-mono text-[11px] text-[#111D12] whitespace-nowrap">
                      {new Date(ev.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-5 font-mono font-bold text-[#111D12]">{ev.actor}</td>
                    <td className="py-3 px-5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                          ev.severity === 'Critical'
                            ? 'bg-rose-100 text-rose-900 border-rose-300'
                            : ev.severity === 'High'
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-stone-100 text-stone-800 border-stone-300'
                        }`}
                      >
                        {ev.severity}
                      </span>
                    </td>
                    <td className="py-3 px-5 font-medium text-[#111D12]">{ev.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Team Chat Monitoring & Audit Log */}
      {(() => {
        const q = chatMonitorSearch.trim().toLowerCase();
        const filteredChats = [...monitoredChats]
          .reverse()
          .filter(m => {
            if (!q) return true;
            return (
              m.fromName.toLowerCase().includes(q) ||
              m.fromEmail.toLowerCase().includes(q) ||
              m.toEmail.toLowerCase().includes(q) ||
              (m.groupName || '').toLowerCase().includes(q) ||
              m.text.toLowerCase().includes(q)
            );
          });

        return (
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl border border-[#CBD6BA] shadow-[0_12px_40px_-12px_rgba(29,59,35,0.08)] overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-[#CBD6BA]/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-gradient-to-r from-[#F4F7EE] via-white to-white">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-5 h-5 text-[#1D3B23]" />
                <div>
                  <h2 className="font-display font-black text-base text-[#0E1D11] tracking-tight">
                    Team Chat Monitoring &amp; Audit Log
                  </h2>
                  <p className="text-xs text-[#2D4530] font-medium mt-0.5">
                    Live oversight of all staff &amp; group conversations within {currentTenant?.name || 'this hospital'}.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#2D4530]/60 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={chatMonitorSearch}
                    onChange={e => setChatMonitorSearch(e.target.value)}
                    placeholder="Filter sender, group, text..."
                    className="h-9 pl-8 pr-3 rounded-xl bg-white border border-[#CBD6BA] text-xs font-medium focus:outline-none focus:border-[#1D3B23]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    printTabularReport({
                      hospitalName: currentTenant?.name || 'HospitalOS',
                      title: 'Team Chat Monitoring Audit Log',
                      subtitle: `Total Messages: ${filteredChats.length}`,
                      columns: [
                        { label: 'Timestamp', width: '18%' },
                        { label: 'From', width: '18%' },
                        { label: 'To / Group', width: '18%' },
                        { label: 'Message / Attachment', width: '36%' },
                        { label: 'Type', width: '10%' }
                      ],
                      rows: filteredChats.map(m => [
                        new Date(m.sentAt).toLocaleString(),
                        `${m.fromName} (${m.fromRole})`,
                        m.groupName ? `Group: ${m.groupName}` : m.toEmail,
                        m.text || (m.voiceNote ? `Voice Note (${formatDuration(m.voiceNote.durationSec)})` : (m.attachments || []).map(a => a.name).join(', ')),
                        m.forwarded ? 'Forwarded' : m.voiceNote ? 'Voice' : m.attachments?.length ? 'File' : 'Text'
                      ])
                    })
                  }
                  className="h-9 px-3.5 rounded-xl bg-[#1D3B23] hover:bg-[#132817] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Log</span>
                </button>
                <span className="text-xs font-black text-[#1D3B23] bg-[#E5E8CE] px-3 py-1.5 rounded-full border border-[#CBD6BA]">
                  {filteredChats.length} Messages
                </span>
              </div>
            </div>

            {filteredChats.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#2D4530]">
                No team chat messages recorded yet for {currentTenant?.name || 'this hospital'}.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFBF6] text-[#2D4530] uppercase font-bold tracking-wider text-[10.5px] border-b border-[#CBD6BA]/60 sticky top-0">
                    <tr>
                      <th className="py-3 px-5">Timestamp</th>
                      <th className="py-3 px-5">From</th>
                      <th className="py-3 px-5">To / Group</th>
                      <th className="py-3 px-5">Message / Media</th>
                      <th className="py-3 px-5 text-right">Tags</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#CBD6BA]/40">
                    {filteredChats.slice(0, 100).map(m => (
                      <tr key={m.id} className="hover:bg-[#F8FAF5] transition">
                        <td className="py-3 px-5 font-mono text-[11px] text-[#111D12] whitespace-nowrap">
                          {new Date(m.sentAt).toLocaleString()}
                        </td>
                        <td className="py-3 px-5">
                          <span className="font-bold text-[#111D12] block">{m.fromName}</span>
                          <span className="text-[10px] uppercase font-bold text-[#2D4530]">
                            {m.fromRole === 'admin' ? 'Director' : m.fromRole}
                          </span>
                        </td>
                        <td className="py-3 px-5 font-medium text-[#111D12]">
                          {m.groupName ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-black">
                              Group: {m.groupName}
                            </span>
                          ) : (
                            <span className="font-mono text-[11px]">{m.toEmail}</span>
                          )}
                        </td>
                        <td className="py-3 px-5 text-[#111D12] max-w-md break-words">
                          {m.text && <span>{m.text}</span>}
                          {m.voiceNote && (
                            <span className="inline-block ml-1 px-2 py-0.5 rounded bg-[#E5E8CE] text-[#1D3B23] text-[10px] font-bold">
                              Voice ({formatDuration(m.voiceNote.durationSec)})
                            </span>
                          )}
                          {m.attachments && m.attachments.length > 0 && (
                            <span className="inline-block ml-1 px-2 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200 text-[10px] font-bold">
                              {m.attachments.map(a => a.name).join(', ')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap space-x-1">
                          {m.forwarded && (
                            <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[10px] font-bold">
                              Forwarded
                            </span>
                          )}
                          {m.pinned && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                              Pinned
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* WhatsApp PDF Gateway Settings (1-Click Direct PDF Delivery) */}
      <div className="bg-white/95 backdrop-blur-xl rounded-3xl border border-[#CBD6BA] shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#CBD6BA]/60 pb-3">
          <div>
            <h2 className="font-display font-black text-base text-[#0E1D11]">
              WhatsApp Direct PDF Gateway Settings
            </h2>
            <p className="text-xs text-[#2D4530] mt-0.5">
              Connect Meta WhatsApp Cloud API or UltraMsg so Rx, Lab, and Billing PDFs are sent directly to patients&apos; WhatsApp in 1 click.
            </p>
          </div>
          <span className={`px-3 py-1 rounded-full text-[11px] font-black border self-start sm:self-auto ${
            waConfig.provider !== 'none'
              ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
              : 'bg-stone-100 text-stone-700 border-stone-300'
          }`}>
            {waConfig.provider === 'meta_cloud'
              ? 'Meta Cloud API Active'
              : waConfig.provider === 'ultramsg'
              ? 'UltraMsg Active'
              : 'Not Configured'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-bold text-[#111D12] mb-1">Provider</label>
            <select
              value={waConfig.provider}
              onChange={e => setWaConfig({ ...waConfig, provider: e.target.value as WhatsAppApiConfig['provider'] })}
              className="w-full h-10 px-3 rounded-xl border border-[#CBD6BA] bg-[#FAFBF6] font-bold"
            >
              <option value="none">Not Configured (Supabase Storage Fallback)</option>
              <option value="meta_cloud">Meta WhatsApp Cloud API</option>
              <option value="ultramsg">UltraMsg WhatsApp Gateway</option>
            </select>
          </div>

          {waConfig.provider === 'meta_cloud' && (
            <>
              <div>
                <label className="block font-bold text-[#111D12] mb-1">Phone Number ID</label>
                <input
                  value={waConfig.phoneNumberId || ''}
                  onChange={e => setWaConfig({ ...waConfig, phoneNumberId: e.target.value })}
                  placeholder="e.g. 123456789012345"
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD6BA] bg-[#FAFBF6] font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-[#111D12] mb-1">Permanent Access Token</label>
                <input
                  type="password"
                  value={waConfig.accessToken || ''}
                  onChange={e => setWaConfig({ ...waConfig, accessToken: e.target.value })}
                  placeholder="EAA..."
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD6BA] bg-[#FAFBF6] font-mono"
                />
              </div>
            </>
          )}

          {waConfig.provider === 'ultramsg' && (
            <>
              <div>
                <label className="block font-bold text-[#111D12] mb-1">UltraMsg Instance ID</label>
                <input
                  value={waConfig.instanceId || ''}
                  onChange={e => setWaConfig({ ...waConfig, instanceId: e.target.value })}
                  placeholder="instance12345"
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD6BA] bg-[#FAFBF6] font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-[#111D12] mb-1">UltraMsg Token</label>
                <input
                  type="password"
                  value={waConfig.ultraToken || ''}
                  onChange={e => setWaConfig({ ...waConfig, ultraToken: e.target.value })}
                  placeholder="Token..."
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD6BA] bg-[#FAFBF6] font-mono"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              saveWhatsAppApiConfig(currentTenant?.id || '', waConfig);
              showToast('Saved WhatsApp PDF Gateway settings.');
            }}
            className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#132817] text-white text-xs font-black cursor-pointer"
          >
            Save WhatsApp Settings
          </button>
        </div>
      </div>

      {/* Modal: Issue Sector Credential */}
      {isCreateModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCreateModalOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-3xl border border-[#1D3B23]/15 shadow-2xl p-6 sm:p-8 space-y-4 my-auto overflow-y-auto"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-[#1D3B23]/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#1D3B23] to-[#254F2E] text-white flex items-center justify-center shadow-md shadow-[#1D3B23]/25">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-black text-[#0E1D11] text-base tracking-tight">Issue Sector Credential</h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">Create login access for a clinical or operational department</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-[#2D4530] hover:text-[#111D12] font-black p-1.5 rounded-xl hover:bg-[#1D3B23]/5 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCredentialSubmit} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Clinical Sector / Role</label>
                <select
                  value={newStaffRole}
                  onChange={e => {
                    const r = e.target.value as UserRole;
                    setNewStaffRole(r);
                    if (r === 'owner') setNewStaffDept('Hospital Board of Trustees');
                    else if (r === 'admin') setNewStaffDept('Director Office & Governance');
                    else if (r === 'doctor') setNewStaffDept('OPD Consultation Chamber 101');
                    else if (r === 'nurse') setNewStaffDept('ICU & Ward Floor 2');
                    else if (r === 'receptionist') setNewStaffDept('Central Registration Desk');
                    else if (r === 'pharmacist') setNewStaffDept('Central Dispensary');
                    else if (r === 'lab_tech') setNewStaffDept('Diagnostics & Pathology Lab');
                    else if (r === 'accountant') setNewStaffDept('Billing & Cashier Counter');
                    else {
                      const custom = customRoles?.find(cr => cr.id === r);
                      if (custom) setNewStaffDept(custom.department || `${custom.label} Department`);
                    }
                  }}
                  className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 rounded-xl px-3.5 text-xs text-[#111D12] font-semibold transition-all duration-200 outline-none"
                >
                  <option value="owner">Hospital Owner (Supreme Governance &amp; Board Trustee)</option>
                  <option value="admin">Director (Facility Governance)</option>
                  <option value="doctor">Doctor / Physician (OPD Consultations &amp; Rx)</option>
                  <option value="nurse">Staff Nurse (Wards &amp; Bedside Charts)</option>
                  <option value="receptionist">Reception / Front Desk (Patient Registration)</option>
                  <option value="pharmacist">Pharmacist (Drug Stock &amp; Formulary)</option>
                  <option value="lab_tech">Lab Technologist (LIMS Diagnostic Tests)</option>
                  <option value="accountant">Accountant / Cashier (Billing &amp; Invoices)</option>
                  {customRoles?.map(cr => (
                    <option key={cr.id} value={cr.id}>{cr.label} ({cr.code} Custom Role)</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Staff Full Name</label>
                <input
                  type="text"
                  required
                  value={newStaffName}
                  onChange={e => setNewStaffName(e.target.value)}
                  className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 rounded-xl px-3.5 text-xs text-[#111D12] font-semibold transition-all duration-200 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Department / Chamber</label>
                <input
                  type="text"
                  value={newStaffDept}
                  onChange={e => setNewStaffDept(e.target.value)}
                  className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 rounded-xl px-3.5 text-xs text-[#111D12] font-semibold transition-all duration-200 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Login Email</label>
                <input
                  type="email"
                  required
                  value={newStaffEmail}
                  onChange={e => setNewStaffEmail(e.target.value)}
                  className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 rounded-xl px-3.5 text-xs text-[#111D12] font-mono font-semibold transition-all duration-200 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Phone Number</label>
                  <input
                    type="text"
                    value={newStaffPhone}
                    onChange={e => setNewStaffPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] rounded-xl px-3.5 text-xs text-[#111D12] font-semibold outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Qualification / License</label>
                  <input
                    type="text"
                    value={newStaffQualification}
                    onChange={e => setNewStaffQualification(e.target.value)}
                    placeholder="e.g. MD / B.Sc Nursing / B.Pharm"
                    className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] rounded-xl px-3.5 text-xs text-[#111D12] font-semibold outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Residential Address (Where They Live)</label>
                <input
                  type="text"
                  value={newStaffAddress}
                  onChange={e => setNewStaffAddress(e.target.value)}
                  placeholder="House No, Street, Area, City, PIN"
                  className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] rounded-xl px-3.5 text-xs text-[#111D12] font-semibold outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Emergency Contact</label>
                <input
                  type="text"
                  value={newStaffEmergency}
                  onChange={e => setNewStaffEmergency(e.target.value)}
                  placeholder="Next-of-kin name & phone"
                  className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] rounded-xl px-3.5 text-xs text-[#111D12] font-semibold outline-none"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Password (Stored Encrypted)</label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="text-[10.5px] font-bold text-emerald-800 hover:text-emerald-950 hover:underline cursor-pointer"
                  >
                    Regenerate Password
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={newStaffPassword}
                  onChange={e => setNewStaffPassword(e.target.value)}
                  className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 rounded-xl px-3.5 text-xs text-[#111D12] font-mono font-black transition-all duration-200 outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#1D3B23] via-[#285731] to-[#1D3B23] hover:from-[#132817] hover:to-[#1D3B23] text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-[#1D3B23]/25 hover:shadow-2xl hover:shadow-[#1D3B23]/35 transition-all duration-200 active:scale-[0.98] cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Issue &amp; Activate Credential</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal: Edit Staff Details, Status & Credentials */}
      {editingCred && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingCred(null);
          }}
        >
          <div
            className="relative w-full max-w-lg bg-white rounded-3xl border border-[#1D3B23]/15 shadow-2xl p-6 sm:p-7 space-y-4 my-auto overflow-y-auto"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1D3B23]/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#1D3B23] text-white flex items-center justify-center">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-black text-[#0E1D11] text-base">Edit Staff Details &amp; Status</h3>
                  <p className="text-[11px] text-[#2D4530]">{editingCred.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingCred(null)}
                className="text-[#2D4530] hover:text-[#111D12] font-black p-1.5 rounded-xl hover:bg-[#1D3B23]/5 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditCredSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    className="w-full h-10 bg-[#F8FAF5] border border-[#1D3B23]/15 rounded-xl px-3 text-xs font-semibold outline-none focus:border-[#1D3B23]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase">Employment Status</label>
                  <select
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value as StaffAccountStatus)}
                    className="w-full h-10 bg-[#F8FAF5] border border-[#1D3B23]/15 rounded-xl px-3 text-xs font-bold outline-none focus:border-[#1D3B23]"
                  >
                    <option value="Active">Active</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Suspended">Suspended (Login Blocked)</option>
                    <option value="No More">No More / Former (Login Blocked)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase">Role / Sector</label>
                  <select
                    value={editRole}
                    onChange={e => setEditRole(e.target.value as UserRole)}
                    className="w-full h-10 bg-[#F8FAF5] border border-[#1D3B23]/15 rounded-xl px-3 text-xs font-semibold outline-none focus:border-[#1D3B23]"
                  >
                    <option value="owner">Hospital Owner</option>
                    <option value="admin">Director</option>
                    <option value="doctor">Doctor</option>
                    <option value="nurse">Staff Nurse</option>
                    <option value="receptionist">Front Desk</option>
                    <option value="pharmacist">Pharmacist</option>
                    <option value="lab_tech">Lab Technologist</option>
                    <option value="accountant">Accountant</option>
                    {customRoles?.map(cr => (
                      <option key={cr.id} value={cr.id}>{cr.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase">Department / Room</label>
                  <input
                    type="text"
                    value={editDept}
                    onChange={e => setEditDept(e.target.value)}
                    className="w-full h-10 bg-[#F8FAF5] border border-[#1D3B23]/15 rounded-xl px-3 text-xs font-semibold outline-none focus:border-[#1D3B23]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase">Login Email</label>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={e => setEditEmail(e.target.value)}
                    className="w-full h-10 bg-[#F8FAF5] border border-[#1D3B23]/15 rounded-xl px-3 text-xs font-mono font-semibold outline-none focus:border-[#1D3B23]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase">Phone Number</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={e => setEditPhone(e.target.value)}
                    className="w-full h-10 bg-[#F8FAF5] border border-[#1D3B23]/15 rounded-xl px-3 text-xs font-semibold outline-none focus:border-[#1D3B23]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#111D12] uppercase">Residential Address (Where They Live)</label>
                <input
                  type="text"
                  value={editAddress}
                  onChange={e => setEditAddress(e.target.value)}
                  className="w-full h-10 bg-[#F8FAF5] border border-[#1D3B23]/15 rounded-xl px-3 text-xs font-semibold outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase">Qualification</label>
                  <input
                    type="text"
                    value={editQualification}
                    onChange={e => setEditQualification(e.target.value)}
                    className="w-full h-10 bg-[#F8FAF5] border border-[#1D3B23]/15 rounded-xl px-3 text-xs font-semibold outline-none focus:border-[#1D3B23]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase">Emergency Contact</label>
                  <input
                    type="text"
                    value={editEmergency}
                    onChange={e => setEditEmergency(e.target.value)}
                    className="w-full h-10 bg-[#F8FAF5] border border-[#1D3B23]/15 rounded-xl px-3 text-xs font-semibold outline-none focus:border-[#1D3B23]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#111D12] uppercase">New Password (Optional, Encrypted)</label>
                <input
                  type="password"
                  value={editNewPassword}
                  onChange={e => setEditNewPassword(e.target.value)}
                  placeholder="Leave blank to keep existing encrypted password"
                  className="w-full h-10 bg-[#F8FAF5] border border-[#1D3B23]/15 rounded-xl px-3 text-xs font-mono font-semibold outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditingCred(null)}
                  className="flex-1 py-2.5 rounded-xl border border-[#1D3B23]/15 text-xs font-bold text-[#2D4530] hover:bg-[#1D3B23]/5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-extrabold cursor-pointer"
                >
                  Save Staff Changes
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal: Add Custom Role */}
      {isAddRoleModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddRoleModalOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-xl bg-white rounded-3xl border border-[#1D3B23]/15 shadow-2xl p-6 sm:p-8 space-y-5 my-auto overflow-y-auto"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-[#1D3B23]/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#1D3B23] to-[#254F2E] text-white flex items-center justify-center shadow-md shadow-[#1D3B23]/25">
                  <ShieldPlus className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h3 className="font-display font-black text-[#0E1D11] text-base tracking-tight">Create Custom Hospital Role</h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">Define a new clinical or administrative job title with custom permissions</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddRoleModalOpen(false)}
                className="text-[#2D4530] hover:text-[#111D12] font-black p-1.5 rounded-xl hover:bg-[#1D3B23]/5 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCustomRoleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Role Title / Designation *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Chief Medical Officer, Radiologist"
                    value={newRoleLabel}
                    onChange={e => setNewRoleLabel(e.target.value)}
                    className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 rounded-xl px-3.5 text-xs text-[#111D12] font-semibold transition-all duration-200 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Role Badge Code (2-4 letters) *</label>
                  <input
                    type="text"
                    required
                    maxLength={4}
                    placeholder="e.g. CMO, RAD, ICU"
                    value={newRoleCode}
                    onChange={e => setNewRoleCode(e.target.value.toUpperCase())}
                    className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 rounded-xl px-3.5 text-xs text-[#111D12] font-mono font-bold uppercase transition-all duration-200 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Department / Unit</label>
                  <input
                    type="text"
                    placeholder="e.g. Diagnostic Imaging &amp; Radiology"
                    value={newRoleDept}
                    onChange={e => setNewRoleDept(e.target.value)}
                    className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 rounded-xl px-3.5 text-xs text-[#111D12] font-semibold transition-all duration-200 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Base Monthly Salary (₹)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="65000"
                    value={newRoleSalary}
                    onChange={e => setNewRoleSalary(e.target.value)}
                    className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 rounded-xl px-3.5 text-xs text-[#111D12] font-semibold transition-all duration-200 outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Role Scope &amp; Responsibilities</label>
                <input
                  type="text"
                  placeholder="e.g. Oversees CT/MRI scans and signs off radiologic findings"
                  value={newRoleDesc}
                  onChange={e => setNewRoleDesc(e.target.value)}
                  className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 rounded-xl px-3.5 text-xs text-[#111D12] font-semibold transition-all duration-200 outline-none"
                />
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-[#111D12] uppercase tracking-wider">Accessible Hospital OS Desks &amp; Modules</label>
                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    {newRoleModules.length} Modules Selected
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-[#F8FAF5] rounded-2xl border border-[#1D3B23]/10">
                  {ALL_AVAILABLE_MODULES.map(m => {
                    const checked = newRoleModules.includes(m.id);
                    return (
                      <label
                        key={m.id}
                        className={`flex items-start gap-2.5 p-2 rounded-xl border text-xs cursor-pointer transition-all ${
                          checked
                            ? 'bg-emerald-50/80 border-emerald-600/30 text-emerald-950 font-bold shadow-xs'
                            : 'bg-white border-[#1D3B23]/10 text-[#2D4530] hover:bg-[#1D3B23]/5'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setNewRoleModules(prev =>
                              prev.includes(m.id) ? prev.filter(x => x !== m.id) : [...prev, m.id]
                            );
                          }}
                          className="mt-0.5 accent-[#1D3B23] rounded cursor-pointer"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-[11px] leading-tight truncate">{m.label}</p>
                          <p className="text-[10px] text-[#2D4530]/80 font-normal leading-tight truncate">{m.description}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#1D3B23] via-[#285731] to-[#1D3B23] hover:from-[#132817] hover:to-[#1D3B23] text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-[#1D3B23]/25 hover:shadow-2xl hover:shadow-[#1D3B23]/35 transition-all duration-200 active:scale-[0.98] cursor-pointer"
                >
                  <ShieldPlus className="w-4 h-4 text-emerald-300" />
                  <span>Create &amp; Register Role Type</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal: Reset Password */}
      {resetModalEmail && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResetModalEmail(null);
          }}
        >
          <div
            className="relative w-full max-w-sm bg-white rounded-3xl border border-[#1D3B23]/15 shadow-2xl p-6 sm:p-7 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-black text-base text-[#0E1D11] tracking-tight">
              Reset Password for {resetModalEmail}
            </h3>
            <p className="text-xs text-[#2D4530]">Enter a new master access password for this user:</p>

            <input
              type="text"
              value={newResetPassword}
              onChange={e => setNewResetPassword(e.target.value)}
              className="w-full h-11 bg-[#F8FAF5] focus:bg-white border border-[#1D3B23]/15 focus:border-[#1D3B23] focus:ring-4 focus:ring-[#1D3B23]/10 rounded-xl px-3.5 text-xs text-[#111D12] font-mono font-bold transition-all duration-200 outline-none"
            />

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setResetModalEmail(null)}
                className="px-4 py-2.5 rounded-xl border border-[#1D3B23]/15 text-xs font-bold text-[#2D4530] hover:bg-[#1D3B23]/5 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!newResetPassword.trim()) return;
                  resetLocalUserPassword(resetModalEmail, newResetPassword.trim());
                  await pushSharedDb();
                  setRefreshKey(k => k + 1);
                  setResetModalEmail(null);
                  showToast(`Password updated for ${resetModalEmail}`);
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#1D3B23] via-[#285731] to-[#1D3B23] hover:from-[#132817] hover:to-[#1D3B23] text-white text-xs font-extrabold shadow-lg shadow-[#1D3B23]/25 transition cursor-pointer"
              >
                Save Password
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal: Delete Credential Confirmation */}
      {deleteTargetCred && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTargetCred(null);
          }}
        >
          <div
            className="relative w-full max-w-sm bg-white rounded-3xl border border-rose-200 shadow-2xl p-6 sm:p-7 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto shadow-sm">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-display font-black text-base text-[#0E1D11] tracking-tight">Revoke Staff Access?</h3>
              <p className="text-xs text-[#2D4530] leading-relaxed">
                Permanently revoke credentials for <span className="font-bold text-[#0E1D11]">{deleteTargetCred.name}</span> ({deleteTargetCred.email}). They will no longer be able to log in.
              </p>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargetCred(null)}
                className="flex-1 py-2.5 rounded-xl border border-[#1D3B23]/15 text-xs font-bold text-[#2D4530] hover:bg-[#1D3B23]/5 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteCredential}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white text-xs font-extrabold shadow-lg shadow-rose-600/25 transition cursor-pointer"
              >
                Revoke Access
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal: Hospital Admin Official Stamp Chooser */}
      {isStampModalOpen && currentRole === 'admin' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs overflow-y-auto animate-in fade-in"
          onClick={e => {
            if (e.target === e.currentTarget) setIsStampModalOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-2xl bg-white rounded-3xl border border-[#CBD6BA] shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-[#1D3B23] to-[#2D5436] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                  <Stamp className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h3 className="font-display font-black text-base leading-tight">Official Hospital Stamp</h3>
                  <p className="text-[11px] text-emerald-200 font-medium">
                    Admin-only control • Applies across all prescriptions, lab reports &amp; billing prints
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsStampModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5 overflow-y-auto text-xs">
              {/* Live Stamp Preview */}
              <div className="p-5 rounded-2xl bg-[#FAFBF6] border-2 border-dashed border-[#CBD6BA] flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1 text-center sm:text-left">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">
                    Live Print Preview ({currentTenant?.name || 'HospitalOS'})
                  </span>
                  <p className="text-xs font-bold text-[#111D12]">
                    {STAMP_PRESETS.find(p => p.id === stampConfig.style)?.name || 'Classic Navy Seal'}
                  </p>
                  <p className="text-[11px] text-[#2D4530]/80">
                    {STAMP_PRESETS.find(p => p.id === stampConfig.style)?.description}
                  </p>
                </div>
                <div className="w-28 h-28 rounded-2xl bg-white border border-[#DCE4D6] shadow-xs flex items-center justify-center p-2 flex-shrink-0">
                  {stampConfig.style === 'none' ? (
                    <span className="text-[11px] font-bold text-stone-400">No Stamp</span>
                  ) : stampConfig.style === 'custom_image' && !stampConfig.customImageDataUrl ? (
                    <span className="text-[10px] font-bold text-stone-400 text-center px-2">Upload image below</span>
                  ) : (
                    <div
                      dangerouslySetInnerHTML={{
                        __html: renderHospitalStampMarkup(
                          currentTenant?.name || 'HospitalOS',
                          stampConfig,
                          96,
                          'modal_preview'
                        )
                      }}
                    />
                  )}
                </div>
              </div>

              {/* Preset Selector Grid */}
              <div className="space-y-2">
                <label className="font-black text-[#111D12] uppercase tracking-wider text-[10.5px] block">
                  Choose Stamp Style
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {STAMP_PRESETS.map(preset => {
                    const selected = stampConfig.style === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setStampConfig(prev => ({
                            ...prev,
                            style: preset.id,
                            color: preset.id === prev.style ? prev.color : preset.defaultColor
                          }))
                        }
                        className={`p-3 rounded-2xl border-2 text-left transition-all flex items-center gap-3 cursor-pointer ${
                          selected
                            ? 'border-[#1D3B23] bg-[#F3F7EE] shadow-sm'
                            : 'border-[#DCE4D6] bg-white hover:border-[#CBD6BA]'
                        }`}
                      >
                        <div
                          className="w-11 h-11 rounded-xl bg-white border border-[#DCE4D6] flex items-center justify-center flex-shrink-0 overflow-hidden"
                        >
                          {preset.id === 'none' ? (
                            <span className="text-[9px] font-bold text-stone-400">OFF</span>
                          ) : preset.id === 'custom_image' ? (
                            <Upload className="w-4 h-4 text-[#1D3B23]" />
                          ) : (
                            <div
                              dangerouslySetInnerHTML={{
                                __html: renderHospitalStampMarkup(
                                  currentTenant?.name || 'HospitalOS',
                                  {
                                    ...stampConfig,
                                    style: preset.id,
                                    color: preset.defaultColor
                                  },
                                  38,
                                  `preset_${preset.id}`
                                )
                              }}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-black text-xs text-[#111D12] truncate">{preset.name}</p>
                          <p className="text-[10.5px] text-[#2D4530]/80 truncate">{preset.description}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Image Uploader */}
              {stampConfig.style === 'custom_image' && (
                <div className="p-4 rounded-2xl bg-[#F4F7EE] border border-[#CBD6BA] space-y-2.5">
                  <label className="font-black text-[#111D12] block">Upload Hospital Stamp Image (PNG / JPG)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const url = URL.createObjectURL(file);
                      const img = new Image();
                      img.onload = () => {
                        const maxDim = 320;
                        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
                        const canvas = document.createElement('canvas');
                        canvas.width = Math.round(img.width * scale);
                        canvas.height = Math.round(img.height * scale);
                        const ctx = canvas.getContext('2d');
                        if (ctx) {
                          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                          const dataUrl = canvas.toDataURL('image/png');
                          setStampConfig(prev => ({ ...prev, customImageDataUrl: dataUrl }));
                        }
                        URL.revokeObjectURL(url);
                      };
                      img.src = url;
                    }}
                    className="block w-full text-xs text-[#2D4530] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-black file:bg-[#1D3B23] file:text-white hover:file:bg-[#2D5436] cursor-pointer"
                  />
                </div>
              )}

              {/* Text & Color Customization (for SVG presets) */}
              {stampConfig.style !== 'none' && stampConfig.style !== 'custom_image' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#F8FAF6] border border-[#DCE4D6]">
                  <div>
                    <label className="font-bold text-[#111D12] block mb-1">Top / Hospital Label</label>
                    <input
                      type="text"
                      maxLength={22}
                      value={stampConfig.topText ?? ''}
                      onChange={e => setStampConfig(prev => ({ ...prev, topText: e.target.value }))}
                      placeholder={currentTenant?.name || 'AST HOSPITALS'}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD6BA] text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-[#111D12] block mb-1">Center Initials</label>
                    <input
                      type="text"
                      maxLength={4}
                      value={stampConfig.centerMonogram ?? ''}
                      onChange={e => setStampConfig(prev => ({ ...prev, centerMonogram: e.target.value }))}
                      placeholder="AH"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD6BA] text-xs font-bold uppercase"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-[#111D12] block mb-1">Bottom Label</label>
                    <input
                      type="text"
                      maxLength={22}
                      value={stampConfig.bottomText ?? ''}
                      onChange={e => setStampConfig(prev => ({ ...prev, bottomText: e.target.value }))}
                      placeholder="OFFICIAL DOCUMENT"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD6BA] text-xs font-bold uppercase"
                    />
                  </div>
                  <div className="sm:col-span-3 flex flex-wrap items-center gap-2 pt-1">
                    <span className="font-bold text-[#2D4530] text-[11px] mr-1">Ink Color:</span>
                    {['#1e3a5f', '#1D3B23', '#7f1d1d', '#4c1d95', '#111827'].map(hex => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setStampConfig(prev => ({ ...prev, color: hex }))}
                        className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                          stampConfig.color === hex ? 'border-amber-400 scale-110 shadow-sm' : 'border-white shadow-2xs'
                        }`}
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#E2E8DC] bg-[#FAFBF6] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsStampModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#DCE4D6] text-[#2D4530] text-xs font-bold hover:bg-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  saveHospitalStampConfig(currentTenant?.id || 'default', stampConfig);
                  setIsStampModalOpen(false);
                  showToast('Official hospital stamp updated for all printed reports & prescriptions.');
                }}
                className="px-5 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#2D5436] text-white text-xs font-black shadow-sm cursor-pointer"
              >
                Save Official Stamp
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
