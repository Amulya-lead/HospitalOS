import React, { useState, useMemo } from 'react';
import {
  ShieldAlert,
  Search,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  X,
  Printer,
  DollarSign,
  Receipt,
  Pill,
  Users,
  Syringe,
  BedDouble,
  Clock,
  Eye,
  FileText,
  Filter,
  BadgeAlert,
  ShieldCheck,
  Building2
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { DeletedRecordEntry } from '../../types';
import { printTabularReport } from '../../lib/printTabular';

export const AdminDeletionAuditVault: React.FC = () => {
  const { deletedRecords, restoreDeletedRecord, flagDeletedRecord, currentTenant } = useHospitalOS();

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterRisk, setFilterRisk] = useState<'ALL' | 'CASH_RISK' | 'DELETED' | 'RESTORED' | 'FLAGGED'>('ALL');
  const [selectedEntry, setSelectedEntry] = useState<DeletedRecordEntry | null>(null);
  const [flagModalEntry, setFlagModalEntry] = useState<DeletedRecordEntry | null>(null);
  const [flagNotes, setFlagNotes] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Metrics
  const stats = useMemo(() => {
    let totalCashDeleted = 0;
    let cashCount = 0;
    let totalAmtDeleted = 0;
    let restoredCount = 0;
    let flaggedCount = 0;

    deletedRecords.forEach(r => {
      const amt = Number(r.financialAmount) || 0;
      totalAmtDeleted += amt;
      const isUnresolved = r.status !== 'Restored';
      if ((r.isCashRisk || r.paymentMethod === 'Cash') && isUnresolved) {
        totalCashDeleted += amt;
        cashCount++;
      }
      if (r.status === 'Restored') restoredCount++;
      if (r.status === 'Flagged') flaggedCount++;
    });

    return {
      totalCount: deletedRecords.length,
      totalCashDeleted,
      cashCount,
      totalAmtDeleted,
      restoredCount,
      flaggedCount
    };
  }, [deletedRecords]);

  // Filtered entries
  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deletedRecords.filter(r => {
      const matchSearch =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.resourceId.toLowerCase().includes(q) ||
        r.deletedByName.toLowerCase().includes(q) ||
        r.deletedByEmail.toLowerCase().includes(q) ||
        (r.notes && r.notes.toLowerCase().includes(q));

      const matchType = filterType === 'ALL' || r.resourceType === filterType;

      let matchRisk = true;
      if (filterRisk === 'CASH_RISK') matchRisk = Boolean(r.isCashRisk || r.paymentMethod === 'Cash');
      else if (filterRisk === 'DELETED') matchRisk = r.status === 'Deleted';
      else if (filterRisk === 'RESTORED') matchRisk = r.status === 'Restored';
      else if (filterRisk === 'FLAGGED') matchRisk = r.status === 'Flagged';

      return matchSearch && matchType && matchRisk;
    });
  }, [deletedRecords, search, filterType, filterRisk]);

  const handleRestore = (id: string, title: string) => {
    if (!window.confirm(`Restore "${title}" back into active hospital database?`)) return;
    restoreDeletedRecord(id);
    showToast(`Successfully restored: ${title}`);
  };

  const handleFlagSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!flagModalEntry) return;
    flagDeletedRecord(flagModalEntry.id, flagNotes.trim() || 'Flagged for physical cash audit.');
    showToast(`Flagged incident #${flagModalEntry.resourceId} for physical investigation.`);
    setFlagModalEntry(null);
    setFlagNotes('');
  };

  const getResourceIcon = (type: string) => {
    switch (type) {
      case 'invoice':
        return <Receipt className="w-4 h-4 text-rose-700" />;
      case 'pharmacy':
        return <Pill className="w-4 h-4 text-emerald-700" />;
      case 'injection':
        return <Syringe className="w-4 h-4 text-blue-700" />;
      case 'patient':
        return <Users className="w-4 h-4 text-amber-700" />;
      case 'bed':
        return <BedDouble className="w-4 h-4 text-indigo-700" />;
      default:
        return <FileText className="w-4 h-4 text-gray-700" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#1D3B23] text-white px-5 py-3 rounded-2xl shadow-2xl text-xs font-black flex items-center gap-3 animate-in slide-in-from-top-4 border border-white/20">
          <CheckCircle2 className="w-4 h-4 text-[#4ADE80]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Architectural Workspace Banner */}
      <div className="workspace-banner p-6 sm:p-7 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl shadow-lg border-2 border-[#CBD6BA] bg-gradient-to-r from-[#1D3B23] via-[#2A4C32] to-[#1D3B23]">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-white/15 border border-hospital-300/35 text-[11px] font-bold uppercase tracking-wider text-hospital-200">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-300" />
            <span>Admin Forensic Control Plane &bull; Confidential Deletion Vault</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-white flex items-center gap-2.5 tracking-tight">
            <ShieldCheck className="w-6 h-6 text-hospital-300" />
            <span>Deleted Records &amp; Anti-Fraud Audit Vault</span>
          </h2>
          <p className="text-xs sm:text-sm text-hospital-50 max-w-2xl">
            Zero-loss audit vault capturing all staff deletions across hospital sectors. Protects physical cash drawers from cashier manipulation with instant recovery and investigation tools.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              printTabularReport({
                hospitalName: currentTenant?.name || 'HospitalOS',
                title: 'Deletion & Audit Vault Report',
                subtitle: `Filter: ${filterType} / ${filterRisk}`,
                columns: [
                  { label: 'Timestamp', width: '16%' },
                  { label: 'Type', width: '12%' },
                  { label: 'Record Title', width: '24%' },
                  { label: 'Resource ID', width: '14%' },
                  { label: 'Deleted By', width: '18%' },
                  { label: 'Risk', width: '8%' },
                  { label: 'Status', width: '8%' }
                ],
                rows: filteredRecords.map(r => [
                  new Date(r.deletedAt).toLocaleString(),
                  r.resourceType,
                  r.title,
                  r.resourceId,
                  r.deletedByName,
                  r.isCashRisk ? 'Cash Risk' : 'Standard',
                  r.status
                ])
              });
            }}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-hospital-50 text-[#10221F] font-bold text-xs flex items-center gap-2 shadow-lg transition active:scale-[0.98] flex-shrink-0 cursor-pointer"
            title="Print forensic deletion audit sheet"
          >
            <Printer className="w-4 h-4 text-[#39786B]" />
            <span>Print Audit Log</span>
          </button>
        </div>
      </div>

      {/* ================= HIGH-RISK FINANCIAL THEFT WARNING BANNER ================= */}
      {stats.cashCount > 0 && (
        <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-100 border border-rose-300 flex items-center justify-center shrink-0 text-rose-700">
              <BadgeAlert className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-black uppercase tracking-wide text-rose-900">
                Critical Surveillance Alert: {stats.cashCount} Cash Bills Deleted by Staff
              </h4>
              <p className="text-xs text-rose-800 mt-0.5">
                A total of <span className="font-bold font-mono">₹{stats.totalCashDeleted.toLocaleString('en-IN')}</span> in cash payments were erased by cashier staff. Ensure physical cash drawer tally matches active bills to rule out cashier embezzlement.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setFilterRisk('CASH_RISK');
              setFilterType('invoice');
            }}
            className="px-3.5 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-xs transition shrink-0 cursor-pointer shadow-xs"
          >
            Inspect Cash Deletions
          </button>
        </div>
      )}

      {/* ================= KPI CARDS ================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono tabular-nums">
        {/* Total Vault Records */}
        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs">
          <div className="flex items-center justify-between pb-1">
            <span className="text-[11px] font-bold text-hospital-900 uppercase font-sans tracking-wide">
              Total Erased Items
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#E5E8CE] text-[#1D3B23]">
              Vault Sealed
            </span>
          </div>
          <div className="text-2xl font-black text-hospital-950 mt-1">
            {stats.totalCount} Records
          </div>
          <div className="text-[11px] font-sans text-hospital-700 mt-1">
            Captured across billing, medicines &amp; patients
          </div>
        </div>

        {/* High Risk Cash Deletions */}
        <div className="p-4 rounded-2xl bg-white border-2 border-rose-300 shadow-xs">
          <div className="flex items-center justify-between pb-1">
            <span className="text-[11px] font-bold text-rose-900 uppercase font-sans tracking-wide">
              Cash Deletion Volume
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-900 border border-rose-200">
              High Risk
            </span>
          </div>
          <div className="text-2xl font-black text-rose-700 mt-1">
            ₹{stats.totalCashDeleted.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] font-sans text-rose-800 mt-1">
            {stats.cashCount} cash bills deleted from system
          </div>
        </div>

        {/* Total Financial Exposure */}
        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs">
          <div className="flex items-center justify-between pb-1">
            <span className="text-[11px] font-bold text-hospital-900 uppercase font-sans tracking-wide">
              Total Value Deleted
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-900 border border-amber-200">
              All Modes
            </span>
          </div>
          <div className="text-2xl font-black text-hospital-950 mt-1">
            ₹{stats.totalAmtDeleted.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] font-sans text-hospital-700 mt-1">
            Cumulative financial amount in erased bills
          </div>
        </div>

        {/* Restored by Admin */}
        <div className="p-4 rounded-2xl bg-white border-2 border-[#1D3B23] shadow-xs">
          <div className="flex items-center justify-between pb-1">
            <span className="text-[11px] font-bold text-hospital-900 uppercase font-sans tracking-wide">
              Restored Records
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-200">
              Recovered
            </span>
          </div>
          <div className="text-2xl font-black text-[#1D3B23] mt-1">
            {stats.restoredCount} Restored
          </div>
          <div className="text-[11px] font-sans text-hospital-700 mt-1">
            {stats.flaggedCount} flagged for administrative audit
          </div>
        </div>
      </div>

      {/* ================= FILTER & SEARCH BAR ================= */}
      <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-hospital-700 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-hospital-50 border border-hospital-300 rounded-xl pl-8 pr-3 py-1.5 text-xs font-medium text-hospital-950 placeholder-hospital-500 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sector Filter */}
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-hospital-950 border border-hospital-300 focus:outline-none focus:border-[#1D3B23] cursor-pointer"
          >
            <option value="ALL">All Sectors</option>
            <option value="invoice">Billing Invoices &amp; Receipts</option>
            <option value="pharmacy">Pharmacy Formulary</option>
            <option value="injection">Injections &amp; Infusions</option>
            <option value="patient">Patient Directory</option>
            <option value="bed">Hospital Beds</option>
            <option value="staff">Staff Members</option>
          </select>

          {/* Risk & Status Filter */}
          <div className="flex items-center gap-1 bg-hospital-50 p-1 rounded-xl border border-hospital-300">
            {(['ALL', 'CASH_RISK', 'DELETED', 'RESTORED', 'FLAGGED'] as const).map(rf => (
              <button
                key={rf}
                onClick={() => setFilterRisk(rf)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  filterRisk === rf
                    ? 'bg-[#1D3B23] text-white shadow-xs'
                    : 'text-hospital-800 hover:text-hospital-950 hover:bg-white'
                }`}
              >
                {rf === 'ALL'
                  ? 'All'
                  : rf === 'CASH_RISK'
                  ? '🚨 Cash Risk'
                  : rf === 'DELETED'
                  ? 'Erased'
                  : rf === 'RESTORED'
                  ? 'Restored'
                  : 'Flagged'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ================= ITEMIZED DELETION AUDIT TABLE ================= */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border-2 border-[#CBD6BA] shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#CBD6BA]">
          <div>
            <h3 className="font-display font-extrabold text-base text-hospital-950 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-700" />
              <span>Immutable Deletion Ledger ({filteredRecords.length} Events)</span>
            </h3>
            <p className="text-xs text-hospital-700">
              Admin-restricted audit log recording the exact time, actor, and pre-deletion snapshot of every erased item
            </p>
          </div>

          <div className="text-xs font-mono font-bold text-[#1D3B23] px-3 py-1 rounded-xl bg-[#E5E8CE] border border-[#CBD6BA] self-start sm:self-auto">
            Vault Status: Active &bull; Tamper-Proof
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-hospital-50/60 border border-dashed border-[#CBD6BA] space-y-3">
            <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto" />
            <h4 className="text-sm font-bold text-hospital-900">Zero Deletion Incidents Logged</h4>
            <p className="text-xs text-hospital-700 max-w-md mx-auto">
              No deleted items found matching the selected filter criteria. Any future record deletion by staff will be securely recorded here with full recovery capability.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#CBD6BA]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#E5E8CE] text-[#111D12] font-black uppercase text-[10px] tracking-wider border-b border-[#CBD6BA]">
                  <th className="p-3">Record Details</th>
                  <th className="p-3">Deleted By (Staff)</th>
                  <th className="p-3">Timestamp</th>
                  <th className="p-3">Financial Value</th>
                  <th className="p-3">Risk Assessment</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Admin Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD6BA]/50">
                {filteredRecords.map((rec, idx) => {
                  const isCash = rec.isCashRisk || rec.paymentMethod === 'Cash';
                  const isRestored = rec.status === 'Restored';
                  const isFlagged = rec.status === 'Flagged';

                  return (
                    <tr
                      key={rec.id}
                      className={`hover:bg-[#E5E8CE]/30 transition ${
                        isCash && !isRestored
                          ? 'bg-rose-50/40'
                          : idx % 2 === 0
                          ? 'bg-white'
                          : 'bg-[#FDFEFB]'
                      }`}
                    >
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 rounded-lg bg-gray-100 border border-gray-200 shrink-0">
                            {getResourceIcon(rec.resourceType)}
                          </div>
                          <div>
                            <span className="font-bold text-[#111D12] block max-w-xs sm:max-w-sm truncate">
                              {rec.title}
                            </span>
                            <span className="text-[10px] text-hospital-700 font-mono">
                              ID: {rec.resourceId} &bull; Sector: {rec.resourceType.toUpperCase()}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="p-3">
                        <div className="font-bold text-hospital-950">{rec.deletedByName}</div>
                        <div className="text-[10px] text-hospital-700 font-mono">
                          {rec.deletedByEmail} ({rec.deletedByRole})
                        </div>
                      </td>

                      <td className="p-3 font-mono text-[11px] text-hospital-800">
                        {new Date(rec.deletedAt).toLocaleString('en-IN', {
                          dateStyle: 'short',
                          timeStyle: 'medium'
                        })}
                      </td>

                      <td className="p-3 font-mono font-bold">
                        {rec.financialAmount !== undefined ? (
                          <div className="text-sm text-[#111D12]">
                            ₹{Number(rec.financialAmount).toLocaleString('en-IN')}
                            {rec.paymentMethod && (
                              <span className="text-[10px] font-sans text-hospital-700 block font-normal">
                                Mode: {rec.paymentMethod}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">&mdash;</span>
                        )}
                      </td>

                      <td className="p-3">
                        {isRestored ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                            ✓ Resolved &amp; Restored
                          </span>
                        ) : isCash ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-rose-100 text-rose-900 border border-rose-300">
                            🚨 CASH EMBEZZLE RISK
                          </span>
                        ) : rec.financialAmount ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            Financial Item
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium bg-gray-100 text-gray-800">
                            Operational Data
                          </span>
                        )}
                      </td>

                      <td className="p-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black border ${
                            isRestored
                              ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                              : isFlagged
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : 'bg-rose-100 text-rose-900 border-rose-300'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>

                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* View Snapshot */}
                          <button
                            onClick={() => setSelectedEntry(rec)}
                            className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 text-[11px] font-bold transition cursor-pointer"
                            title="Inspect pre-deletion snapshot"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {/* Flag for Investigation */}
                          {!isRestored && (
                            <button
                              onClick={() => {
                                setFlagModalEntry(rec);
                                setFlagNotes(rec.notes || '');
                              }}
                              className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold transition cursor-pointer"
                              title="Flag for physical audit"
                            >
                              Flag
                            </button>
                          )}

                          {/* Restore */}
                          {!isRestored && (
                            <button
                              onClick={() => handleRestore(rec.id, rec.title)}
                              className="px-2.5 py-1 rounded-lg bg-[#1D3B23] hover:bg-[#152a19] text-white text-[11px] font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                              title="Restore item back to active database"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Restore</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ================= SNAPSHOT MODAL ================= */}
      {selectedEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <div>
                <h3 className="font-display font-black text-base text-[#111D12]">
                  Pre-Deletion Forensic Snapshot
                </h3>
                <p className="text-xs text-hospital-700">Record #{selectedEntry.resourceId} &bull; Sector: {selectedEntry.resourceType}</p>
              </div>
              <button
                onClick={() => setSelectedEntry(null)}
                className="p-1 rounded-lg text-gray-500 hover:text-black hover:bg-gray-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#E5E8CE]/50 border border-[#CBD6BA] space-y-1.5">
                <div className="flex justify-between">
                  <span className="font-bold text-hospital-700">Item Title:</span>
                  <span className="font-black text-[#111D12]">{selectedEntry.title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-hospital-700">Deleted By:</span>
                  <span className="font-semibold">{selectedEntry.deletedByName} ({selectedEntry.deletedByEmail})</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-hospital-700">Deletion Time:</span>
                  <span className="font-mono">{new Date(selectedEntry.deletedAt).toLocaleString('en-IN')}</span>
                </div>
                {selectedEntry.financialAmount !== undefined && (
                  <div className="flex justify-between">
                    <span className="font-bold text-hospital-700">Financial Value:</span>
                    <span className="font-black text-rose-700 font-mono text-sm">
                      ₹{selectedEntry.financialAmount.toLocaleString('en-IN')} ({selectedEntry.paymentMethod || 'N/A'})
                    </span>
                  </div>
                )}
                {selectedEntry.notes && (
                  <div className="pt-1 text-amber-900 font-medium border-t border-[#CBD6BA]">
                    Audit Notes: {selectedEntry.notes}
                  </div>
                )}
              </div>

              {/* Clinical Archive Snapshot Details */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-black uppercase text-[#2D4530] tracking-wider block">Archived Record Details:</span>
                <div className="rounded-xl border border-[#CBD6BA] bg-[#F8FAF5] max-h-56 overflow-y-auto divide-y divide-[#CBD6BA]/60">
                  {selectedEntry.snapshot && typeof selectedEntry.snapshot === 'object' ? (
                    Object.entries(selectedEntry.snapshot).map(([key, val]) => {
                      if (val === null || val === undefined) return null;
                      const formattedVal = typeof val === 'object' 
                        ? (Array.isArray(val) ? `${val.length} item(s)` : 'Detailed record') 
                        : String(val);
                      const humanKey = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
                      return (
                        <div key={key} className="px-3.5 py-2 flex items-center justify-between text-xs gap-3">
                          <span className="font-bold text-[#2D4530] capitalize">{humanKey}</span>
                          <span className="font-semibold text-[#111D12] text-right break-all">{formattedVal}</span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-3 text-xs text-[#2D4530]">Complete record archived safely.</div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#CBD6BA]">
              {selectedEntry.status !== 'Restored' && (
                <button
                  onClick={() => {
                    handleRestore(selectedEntry.id, selectedEntry.title);
                    setSelectedEntry(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#1D3B23] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore Record to Live Ledger</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= FLAG MODAL ================= */}
      {flagModalEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <div>
                <h3 className="font-display font-black text-base text-amber-950 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                  <span>Flag Suspicious Deletion</span>
                </h3>
                <p className="text-xs text-hospital-700">Record #{flagModalEntry.resourceId}</p>
              </div>
              <button
                onClick={() => setFlagModalEntry(null)}
                className="p-1 rounded-lg text-gray-500 hover:text-black hover:bg-gray-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFlagSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-hospital-900 block mb-1">
                  Investigation &amp; Cash Reconciliation Notes:
                </label>
                <textarea
                  rows={3}
                  value={flagNotes}
                  onChange={(e) => setFlagNotes(e.target.value)}
                  className="w-full bg-hospital-50 border border-hospital-300 rounded-xl p-3 text-xs focus:outline-none focus:border-[#1D3B23] focus:bg-white"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setFlagModalEntry(null)}
                  className="px-4 py-2 rounded-xl text-hospital-800 font-bold hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                >
                  Save Flagged Incident
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDeletionAuditVault;
