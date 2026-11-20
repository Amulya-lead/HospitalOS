import React, { useState, useMemo, useEffect } from 'react';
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
  Sliders
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { UserRole } from '../../types';
import {
  getLocalCredentials,
  addLocalCredential,
  deleteLocalCredential,
  resetLocalUserPassword,
  LocalCredential,
  getLocalHospitals,
  addLocalHospital,
  syncSharedDb,
  pushSharedDb
} from '../../lib/localAuth';

export const HospitalAdminDashboard: React.FC = () => {
  const { currentTenant, tenants, setCurrentTenantId, setActiveModule, staff, addStaffMember } = useHospitalOS();

  const [search, setSearch] = useState('');
  const [selectedSector, setSelectedSector] = useState<string>('ALL');
  const [toast, setToast] = useState<string | null>(null);

  // Sector Credential Creation Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<UserRole>('doctor');
  const [newStaffDept, setNewStaffDept] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');

  // Password Reset Modal
  const [resetModalEmail, setResetModalEmail] = useState<string | null>(null);
  const [newResetPassword, setNewResetPassword] = useState('');

  // Delete Credential Confirmation Modal
  const [deleteTargetCred, setDeleteTargetCred] = useState<LocalCredential | null>(null);

  // Visible password toggles
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  // Version counter to force re-render on credential updates
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    syncSharedDb().then(() => setRefreshKey(k => k + 1));
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // Fetch credentials for the current hospital
  const hospitalCredentials = useMemo(() => {
    const all = getLocalCredentials();
    return all.filter(c => !c.tenantId || c.tenantId === currentTenant?.id);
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
      tenantId: currentTenant?.id || 'hosp-city-care'
    };

    addLocalCredential(cred);

    // Also register in HospitalOSContext staff so they appear in Payroll & Leaves desk
    addStaffMember({
      name: cred.name,
      role: cred.role,
      department: cred.department,
      email: cred.email,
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
    showToast(`Credentials created for ${cred.name}! Ready to share.`);

    // Reset form
    setNewStaffName('');
    setNewStaffDept('');
    setNewStaffEmail('');
    setNewStaffPassword('');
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
    const text = `Hospital: ${currentTenant?.name}\nStaff: ${c.name}\nSector: ${c.role.toUpperCase()}\nLogin Email: ${c.email}\nPassword: ${c.passwordHash}`;
    navigator.clipboard.writeText(text);
    showToast(`Copied login credentials for ${c.name} to clipboard!`);
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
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
      case 'admin':
        return { label: 'Hospital Admin', code: 'AD', icon: ShieldCheck, color: 'bg-[#111D12] text-white' };
      default:
        return { label: 'Hospital Staff', code: 'ST', icon: UserCheck, color: 'bg-[#1D3B23] text-white' };
    }
  };

  return (
    <div className="space-y-6 glide-enter text-[#111D12]">
      {/* Toast Alert */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-[#111D12] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border-2 border-[#1D3B23] animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#4ADE80] flex-shrink-0" />
          <span className="text-xs font-bold">{toast}</span>
          <button onClick={() => setToast(null)} className="text-white/70 hover:text-white ml-2 text-xs font-black">
            ✕
          </button>
        </div>
      )}

      {/* Hospital Identity & Admin Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border-2 border-[#CBD6BA] shadow-md flex flex-col md:flex-row md:items-center justify-between gap-6 glidable">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#E5E8CE] border border-[#CBD6BA] text-[#111D12] text-[11px] font-black uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1D3B23]" />
            <span>Primary Hospital Admin Desk</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[#111D12] tracking-tight">
            {currentTenant?.name || 'Hospital Administration'}
          </h1>
          <p className="text-xs sm:text-sm text-[#2D4530] font-medium max-w-2xl leading-relaxed">
            Provision and govern sector credentials for doctors, ward nurses, receptionists, pharmacists, lab technologists, and cashiers across your facility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setActiveModule('governance_customizer')}
            className="px-4 py-2.5 rounded-full bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] text-xs font-black tracking-wide flex items-center gap-2 transition-all duration-200 glidable shadow-xs border-2 border-[#CBD6BA]"
          >
            <Sliders className="w-3.5 h-3.5 text-[#1D3B23]" />
            <span>Customize Tabs, Fields &amp; Backups</span>
          </button>

          <button
            onClick={() => {
              setIsCreateModalOpen(true);
              handleGeneratePassword();
            }}
            className="px-5 py-3 rounded-full bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-extrabold tracking-wide flex items-center gap-2 shadow-md transition-all duration-200 glidable glidable-pill active:scale-95 border border-white/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Issue Sector Credential</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">Staff Accounts</span>
          <p className="font-display text-2xl font-black text-[#111D12]">{hospitalCredentials.length}</p>
          <span className="text-[10px] text-[#1D3B23] font-bold">Authorized personnel</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">Facility License</span>
          <p className="font-mono text-sm font-black text-[#111D12] truncate">{currentTenant?.licenseNumber || 'REG-CARE-8842'}</p>
          <span className="text-[10px] text-[#1D3B23] font-bold">Registered &amp; Active</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">Hospital Status</span>
          <p className="font-display text-sm font-black text-[#111D12]">Active &amp; Operational</p>
          <span className="text-[10px] text-[#1D3B23] font-bold">All Desks Online</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">Accreditation</span>
          <p className="font-display text-sm font-black text-[#111D12]">NABH Standards</p>
          <span className="text-[10px] text-[#2D4530] font-bold">Certified Healthcare Quality</span>
        </div>
      </div>

      {/* Sector Credentials Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#1D3B23]" />
          <input
            type="text"
            placeholder="Search staff by name, email, department..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border-2 border-[#CBD6BA] text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
          />
        </div>

        {/* Sector Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
          {[
            { id: 'ALL', label: 'All Sectors' },
            { id: 'doctor', label: 'Doctors' },
            { id: 'nurse', label: 'Nurses' },
            { id: 'receptionist', label: 'Front Desk' },
            { id: 'pharmacist', label: 'Pharmacy' },
            { id: 'lab_tech', label: 'LIMS Lab' },
            { id: 'accountant', label: 'Billing' },
            { id: 'admin', label: 'Admin' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setSelectedSector(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition glidable-pill cursor-pointer ${
                selectedSector === tab.id
                  ? 'bg-[#1D3B23] text-white shadow-xs'
                  : 'bg-[#E5E8CE] text-[#111D12] hover:bg-[#CBD6BA]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sector Credentials Table */}
      <div className="bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-md overflow-hidden">
        <div className="p-4 sm:p-5 border-b-2 border-[#CBD6BA] flex items-center justify-between">
          <div>
            <h2 className="font-display font-black text-lg text-[#111D12]">
              Hospital Sector Credentials Registry
            </h2>
            <p className="text-xs text-[#2D4530] font-medium">
              Share login credentials with each department staff member to allow immediate access to their designated sector.
            </p>
          </div>
          <span className="text-xs font-black text-[#1D3B23] bg-[#E5E8CE] px-3 py-1 rounded-full border border-[#CBD6BA]">
            {filteredCredentials.length} Credentials
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7EC] text-[#111D12] uppercase font-black tracking-wider text-[10px] border-b-2 border-[#CBD6BA]">
              <tr>
                <th className="py-3 px-4">Staff Member &amp; Sector</th>
                <th className="py-3 px-4">Department / Room</th>
                <th className="py-3 px-4">Login Email</th>
                <th className="py-3 px-4">Password</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD6BA]/60">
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
                  const isPwVisible = visiblePasswords[c.email] || false;

                  return (
                    <tr key={c.email} className="hover:bg-[#F5F7EC]/50 transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <span className={`w-8 h-8 rounded-xl ${meta.color} font-display font-extrabold text-[10px] flex items-center justify-center flex-shrink-0 shadow-xs`}>
                            {meta.code}
                          </span>
                          <div>
                            <p className="font-extrabold text-[#111D12] text-xs">{c.name}</p>
                            <span className="inline-block px-2 py-0.5 mt-0.5 rounded-full text-[9px] font-black uppercase bg-[#E5E8CE] border border-[#CBD6BA] text-[#111D12]">
                              {meta.label}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-[#2D4530]">
                        {c.department || 'General'}
                      </td>

                      <td className="py-3.5 px-4 font-mono font-bold text-[#111D12]">
                        {c.email}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-xs text-[#1D3B23] bg-[#E5E8CE] px-2 py-1 rounded-lg border border-[#CBD6BA]">
                            {isPwVisible ? c.passwordHash : '••••••••'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setVisiblePasswords(prev => ({ ...prev, [c.email]: !isPwVisible }))}
                            className="p-1 rounded-lg text-[#2D4530] hover:text-[#111D12] transition cursor-pointer"
                            title={isPwVisible ? 'Hide Password' : 'Show Password'}
                          >
                            {isPwVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA]">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Active</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyCredentials(c)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#CBD6BA] hover:bg-[#E5E8CE] text-[#111D12] text-[11px] font-bold flex items-center gap-1 transition shadow-xs cursor-pointer"
                            title="Copy credentials for employee handoff"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copy Login</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setResetModalEmail(c.email);
                              setNewResetPassword('');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#CBD6BA] hover:bg-[#E5E8CE] text-[#111D12] text-[11px] font-bold transition shadow-xs cursor-pointer"
                            title="Reset password"
                          >
                            Reset
                          </button>

                          {c.email.toLowerCase() !== 'admin@hospital.com' && (
                            <button
                              type="button"
                              onClick={() => setDeleteTargetCred(c)}
                              className="px-2.5 py-1 rounded-lg bg-[#FFF5F5] border border-[#FCA5A5] hover:bg-[#FEE2E2] text-[#DC2626] text-[11px] font-bold flex items-center gap-1 transition shadow-xs cursor-pointer"
                              title={`Revoke & delete access for ${c.name}`}
                            >
                              <Trash2 className="w-3 h-3 text-[#DC2626]" />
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

      {/* Modal: Issue Sector Credential */}
      {isCreateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto animate-in fade-in"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCreateModalOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-3xl border-2 border-[#1D3B23]/20 shadow-2xl p-6 sm:p-7 space-y-4 my-auto overflow-y-auto"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b-2 border-[#CBD6BA]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#1D3B23] text-white flex items-center justify-center shadow-xs">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-black text-[#111D12] text-base">Issue Sector Credential</h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">Create login access for a clinical or operational department</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-[#2D4530] hover:text-[#111D12] font-black p-1 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCredentialSubmit} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[11px] font-black text-[#111D12] uppercase tracking-wider">Clinical Sector / Role *</label>
                <select
                  value={newStaffRole}
                  onChange={e => {
                    const r = e.target.value as UserRole;
                    setNewStaffRole(r);
                    if (!newStaffDept) {
                      if (r === 'doctor') setNewStaffDept('OPD Consultation Chamber 101');
                      if (r === 'nurse') setNewStaffDept('ICU & Ward Floor 2');
                      if (r === 'receptionist') setNewStaffDept('Central Registration Desk');
                      if (r === 'pharmacist') setNewStaffDept('Central Dispensary');
                      if (r === 'lab_tech') setNewStaffDept('Diagnostics & Pathology Lab');
                      if (r === 'accountant') setNewStaffDept('Billing & Cashier Counter');
                    }
                  }}
                  className="w-full h-11 bg-white border-2 border-[#CBD6BA] rounded-xl px-3.5 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                >
                  <option value="doctor">Doctor / Physician (OPD Consultations &amp; Rx)</option>
                  <option value="nurse">Staff Nurse (Wards &amp; Bedside Charts)</option>
                  <option value="receptionist">Reception / Front Desk (Patient Registration)</option>
                  <option value="pharmacist">Pharmacist (Drug Stock &amp; Formulary)</option>
                  <option value="lab_tech">Lab Technologist (LIMS Diagnostic Tests)</option>
                  <option value="accountant">Accountant / Cashier (Billing &amp; Invoices)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-black text-[#111D12] uppercase tracking-wider">Staff Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Rajesh Kumar or Nurse Sarah Lee"
                  value={newStaffName}
                  onChange={e => setNewStaffName(e.target.value)}
                  className="w-full h-11 bg-white border-2 border-[#CBD6BA] rounded-xl px-3.5 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-black text-[#111D12] uppercase tracking-wider">Department / Chamber</label>
                <input
                  type="text"
                  placeholder="e.g. Cardiology OPD Room 102"
                  value={newStaffDept}
                  onChange={e => setNewStaffDept(e.target.value)}
                  className="w-full h-11 bg-white border-2 border-[#CBD6BA] rounded-xl px-3.5 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-black text-[#111D12] uppercase tracking-wider">Login Email *</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. dr.rajesh@hospital.com"
                  value={newStaffEmail}
                  onChange={e => setNewStaffEmail(e.target.value)}
                  className="w-full h-11 bg-white border-2 border-[#CBD6BA] rounded-xl px-3.5 text-xs text-[#111D12] font-mono font-semibold focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black text-[#111D12] uppercase tracking-wider">Password *</label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="text-[10px] font-extrabold text-[#1D3B23] hover:underline cursor-pointer"
                  >
                    Regenerate Password
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={newStaffPassword}
                  onChange={e => setNewStaffPassword(e.target.value)}
                  className="w-full h-11 bg-white border-2 border-[#CBD6BA] rounded-xl px-3.5 text-xs text-[#111D12] font-mono font-black focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full h-12 rounded-full bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md glidable glidable-pill cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Issue &amp; Activate Credential</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Reset Password */}
      {resetModalEmail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto animate-in fade-in"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setResetModalEmail(null);
          }}
        >
          <div
            className="relative w-full max-w-sm bg-white rounded-3xl border-2 border-[#1D3B23]/20 shadow-2xl p-6 space-y-4 glidable-card my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-black text-sm text-[#111D12]">
              Reset Password for {resetModalEmail}
            </h3>
            <p className="text-xs text-[#2D4530]">Enter a new master access password for this user:</p>

            <input
              type="text"
              placeholder="Enter new password..."
              value={newResetPassword}
              onChange={e => setNewResetPassword(e.target.value)}
              className="w-full h-11 bg-white border-2 border-[#CBD6BA] rounded-xl px-3.5 text-xs text-[#111D12] font-mono font-bold focus:outline-none focus:border-[#1D3B23]"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetModalEmail(null)}
                className="px-4 py-2 rounded-xl border border-[#CBD6BA] text-xs font-bold text-[#2D4530] hover:bg-[#E5E8CE] cursor-pointer"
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
                className="px-4 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black shadow-sm cursor-pointer"
              >
                Save Password
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Delete Credential Confirmation */}
      {deleteTargetCred && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto animate-in fade-in"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTargetCred(null);
          }}
        >
          <div
            className="relative w-full max-w-sm bg-white rounded-3xl border-2 border-red-200 shadow-2xl p-6 space-y-4 glidable-card my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-700 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-display font-black text-base text-[#111D12]">Revoke Staff Access?</h3>
              <p className="text-xs text-[#2D4530]">
                Are you sure you want to delete credentials for <span className="font-bold text-[#111D12]">{deleteTargetCred.name}</span> ({deleteTargetCred.email})?
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargetCred(null)}
                className="flex-1 py-2.5 rounded-xl border border-[#CBD6BA] text-xs font-bold text-[#2D4530] hover:bg-[#E5E8CE] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteCredential}
                className="flex-1 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-black shadow-sm transition cursor-pointer"
              >
                Revoke Access
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
