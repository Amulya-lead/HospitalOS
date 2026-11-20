import React, { useState, useMemo, useEffect } from 'react';
import {
  Hourglass,
  AlertTriangle,
  RotateCcw,
  Plus,
  Printer,
  Calendar,
  Building2,
  CheckCircle2,
  X,
  FileText,
  DollarSign,
  Package
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';

export interface RTVDebitMemo {
  id: string;
  memoNumber: string;
  vendorName: string;
  itemName: string;
  batchNo: string;
  quantityReturned: number;
  unitRate: number;
  totalCreditAmount: number;
  createdDate: string;
  status: 'Pending Vendor Pickup' | 'Picked Up by Courier' | 'Credit Note Received';
  remarks?: string;
}

export const NearExpiryVendorDesk: React.FC = () => {
  const { pharmacyItems, injections, currentTenant } = useHospitalOS();
  const tenantId = currentTenant?.id || 'default';

  // Persistent RTV Memos
  const [rtvMemos, setRtvMemos] = useState<RTVDebitMemo[]>(() => {
    try {
      const saved = localStorage.getItem(`hospital_rtv_memos__${tenantId}`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(`hospital_rtv_memos__${tenantId}`, JSON.stringify(rtvMemos));
    } catch {}
  }, [rtvMemos, tenantId]);

  // Expiry Tier Filter
  const [tierFilter, setTierFilter] = useState<'ALL' | 'CRITICAL' | 'URGENT' | 'EXPIRED'>('ALL');
  const [isRtvModalOpen, setIsRtvModalOpen] = useState(false);

  // Form State
  const [selectedBatchItem, setSelectedBatchItem] = useState<{
    name: string;
    batchNo: string;
    unitPrice: number;
    stockQty: number;
    supplier: string;
  } | null>(null);

  const [returnQty, setReturnQty] = useState<number>(10);
  const [vendorName, setVendorName] = useState<string>('Standard Pharma Ltd');
  const [remarks, setRemarks] = useState<string>('Near-expiry stock return for credit replacement');

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  // Scan all inventory (tablets, syrups, injections) for expiry status
  const scannedExpiryItems = useMemo(() => {
    const now = new Date().getTime();
    const list: Array<{
      id: string;
      name: string;
      genericName: string;
      batchNo: string;
      stockQty: number;
      unitPrice: number;
      expiryDate: string;
      supplier: string;
      type: 'Oral/Formulary' | 'Injection/Infusion';
      daysLeft: number;
      status: 'EXPIRED' | 'CRITICAL (<30d)' | 'URGENT (<60d)' | 'WATCHLIST (<90d)' | 'STABLE';
    }> = [];

    // 1. Pharmacy items
    pharmacyItems.forEach(p => {
      const expTime = new Date(p.expiryDate).getTime();
      const daysLeft = Math.ceil((expTime - now) / (1000 * 3600 * 24));
      let status: any = 'STABLE';
      if (daysLeft < 0) status = 'EXPIRED';
      else if (daysLeft <= 30) status = 'CRITICAL (<30d)';
      else if (daysLeft <= 60) status = 'URGENT (<60d)';
      else if (daysLeft <= 90) status = 'WATCHLIST (<90d)';

      list.push({
        id: p.id,
        name: p.name,
        genericName: p.genericName,
        batchNo: p.batchNo,
        stockQty: p.stockQty,
        unitPrice: p.unitPrice,
        expiryDate: p.expiryDate,
        supplier: p.supplier || 'Standard Pharma Ltd',
        type: 'Oral/Formulary',
        daysLeft,
        status
      });
    });

    // 2. Injections
    injections.forEach(i => {
      const expTime = new Date(i.expiryDate).getTime();
      const daysLeft = Math.ceil((expTime - now) / (1000 * 3600 * 24));
      let status: any = 'STABLE';
      if (daysLeft < 0) status = 'EXPIRED';
      else if (daysLeft <= 30) status = 'CRITICAL (<30d)';
      else if (daysLeft <= 60) status = 'URGENT (<60d)';
      else if (daysLeft <= 90) status = 'WATCHLIST (<90d)';

      list.push({
        id: i.id,
        name: i.name,
        genericName: i.genericName,
        batchNo: i.batchNo,
        stockQty: i.stockQty,
        unitPrice: i.unitCost || 20,
        expiryDate: i.expiryDate,
        supplier: i.manufacturer || 'Standard Pharma Ltd',
        type: 'Injection/Infusion',
        daysLeft,
        status
      });
    });

    return list.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [pharmacyItems, injections]);

  const filteredItems = useMemo(() => {
    if (tierFilter === 'CRITICAL') return scannedExpiryItems.filter(i => i.daysLeft >= 0 && i.daysLeft <= 30);
    if (tierFilter === 'URGENT') return scannedExpiryItems.filter(i => i.daysLeft > 30 && i.daysLeft <= 60);
    if (tierFilter === 'EXPIRED') return scannedExpiryItems.filter(i => i.daysLeft < 0);
    return scannedExpiryItems;
  }, [scannedExpiryItems, tierFilter]);

  // Open RTV Modal for an item
  const handleOpenRtv = (item: (typeof scannedExpiryItems)[0]) => {
    setSelectedBatchItem({
      name: item.name,
      batchNo: item.batchNo,
      unitPrice: item.unitPrice,
      stockQty: item.stockQty,
      supplier: item.supplier
    });
    setReturnQty(Math.min(item.stockQty, 50));
    setVendorName(item.supplier || 'Standard Pharma Ltd');
    setIsRtvModalOpen(true);
  };

  // Submit RTV Debit Memo
  const handleCreateRtvMemo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchItem) return;

    const total = returnQty * selectedBatchItem.unitPrice;
    const newMemo: RTVDebitMemo = {
      id: `RTV-${Date.now().toString().slice(-6)}`,
      memoNumber: `RTV-MEMO-${Date.now().toString().slice(-4)}`,
      vendorName,
      itemName: selectedBatchItem.name,
      batchNo: selectedBatchItem.batchNo,
      quantityReturned: Number(returnQty),
      unitRate: selectedBatchItem.unitPrice,
      totalCreditAmount: total,
      createdDate: new Date().toISOString().slice(0, 10),
      status: 'Pending Vendor Pickup',
      remarks
    };

    setRtvMemos(prev => [newMemo, ...prev]);
    triggerToast(`Created RTV Debit Memo #${newMemo.memoNumber} for ₹${total}`);
    setIsRtvModalOpen(false);
  };

  const totalCreditExpected = useMemo(() => {
    return rtvMemos.reduce((acc, m) => acc + m.totalCreditAmount, 0);
  }, [rtvMemos]);

  return (
    <div className="space-y-6 select-none animate-in fade-in duration-300">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed top-6 right-6 z-50 bg-[#1D3B23] text-white px-5 py-3 rounded-2xl shadow-2xl border border-white/20 flex items-center gap-3 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-[#CBD6BA]" />
          <span className="text-xs font-bold">{toastMsg}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="rounded-3xl border-2 border-[#CBD6BA] bg-white p-6 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border-2 border-amber-200 flex items-center justify-center text-amber-700 shadow-sm">
              <Hourglass className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111D12] tracking-tight">
                  Near-Expiry Watchlist &amp; Vendor Return (RTV)
                </h1>
                <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA]">
                  Loss Prevention Desk
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#2D4530] font-medium mt-1">
                Automated batch expiry scanning, vendor return credit vouchers, and stock write-off prevention
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => window.print()}
              className="px-4 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] hover:bg-[#E5E8CE] text-[#111D12] text-xs font-bold flex items-center gap-2 transition cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#1D3B23]" />
              <span>Print Return Slips</span>
            </button>
          </div>
        </div>

        {/* Real KPI Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t-2 border-[#CBD6BA]/60">
          <div className="p-3.5 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA]">
            <span className="text-[10px] font-bold text-[#2D4530] uppercase tracking-wider block">Total Tracked Batches</span>
            <span className="text-xl font-extrabold text-[#111D12] mt-0.5 block">{scannedExpiryItems.length} Batches</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200">
            <span className="text-[10px] font-bold text-rose-800 uppercase tracking-wider block">Critical (&le; 30 Days)</span>
            <span className="text-xl font-extrabold text-rose-950 mt-0.5 block">
              {scannedExpiryItems.filter(i => i.daysLeft >= 0 && i.daysLeft <= 30).length} Batches
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
            <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">Urgent (31–60 Days)</span>
            <span className="text-xl font-extrabold text-amber-950 mt-0.5 block">
              {scannedExpiryItems.filter(i => i.daysLeft > 30 && i.daysLeft <= 60).length} Batches
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA]">
            <span className="text-[10px] font-bold text-[#2D4530] uppercase tracking-wider block">Expected RTV Credit</span>
            <span className="text-xl font-extrabold text-[#1D3B23] mt-0.5 block">₹{totalCreditExpected.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="rounded-2xl border-2 border-[#CBD6BA] bg-white p-3 shadow-sm flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTierFilter('ALL')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              tierFilter === 'ALL' ? 'bg-[#1D3B23] text-white' : 'bg-[#F5F7EC] text-[#2D4530] hover:bg-[#E5E8CE]'
            }`}
          >
            All Inventory Batches ({scannedExpiryItems.length})
          </button>

          <button
            onClick={() => setTierFilter('CRITICAL')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              tierFilter === 'CRITICAL' ? 'bg-rose-700 text-white' : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
            }`}
          >
            Critical &le; 30 Days ({scannedExpiryItems.filter(i => i.daysLeft >= 0 && i.daysLeft <= 30).length})
          </button>

          <button
            onClick={() => setTierFilter('URGENT')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              tierFilter === 'URGENT' ? 'bg-amber-700 text-white' : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            Urgent 31–60 Days ({scannedExpiryItems.filter(i => i.daysLeft > 30 && i.daysLeft <= 60).length})
          </button>

          <button
            onClick={() => setTierFilter('EXPIRED')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              tierFilter === 'EXPIRED' ? 'bg-black text-white' : 'bg-stone-100 text-stone-800 hover:bg-stone-200'
            }`}
          >
            Past Expiry Disposal ({scannedExpiryItems.filter(i => i.daysLeft < 0).length})
          </button>
        </div>
      </div>

      {/* Expiry Items Table */}
      <div className="rounded-3xl border-2 border-[#CBD6BA] bg-white overflow-hidden shadow-sm">
        <div className="p-5 bg-[#F5F7EC] border-b-2 border-[#CBD6BA] flex items-center justify-between">
          <div>
            <h3 className="font-display font-extrabold text-base text-[#111D12]">
              Scanned Formulary Batches
            </h3>
            <p className="text-xs text-[#2D4530]">
              Click "+ Create RTV Memo" on near-expiry items to send stock back to distributor before expiration
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7EC] text-[#2D4530] uppercase text-[10px] font-extrabold border-b border-[#CBD6BA]">
              <tr>
                <th className="py-3 px-4">Medicine / Injection</th>
                <th className="py-3 px-4">Batch Number</th>
                <th className="py-3 px-4">Stock on Hand</th>
                <th className="py-3 px-4">Expiry Date</th>
                <th className="py-3 px-4">Days Remaining</th>
                <th className="py-3 px-4">Supplier / Vendor</th>
                <th className="py-3 px-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD6BA]/40">
              {filteredItems.map(item => (
                <tr key={`${item.id}-${item.batchNo}`} className="hover:bg-[#F5F7EC]/50 transition">
                  <td className="py-3 px-4">
                    <span className="font-bold text-[#111D12] block">{item.name}</span>
                    <span className="text-[10px] text-[#2D4530]">{item.genericName} &bull; {item.type}</span>
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-[#111D12]">{item.batchNo}</td>
                  <td className="py-3 px-4 font-black text-[#1D3B23]">{item.stockQty} units</td>
                  <td className="py-3 px-4 font-bold text-[#111D12]">{item.expiryDate}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                        item.daysLeft < 0
                          ? 'bg-stone-900 text-white'
                          : item.daysLeft <= 30
                          ? 'bg-rose-100 text-rose-900 border border-rose-300'
                          : item.daysLeft <= 60
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      {item.daysLeft < 0 ? 'EXPIRED' : `${item.daysLeft} Days Left`}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-[#2D4530] font-medium">{item.supplier}</td>
                  <td className="py-3 px-4">
                    <button
                      onClick={() => handleOpenRtv(item)}
                      className="px-3 py-1.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Create RTV</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* RTV Debit Memos List */}
      <div className="rounded-3xl border-2 border-[#CBD6BA] bg-white overflow-hidden shadow-sm">
        <div className="p-5 bg-[#F5F7EC] border-b-2 border-[#CBD6BA] flex items-center justify-between">
          <div>
            <h3 className="font-display font-extrabold text-base text-[#111D12]">
              Return-to-Vendor (RTV) Debit Memos Log
            </h3>
            <p className="text-xs text-[#2D4530]">
              Official credit note vouchers generated for distributor returns
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA]">
            {rtvMemos.length} Memos
          </span>
        </div>

        {rtvMemos.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FileText className="w-8 h-8 text-[#CBD6BA] mx-auto" />
            <p className="text-xs font-bold text-[#111D12]">No RTV debit memos generated yet</p>
            <p className="text-xs text-[#2D4530]">Click "Create RTV" on any near-expiry item to generate a vendor return voucher.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7EC] text-[#2D4530] uppercase text-[10px] font-extrabold border-b border-[#CBD6BA]">
                <tr>
                  <th className="py-3 px-4">Date &amp; Memo #</th>
                  <th className="py-3 px-4">Distributor / Vendor</th>
                  <th className="py-3 px-4">Item &amp; Batch</th>
                  <th className="py-3 px-4">Returned Qty</th>
                  <th className="py-3 px-4">Credit Expected</th>
                  <th className="py-3 px-4">Pickup Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD6BA]/40">
                {rtvMemos.map(memo => (
                  <tr key={memo.id} className="hover:bg-[#F5F7EC]/50 transition">
                    <td className="py-3 px-4">
                      <span className="font-bold text-[#111D12] block">{memo.memoNumber}</span>
                      <span className="font-mono text-[10px] text-[#2D4530]">{memo.createdDate}</span>
                    </td>
                    <td className="py-3 px-4 font-bold text-[#111D12]">{memo.vendorName}</td>
                    <td className="py-3 px-4">
                      <span className="font-bold text-[#111D12] block">{memo.itemName}</span>
                      <span className="font-mono text-[10px] text-[#2D4530]">Batch: {memo.batchNo}</span>
                    </td>
                    <td className="py-3 px-4 font-black text-sm text-[#111D12]">{memo.quantityReturned}</td>
                    <td className="py-3 px-4 font-black text-[#1D3B23] text-sm">₹{memo.totalCreditAmount.toLocaleString()}</td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA]">
                        {memo.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Create RTV Memo */}
      {isRtvModalOpen && selectedBatchItem && (
        <div className="fixed inset-0 z-50 bg-[#0E190F]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-md bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <div>
                <h3 className="font-display font-extrabold text-base text-[#111D12]">Create Vendor Return Debit Note</h3>
                <p className="text-xs text-[#2D4530]">{selectedBatchItem.name} &bull; Batch: {selectedBatchItem.batchNo}</p>
              </div>
              <button onClick={() => setIsRtvModalOpen(false)} className="p-1 rounded-lg hover:bg-stone-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRtvMemo} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-[#111D12] mb-1">Pharmaceutical Distributor / Vendor *</label>
                <input
                  type="text"
                  required
                  value={vendorName}
                  onChange={e => setVendorName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-bold text-[#111D12]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                    Units to Return (Max {selectedBatchItem.stockQty}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={selectedBatchItem.stockQty}
                    required
                    value={returnQty}
                    onChange={e => setReturnQty(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-black text-sm text-[#111D12]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#111D12] mb-1">Unit Rate (₹)</label>
                  <input
                    type="number"
                    readOnly
                    value={selectedBatchItem.unitPrice}
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-stone-100 font-bold text-[#111D12]"
                  />
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA] flex justify-between items-center text-xs">
                <span className="text-[#2D4530] font-bold">Total Debit Memo Value:</span>
                <span className="font-display font-black text-base text-[#1D3B23]">
                  ₹{(returnQty * selectedBatchItem.unitPrice).toLocaleString()}
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#111D12] mb-1">Remarks / Return Reason</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={e => setRemarks(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-medium text-[#111D12]"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setIsRtvModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#CBD6BA] font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold"
                >
                  Generate Debit Memo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
