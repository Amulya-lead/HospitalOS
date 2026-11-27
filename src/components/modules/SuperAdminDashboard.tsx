import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldCheck,
  Building2,
  Search,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Trash2,
  KeyRound,
  X,
  Cloud,
  Zap,
  Radio,
  Send,
  RefreshCw,
  Sparkles,
  Layers,
  Edit3,
  Check,
  Eye,
  EyeOff,
  Copy
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { UserRole } from '../../types';
import {
  getLocalCredentials,
  resetLocalUserPassword,
  deleteLocalHospital,
  getNetworkRelease,
  publishNetworkRelease
} from '../../lib/localAuth';

export const SuperAdminDashboard: React.FC = () => {
  const {
    tenants,
    removeTenant,
    updateTenant,
    tenantMeta,
    updateTenantMeta,
    setActiveModule
  } = useHospitalOS();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Suspended'>('ALL');
  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Edit Hospital & Admin Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editHospName, setEditHospName] = useState('');
  const [editHospType, setEditHospType] = useState<string>('hospital');
  const [editHospPlan, setEditHospPlan] = useState<string>('Enterprise');
  const [editHospStatus, setEditHospStatus] = useState<string>('Active');
  const [editHospCity, setEditHospCity] = useState('');
  const [editHospLicense, setEditHospLicense] = useState('');
  const [editHospTagline, setEditHospTagline] = useState('');
  const [editHospBeds, setEditHospBeds] = useState('50');
  const [editAdminName, setEditAdminName] = useState('');
  const [editAdminEmail, setEditAdminEmail] = useState('');
  const [editAdminPassword, setEditAdminPassword] = useState('');
  const [showEditAdminPassword, setShowEditAdminPassword] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  // Password reset modal inside Super Admin
  const [isResetPwOpen, setIsResetPwOpen] = useState(false);
  const [resetAdminEmail, setResetAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');

  // Confirmation modal for Deactivation / Deletion
  const [deactivateTarget, setDeactivateTarget] = useState<any | null>(null);

  // Multi-Hospital Over-The-Air broadcast state
  const [networkRelease, setNetworkRelease] = useState(getNetworkRelease());
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [releaseVersion, setReleaseVersion] = useState(networkRelease.version || '1.1.0');
  const [releaseNotes, setReleaseNotes] = useState(
    networkRelease.releaseNotes ||
    'Dynamic Form Studio custom fields, Injections & IV Drip Desk, Pharmacy schemes pricing, and continuous real-time auto-backup.'
  );

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleBroadcastRelease = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsBroadcasting(true);
    try {
      const updated = await publishNetworkRelease({
        version: releaseVersion.trim() || '1.1.0',
        releaseNotes: releaseNotes.trim(),
        targetHospitals: 'ALL'
      });
      setNetworkRelease(updated);
      setIsBroadcastModalOpen(false);
      showToast(`🚀 Successfully broadcasted interface update v${updated.version}! All facilities will auto-update immediately.`);
    } catch {
      showToast('Error broadcasting update across network.');
    } finally {
      setIsBroadcasting(false);
    }
  };

  // All local registered credentials
  const allCredentials = useMemo(() => {
    return getLocalCredentials();
  }, [tenants]);

  // Enriched tenants list
  const enrichedTenants = useMemo(() => {
    return tenants.map(t => {
      const meta = tenantMeta[t.id] || {
        status: t.status || 'Active',
        createdAt: '2026-11-01'
      };

      const employees = allCredentials.filter(c => c.tenantId === t.id);
      const primaryAdmin = employees.find(c => c.role === 'admin') || {
        email: `admin@${t.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
        name: `${t.name} Primary Admin`,
        role: 'admin' as UserRole
      };

      return {
        ...t,
        meta,
        employees,
        employeeCount: employees.length > 0 ? employees.length : 1,
        branchCount: t.branches?.length || 1,
        primaryAdmin
      };
    });
  }, [tenants, tenantMeta, allCredentials]);

  const filteredHospitals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedTenants.filter(h => {
      const matchesSearch =
        !q ||
        h.name.toLowerCase().includes(q) ||
        h.id.toLowerCase().includes(q) ||
        h.primaryAdmin.email.toLowerCase().includes(q) ||
        (h.licenseNumber && h.licenseNumber.toLowerCase().includes(q));
      const matchesStatus = statusFilter === 'ALL' || h.meta.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [enrichedTenants, search, statusFilter]);

  const activeHospital = useMemo(() => {
    if (!selectedHospitalId && enrichedTenants.length > 0) return enrichedTenants[0];
    return enrichedTenants.find(h => h.id === selectedHospitalId) || enrichedTenants[0];
  }, [enrichedTenants, selectedHospitalId]);

  const openEditModal = (hosp: any) => {
    setEditHospName(hosp.name);
    setEditHospType(hosp.type || 'hospital');
    setEditHospPlan(hosp.subscriptionPlan || hosp.meta?.plan || 'Enterprise');
    setEditHospStatus(hosp.meta?.status || hosp.status || 'Active');
    setEditHospCity(hosp.branches?.[0]?.city || 'Metropolis');
    setEditHospLicense(hosp.licenseNumber || '');
    setEditHospTagline(hosp.tagline || '');
    setEditHospBeds(String(hosp.branches?.[0]?.beds || 50));
    setEditAdminName(hosp.primaryAdmin?.name || `${hosp.name} Administrator`);
    setEditAdminEmail(hosp.primaryAdmin?.email || `admin@${hosp.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`);
    setEditAdminPassword('');
    setShowEditAdminPassword(false);
    setIsEditModalOpen(true);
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

  const handleSaveHospitalEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHospital) return;
    if (!editHospName.trim() || !editAdminEmail.trim()) {
      showToast('Hospital name and Admin email are required.');
      return;
    }

    const branches = activeHospital.branches && activeHospital.branches.length > 0
      ? activeHospital.branches.map((b: any, idx: number) => {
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
          id: `br-${activeHospital.id}`,
          name: `${editHospName} Main Wing`,
          city: editHospCity.trim() || 'Metropolis',
          beds: parseInt(editHospBeds, 10) || 50,
          activeDoctors: 12
        }];

    updateTenant(
      activeHospital.id,
      {
        name: editHospName.trim(),
        type: editHospType as any,
        subscriptionPlan: editHospPlan as any,
        status: editHospStatus as any,
        licenseNumber: editHospLicense.trim() || activeHospital.licenseNumber,
        tagline: editHospTagline.trim() || activeHospital.tagline,
        branches
      },
      {
        name: editAdminName.trim(),
        email: editAdminEmail.trim().toLowerCase(),
        password: editAdminPassword.trim() || undefined
      }
    );

    setIsEditModalOpen(false);
    showToast(`Updated "${editHospName}" and Primary Admin details successfully!`);
  };

  return (
    <div className="space-y-5 glide-enter">
      {/* Toast Alert */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-hospital-950 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 border border-hospital-800 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#39786B] flex-shrink-0" />
          <span className="text-xs font-semibold">{toast}</span>
          <button onClick={() => setToast(null)} className="text-hospital-600 hover:text-white ml-2 text-xs">
            ✕
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="workspace-banner p-6 sm:p-7 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15  border border-white/20 text-[11px] font-bold uppercase tracking-wider text-hospital-200">
            <ShieldCheck className="w-3.5 h-3.5 text-[#789575]" />
            <span>Platform Super Admin</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-white tracking-tight">
            Hospital Management &amp; Fleet Governance
          </h2>
          <p className="text-xs text-hospital-200/90 font-medium">
            Inspect registered hospital organizations, broadcast real-time over-the-air updates across all facilities, and control subscription tiers.
          </p>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MULTI-HOSPITAL FLEET & INTERFACE BROADCAST HUB
          ───────────────────────────────────────────────────────────── */}
      <div className="rounded-3xl bg-gradient-to-br from-[#062319] via-[#0D3829] to-[#1D3B23] p-6 sm:p-7 text-white shadow-xl shadow-[#062319]/20 border border-[#34D399]/25 relative overflow-hidden">
        <div className="absolute -top-16 -right-16 w-60 h-60 rounded-full bg-[#10B981]/15 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#34D399] text-xs font-mono font-bold tracking-wider uppercase border border-white/10">
              <Radio className="w-3.5 h-3.5 text-[#34D399] animate-pulse" />
              <span>Multi-Hospital Fleet Broadcast Hub • {tenants.length} Active {tenants.length === 1 ? 'Hospital' : 'Hospitals'}</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
              <span>Over-The-Air (OTA) Interface &amp; Feature Broadcast</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#34D399] text-[#062319] text-xs font-mono font-extrabold">
                v{networkRelease.version}
              </span>
            </h3>
            <p className="text-xs text-[#CBD6BA] max-w-2xl leading-relaxed">
              As Super Admin, any new functionality, custom form field, pricing scheme, or interface enhancement you publish here will automatically propagate and update across all registered hospital organizations without individual redeployments.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-white/80">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" />
                <strong>{tenants.length} of {tenants.length} Facilities Connected &amp; Synced</strong>
              </span>
              <span>•</span>
              <span className="font-mono">Last Broadcast: {new Date(networkRelease.releaseDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
            <button
              onClick={() => setIsBroadcastModalOpen(true)}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#34D399] hover:bg-[#6EE7B7] text-[#062319] font-black text-xs shadow-lg shadow-[#34D399]/25 hover:scale-105 active:scale-95 transition-all cursor-pointer"
            >
              <Send className="w-4 h-4 text-[#062319]" />
              <span>Broadcast Update to Fleet</span>
            </button>
            <button
              onClick={() => handleBroadcastRelease()}
              disabled={isBroadcasting}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/15 transition-all cursor-pointer disabled:opacity-50"
              title="Force re-sync current release to all hospitals"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#34D399] ${isBroadcasting ? 'animate-spin' : ''}`} />
              <span>Instant Sync</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#1D3B23]" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white border-2 border-[#CBD6BA] text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
          />
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-xs font-black text-[#111D12]">Filter Status:</span>
          <div className="inline-flex rounded-xl p-0.5 bg-[#E5E8CE] border border-[#CBD6BA]">
            {(['ALL', 'Active', 'Suspended'] as const).map(st => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-lg text-[11px] font-black transition ${statusFilter === st
                    ? 'bg-[#1D3B23] text-white shadow-xs'
                    : 'text-[#182C1B] hover:text-[#0E190F]'
                  }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Master Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Hospital Directory List (5 cols) */}
        <div className="lg:col-span-5 space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
          {filteredHospitals.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-xl border border-hospital-200 space-y-2">
              <Building2 className="w-8 h-8 mx-auto text-hospital-400" />
              <p className="text-xs font-bold text-hospital-800">No Hospitals Registered</p>
              <p className="text-[11px] text-hospital-600">
                New hospitals register on the login screen using "+ Register New Hospital".
              </p>
            </div>
          ) : (
            filteredHospitals.map(h => {
              const isSelected = activeHospital?.id === h.id;
              const isActive = h.meta.status === 'Active';

              return (
                <div
                  key={h.id}
                  onClick={() => setSelectedHospitalId(h.id)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all duration-150 ${isSelected
                      ? 'bg-[#1D4840]/5 border-[#1D4840] shadow-sm'
                      : 'bg-white hover:bg-hospital-50/70 border-hospital-200'
                    }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-[#1D4840] text-white font-bold text-xs flex items-center justify-center flex-shrink-0">
                        {h.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-hospital-950 leading-tight">{h.name}</h4>
                        <p className="text-[10px] text-hospital-700 font-mono">{h.id}</p>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${isActive
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}>
                      {h.meta.status}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 pt-2 border-t border-hospital-100 text-[11px]">
                    <div>
                      <p className="text-[10px] text-hospital-600">Staff Members</p>
                      <p className="font-bold text-hospital-900">{h.employeeCount} Accounts</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-hospital-600">Primary Admin</p>
                      <p className="font-bold text-hospital-900 truncate">{h.primaryAdmin.email}</p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Hospital Controls Panel (7 cols) */}
        <div className="lg:col-span-7">
          {activeHospital ? (
            <div className="bg-white rounded-xl border border-hospital-200 p-6 space-y-6 shadow-sm">
              {/* Header and Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-hospital-100">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#1D4840] text-white font-extrabold text-base flex items-center justify-center flex-shrink-0 shadow-sm">
                    {activeHospital.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-hospital-950 text-base">{activeHospital.name}</h3>
                    <p className="text-xs text-hospital-700 font-mono">
                      ID: {activeHospital.id} &bull; Reg: {activeHospital.licenseNumber || 'REG-PENDING'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Edit Hospital & Admin Details */}
                  <button
                    onClick={() => openEditModal(activeHospital)}
                    className="px-3 py-2 rounded-lg bg-[#1D4840]/10 hover:bg-[#1D4840]/20 border border-[#1D4840]/30 text-[#1D4840] text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                    title="Edit hospital details and change primary administrator"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Details &amp; Admin</span>
                  </button>

                  {activeHospital.meta.status === 'Active' ? (
                    <button
                      onClick={() => {
                        updateTenantMeta(activeHospital.id, { status: 'Suspended' });
                        showToast(`Suspended ${activeHospital.name}. Hospital access is blocked.`);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 transition"
                    >
                      <PauseCircle className="w-3.5 h-3.5" />
                      <span>Suspend Hospital</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        updateTenantMeta(activeHospital.id, { status: 'Active' });
                        showToast(`Activated ${activeHospital.name}. Normal hospital access restored.`);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5 transition"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>Activate Hospital</span>
                    </button>
                  )}

                  <button
                    onClick={() => setDeactivateTarget(activeHospital)}
                    className="px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-800 text-xs font-bold inline-flex items-center gap-1.5 transition"
                    title="Deactivate and delete hospital"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Deactivate</span>
                  </button>
                </div>
              </div>

              {/* Primary Admin Details */}
              <div className="p-4 rounded-xl bg-hospital-50/70 border border-hospital-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#1D4840]" />
                    <h4 className="text-xs font-bold text-hospital-950 uppercase tracking-wider">
                      Hospital Primary Admin Account
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditModal(activeHospital)}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-hospital-100 border border-hospital-300 text-[11px] font-bold text-hospital-900 transition flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit Admin</span>
                    </button>
                    <button
                      onClick={() => {
                        setResetAdminEmail(activeHospital.primaryAdmin.email);
                        setNewAdminPassword('');
                        setIsResetPwOpen(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-hospital-100 border border-hospital-300 text-[11px] font-bold text-hospital-900 transition cursor-pointer"
                    >
                      Reset Password
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-[11px] text-hospital-600 block">Owner / Admin Name:</span>
                    <span className="font-bold text-hospital-950">{activeHospital.primaryAdmin.name}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-hospital-600 block">Login Email:</span>
                    <span className="font-mono font-bold text-hospital-950">{activeHospital.primaryAdmin.email}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-hospital-600 block">Admin Password:</span>
                    {(() => {
                      const pa: any = activeHospital.primaryAdmin;
                      const pw = pa.plainPassword || (pa.passwordHash && !String(pa.passwordHash).startsWith('v1$') ? pa.passwordHash : 'Reset to view');
                      const isShown = Boolean(visiblePasswords[pa.email]);
                      return (
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono font-bold text-[#1D4840] bg-white px-2 py-0.5 rounded-md border border-hospital-200">
                            {isShown ? pw : '••••••••'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setVisiblePasswords(prev => ({ ...prev, [pa.email]: !isShown }))}
                            className="p-1 rounded hover:bg-hospital-200/60 text-hospital-700 cursor-pointer"
                            title={isShown ? 'Hide Password' : 'Show Password'}
                          >
                            {isShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(`Hospital: ${activeHospital.name}\nEmail: ${pa.email}\nPassword: ${pw}`);
                              showToast(`Copied credentials for ${pa.email}`);
                            }}
                            className="p-1 rounded hover:bg-hospital-200/60 text-hospital-700 cursor-pointer"
                            title="Copy Login Credentials"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* All Hospital Credentials & Passwords */}
              <div className="p-4 rounded-xl bg-white border border-hospital-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-hospital-950 uppercase tracking-wider">
                    All Registered Credentials ({activeHospital.employees?.length || 0})
                  </h4>
                </div>
                {(!activeHospital.employees || activeHospital.employees.length === 0) ? (
                  <p className="text-[11px] text-hospital-600">No credentials registered for this hospital yet.</p>
                ) : (
                  <div className="divide-y divide-hospital-100 max-h-56 overflow-y-auto">
                    {activeHospital.employees.map((cred: any) => {
                      const pw = cred.plainPassword || (cred.passwordHash && !String(cred.passwordHash).startsWith('v1$') ? cred.passwordHash : 'Reset to view');
                      const isShown = Boolean(visiblePasswords[cred.email]);
                      return (
                        <div key={cred.email} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <span className="font-bold text-hospital-950">{cred.name}</span>
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-hospital-100 text-[10px] font-bold uppercase text-hospital-800">{cred.role}</span>
                            <div className="font-mono text-[11px] text-hospital-700">{cred.email}</div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-[#1D4840] bg-hospital-50 px-2 py-0.5 rounded border border-hospital-200 text-[11px]">
                              {isShown ? pw : '••••••••'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setVisiblePasswords(prev => ({ ...prev, [cred.email]: !isShown }))}
                              className="p-1 rounded hover:bg-hospital-100 text-hospital-700 cursor-pointer"
                              title={isShown ? 'Hide Password' : 'Show Password'}
                            >
                              {isShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(`Hospital: ${activeHospital.name}\nRole: ${cred.role}\nEmail: ${cred.email}\nPassword: ${pw}`);
                                showToast(`Copied login for ${cred.email}`);
                              }}
                              className="p-1 rounded hover:bg-hospital-100 text-hospital-700 cursor-pointer"
                              title="Copy Credentials"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Status Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-hospital-50 border border-hospital-200">
                  <p className="text-[10px] text-hospital-600 uppercase font-semibold">Account Status</p>
                  <p className={`mt-1 font-bold ${activeHospital.meta.status === 'Active' ? 'text-emerald-800' : 'text-rose-800'}`}>
                    {activeHospital.meta.status}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-hospital-50 border border-hospital-200">
                  <p className="text-[10px] text-hospital-600 uppercase font-semibold">Registered Staff</p>
                  <p className="mt-1 font-bold text-hospital-950">{activeHospital.employeeCount} Accounts</p>
                </div>

                <div className="p-3 rounded-lg bg-hospital-50 border border-hospital-200">
                  <p className="text-[10px] text-hospital-600 uppercase font-semibold">Campuses / Branches</p>
                  <p className="mt-1 font-bold text-hospital-950">{activeHospital.branchCount} Facility</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center bg-white rounded-xl border border-hospital-200 space-y-2">
              <Building2 className="w-10 h-10 mx-auto text-hospital-300" />
              <p className="text-xs font-bold text-hospital-800">No Hospital Selected</p>
              <p className="text-[11px] text-hospital-600">
                Register a new hospital organization from the login screen to begin managing facilities.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Broadcast Multi-Hospital Update */}
      {isBroadcastModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 sm:p-7 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b-2 border-[#CBD6BA]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#062319] text-[#34D399] flex items-center justify-center shadow-md">
                  <Radio className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h4 className="font-display font-extrabold text-[#111D12] text-base">
                    Multi-Hospital Release Broadcast Hub
                  </h4>
                  <p className="text-[11px] text-[#2D4530] font-semibold">
                    Target: All {tenants.length} Licensed {tenants.length === 1 ? 'Hospital' : 'Hospitals'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsBroadcastModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-gray-100 text-[#111D12] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBroadcastRelease} className="space-y-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA] space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#111D12]">
                  <span>Connected Fleet Status:</span>
                  <span className="text-[#1D3B23] font-mono font-black">{tenants.length} Active {tenants.length === 1 ? 'Facility' : 'Facilities'}</span>
                </div>
                <div className="flex flex-col gap-1 text-[10px] text-[#2D4530] font-medium">
                  {tenants.map(t => (
                    <span key={t.id}>• {t.name} ({t.id})</span>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#111D12] block mb-1">
                  Release Version Number <span className="text-rose-600 font-bold">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 1.2.0"
                  value={releaseVersion}
                  onChange={e => setReleaseVersion(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#CBD6BA] text-xs font-mono font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#111D12] block mb-1">
                  Release Notes &amp; Features Summary <span className="text-rose-600 font-bold">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe newly added extensions, modules, custom fields, or pricing rules..."
                  value={releaseNotes}
                  onChange={e => setReleaseNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#CBD6BA] text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23] resize-none"
                />
              </div>

              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>Zero-Downtime Instant Sync:</strong> Hospital admins and medical staff will automatically receive this update and see their app update instantly without losing local records.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setIsBroadcastModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border-2 border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-gray-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBroadcasting}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#062319] hover:bg-[#0D3829] text-[#34D399] font-black text-xs shadow-lg transition cursor-pointer disabled:opacity-50"
                >
                  {isBroadcasting ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-[#34D399]" />
                  ) : (
                    <Send className="w-4 h-4 text-[#34D399]" />
                  )}
                  <span>{isBroadcasting ? 'Broadcasting...' : 'Broadcast to Fleet Now'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal: Reset Primary Admin Password */}
      {isResetPwOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="relative w-full max-w-sm bg-white rounded-2xl border border-hospital-200 shadow-modal p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-hospital-100">
              <h4 className="font-display font-bold text-hospital-950 text-sm">Reset Admin Password</h4>
              <button onClick={() => setIsResetPwOpen(false)} className="text-hospital-600 hover:text-hospital-950 text-xs">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={e => {
                e.preventDefault();
                if (!resetAdminEmail || !newAdminPassword) return;
                const ok = resetLocalUserPassword(resetAdminEmail, newAdminPassword);
                if (ok) {
                  showToast(`Password updated for ${resetAdminEmail}.`);
                  setIsResetPwOpen(false);
                } else {
                  showToast(`Could not find admin user ${resetAdminEmail}.`);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="text-[11px] font-semibold text-hospital-800 block mb-1">Admin Email</label>
                <input
                  type="email"
                  disabled
                  value={resetAdminEmail}
                  className="w-full px-3 py-2 rounded-lg bg-hospital-50 border border-hospital-300 text-hospital-700 font-mono"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-hospital-800 block mb-1">New Password (min 6 chars)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newAdminPassword}
                  onChange={e => setNewAdminPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-hospital-300 text-hospital-950 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsResetPwOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-hospital-300 text-hospital-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#1D4840] hover:bg-[#10221F] text-white font-bold"
                >
                  Save Password
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal: Permanently Deactivate & Delete Hospital */}
      {deactivateTarget && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="relative w-full max-w-md bg-white rounded-2xl border border-rose-200 shadow-modal p-6 space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-hospital-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center flex-shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-display font-bold text-hospital-950 text-sm">Deactivate &amp; Delete Hospital</h4>
                  <p className="text-[11px] text-hospital-700">Permanent organization removal</p>
                </div>
              </div>
              <button
                onClick={() => setDeactivateTarget(null)}
                className="text-hospital-600 hover:text-hospital-950 text-xs"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-hospital-800 leading-relaxed">
              <p>
                Are you sure you want to permanently deactivate and delete{' '}
                <strong className="text-hospital-950 font-bold">{deactivateTarget.name}</strong> ({deactivateTarget.id})?
              </p>
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[11px] space-y-1">
                <p className="font-bold">This action cannot be undone:</p>
                <ul className="list-disc list-inside space-y-0.5 text-rose-800">
                  <li>Hospital organization will be removed immediately.</li>
                  <li>Primary admin and all staff logins for this hospital will be revoked.</li>
                  <li>All local data and storage associated with this hospital will be wiped.</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeactivateTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-hospital-300 text-hospital-800 text-xs font-semibold hover:bg-hospital-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteLocalHospital(deactivateTarget.id);
                  removeTenant(deactivateTarget.id);
                  setSelectedHospitalId(null);
                  showToast(`Successfully deactivated and deleted ${deactivateTarget.name}.`);
                  setDeactivateTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold transition shadow-xs"
              >
                Permanently Deactivate &amp; Delete
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal: Edit Hospital Details & Change Primary Admin */}
      {isEditModalOpen && activeHospital && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsEditModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-xl max-h-[90vh] bg-white rounded-3xl border border-hospital-200 shadow-2xl flex flex-col my-auto overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-hospital-50 via-white to-hospital-50 border-b border-hospital-200 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#1D4840] text-white flex items-center justify-center shadow-md">
                  <Edit3 className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-hospital-950 text-base">
                    Edit Hospital Facility &amp; Admin
                  </h3>
                  <p className="text-[11px] text-hospital-700 font-medium">
                    ID: <span className="font-mono font-bold text-[#1D4840]">{activeHospital.id}</span> &bull; Modify governance profile or change primary administrator
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-hospital-900 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleSaveHospitalEdit} className="flex-1 flex flex-col overflow-hidden">
              <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 text-xs">
                {/* SECTION 1: FACILITY PROFILE */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 pb-1.5 border-b border-hospital-100">
                    <Building2 className="w-4 h-4 text-[#1D4840]" />
                    <h4 className="text-xs font-black uppercase text-hospital-950 tracking-wider">
                      Hospital Facility Information
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] font-black uppercase text-hospital-900">Hospital Name *</label>
                      <input
                        type="text"
                        required
                        value={editHospName}
                        onChange={(e) => setEditHospName(e.target.value)}
                        className="w-full h-10 bg-white border border-hospital-300 rounded-xl px-3 text-xs text-hospital-950 font-semibold focus:outline-none focus:border-[#1D4840]"
                        placeholder="e.g. City Care Multispeciality Hospital"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-hospital-900">Facility Type</label>
                      <select
                        value={editHospType}
                        onChange={(e) => setEditHospType(e.target.value)}
                        className="w-full h-10 bg-white border border-hospital-300 rounded-xl px-3 text-xs text-hospital-950 font-semibold focus:outline-none focus:border-[#1D4840]"
                      >
                        <option value="hospital">Hospital (Multispeciality)</option>
                        <option value="clinic">Clinic / Outpatient</option>
                        <option value="diagnostic">Diagnostic &amp; LIMS Center</option>
                        <option value="network">Hospital Healthcare Network</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-hospital-900">Subscription Plan</label>
                      <select
                        value={editHospPlan}
                        onChange={(e) => setEditHospPlan(e.target.value)}
                        className="w-full h-10 bg-white border border-hospital-300 rounded-xl px-3 text-xs text-hospital-950 font-bold focus:outline-none focus:border-[#1D4840]"
                      >
                        <option value="Starter">Starter Tier</option>
                        <option value="Pro">Pro Tier</option>
                        <option value="Enterprise">Enterprise Tier</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-hospital-900">Account Status</label>
                      <select
                        value={editHospStatus}
                        onChange={(e) => setEditHospStatus(e.target.value)}
                        className="w-full h-10 bg-white border border-hospital-300 rounded-xl px-3 text-xs text-hospital-950 font-bold focus:outline-none focus:border-[#1D4840]"
                      >
                        <option value="Active">Active (Operational)</option>
                        <option value="Suspended">Suspended (Access Blocked)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-hospital-900">Primary City / Region</label>
                      <input
                        type="text"
                        value={editHospCity}
                        onChange={(e) => setEditHospCity(e.target.value)}
                        className="w-full h-10 bg-white border border-hospital-300 rounded-xl px-3 text-xs text-hospital-950 font-semibold focus:outline-none focus:border-[#1D4840]"
                        placeholder="e.g. Metropolis"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-hospital-900">License / Reg Number</label>
                      <input
                        type="text"
                        value={editHospLicense}
                        onChange={(e) => setEditHospLicense(e.target.value)}
                        className="w-full h-10 bg-white border border-hospital-300 rounded-xl px-3 text-xs font-mono text-hospital-950 font-semibold focus:outline-none focus:border-[#1D4840]"
                        placeholder="e.g. REG-MH-2026-9041"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-hospital-900">Total Operational Beds</label>
                      <input
                        type="number"
                        min="1"
                        value={editHospBeds}
                        onChange={(e) => setEditHospBeds(e.target.value)}
                        className="w-full h-10 bg-white border border-hospital-300 rounded-xl px-3 text-xs font-mono text-hospital-950 font-semibold focus:outline-none focus:border-[#1D4840]"
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-[11px] font-black uppercase text-hospital-900">Facility Tagline</label>
                      <input
                        type="text"
                        value={editHospTagline}
                        onChange={(e) => setEditHospTagline(e.target.value)}
                        className="w-full h-10 bg-white border border-hospital-300 rounded-xl px-3 text-xs text-hospital-950 font-medium focus:outline-none focus:border-[#1D4840]"
                        placeholder="e.g. Autonomous Clinical Healthcare & Surgical Center"
                      />
                    </div>
                  </div>
                </div>

                {/* SECTION 2: PRIMARY ADMIN CREDENTIALS */}
                <div className="p-4 rounded-2xl bg-hospital-50 border border-hospital-200 space-y-3.5">
                  <div className="flex items-center justify-between pb-2 border-b border-hospital-200">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#1D4840]" />
                      <h4 className="text-xs font-black uppercase text-hospital-950 tracking-wider">
                        Primary Administrator (Change Admin)
                      </h4>
                    </div>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-950 border border-emerald-300">
                      Role: Admin
                    </span>
                  </div>

                  <p className="text-[11px] text-hospital-700 font-medium leading-relaxed">
                    Update the hospital&apos;s primary governance administrator. Changing the email or password immediately updates the login credentials for this hospital workspace.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-hospital-900">Admin Full Name *</label>
                      <input
                        type="text"
                        required
                        value={editAdminName}
                        onChange={(e) => setEditAdminName(e.target.value)}
                        className="w-full h-10 bg-white border border-hospital-300 rounded-xl px-3 text-xs text-hospital-950 font-bold focus:outline-none focus:border-[#1D4840]"
                        placeholder="Dr. Admin Name"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-hospital-900">Admin Login Email *</label>
                      <input
                        type="email"
                        required
                        value={editAdminEmail}
                        onChange={(e) => setEditAdminEmail(e.target.value)}
                        className="w-full h-10 bg-white border border-hospital-300 rounded-xl px-3 text-xs font-mono text-hospital-950 font-bold focus:outline-none focus:border-[#1D4840]"
                        placeholder="admin@hospital.com"
                      />
                    </div>

                    <div className="sm:col-span-2 space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-black uppercase text-hospital-900">
                          Change Password <span className="text-[10px] font-medium text-hospital-600">(Optional)</span>
                        </label>
                        <button
                          type="button"
                          onClick={handleGenerateEditPassword}
                          className="text-[10px] font-black text-[#1D4840] hover:underline flex items-center gap-1 cursor-pointer"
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
                          className="w-full h-10 bg-white border border-hospital-300 rounded-xl pl-3 pr-10 text-xs font-mono text-hospital-950 focus:outline-none focus:border-[#1D4840]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowEditAdminPassword(!showEditAdminPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                        >
                          {showEditAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      <p className="text-[10px] text-hospital-600 mt-0.5">
                        If left blank, the existing admin password remains unchanged.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Fixed Footer */}
              <div className="p-4 bg-hospital-50 border-t border-hospital-200 flex items-center justify-end gap-3 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-hospital-300 text-xs font-bold text-hospital-800 hover:bg-gray-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#1D4840] hover:bg-[#10221F] text-white font-extrabold text-xs uppercase tracking-wider shadow-md transition cursor-pointer"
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
    </div>
  );
};
