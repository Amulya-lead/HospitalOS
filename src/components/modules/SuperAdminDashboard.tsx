import React, { useState, useMemo } from 'react';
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
  Cloud
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { UserRole } from '../../types';
import { getLocalCredentials, resetLocalUserPassword, deleteLocalHospital } from '../../lib/localAuth';

export const SuperAdminDashboard: React.FC = () => {
  const {
    tenants,
    removeTenant,
    tenantMeta,
    updateTenantMeta,
    setActiveModule
  } = useHospitalOS();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Suspended'>('ALL');
  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Password reset modal inside Super Admin
  const [isResetPwOpen, setIsResetPwOpen] = useState(false);
  const [resetAdminEmail, setResetAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');

  // Confirmation modal for Deactivation / Deletion
  const [deactivateTarget, setDeactivateTarget] = useState<any | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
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
            Hospital Management
          </h2>
          <p className="text-xs text-hospital-200/90 font-medium">
            Inspect registered hospital organizations, activate or suspend hospital access, and deactivate facilities.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#1D3B23]" />
          <input
            type="text"
            placeholder="Search hospitals by name, ID or admin email..."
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
                className={`px-3 py-1 rounded-lg text-[11px] font-black transition ${
                  statusFilter === st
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
                  className={`p-4 rounded-xl border cursor-pointer transition-all duration-150 ${
                    isSelected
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

                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      isActive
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
                  <button
                    onClick={() => {
                      setResetAdminEmail(activeHospital.primaryAdmin.email);
                      setNewAdminPassword('');
                      setIsResetPwOpen(true);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-hospital-100 border border-hospital-300 text-[11px] font-bold text-hospital-900 transition"
                  >
                    Reset Admin Password
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[11px] text-hospital-600 block">Owner / Admin Name:</span>
                    <span className="font-bold text-hospital-950">{activeHospital.primaryAdmin.name}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-hospital-600 block">Login Email:</span>
                    <span className="font-mono font-bold text-hospital-950">{activeHospital.primaryAdmin.email}</span>
                  </div>
                </div>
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

      {/* Modal: Reset Primary Admin Password */}
      {isResetPwOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/15 overflow-y-auto animate-in fade-in">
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
                  placeholder="Enter new password"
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
        </div>
      )}

      {/* Modal: Permanently Deactivate & Delete Hospital */}
      {deactivateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/15 overflow-y-auto animate-in fade-in">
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
        </div>
      )}
    </div>
  );
};
