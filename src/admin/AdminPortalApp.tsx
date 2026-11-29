import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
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
  Radio,
  Edit3
} from 'lucide-react';
import { Tenant, SubscriptionPlan, TenantAccountStatus, UserRole } from '../types';
import {
  getLocalHospitals,
  saveLocalHospitals,
  addLocalHospital,
  updateLocalHospital,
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
  pushSharedDb,
  publishNetworkRelease
} from '../lib/localAuth';
import {
  getSupabaseConfig,
  getSupabaseClient,
  fetchTenantsFromDb,
  upsertTenantInDb,
  upsertTenantImmediatelyInDb,
  deleteTenantFromDb,
  provisionHospitalStaffCredentials
} from '../lib/supabase';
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

  // Edit Hospital & Primary Admin Modal
  const [editingHospital, setEditingHospital] = useState<Tenant | null>(null);
  const [visibleCredPasswords, setVisibleCredPasswords] = useState<Record<string, boolean>>({});
  const [editHospName, setEditHospName] = useState('');
  const [editHospType, setEditHospType] = useState<Tenant['type']>('hospital');
  const [editHospPlan, setEditHospPlan] = useState<SubscriptionPlan>('Enterprise');
  const [editHospStatus, setEditHospStatus] = useState<TenantAccountStatus>('Active');
  const [editHospCity, setEditHospCity] = useState('');
  const [editHospLicense, setEditHospLicense] = useState('');
  const [editHospTagline, setEditHospTagline] = useState('');
  const [editHospLogo, setEditHospLogo] = useState('🏥');
  const [editHospBeds, setEditHospBeds] = useState('0');
  const [liveBedCounts, setLiveBedCounts] = useState<Record<string, number>>({});
  const [bedsLoadedFromCloud, setBedsLoadedFromCloud] = useState(false);
  const [editAdminName, setEditAdminName] = useState('');
  const [editAdminEmail, setEditAdminEmail] = useState('');
  const [editAdminPassword, setEditAdminPassword] = useState('');
  const [showEditAdminPassword, setShowEditAdminPassword] = useState(false);

  // SuperAdmin Update Notification Broadcaster
  const [isUpdateNoticeOpen, setIsUpdateNoticeOpen] = useState(false);
  const [updateNoticeVersion, setUpdateNoticeVersion] = useState('1.1.1');
  const [updateNoticeMessage, setUpdateNoticeMessage] = useState('');
  const [sentUpdateHistory, setSentUpdateHistory] = useState<{ id: string; version: string; message: string; sentAt: string }[]>(() => {
    try {
      const raw = localStorage.getItem('hospitalos_sent_update_history');
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  });

  useEffect(() => {
    // Clean up any legacy leaked beds in localStorage on admin.html
    try {
      if (!localStorage.getItem('hospitalos_admin_beds_clean_v1')) {
        const primaryVal = localStorage.getItem('hospital_beds__hosp-city-care');
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && k.startsWith('hospital_beds__') && k !== 'hospital_beds__hosp-city-care') {
            if (primaryVal && localStorage.getItem(k) === primaryVal) {
              localStorage.removeItem(k);
            }
          }
        }
        localStorage.removeItem('hospital_beds');
        localStorage.setItem('hospitalos_admin_beds_clean_v1', 'true');
      }
    } catch {}

    const loadLiveBedCounts = async () => {
      const client = getSupabaseClient();
      if (!client) return;
      try {
        const { data, error } = await client.from('beds').select('tenant_id');
        if (!error && Array.isArray(data)) {
          const counts: Record<string, number> = {};
          for (const row of data as { tenant_id?: string }[]) {
            if (row.tenant_id) {
              counts[row.tenant_id] = (counts[row.tenant_id] || 0) + 1;
            }
          }
          setLiveBedCounts(counts);
          setBedsLoadedFromCloud(true);
        }
      } catch {}
    };

    loadLiveBedCounts();

    // Live WebSocket subscription (zero-refresh ticker for hospitals, beds, and shared sync)
    const client = getSupabaseClient();
    let rtTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRealtimeRefresh = () => {
      if (rtTimer) clearTimeout(rtTimer);
      rtTimer = setTimeout(() => {
        loadLiveBedCounts();
        syncSharedDb().then(() => setRefreshKey(k => k + 1));
      }, 600);
    };

    const rtChannel = client
      ? client
          .channel('superadmin_live_ticker')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'tenants' }, scheduleRealtimeRefresh)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'beds' }, () => {
            if (rtTimer) clearTimeout(rtTimer);
            rtTimer = setTimeout(loadLiveBedCounts, 400);
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'system_events', filter: 'id=eq.hospitalos_shared_db_v1' }, scheduleRealtimeRefresh)
          .subscribe()
      : null;

    syncSharedDb().then(async () => {
      if (getSupabaseConfig().isConfigured) {
        try {
          const cloudTenants = await fetchTenantsFromDb();
          if (cloudTenants && cloudTenants.length > 0) {
            const local = getLocalHospitals();
            const map = new Map<string, Tenant>();
            for (const h of local) map.set(h.id, h);
            for (const h of cloudTenants) {
              if (!map.has(h.id)) map.set(h.id, h);
            }
            saveLocalHospitals(Array.from(map.values()));
          }
        } catch {}
      }
      setRefreshKey(k => k + 1);
    });

    return () => {
      if (rtTimer) clearTimeout(rtTimer);
      if (rtChannel && client) {
        try { client.removeChannel(rtChannel); } catch {}
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const getReadablePassword = (cred?: LocalCredential): string => {
    if (!cred) return 'Not issued';
    if (cred.plainPassword) return cred.plainPassword;
    if (cred.passwordHash && !cred.passwordHash.startsWith('v1$')) return cred.passwordHash;
    return 'Reset via Edit';
  };

  const handleCopyHospitalCredentials = (hospName: string, cred: LocalCredential) => {
    const pw = getReadablePassword(cred);
    const text = `Hospital: ${hospName}\nAdmin Name: ${cred.name}\nEmail: ${cred.email}\nPassword: ${pw}`;
    navigator.clipboard.writeText(text);
    showToast(`Copied admin credentials for ${hospName}!`);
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
    if (getSupabaseConfig().isConfigured) {
      const updatedHosp = getLocalHospitals().find(h => h.id === tenantId);
      if (updatedHosp) {
        upsertTenantImmediatelyInDb({ ...updatedHosp, status: newStatus }).catch(() => {});
      }
    }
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
    if (getSupabaseConfig().isConfigured) {
      deleteTenantFromDb(hospToDelete.id);
    }
    setRefreshKey(k => k + 1);
    showToast(`Hospital "${hospToDelete.name}" permanently deleted.`);
    setHospToDelete(null);
  };

  const openEditHospitalModal = (hosp: Tenant) => {
    const admin = credentials.find(c => c.tenantId === hosp.id && c.role === 'admin') || credentials.find(c => c.tenantId === hosp.id);
    setEditingHospital(hosp);
    setEditHospName(hosp.name);
    setEditHospType(hosp.type || 'hospital');
    setEditHospPlan(hosp.subscriptionPlan || 'Enterprise');
    setEditHospStatus(hosp.status || 'Active');
    setEditHospCity(hosp.branches?.[0]?.city || 'Metropolis');
    setEditHospLicense(hosp.licenseNumber || '');
    setEditHospTagline(hosp.tagline || '');
    setEditHospLogo(hosp.logo || '🏥');
    setEditHospBeds(String(hosp.branches?.[0]?.beds || 50));
    setEditAdminName(admin?.name || `${hosp.name} Administrator`);
    setEditAdminEmail(admin?.email || `admin@${hosp.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`);
    setEditAdminPassword('');
    setShowEditAdminPassword(false);
  };

  const handleGenerateEditPassword = () => {
    const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%';
    let res = '';
    for (let i = 0; i < 9; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setEditAdminPassword(`HospAdmin_${res}`);
    setShowEditAdminPassword(true);
  };

  const handleEditHospitalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHospital) return;
    if (!editHospName.trim() || !editAdminEmail.trim()) {
      showToast('Hospital name and Admin login email are required.');
      return;
    }

    const branches = editingHospital.branches && editingHospital.branches.length > 0
      ? editingHospital.branches.map((b, idx) => {
          if (idx === 0) {
            return {
              ...b,
              city: editHospCity.trim() || b.city,
              beds: parseInt(editHospBeds, 10) || b.beds
            };
          }
          return b;
        })
      : [{
          id: `br-${editingHospital.id}`,
          name: `${editHospName} Main Wing`,
          city: editHospCity.trim() || 'Metropolis',
          beds: parseInt(editHospBeds, 10) || 0,
          activeDoctors: 0
        }];

    const updated = updateLocalHospital(
      editingHospital.id,
      {
        name: editHospName.trim(),
        type: editHospType,
        subscriptionPlan: editHospPlan,
        status: editHospStatus,
        licenseNumber: editHospLicense.trim() || editingHospital.licenseNumber,
        tagline: editHospTagline.trim() || editingHospital.tagline,
        logo: editHospLogo.trim() || '🏥',
        branches
      },
      {
        name: editAdminName.trim(),
        email: editAdminEmail.trim().toLowerCase(),
        password: editAdminPassword.trim() || undefined
      }
    );

    if (updated && getSupabaseConfig().isConfigured) {
      upsertTenantInDb(updated);
      if (editAdminPassword.trim()) {
        provisionHospitalStaffCredentials({
          email: editAdminEmail.trim().toLowerCase(),
          password: editAdminPassword.trim(),
          tenantId: updated.id,
          role: 'admin'
        }).catch(() => {});
      }
    }

    setRefreshKey(k => k + 1);
    setEditingHospital(null);
    showToast(`Hospital "${editHospName}" and Primary Admin details successfully updated!`);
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
          beds: 0,
          activeDoctors: 0
        }
      ],
      subscriptionPlan: newHospPlan,
      licenseNumber: newHospLicense.trim() || `LIC-${Math.floor(1000 + Math.random() * 9000)}`,
      status: 'Active'
    });

    // 2. Issue initial Primary Admin Credentials
    addLocalCredential({
      email: newAdminEmail.trim().toLowerCase(),
      plainPassword: newAdminPassword.trim(),
      passwordHash: newAdminPassword.trim(),
      role: 'admin',
      tenantId: created.id,
      name: `${newHospName.trim()} Primary Admin`,
      department: 'Hospital Administration & Governance'
    });

    // 3. Sync new hospital & admin credentials to Supabase Cloud for cross-laptop login
    if (getSupabaseConfig().isConfigured) {
      upsertTenantImmediatelyInDb(created).then(() =>
        provisionHospitalStaffCredentials({
          email: newAdminEmail.trim().toLowerCase(),
          password: newAdminPassword.trim(),
          tenantId: created.id,
          role: 'admin'
        })
      ).then(res => {
        if (res.emailConfirmationRequired) {
          showToast(`Hospital "${created.name}" synced! Note: Confirm admin email in Supabase Auth for cloud login.`);
        } else if (res.error) {
          showToast(`Saved locally. Cloud sync note: ${res.error}`);
        }
      }).catch(() => {});
    }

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

  // Issue Primary Admin Credential Submit
  const handleIssueCredentialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHospitalId || !staffName.trim() || !staffEmail.trim() || !staffPassword.trim()) {
      showToast('Please fill in all required fields.');
      return;
    }

    const targetHosp = hospitals.find(h => h.id === selectedHospitalId);

    addLocalCredential({
      email: staffEmail.trim().toLowerCase(),
      plainPassword: staffPassword.trim(),
      passwordHash: staffPassword.trim(),
      role: 'admin',
      tenantId: selectedHospitalId,
      name: staffName.trim(),
      department: 'Hospital Administration & Governance',
      baseSalary: parseFloat(staffSalary) || 75000,
      leavesTaken: parseInt(staffLeavesTaken, 10) || 0,
      leaveAllowance: parseInt(staffLeaveAllowance, 10) || 24,
      bonuses: parseFloat(staffBonus) || 0,
      deductions: parseFloat(staffDeductions) || 0,
      salaryStatus: 'Paid'
    });

    // Sync Primary Admin credentials to Supabase Cloud for cross-laptop login
    if (getSupabaseConfig().isConfigured) {
      const syncPromise = targetHosp ? upsertTenantImmediatelyInDb(targetHosp) : Promise.resolve({});
      syncPromise.then(() =>
        provisionHospitalStaffCredentials({
          email: staffEmail.trim().toLowerCase(),
          password: staffPassword.trim(),
          tenantId: selectedHospitalId,
          role: 'admin'
        })
      ).then(res => {
        if (res.emailConfirmationRequired) {
          showToast(`Admin synced! Note: Confirm ${staffEmail} in Supabase Auth for cloud login.`);
        }
      }).catch(() => {});
    }

    setRefreshKey(k => k + 1);
    setIsCredModalOpen(false);
    showToast(`Primary Admin credential issued for ${staffName} (${targetHosp?.name || selectedHospitalId})!`);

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
      <div className="relative min-h-screen flex flex-col justify-between p-6 bg-[#F7F9F4] text-[#111D12] overflow-hidden select-none">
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
    <div className="min-h-screen bg-[#F7F9F4] text-[#111D12] flex flex-col font-sans select-none">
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
              <span>Issue Admin Credentials</span>
            </button>

            <button
              onClick={async () => {
                await pushSharedDb();
                showToast('Synchronized credentials & hospitals across Hospital Network.');
              }}
              className="px-3.5 py-2 rounded-full bg-[#E5E8CE] hover:bg-[#1D3B23] hover:text-white text-[#111D12] text-xs font-black tracking-wide flex items-center gap-1.5 transition glidable shadow-xs border border-[#CBD6BA]"
              title="Broadcast changes across hospital institutional network"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#1D3B23]" />
              <span>Sync Hospital Network</span>
            </button>

            <button
              onClick={() => setIsUpdateNoticeOpen(true)}
              className="px-3.5 py-2 rounded-full bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black tracking-wide flex items-center gap-1.5 transition glidable shadow-xs border border-white/20"
              title="Send update notification to Hospital Admin portals"
            >
              <Radio className="w-3.5 h-3.5 text-[#A3E635]" />
              <span>Send Update Notice</span>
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
                      <th className="py-3.5 px-4">Primary Admin &amp; Password</th>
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
                        <td colSpan={7} className="py-12 text-center text-[#2D4530]">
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
                        const primaryAdmin = hospCreds.find(c => c.role === 'admin') || hospCreds[0];
                        const isPwVisible = Boolean(visibleCredPasswords[hosp.id]);
                        const readablePw = getReadablePassword(primaryAdmin);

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

                          <td className="py-4 px-4">
                            {primaryAdmin ? (
                              <div className="space-y-1">
                                <div className="font-mono font-bold text-[11px] text-[#111D12]">{primaryAdmin.email}</div>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono font-black text-[11px] text-[#1D3B23] bg-[#F4F6EA] px-2 py-0.5 rounded-lg border border-[#CBD6BA]">
                                    {isPwVisible ? readablePw : '••••••••'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setVisibleCredPasswords(prev => ({ ...prev, [hosp.id]: !isPwVisible }))}
                                    className="p-1 rounded-md hover:bg-[#E5E8CE] text-[#2D4530] hover:text-[#111D12] transition cursor-pointer"
                                    title={isPwVisible ? 'Hide Password' : 'Show Password'}
                                  >
                                    {isPwVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyHospitalCredentials(hosp.name, primaryAdmin)}
                                    className="p-1 rounded-md hover:bg-[#E5E8CE] text-[#2D4530] hover:text-[#111D12] transition cursor-pointer"
                                    title="Copy Admin Email & Password"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedHospitalId(hosp.id);
                                  setIsCredModalOpen(true);
                                }}
                                className="text-[11px] font-bold text-[#1D3B23] underline cursor-pointer"
                              >
                                + Issue Admin Login
                              </button>
                            )}
                          </td>

                          <td className="py-4 px-4 font-mono text-[11px]">
                            <div className="font-bold text-[#111D12]">{hosp.licenseNumber}</div>
                            <div className="text-[#2D4530] text-[10px]">{hosp.abdmFacilityId}</div>
                          </td>

                          <td className="py-4 px-4">
                            <div className="font-bold text-[#111D12]">{hosp.branches?.length || 1} Branches</div>
                            <div className="text-[#2D4530] text-[11px]">
                              {(() => {
                                if (hospCreds.length === 0) return 0;
                                if (bedsLoadedFromCloud) return liveBedCounts[hosp.id] || 0;
                                try {
                                  const rawBeds = localStorage.getItem(`hospital_beds__${hosp.id}`);
                                  if (rawBeds) {
                                    const parsed = JSON.parse(rawBeds);
                                    if (Array.isArray(parsed)) {
                                      return parsed.filter((b: any) => b && b.id !== 'BED-101' && b.id !== 'BED-102').length;
                                    }
                                  }
                                } catch {}
                                return 0;
                              })()} Beds &bull; {hospCreds.length} Staff Credentials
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
                              {/* Edit Hospital & Admin */}
                              <button
                                onClick={() => openEditHospitalModal(hosp)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#1D3B23] text-[11px] font-black transition shadow-xs cursor-pointer"
                                title="Edit Hospital Facility & Change Primary Administrator"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>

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
      {isOnboardingOpen && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOnboardingOpen(false);
          }}
        >
          <div className="relative w-full max-w-lg max-h-[90vh] bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl flex flex-col my-auto overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-5 bg-gradient-to-r from-[#FAFBF6] via-white to-[#FAFBF6] border-b border-[#CBD6BA] flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#1D3B23] text-white flex items-center justify-center shadow-md">
                  <Building2 className="w-5 h-5 text-[#CBD6BA]" />
                </div>
                <div>
                  <h3 className="font-display font-black text-[#111D12] text-sm">Onboard New Hospital Facility</h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">Associate facility with platform plan and issue initial admin credentials</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOnboardingOpen(false)}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#111D12] flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleOnboardSubmit} className="flex-1 flex flex-col overflow-hidden">
              <div className="p-5 sm:p-6 space-y-3.5 overflow-y-auto flex-1">
                <div className="space-y-1">
                  <label className="text-[11px] font-black uppercase text-[#111D12]">Hospital Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. City Care Multispeciality Hospital"
                    value={newHospName}
                    onChange={(e) => setNewHospName(e.target.value)}
                    className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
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

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-black uppercase text-[#111D12]">City / Location</label>
                    <input
                      type="text"
                      placeholder="e.g. Hyderabad"
                      value={newHospCity}
                      onChange={(e) => setNewHospCity(e.target.value)}
                      className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-black uppercase text-[#111D12]">License / Reg No.</label>
                    <input
                      type="text"
                      placeholder="e.g. REG-CARE-8842"
                      value={newHospLicense}
                      onChange={(e) => setNewHospLicense(e.target.value)}
                      className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                </div>

                <div className="p-3.5 bg-[#FAFBF6] rounded-2xl border-2 border-[#CBD6BA] space-y-2">
                  <span className="text-[11px] font-black uppercase text-[#111D12] block">Initial Primary Admin Credentials for Hospital</span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] font-bold text-[#2D4530] block mb-0.5">Admin Email *</label>
                      <input
                        type="email"
                        required
                        placeholder="admin@hospital.com"
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        className="w-full h-10 bg-white border border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-[#2D4530] block mb-0.5">Admin Password *</label>
                      <input
                        type="text"
                        required
                        placeholder="Min 6 chars"
                        value={newAdminPassword}
                        onChange={(e) => setNewAdminPassword(e.target.value)}
                        className="w-full h-10 bg-white border border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-[#FAFBF6] border-t border-[#CBD6BA] flex items-center justify-end gap-3 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setIsOnboardingOpen(false)}
                  className="px-5 py-2.5 rounded-xl border-2 border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-gray-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs uppercase tracking-wider shadow-md transition cursor-pointer"
                >
                  <span>Onboard Hospital &amp; Issue Primary Admin</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal 2: Issue Credential to an Associated Hospital */}
      {isCredModalOpen && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCredModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-lg max-h-[90vh] bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl flex flex-col my-auto overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-[#FAFBF6] via-white to-[#FAFBF6] border-b border-[#CBD6BA] flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#1D3B23] text-white flex items-center justify-center shadow-md">
                  <KeyRound className="w-5 h-5 text-[#CBD6BA]" />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-[#111D12] text-base">Issue Primary Admin Credentials</h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">Provision master administrator login for an authorized hospital facility</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCredModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#111D12] flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <form onSubmit={handleIssueCredentialSubmit} className="flex-1 flex flex-col overflow-hidden">
              <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                {/* Target Hospital */}
                <div className="space-y-1">
                  <label className="text-[11px] font-black uppercase text-[#111D12]">Target Hospital Facility *</label>
                  <select
                    required
                    value={selectedHospitalId || hospitals[0]?.id || ''}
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

                {/* Locked Role: Primary Admin Only */}
                <div className="p-3.5 rounded-2xl bg-[#F5F7EC] border-2 border-[#CBD6BA] flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-black uppercase text-[#2D4530] tracking-wider block">Authorized Role &amp; Access Scope</span>
                    <span className="text-xs font-black text-[#111D12]">Primary Hospital Administrator</span>
                    <span className="text-[10px] text-[#2D4530] block">Full administrative governance desk, internal staff management &amp; forms studio</span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#1D3B23] text-white text-[10px] font-mono font-black uppercase tracking-wider flex-shrink-0">
                    Primary Admin Only
                  </span>
                </div>

                {/* Primary Admin Full Name */}
                <div className="space-y-1">
                  <label className="text-[11px] font-black uppercase text-[#111D12]">Primary Admin Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Aarav Sharma (Chief Medical Administrator)"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                  />
                </div>

                {/* Admin Login Email */}
                <div className="space-y-1">
                  <label className="text-[11px] font-black uppercase text-[#111D12]">Admin Login Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. admin@hospital.com"
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                  />
                </div>

                {/* Password with Auto-Generate */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-black uppercase text-[#111D12]">Admin Password *</label>
                    <button
                      type="button"
                      onClick={handleGeneratePassword}
                      className="text-[10px] text-[#1D3B23] font-black hover:underline cursor-pointer flex items-center gap-1"
                    >
                      ⚡ Auto-Generate
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Enter password or click auto-generate"
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-mono font-bold focus:outline-none focus:border-[#1D3B23]"
                  />
                </div>

                {/* HR Compensation & Leave Settings */}
                <div className="p-3.5 bg-[#FAFBF6] rounded-2xl border-2 border-[#CBD6BA] space-y-3">
                  <span className="text-[11px] font-black uppercase text-[#111D12] block">Compensation &amp; Leave Profile</span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] font-bold text-[#2D4530] block mb-0.5">Base Salary (₹)</label>
                      <input
                        type="number"
                        value={staffSalary}
                        onChange={(e) => setStaffSalary(e.target.value)}
                        className="w-full h-9 bg-white border border-[#CBD6BA] rounded-lg px-2.5 text-xs font-mono font-bold text-[#111D12]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-[#2D4530] block mb-0.5">Leaves Taken (Days)</label>
                      <input
                        type="number"
                        value={staffLeavesTaken}
                        onChange={(e) => setStaffLeavesTaken(e.target.value)}
                        className="w-full h-9 bg-white border border-[#CBD6BA] rounded-lg px-2.5 text-xs font-mono text-[#111D12]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] font-bold text-[#2D4530] block mb-0.5">Bonus (₹)</label>
                      <input
                        type="number"
                        value={staffBonus}
                        onChange={(e) => setStaffBonus(e.target.value)}
                        className="w-full h-9 bg-white border border-[#CBD6BA] rounded-lg px-2.5 text-xs font-mono text-[#111D12]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-[#2D4530] block mb-0.5">Deductions (₹)</label>
                      <input
                        type="number"
                        value={staffDeductions}
                        onChange={(e) => setStaffDeductions(e.target.value)}
                        className="w-full h-9 bg-white border border-[#CBD6BA] rounded-lg px-2.5 text-xs font-mono text-[#111D12]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Fixed Footer */}
              <div className="p-4 bg-[#FAFBF6] border-t border-[#CBD6BA] flex items-center justify-end gap-3 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setIsCredModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border-2 border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-gray-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs uppercase tracking-wider shadow-md transition cursor-pointer"
                >
                  <span>Issue Primary Admin Credentials</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal 3: Delete Hospital Facility Confirmation */}
      {hospToDelete && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHospToDelete(null);
          }}
        >
          <div className="relative w-full max-w-sm bg-white rounded-3xl border-2 border-red-200 shadow-2xl p-6 space-y-4 my-auto">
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
                className="px-4 py-2 rounded-full border border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-[#E5E8CE] transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteHospital}
                className="px-4 py-2 rounded-full bg-red-700 hover:bg-red-800 text-white text-xs font-black shadow-sm transition cursor-pointer"
              >
                Yes, Delete Hospital
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal 4: Edit Hospital Details & Change Primary Admin */}
      {editingHospital && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingHospital(null);
          }}
        >
          <div className="relative w-full max-w-xl max-h-[90vh] bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl flex flex-col my-auto overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-[#FAFBF6] via-white to-[#FAFBF6] border-b border-[#CBD6BA] flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#1D3B23] text-white flex items-center justify-center shadow-md">
                  <Edit3 className="w-5 h-5 text-[#CBD6BA]" />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-[#111D12] text-base">Edit Hospital &amp; Admin</h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">
                    Facility ID: <span className="font-mono font-bold text-[#1D3B23]">{editingHospital.id}</span> &bull; Update facility profile or change administrator
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingHospital(null)}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#111D12] flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleEditHospitalSubmit} className="flex-1 flex flex-col overflow-hidden">
              <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
                {/* SECTION 1: FACILITY PROFILE */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 pb-1.5 border-b border-[#CBD6BA]/60">
                    <Building2 className="w-4 h-4 text-[#1D3B23]" />
                    <h4 className="text-xs font-black uppercase text-[#111D12] tracking-wider">
                      Hospital Facility Information
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] font-black uppercase text-[#111D12]">Hospital Name *</label>
                      <input
                        type="text"
                        required
                        value={editHospName}
                        onChange={(e) => setEditHospName(e.target.value)}
                        className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                        placeholder="e.g. City Care Multispeciality Hospital"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-[#111D12]">Facility Type</label>
                      <select
                        value={editHospType}
                        onChange={(e) => setEditHospType(e.target.value as Tenant['type'])}
                        className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                      >
                        <option value="hospital">Hospital (Multispeciality)</option>
                        <option value="clinic">Clinic / Outpatient</option>
                        <option value="diagnostic">Diagnostic &amp; LIMS Center</option>
                        <option value="network">Hospital Healthcare Network</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-[#111D12]">Subscription Plan</label>
                      <select
                        value={editHospPlan}
                        onChange={(e) => setEditHospPlan(e.target.value as SubscriptionPlan)}
                        className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-bold focus:outline-none focus:border-[#1D3B23]"
                      >
                        <option value="Starter">Starter Tier</option>
                        <option value="Pro">Pro Tier</option>
                        <option value="Enterprise">Enterprise Tier</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-[#111D12]">Account Status</label>
                      <select
                        value={editHospStatus}
                        onChange={(e) => setEditHospStatus(e.target.value as TenantAccountStatus)}
                        className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-bold focus:outline-none focus:border-[#1D3B23]"
                      >
                        <option value="Active">Active (Operational)</option>
                        <option value="Suspended">Suspended (Access Blocked)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-[#111D12]">Primary City / Region</label>
                      <input
                        type="text"
                        value={editHospCity}
                        onChange={(e) => setEditHospCity(e.target.value)}
                        className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                        placeholder="e.g. Metropolis"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-[#111D12]">License / Registration No.</label>
                      <input
                        type="text"
                        value={editHospLicense}
                        onChange={(e) => setEditHospLicense(e.target.value)}
                        className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs font-mono text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                        placeholder="e.g. REG-MH-2026-9041"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-[#111D12]">Total Operational Beds</label>
                      <input
                        type="number"
                        min="1"
                        value={editHospBeds}
                        onChange={(e) => setEditHospBeds(e.target.value)}
                        className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs font-mono text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-[#111D12]">Logo Emoji</label>
                      <input
                        type="text"
                        value={editHospLogo}
                        onChange={(e) => setEditHospLogo(e.target.value)}
                        className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-center text-sm font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                        maxLength={4}
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-[11px] font-black uppercase text-[#111D12]">Facility Tagline</label>
                      <input
                        type="text"
                        value={editHospTagline}
                        onChange={(e) => setEditHospTagline(e.target.value)}
                        className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-medium focus:outline-none focus:border-[#1D3B23]"
                        placeholder="e.g. Autonomous Clinical Healthcare & Surgical Center"
                      />
                    </div>
                  </div>
                </div>

                {/* SECTION 2: PRIMARY ADMIN CREDENTIALS */}
                <div className="p-4 rounded-2xl bg-[#F7F9F2] border-2 border-[#CBD6BA] space-y-3.5">
                  <div className="flex items-center justify-between pb-2 border-b border-[#CBD6BA]/80">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#1D3B23]" />
                      <h4 className="text-xs font-black uppercase text-[#111D12] tracking-wider">
                        Primary Administrator (Change Admin)
                      </h4>
                    </div>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-950 border border-emerald-300">
                      Role: Admin
                    </span>
                  </div>

                  <p className="text-[11px] text-[#2D4530] font-medium leading-relaxed">
                    Update the hospital&apos;s primary governance administrator. Changing the email or password immediately updates the login credentials for this hospital workspace.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-[#111D12]">Admin Full Name *</label>
                      <input
                        type="text"
                        required
                        value={editAdminName}
                        onChange={(e) => setEditAdminName(e.target.value)}
                        className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] font-bold focus:outline-none focus:border-[#1D3B23]"
                        placeholder="Dr. Admin Name"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-[#111D12]">Admin Login Email *</label>
                      <input
                        type="email"
                        required
                        value={editAdminEmail}
                        onChange={(e) => setEditAdminEmail(e.target.value)}
                        className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs font-mono text-[#111D12] font-bold focus:outline-none focus:border-[#1D3B23]"
                        placeholder="admin@hospital.com"
                      />
                    </div>

                    <div className="sm:col-span-2 space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-black uppercase text-[#111D12]">
                          Change Password <span className="text-[10px] font-medium text-[#2D4530]">(Optional)</span>
                        </label>
                        <button
                          type="button"
                          onClick={handleGenerateEditPassword}
                          className="text-[10px] font-black text-[#1D3B23] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>Generate Secure Password</span>
                        </button>
                      </div>

                      <div className="relative">
                        <input
                          type={showEditAdminPassword ? 'text' : 'password'}
                          value={editAdminPassword}
                          onChange={(e) => setEditAdminPassword(e.target.value)}
                          placeholder="Leave blank to keep existing password, or enter new password"
                          className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl pl-3 pr-10 text-xs font-mono text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowEditAdminPassword(!showEditAdminPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                        >
                          {showEditAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      <p className="text-[10px] text-[#2D4530] mt-0.5">
                        If left blank, the existing password remains unchanged.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Fixed Footer */}
              <div className="p-4 bg-[#FAFBF6] border-t border-[#CBD6BA] flex items-center justify-end gap-3 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingHospital(null)}
                  className="px-5 py-2.5 rounded-xl border-2 border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-gray-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs uppercase tracking-wider shadow-md transition cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Hospital &amp; Admin Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal: Send Update Notification to Hospital Admin Portals */}
      {isUpdateNoticeOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setIsUpdateNoticeOpen(false); }}
        >
          <div className="bg-white rounded-3xl border border-[#CBD6BA] shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#CBD6BA] pb-3">
              <div className="flex items-center gap-2.5">
                <Radio className="w-5 h-5 text-[#1D3B23]" />
                <h3 className="font-display font-black text-base text-[#111D12]">
                  Send Update Notification
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsUpdateNoticeOpen(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!updateNoticeMessage.trim()) return;
                const payload = {
                  id: `upd-${Date.now()}`,
                  version: updateNoticeVersion.trim() || '1.1.1',
                  message: updateNoticeMessage.trim(),
                  sentAt: new Date().toISOString()
                };
                try {
                  localStorage.setItem('hospitalos_pending_update_notice', JSON.stringify(payload));
                  const nextHist = [payload, ...sentUpdateHistory].slice(0, 50);
                  setSentUpdateHistory(nextHist);
                  localStorage.setItem('hospitalos_sent_update_history', JSON.stringify(nextHist));
                  window.dispatchEvent(new CustomEvent('hospitalos:admin-update-notice', { detail: payload }));
                } catch {}
                await publishNetworkRelease({
                  version: payload.version,
                  releaseNotes: payload.message
                });
                const client = getSupabaseClient();
                if (client) {
                  const ch = client.channel('hospitalos_update_announcements');
                  ch.subscribe((st) => {
                    if (st === 'SUBSCRIBED') {
                      ch.send({ type: 'broadcast', event: 'update-announcement', payload });
                      setTimeout(() => { try { client.removeChannel(ch); } catch {} }, 1200);
                    }
                  });
                }
                setIsUpdateNoticeOpen(false);
                setUpdateNoticeMessage('');
                showToast(`Update notification (${payload.version}) sent to all Hospital Admin portals.`);
              }}
              className="space-y-3"
            >
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#111D12] uppercase">Release Version</label>
                <input
                  type="text"
                  required
                  value={updateNoticeVersion}
                  onChange={(e) => setUpdateNoticeVersion(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA] text-xs font-mono font-bold text-[#111D12]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#111D12] uppercase">Update Message</label>
                <textarea
                  required
                  rows={3}
                  value={updateNoticeMessage}
                  onChange={(e) => setUpdateNoticeMessage(e.target.value)}
                  placeholder="Describe the new update for Hospital Admins..."
                  className="w-full p-3 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA] text-xs font-medium text-[#111D12]"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsUpdateNoticeOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-[#CBD6BA] text-xs font-bold text-[#111D12] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black cursor-pointer"
                >
                  Send Notification
                </button>
              </div>
            </form>

            {/* Sent Update Notifications History */}
            <div className="pt-3 border-t border-[#CBD6BA] space-y-2">
              <span className="text-[10px] font-black uppercase text-[#2D4530] tracking-wider block">
                Sent Notifications History ({sentUpdateHistory.length})
              </span>
              {sentUpdateHistory.length === 0 ? (
                <p className="text-[11px] text-gray-400">No update notifications sent yet.</p>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5">
                  {sentUpdateHistory.map(h => (
                    <div key={h.id} className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/70 text-xs">
                      <div className="flex items-center justify-between font-bold text-[#1D3B23]">
                        <span>v{h.version}</span>
                        <span className="text-[10px] text-gray-500">{new Date(h.sentAt).toLocaleString()}</span>
                      </div>
                      <p className="text-[11px] text-[#111D12] mt-0.5">{h.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
