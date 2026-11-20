import React, { useState, useMemo, useEffect } from 'react';
import {
  ShieldAlert,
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
  AlertTriangle,
  RefreshCw,
  Power,
  ShieldCheck,
  Building,
  CreditCard,
  Sliders,
  ExternalLink,
  ChevronRight,
  Check,
  X,
  Radio
} from 'lucide-react';
import { Tenant, SubscriptionPlan, TenantAccountStatus, UserRole } from '../types';
import {
  getLocalHospitals,
  saveLocalHospitals,
  addLocalHospital,
  deleteLocalHospital,
  updateHospitalStatus,
  updateHospitalPlan,
  getLocalCredentials,
  saveLocalCredentials,
  addLocalCredential,
  deleteLocalCredential,
  resetLocalUserPassword,
  LocalCredential,
  syncSharedDb,
  pushSharedDb
} from '../lib/localAuth';
import { BrandLogo } from '../components/common/BrandLogo';

export const AdminPortalApp: React.FC = () => {
  // Master Super Admin Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem('hospitalos_platform_admin_auth') === 'true';
  });
  const [masterEmail, setMasterEmail] = useState('superadmin@hospitalos.cloud');
  const [masterPassword, setMasterPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Data & Refresh
  const [refreshKey, setRefreshKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // Search & Filter
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterPlan, setFilterPlan] = useState<string>('ALL');

  // Onboard New Hospital Modal
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [newHospName, setNewHospName] = useState('');
  const [newHospType, setNewHospType] = useState<Tenant['type']>('hospital');
  const [newHospCity, setNewHospCity] = useState('');
  const [newHospPlan, setNewHospPlan] = useState<SubscriptionPlan>('Enterprise');
  const [newHospLicense, setNewHospLicense] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');

  // Issue Credential Modal (Single Primary Credential Action)
  const [isCredModalOpen, setIsCredModalOpen] = useState(false);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>('');
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<UserRole>('admin');
  const [staffDept, setStaffDept] = useState('Hospital Administration & Governance');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffSalary, setStaffSalary] = useState('75000');
  const [staffLeaveAllowance, setStaffLeaveAllowance] = useState('18');
  const [staffLeavesTaken, setStaffLeavesTaken] = useState('0');
  const [staffBonus, setStaffBonus] = useState('0');
  const [staffDeductions, setStaffDeductions] = useState('0');

  // Hospital Delete Confirmation Modal
  const [hospToDelete, setHospToDelete] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    syncSharedDb().then(() => setRefreshKey(k => k + 1));
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const hospitals: Tenant[] = useMemo(() => {
    return getLocalHospitals();
  }, [refreshKey]);

  const credentials: LocalCredential[] = useMemo(() => {
    return getLocalCredentials();
  }, [refreshKey]);

  // Master Login Handler
  const handleMasterLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    // Simple master security verification (Keycloak / platform admin simulator)
    if (
      (masterEmail.trim().toLowerCase() === 'superadmin@hospitalos.cloud' || masterEmail.trim().toLowerCase() === 'admin@platform.com') &&
      masterPassword.length >= 6
    ) {
      sessionStorage.setItem('hospitalos_platform_admin_auth', 'true');
      setIsAuthenticated(true);
      showToast('Authenticated as Platform Super Admin.');
    } else {
      setLoginError('Invalid Master Admin credentials. Hint: Enter any password with 6+ chars or click "Quick Demo Access" below.');
    }
  };

  const handleQuickDemoAccess = () => {
    sessionStorage.setItem('hospitalos_platform_admin_auth', 'true');
    setIsAuthenticated(true);
    showToast('Authenticated as Platform Super Admin.');
  };

  const handleLogout = () => {
    sessionStorage.removeItem('hospitalos_platform_admin_auth');
    setIsAuthenticated(false);
  };

  // Hospital Actions
  const handleToggleHospitalStatus = (tenantId: string, currentStatus?: TenantAccountStatus) => {
    const newStatus: TenantAccountStatus = currentStatus === 'Suspended' ? 'Active' : 'Suspended';
    updateHospitalStatus(tenantId, newStatus);
    setRefreshKey(k => k + 1);
    showToast(`Hospital status updated to ${newStatus}.`);
  };

  const handleUpdatePlan = (tenantId: string, plan: SubscriptionPlan) => {
    updateHospitalPlan(tenantId, plan);
    setRefreshKey(k => k + 1);
    showToast(`Subscription plan updated to ${plan}.`);
  };

  const promptDeleteHospital = (tenantId: string, name: string) => {
    setHospToDelete({ id: tenantId, name });
  };

  const confirmDeleteHospital = () => {
    if (!hospToDelete) return;
    deleteLocalHospital(hospToDelete.id);
    setRefreshKey(k => k + 1);
    showToast(`Hospital "${hospToDelete.name}" permanently deleted.`);
    setHospToDelete(null);
  };

  // Generate randomized password
  const handleGeneratePassword = () => {
    const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%';
    let res = '';
    for (let i = 0; i < 9; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setStaffPassword(`HospAdmin_${res}`);
  };

  // Onboard Hospital Submit
  const handleOnboardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHospName.trim() || !newAdminEmail.trim() || !newAdminPassword.trim()) {
      showToast('Please fill in all required fields.');
      return;
    }

    // 1. Create Hospital
    const created = addLocalHospital({
      name: newHospName.trim(),
      type: newHospType,
      branches: [
        {
          id: `br-${Date.now()}`,
          name: 'Main Multi-Speciality Wing',
          city: newHospCity.trim() || 'Regional Center',
          beds: 60,
          activeDoctors: 15
        }
      ],
      subscriptionPlan: newHospPlan,
      licenseNumber: newHospLicense.trim() || `LIC-${Math.floor(1000 + Math.random() * 9000)}`,
      status: 'Active'
    });

    // 2. Issue initial Primary Admin Credentials
    addLocalCredential({
      email: newAdminEmail.trim().toLowerCase(),
      passwordHash: newAdminPassword.trim(),
      role: 'admin',
      tenantId: created.id,
      name: `${newHospName.trim()} Primary Admin`,
      department: 'Hospital Administration & Governance'
    });

    setRefreshKey(k => k + 1);
    setIsOnboardingOpen(false);
    showToast(`Hospital "${created.name}" onboarded & Admin credentials created!`);

    // Reset Form
    setNewHospName('');
    setNewHospCity('');
    setNewHospLicense('');
    setNewAdminEmail('');
    setNewAdminPassword('');
  };

  // Issue Credential Submit
  const handleIssueCredentialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHospitalId || !staffName.trim() || !staffEmail.trim() || !staffPassword.trim()) {
      showToast('Please fill in all required fields.');
      return;
    }

    const targetHosp = hospitals.find(h => h.id === selectedHospitalId);

    addLocalCredential({
      email: staffEmail.trim().toLowerCase(),
      passwordHash: staffPassword.trim(),
      role: staffRole,
      tenantId: selectedHospitalId,
      name: staffName.trim(),
      department: staffDept.trim() || `${staffRole.toUpperCase()} Department`,
      baseSalary: parseFloat(staffSalary) || 45000,
      leavesTaken: parseInt(staffLeavesTaken, 10) || 0,
      leaveAllowance: parseInt(staffLeaveAllowance, 10) || 18,
      bonuses: parseFloat(staffBonus) || 0,
      deductions: parseFloat(staffDeductions) || 0,
      salaryStatus: 'Paid'
    });

    setRefreshKey(k => k + 1);
    setIsCredModalOpen(false);
    showToast(`Credential issued for ${staffName} (${targetHosp?.name || selectedHospitalId})!`);

    // Reset
    setStaffName('');
    setStaffEmail('');
    setStaffPassword('');
  };

  // Filtered Hospitals
  const filteredHospitals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hospitals.filter(h => {
      const matchesSearch = 
        !q ||
        h.name.toLowerCase().includes(q) ||
        h.id.toLowerCase().includes(q) ||
        h.licenseNumber?.toLowerCase().includes(q) ||
        h.branches.some(b => b.city.toLowerCase().includes(q));
      const matchesStatus = filterStatus === 'ALL' || (h.status || 'Active') === filterStatus;
      const matchesPlan = filterPlan === 'ALL' || (h.subscriptionPlan || 'Enterprise') === filterPlan;
      return matchesSearch && matchesStatus && matchesPlan;
    });
  }, [hospitals, search, filterStatus, filterPlan]);

  // Statistics
  const stats = useMemo(() => {
    const total = hospitals.length;
    const active = hospitals.filter(h => (h.status || 'Active') === 'Active').length;
    const suspended = hospitals.filter(h => h.status === 'Suspended').length;
    const enterprise = hospitals.filter(h => (h.subscriptionPlan || 'Enterprise') === 'Enterprise').length;
    const pro = hospitals.filter(h => h.subscriptionPlan === 'Pro').length;
    const starter = hospitals.filter(h => h.subscriptionPlan === 'Starter').length;
    const totalUsers = credentials.length;
    return { total, active, suspended, enterprise, pro, starter, totalUsers };
  }, [hospitals, credentials]);

  // If Not Authenticated -> Show Master Login Screen
  if (!isAuthenticated) {
    return (
      <div className="relative min-h-screen flex flex-col justify-between p-6 bg-[#E5E8CE] text-[#111D12] overflow-hidden select-none">
        {/* Subtle Vignette Background */}
        <div 
          aria-hidden="true" 
          className="fixed inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(120, 149, 117, 0.32) 0%, transparent 65%), radial-gradient(ellipse 70% 60% at 85% 95%, rgba(120, 149, 117, 0.22) 0%, transparent 60%)'
          }}
        />

        <div className="relative z-10 max-w-4xl w-full mx-auto flex items-center justify-between pb-4">
          <BrandLogo variant="light" size="md" subtitle="Platform Super Admin Portal" />
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#CBD6BA] text-[11px] font-black text-[#1D3B23] shadow-xs">
            <ShieldAlert className="w-3.5 h-3.5 text-[#1D3B23]" />
            <span>Dedicated Super Admin Interface</span>
          </div>
        </div>

        {/* Master Login Card */}
        <div className="relative z-10 max-w-md w-full mx-auto my-auto bg-white rounded-3xl border-2 border-[#1D3B23]/20 shadow-2xl p-7 space-y-6 glidable-card">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-[#E5E8CE] border-2 border-[#1D3B23]/25 text-[#1D3B23] flex items-center justify-center mx-auto shadow-sm">
              <ShieldCheck className="w-7 h-7 text-[#1D3B23]" />
            </div>
            <h2 className="font-display text-2xl font-black text-[#111D12]">
              Super Admin Portal
            </h2>
            <p className="text-xs text-[#2D4530] font-medium leading-relaxed">
              Platform governance for hospital facilities, subscription plans, and administrative credential provisioning.
            </p>
          </div>

          {loginError && (
            <div className="p-3.5 rounded-2xl bg-[#FFF5F5] border-2 border-[#E57373] text-[#991B1B] text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleMasterLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase text-[#111D12] tracking-wider">Master Platform Email</label>
              <input
                type="email"
                required
                value={masterEmail}
                onChange={(e) => setMasterEmail(e.target.value)}
                className="w-full h-11 bg-white border-2 border-[#CBD6BA] rounded-xl px-3.5 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase text-[#111D12] tracking-wider">Master Key / Password</label>
              <input
                type="password"
                required
                placeholder="••••••••••••"
                value={masterPassword}
                onChange={(e) => setMasterPassword(e.target.value)}
                className="w-full h-11 bg-white border-2 border-[#CBD6BA] rounded-xl px-3.5 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black uppercase text-[#111D12] tracking-wider">Keycloak MFA TOTP PIN</label>
                <span className="text-[10px] text-[#2D4530] font-bold">Optional / Auto-verify</span>
              </div>
              <input
                type="text"
                placeholder="882-199"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                className="w-full h-11 bg-white border-2 border-[#CBD6BA] rounded-xl px-3.5 text-xs text-[#111D12] font-mono font-semibold focus:outline-none focus:border-[#1D3B23]"
              />
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-full bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all duration-200 glidable glidable-pill border border-white/20"
            >
              <Lock className="w-4 h-4" />
              <span>Access Super Admin Console</span>
            </button>

            <button
              type="button"
              onClick={handleQuickDemoAccess}
              className="w-full py-2 text-center text-xs font-extrabold text-[#1D3B23] hover:underline"
            >
              ⚡ One-Click Master Authorization (Bypass Demo)
            </button>
          </form>

          <div className="pt-3 border-t border-[#CBD6BA] text-center">
            <p className="text-[10px] text-[#2D4530] font-bold">
              HospitalOS Platform Engine &bull; Central Administrative Governance
            </p>
          </div>
        </div>

        <div className="text-center text-[11px] text-[#2D4530] font-bold">
          HospitalOS Platform Engine &bull; Platform Administration Portal
        </div>
      </div>
    );
  }

  // Authenticated Super Admin Portal
  return (
    <div className="min-h-screen bg-[#E5E8CE] text-[#111D12] flex flex-col font-sans select-none">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-[#1D3B23] text-white px-5 py-3 rounded-2xl shadow-2xl text-xs font-black flex items-center gap-3 animate-in slide-in-from-top-4 border border-white/20">
          <CheckCircle2 className="w-4 h-4 text-[#4ADE80]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Platform Bar */}
      <header className="sticky top-0 z-40 bg-white/95  border-b-2 border-[#CBD6BA] shadow-xs px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <BrandLogo variant="light" size="sm" showWordmark={true} />
            <div className="h-6 w-px bg-[#CBD6BA]" />
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E5E8CE] border border-[#CBD6BA] text-[#111D12] text-[11px] font-black uppercase tracking-wider">
              <ShieldAlert className="w-3.5 h-3.5 text-[#1D3B23]" />
              <span>Super Admin Portal &bull; Hospital Platform Administration</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsOnboardingOpen(true)}
              className="px-4 py-2 rounded-full bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black tracking-wide flex items-center gap-2 shadow-sm transition glidable glidable-pill border border-white/20"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Onboard Hospital</span>
            </button>

            <button
              onClick={() => {
                setSelectedHospitalId(hospitals[0]?.id || '');
                setIsCredModalOpen(true);
              }}
              className="px-4 py-2 rounded-full bg-white hover:bg-[#E5E8CE] text-[#111D12] border-2 border-[#CBD6BA] text-xs font-black tracking-wide flex items-center gap-2 shadow-xs transition glidable glidable-pill"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#1D3B23]" />
              <span>Issue Credentials</span>
            </button>

            <button
              onClick={async () => {
                await pushSharedDb();
                showToast('Synchronized credentials & hospitals with Desktop Executable.');
              }}
              className="px-3.5 py-2 rounded-full bg-[#E5E8CE] hover:bg-[#1D3B23] hover:text-white text-[#111D12] text-xs font-black tracking-wide flex items-center gap-1.5 transition glidable shadow-xs border border-[#CBD6BA]"
              title="Push changes to shared database for desktop .exe"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#1D3B23]" />
              <span>Sync Desktop .EXE</span>
            </button>

            <button
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-full border border-red-300 bg-red-50 hover:bg-red-100 text-red-800 text-xs font-extrabold flex items-center gap-1.5 transition"
              title="Logout from Super Admin"
            >
              <Power className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Body Container */}
      <main className="max-w-7xl w-full mx-auto p-6 space-y-6 flex-1">
        {/* KPI Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-3xl p-5 border-2 border-[#CBD6BA] shadow-sm glidable-card space-y-2">
            <div className="flex items-center justify-between text-[#2D4530]">
              <span className="text-[11px] font-black uppercase tracking-wider">Total Hospitals</span>
              <Building2 className="w-4 h-4 text-[#1D3B23]" />
            </div>
            <div className="text-3xl font-black text-[#111D12] tracking-tight">{stats.total}</div>
            <div className="text-[11px] font-bold text-[#2D4530] flex items-center gap-2">
              <span className="text-emerald-700 font-extrabold">{stats.active} Active</span>
              <span>&bull;</span>
              <span className="text-amber-800 font-extrabold">{stats.suspended} Suspended</span>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 border-2 border-[#CBD6BA] shadow-sm glidable-card space-y-2">
            <div className="flex items-center justify-between text-[#2D4530]">
              <span className="text-[11px] font-black uppercase tracking-wider">Plans Breakdown</span>
              <CreditCard className="w-4 h-4 text-[#1D3B23]" />
            </div>
            <div className="text-3xl font-black text-[#111D12] tracking-tight">{stats.enterprise} <span className="text-xs font-bold text-[#2D4530]">Enterprise</span></div>
            <div className="text-[11px] font-bold text-[#2D4530]">
              {stats.pro} Pro &bull; {stats.starter} Starter Tiers
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 border-2 border-[#CBD6BA] shadow-sm glidable-card space-y-2">
            <div className="flex items-center justify-between text-[#2D4530]">
              <span className="text-[11px] font-black uppercase tracking-wider">Platform Users</span>
              <Users className="w-4 h-4 text-[#1D3B23]" />
            </div>
            <div className="text-3xl font-black text-[#111D12] tracking-tight">{stats.totalUsers}</div>
            <div className="text-[11px] font-bold text-emerald-800">
              Active across all hospitals
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 border-2 border-[#CBD6BA] shadow-sm glidable-card space-y-2">
            <div className="flex items-center justify-between text-[#2D4530]">
              <span className="text-[11px] font-black uppercase tracking-wider">Security &amp; Compliance</span>
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="text-xl font-black text-emerald-800 tracking-tight flex items-center gap-1.5 mt-1">
              <Check className="w-5 h-5 text-emerald-700 stroke-[3]" />
              <span>Compliant</span>
            </div>
            <div className="text-[10px] font-bold text-[#2D4530]">
              NABH &amp; ABDM Standards Verified
            </div>
          </div>
        </div>

        {/* Platform Governance Section Header */}
        <div className="flex items-center justify-between border-b-2 border-[#CBD6BA] pb-3">
          <div className="flex items-center gap-2">
            <div className="px-5 py-2 rounded-full text-xs font-black bg-[#1D3B23] text-white shadow-sm">
              Hospitals &amp; Plan Governance ({hospitals.length})
            </div>
          </div>

          <div className="text-xs font-bold text-[#2D4530]">
            Platform Console &bull; Central Control Plane
          </div>
        </div>

        {/* Hospitals & Plan Governance */}
        <div className="space-y-4">
            {/* Search & Filters */}
            <div className="bg-white rounded-2xl p-4 border-2 border-[#CBD6BA] shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#2D4530]" />
                <input
                  type="text"
                  placeholder="Search hospitals by name, ID, city, license..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-10 pl-10 pr-4 bg-white border border-[#CBD6BA] rounded-xl text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="flex items-center gap-2 w-full md:w-auto">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="h-10 px-3 bg-white border border-[#CBD6BA] rounded-xl text-xs font-bold text-[#111D12]"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Active">Active Only</option>
                  <option value="Suspended">Suspended Only</option>
                </select>

                <select
                  value={filterPlan}
                  onChange={(e) => setFilterPlan(e.target.value)}
                  className="h-10 px-3 bg-white border border-[#CBD6BA] rounded-xl text-xs font-bold text-[#111D12]"
                >
                  <option value="ALL">All Plans</option>
                  <option value="Enterprise">Enterprise</option>
                  <option value="Pro">Pro</option>
                  <option value="Starter">Starter</option>
                </select>
              </div>
            </div>

            {/* Hospitals Table */}
            <div className="bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F4F6EA] border-b-2 border-[#CBD6BA] text-[11px] font-black uppercase text-[#111D12] tracking-wider">
                      <th className="py-3.5 px-5">Hospital Facility</th>
                      <th className="py-3.5 px-4">License / ABDM</th>
                      <th className="py-3.5 px-4">Branches &amp; Beds</th>
                      <th className="py-3.5 px-4">Plan Tier</th>
                      <th className="py-3.5 px-4">Account Status</th>
                      <th className="py-3.5 px-5 text-right">Super Admin Governance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#CBD6BA]/50 text-xs font-medium">
                    {filteredHospitals.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-[#2D4530]">
                          <Building2 className="w-8 h-8 text-[#789575] mx-auto mb-2 opacity-60" />
                          <div className="font-bold text-sm text-[#111D12]">No Hospital Facilities Found</div>
                          <p className="text-xs text-[#2D4530] mt-1 max-w-sm mx-auto">
                            All hospitals have been deleted or no facilities match your search filter. Click &quot;+ Onboard Hospital&quot; above to provision a facility.
                          </p>
                        </td>
                      </tr>
                    ) : (
                      filteredHospitals.map(hosp => {
                        const isSuspended = hosp.status === 'Suspended';
                        const hospCreds = credentials.filter(c => c.tenantId === hosp.id);

                        return (
                        <tr key={hosp.id} className="hover:bg-[#F9FAF4] transition">
                          <td className="py-4 px-5">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-[#E5E8CE] border border-[#CBD6BA] flex items-center justify-center text-lg shadow-xs">
                                {hosp.logo || '🏥'}
                              </div>
                              <div>
                                <div className="font-extrabold text-[#111D12] text-sm">{hosp.name}</div>
                                <div className="text-[10px] text-[#2D4530] font-mono">ID: {hosp.id} &bull; {hosp.type.toUpperCase()}</div>
                              </div>
                            </div>
                          </td>

                          <td className="py-4 px-4 font-mono text-[11px]">
                            <div className="font-bold text-[#111D12]">{hosp.licenseNumber}</div>
                            <div className="text-[#2D4530] text-[10px]">{hosp.abdmFacilityId}</div>
                          </td>

                          <td className="py-4 px-4">
                            <div className="font-bold text-[#111D12]">{hosp.branches?.length || 1} Branches</div>
                            <div className="text-[#2D4530] text-[11px]">
                              {hosp.branches?.[0]?.beds || 50} Beds &bull; {hospCreds.length} Staff Credentials
                            </div>
                          </td>

                          <td className="py-4 px-4">
                            <select
                              value={hosp.subscriptionPlan || 'Enterprise'}
                              onChange={(e) => handleUpdatePlan(hosp.id, e.target.value as SubscriptionPlan)}
                              className="h-8 px-2.5 rounded-lg border border-[#CBD6BA] bg-white text-xs font-black text-[#111D12]"
                            >
                              <option value="Starter">Starter</option>
                              <option value="Pro">Pro</option>
                              <option value="Enterprise">Enterprise</option>
                            </select>
                          </td>

                          <td className="py-4 px-4">
                            {isSuspended ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-900 border border-red-300 text-[11px] font-black uppercase">
                                <AlertTriangle className="w-3 h-3 text-red-700" />
                                <span>Suspended</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-950 border border-emerald-300 text-[11px] font-black uppercase">
                                <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                                <span>Active</span>
                              </span>
                            )}
                          </td>

                          <td className="py-4 px-5 text-right">
                            <div className="inline-flex items-center gap-2">
                              {/* Activate / Suspend Toggle */}
                              {isSuspended ? (
                                <button
                                  onClick={() => handleToggleHospitalStatus(hosp.id, hosp.status)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black transition shadow-xs"
                                >
                                  Activate
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleToggleHospitalStatus(hosp.id, hosp.status)}
                                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black transition shadow-xs"
                                >
                                  Suspend
                                </button>
                              )}

                              {/* Delete Hospital */}
                              <button
                                onClick={() => promptDeleteHospital(hosp.id, hosp.name)}
                                className="p-1.5 rounded-lg hover:bg-red-50 text-red-700 hover:text-red-900 transition"
                                title="Permanently delete hospital and tenant isolation data"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
      </main>

      {/* Modal 1: Onboard Hospital */}
      {isOnboardingOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/15 overflow-y-auto  animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white rounded-3xl border-2 border-[#1D3B23]/20 shadow-2xl p-6 space-y-4 glidable-card">
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#1D3B23] text-white flex items-center justify-center shadow-xs">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-black text-[#111D12] text-sm">Onboard New Hospital Facility</h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">Associate facility with platform plan and issue initial admin credentials</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOnboardingOpen(false)}
                className="text-[#2D4530] hover:text-[#111D12] font-black text-sm p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleOnboardSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-[#111D12]">Hospital Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apollo Multi-Speciality Medical Center"
                  value={newHospName}
                  onChange={(e) => setNewHospName(e.target.value)}
                  className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-black uppercase text-[#111D12]">Facility Type</label>
                  <select
                    value={newHospType}
                    onChange={(e) => setNewHospType(e.target.value as Tenant['type'])}
                    className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-2.5 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                  >
                    <option value="hospital">Hospital</option>
                    <option value="clinic">Clinic</option>
                    <option value="diagnostic">Diagnostic Center</option>
                    <option value="network">Hospital Network</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-black uppercase text-[#111D12]">Subscription Plan</label>
                  <select
                    value={newHospPlan}
                    onChange={(e) => setNewHospPlan(e.target.value as SubscriptionPlan)}
                    className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-2.5 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                  >
                    <option value="Enterprise">Enterprise Tier</option>
                    <option value="Pro">Pro Tier</option>
                    <option value="Starter">Starter Tier</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-black uppercase text-[#111D12]">City / Location</label>
                  <input
                    type="text"
                    placeholder="Bangalore, India"
                    value={newHospCity}
                    onChange={(e) => setNewHospCity(e.target.value)}
                    className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-black uppercase text-[#111D12]">License / Reg No.</label>
                  <input
                    type="text"
                    placeholder="REG-8820"
                    value={newHospLicense}
                    onChange={(e) => setNewHospLicense(e.target.value)}
                    className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                  />
                </div>
              </div>

              <div className="p-3 bg-[#F4F6EA] rounded-2xl border border-[#CBD6BA] space-y-2">
                <span className="text-[11px] font-black uppercase text-[#111D12]">Initial Primary Admin Credentials for Hospital</span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="email"
                    required
                    placeholder="admin@hospital.com"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    className="w-full h-10 bg-white border border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Password (e.g. admin123)"
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    className="w-full h-10 bg-white border border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-11 rounded-full bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition glidable"
              >
                <span>Onboard Hospital &amp; Issue Primary Admin</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Issue Credential to an Associated Hospital */}
      {isCredModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/15 overflow-y-auto  animate-in fade-in">
          <div className="relative w-full max-w-md bg-white rounded-3xl border-2 border-[#1D3B23]/20 shadow-2xl p-6 space-y-4 glidable-card">
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#1D3B23] text-white flex items-center justify-center shadow-xs">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-black text-[#111D12] text-sm">Issue Hospital Credential</h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">Create staff or admin login for an associated hospital</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCredModalOpen(false)}
                className="text-[#2D4530] hover:text-[#111D12] font-black text-sm p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleIssueCredentialSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-[#111D12]">Target Hospital Facility *</label>
                <select
                  required
                  value={selectedHospitalId}
                  onChange={(e) => setSelectedHospitalId(e.target.value)}
                  className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-bold focus:outline-none focus:border-[#1D3B23]"
                >
                  <option value="" disabled>-- Select Hospital --</option>
                  {hospitals.map(h => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.status || 'Active'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-[#111D12]">Role Assignment *</label>
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as UserRole)}
                  className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-bold focus:outline-none focus:border-[#1D3B23]"
                >
                  <option value="admin">Primary Hospital Administrator</option>
                  <option value="doctor">Medical Specialist / Consultant</option>
                  <option value="nurse">Staff Nurse / Inpatient Ward</option>
                  <option value="receptionist">Front Desk Triage Officer</option>
                  <option value="pharmacist">Chief Pharmacist</option>
                  <option value="lab_tech">Laboratory Technologist</option>
                  <option value="accountant">Cashier &amp; Finance Accountant</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-[#111D12]">Staff Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Jennifer Smith"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-[#111D12]">Department</label>
                <input
                  type="text"
                  placeholder="e.g. Executive Governance"
                  value={staffDept}
                  onChange={(e) => setStaffDept(e.target.value)}
                  className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-[#111D12]">Login Email *</label>
                <input
                  type="email"
                  required
                  placeholder="staff@hospital.com"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black uppercase text-[#111D12]">Password *</label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="text-[10px] text-[#1D3B23] font-black hover:underline cursor-pointer"
                  >
                    ⚡ Auto-Generate
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="••••••••"
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-mono font-semibold focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              {/* HR Compensation & Leave Settings */}
              <div className="pt-2 border-t border-[#CBD6BA] space-y-2">
                <span className="text-[11px] font-black uppercase text-[#111D12] block">Compensation &amp; Leave Profile</span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-[#2D4530] block mb-0.5">Base Salary (₹)</label>
                    <input
                      type="number"
                      value={staffSalary}
                      onChange={(e) => setStaffSalary(e.target.value)}
                      className="w-full h-9 bg-white border border-[#CBD6BA] rounded-lg px-2 text-xs font-mono font-bold text-[#111D12]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[#2D4530] block mb-0.5">Leaves Taken (Days)</label>
                    <input
                      type="number"
                      value={staffLeavesTaken}
                      onChange={(e) => setStaffLeavesTaken(e.target.value)}
                      className="w-full h-9 bg-white border border-[#CBD6BA] rounded-lg px-2 text-xs font-mono text-[#111D12]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-[#2D4530] block mb-0.5">Bonus (₹)</label>
                    <input
                      type="number"
                      value={staffBonus}
                      onChange={(e) => setStaffBonus(e.target.value)}
                      className="w-full h-9 bg-white border border-[#CBD6BA] rounded-lg px-2 text-xs font-mono text-[#111D12]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[#2D4530] block mb-0.5">Deductions (₹)</label>
                    <input
                      type="number"
                      value={staffDeductions}
                      onChange={(e) => setStaffDeductions(e.target.value)}
                      className="w-full h-9 bg-white border border-[#CBD6BA] rounded-lg px-2 text-xs font-mono text-[#111D12]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-11 rounded-full bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition glidable cursor-pointer"
              >
                <span>Issue &amp; Save Credential</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Delete Hospital Facility Confirmation */}
      {hospToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/15 overflow-y-auto  animate-in fade-in">
          <div className="relative w-full max-w-sm bg-white rounded-3xl border-2 border-red-200 shadow-2xl p-6 space-y-4 glidable-card">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-red-100 border border-red-300 flex items-center justify-center text-red-700 flex-shrink-0">
                <Trash2 className="w-5 h-5 text-red-700" />
              </div>
              <div>
                <h3 className="font-display font-black text-[#111D12] text-sm">Delete Hospital Facility?</h3>
                <p className="text-[11px] text-[#2D4530] font-medium">Permanent deletion and credential cleanup</p>
              </div>
            </div>

            <p className="text-xs text-[#2D4530] leading-relaxed">
              Are you sure you want to permanently delete <strong className="text-[#111D12] font-black">{hospToDelete.name}</strong>?
              All associated tenant data, branch listings, and staff credentials will be permanently erased.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#CBD6BA]">
              <button
                type="button"
                onClick={() => setHospToDelete(null)}
                className="px-4 py-2 rounded-full border border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-[#E5E8CE] transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteHospital}
                className="px-4 py-2 rounded-full bg-red-700 hover:bg-red-800 text-white text-xs font-black shadow-sm transition glidable"
              >
                Yes, Delete Hospital
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
