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
  Package,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { PharmacyVendor, loadVendors, saveVendors } from '../../lib/pharmacyVendorStore';
import { printTabularReport } from '../../lib/printTabular';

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
  const { pharmacyItems, injections, currentTenant, dynamicFormFields, getFieldsForForm } = useHospitalOS();
  const tenantId = currentTenant?.id || 'default';

  // Dynamic Custom Form Fields (Configured in Dynamic Form Studio)
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const activeCustomFields = useMemo(() => {
    return getFieldsForForm ? getFieldsForForm('rtv_vendor_memo').filter(f => !f.isSystemDefault && f.isVisible) : [];
  }, [getFieldsForForm, dynamicFormFields]);

  // Synchronized field policy helpers from Admin Dynamic Form Studio
  const isFieldMandatory = (fieldName: string): boolean => {
    const f = dynamicFormFields?.find(
      field => field.formId === 'rtv_vendor_memo' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isCompulsory : false;
  };

  const isFieldVisible = (fieldName: string): boolean => {
    const f = dynamicFormFields?.find(
      field => field.formId === 'rtv_vendor_memo' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isVisible : true;
  };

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

  const [returnQty, setReturnQty] = useState<number | string>('');
  const [vendorName, setVendorName] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [vendors, setVendors] = useState<PharmacyVendor[]>(() => loadVendors(tenantId));
  const [showQuickAddVendor, setShowQuickAddVendor] = useState(false);
  const [quickVendor, setQuickVendor] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    gstNumber: '',
    drugLicenseNo: '',
    address: '',
    city: '',
    paymentTerms: 'Net 30 Days'
  });

  useEffect(() => {
    const syncV = () => setVendors(loadVendors(tenantId));
    syncV();
    window.addEventListener('hospitalos:pharmacy-trade-updated', syncV);
    return () => window.removeEventListener('hospitalos:pharmacy-trade-updated', syncV);
  }, [tenantId]);

  const selectedVendorDetails = useMemo(
    () => vendors.find(v => v.name.toLowerCase() === vendorName.trim().toLowerCase()),
    [vendors, vendorName]
  );

  const handleSaveQuickVendor = () => {
    if (!quickVendor.name.trim()) return;
    const created: PharmacyVendor = {
      id: `VND-${Date.now().toString(36).toUpperCase()}`,
      ...quickVendor,
      name: quickVendor.name.trim(),
      createdAt: new Date().toISOString()
    };
    const next = [created, ...vendors];
    setVendors(next);
    saveVendors(tenantId, next);
    setVendorName(created.name);
    setShowQuickAddVendor(false);
    setQuickVendor({
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      gstNumber: '',
      drugLicenseNo: '',
      address: '',
      city: '',
      paymentTerms: 'Net 30 Days'
    });
    triggerToast(`Added vendor "${created.name}" to directory.`);
  };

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

    // Validate any compulsory custom fields configured by Admin
    for (const cf of activeCustomFields) {
      if (cf.isCompulsory && !customFieldValues[cf.fieldName]) {
        alert(`"${cf.label}" is required by institutional vendor return policy.`);
        return;
      }
    }

    const qtyNum = Number(returnQty) || 0;
    const total = qtyNum * selectedBatchItem.unitPrice;
    const newMemo: RTVDebitMemo = {
      id: `RTV-${Date.now().toString().slice(-6)}`,
      memoNumber: `RTV-MEMO-${Date.now().toString().slice(-4)}`,
      vendorName,
      itemName: selectedBatchItem.name,
      batchNo: selectedBatchItem.batchNo,
      quantityReturned: qtyNum,
      unitRate: selectedBatchItem.unitPrice,
      totalCreditAmount: total,
      createdDate: new Date().toISOString().slice(0, 10),
      status: 'Pending Vendor Pickup',
      remarks
    };

    setRtvMemos(prev => [newMemo, ...prev]);
    try { window.dispatchEvent(new Event('hospitalos:pharmacy-trade-updated')); } catch {}
    triggerToast(`Created RTV Debit Memo #${newMemo.memoNumber} for ₹${total}`);
    setCustomFieldValues({});
    setIsRtvModalOpen(false);
  };

  const handleUpdateRtvStatus = (memoId: string, nextStatus: RTVDebitMemo['status']) => {
    setRtvMemos(prev => {
      const updated = prev.map(m => (m.id === memoId ? { ...m, status: nextStatus } : m));
      try {
        localStorage.setItem(`hospital_rtv_memos__${tenantId}`, JSON.stringify(updated));
        window.dispatchEvent(new Event('hospitalos:pharmacy-trade-updated'));
      } catch {}
      return updated;
    });
    triggerToast(
      nextStatus === 'Picked Up by Courier'
        ? 'Marked as Picked Up by Courier.'
        : nextStatus === 'Credit Note Received'
        ? 'Picked return accepted & credit note received!'
        : `Updated RTV status to ${nextStatus}.`
    );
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

      {/* Lavish Architectural Workspace Banner */}
      <div className="relative w-full rounded-3xl overflow-hidden bg-gradient-to-r from-[#062319] via-[#0B3A2B] to-[#124B39] border border-emerald-500/25 shadow-2xl min-h-[200px] flex flex-col md:flex-row md:items-center justify-between p-6 sm:p-8 gap-6">
        {/* Right Hospital Building Exterior Blended Seamlessly with Full Color */}
        <div className="absolute right-0 top-0 bottom-0 w-1/2 lg:w-[50%] pointer-events-none select-none overflow-hidden">
          <img
            src="/images/hospital-hero.webp"
            alt="Hospital Architecture"
            className="w-full h-full object-cover object-left opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#062319] via-[#062319]/75 to-transparent" />
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-5 max-w-2xl">
          {/* Glowing Hourglass Orb */}
          <div className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-gradient-to-br from-amber-400/40 via-emerald-600/30 to-emerald-950/80 p-1 flex items-center justify-center shadow-[0_0_35px_rgba(245,158,11,0.25)] border border-amber-400/30 shrink-0">
            <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-gradient-to-br from-white via-emerald-50 to-amber-50 flex items-center justify-center shadow-inner border border-white/60">
              <Hourglass className="w-8 h-8 text-amber-600" />
            </div>
          </div>

          <div className="space-y-2 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 backdrop-blur-md border border-emerald-400/30 text-[11px] font-black uppercase tracking-wider text-emerald-300 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>MEDICINE EXPIRY TRACKER &bull; SUPPLIER RETURNS</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
              Near-Expiry Medicines &amp; Returns
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/85 max-w-xl font-medium leading-relaxed">
              Track expiring medicines early and return them to suppliers for refund or replacement.
            </p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-3 flex-wrap flex-shrink-0">
          <button
            onClick={() => {
              if (rtvMemos.length > 0) {
                printTabularReport({
                  hospitalName: currentTenant?.name || 'HospitalOS',
                  title: 'Return-to-Vendor (RTV) Debit Memos',
                  subtitle: 'Supplier return vouchers & credit recovery summary',
                  columns: [
                    { label: 'Memo #', width: '13%' },
                    { label: 'Date', width: '10%' },
                    { label: 'Vendor', width: '18%' },
                    { label: 'Item', width: '19%' },
                    { label: 'Batch', width: '10%' },
                    { label: 'Qty', align: 'right', width: '6%' },
                    { label: 'Credit (₹)', align: 'right', width: '11%' },
                    { label: 'Status', width: '13%' }
                  ],
                  rows: rtvMemos.map(m => [
                    m.memoNumber,
                    m.createdDate,
                    m.vendorName,
                    m.itemName,
                    m.batchNo,
                    m.quantityReturned,
                    `₹${m.totalCreditAmount.toLocaleString('en-IN')}`,
                    m.status
                  ]),
                  footerRow: [
                    'Total',
                    '',
                    '',
                    `${rtvMemos.length} Memos`,
                    '',
                    rtvMemos.reduce((s, m) => s + (Number(m.quantityReturned) || 0), 0),
                    `₹${totalCreditExpected.toLocaleString('en-IN')}`,
                    ''
                  ]
                });
              } else {
                printTabularReport({
                  hospitalName: currentTenant?.name || 'HospitalOS',
                  title: 'Near-Expiry Medicines Report',
                  subtitle: `Filter: ${tierFilter}`,
                  columns: [
                    { label: 'Medicine', width: '24%' },
                    { label: 'Batch', width: '14%' },
                    { label: 'Type', width: '14%' },
                    { label: 'Qty', align: 'right', width: '8%' },
                    { label: 'Expiry Date', width: '12%' },
                    { label: 'Status', width: '12%' },
                    { label: 'Vendor', width: '16%' }
                  ],
                  rows: filteredItems.map(i => [
                    i.name,
                    i.batchNo,
                    i.type,
                    i.stockQty,
                    i.expiryDate,
                    i.status,
                    i.supplier
                  ])
                });
              }
            }}
            className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-extrabold text-xs flex items-center gap-2 shadow-xl backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 cursor-pointer border border-white/20"
          >
            <Printer className="w-4 h-4 text-emerald-300" />
            <span>Print Return Slips</span>
          </button>
        </div>
      </div>

      {/* 4 Lavish Expiry & RTV KPI Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Tracked Batches */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F6F9F2] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-[#1D3B23]/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#1D3B23]">Tracked Batches</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-800 group-hover:scale-110 transition-transform">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-[#111D12] mt-2.5 tabular-nums tracking-tight">
            {scannedExpiryItems.length} <span className="text-base font-bold text-[#2D4530]">Batches</span>
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Active hospital formulary lots</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-emerald-500/5 blur-xl" />
        </div>

        {/* Critical (<= 30 Days) */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#FDF4F4] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-rose-700/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-rose-900">Critical (&le; 30 Days)</span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-800 group-hover:scale-110 transition-transform">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-rose-950 mt-2.5 tabular-nums tracking-tight">
            {scannedExpiryItems.filter(i => i.daysLeft >= 0 && i.daysLeft <= 30).length} <span className="text-base font-bold text-rose-700">Urgent</span>
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            <span>High return priority to vendors</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-rose-500/5 blur-xl" />
        </div>

        {/* Urgent (31-60 Days) */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#FDF8F4] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-amber-700/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-900">Urgent (31–60 Days)</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-800 group-hover:scale-110 transition-transform">
              <Hourglass className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-amber-950 mt-2.5 tabular-nums tracking-tight">
            {scannedExpiryItems.filter(i => i.daysLeft > 30 && i.daysLeft <= 60).length} <span className="text-base font-bold text-amber-800">Batches</span>
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <span>Early supplier return window</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-amber-500/5 blur-xl" />
        </div>

        {/* Expected RTV Credit */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F2F7F2] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-emerald-800/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#064e3b]">RTV Credit Recovery</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-600/10 border border-emerald-600/20 flex items-center justify-center text-[#064e3b] group-hover:scale-110 transition-transform">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-[#064e3b] mt-2.5 tabular-nums tracking-tight">
            ₹{totalCreditExpected.toLocaleString()}
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            <span>Supplier debit memos reclaimable</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-emerald-600/5 blur-xl" />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="lavish-card rounded-2xl border border-[#CBD6BA]/70 bg-white/95 p-3 shadow-xs flex items-center justify-between gap-3 flex-wrap">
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
                  <th className="py-3 px-4 text-right">Accept / Action</th>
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
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                        memo.status === 'Credit Note Received'
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          : memo.status === 'Picked Up by Courier'
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-[#E5E8CE] text-[#1D3B23] border-[#CBD6BA]'
                      }`}>
                        {memo.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {memo.status === 'Pending Vendor Pickup' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateRtvStatus(memo.id, 'Picked Up by Courier')}
                          className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black transition cursor-pointer"
                        >
                          Mark Picked Up
                        </button>
                      )}
                      {memo.status === 'Picked Up by Courier' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateRtvStatus(memo.id, 'Credit Note Received')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black transition cursor-pointer shadow-xs"
                        >
                          Accept Picked
                        </button>
                      )}
                      {memo.status === 'Credit Note Received' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Accepted</span>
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

      {/* Modal: Create RTV Memo */}
      {isRtvModalOpen && selectedBatchItem && (
        <div className="fixed inset-0 z-50 bg-[#0E190F]/50 flex items-center justify-center p-4">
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
              {isFieldVisible('vendorName') && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-[#111D12]">
                      Pharmaceutical Distributor / Vendor {isFieldMandatory('vendorName') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowQuickAddVendor(v => !v)}
                      className="text-[11px] font-black text-[#1D3B23] hover:underline cursor-pointer"
                    >
                      {showQuickAddVendor ? 'Cancel Add Vendor' : '+ Add New Vendor'}
                    </button>
                  </div>

                  {showQuickAddVendor ? (
                    <div className="p-3 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA] space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Vendor Name *"
                          value={quickVendor.name}
                          onChange={e => setQuickVendor({ ...quickVendor, name: e.target.value })}
                          className="col-span-2 px-2.5 py-1.5 rounded-lg border border-[#CBD6BA] bg-white text-[11px] font-bold"
                        />
                        <input
                          type="text"
                          placeholder="Contact Person"
                          value={quickVendor.contactPerson}
                          onChange={e => setQuickVendor({ ...quickVendor, contactPerson: e.target.value })}
                          className="px-2.5 py-1.5 rounded-lg border border-[#CBD6BA] bg-white text-[11px]"
                        />
                        <input
                          type="text"
                          placeholder="Phone"
                          value={quickVendor.phone}
                          onChange={e => setQuickVendor({ ...quickVendor, phone: e.target.value })}
                          className="px-2.5 py-1.5 rounded-lg border border-[#CBD6BA] bg-white text-[11px]"
                        />
                        <input
                          type="text"
                          placeholder="GSTIN"
                          value={quickVendor.gstNumber}
                          onChange={e => setQuickVendor({ ...quickVendor, gstNumber: e.target.value })}
                          className="px-2.5 py-1.5 rounded-lg border border-[#CBD6BA] bg-white text-[11px]"
                        />
                        <input
                          type="text"
                          placeholder="Drug License No."
                          value={quickVendor.drugLicenseNo}
                          onChange={e => setQuickVendor({ ...quickVendor, drugLicenseNo: e.target.value })}
                          className="px-2.5 py-1.5 rounded-lg border border-[#CBD6BA] bg-white text-[11px]"
                        />
                        <input
                          type="text"
                          placeholder="Address / City"
                          value={quickVendor.address}
                          onChange={e => setQuickVendor({ ...quickVendor, address: e.target.value })}
                          className="col-span-2 px-2.5 py-1.5 rounded-lg border border-[#CBD6BA] bg-white text-[11px]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveQuickVendor}
                        className="w-full py-1.5 rounded-lg bg-[#1D3B23] text-white font-black text-[11px] cursor-pointer"
                      >
                        Save &amp; Select Vendor
                      </button>
                    </div>
                  ) : (
                    <>
                      {vendors.length > 0 && (
                        <select
                          value={vendors.some(v => v.name.toLowerCase() === vendorName.trim().toLowerCase()) ? vendorName : ''}
                          onChange={e => {
                            if (e.target.value) setVendorName(e.target.value);
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-white font-bold text-[#111D12]"
                        >
                          <option value="">-- Choose from Registered Vendors --</option>
                          {vendors.map(v => (
                            <option key={v.id} value={v.name}>
                              {v.name} {v.city ? `(${v.city})` : ''}
                            </option>
                          ))}
                        </select>
                      )}
                      <input
                        type="text"
                        required={isFieldMandatory('vendorName')}
                        value={vendorName}
                        onChange={e => setVendorName(e.target.value)}
                        placeholder="Or type distributor / vendor name..."
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-bold text-[#111D12]"
                      />
                    </>
                  )}

                  {selectedVendorDetails && (
                    <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-[10.5px] text-[#111D12] space-y-0.5">
                      <p className="font-black text-[#1D3B23]">Vendor Details: {selectedVendorDetails.name}</p>
                      <p>Contact: {selectedVendorDetails.contactPerson || '—'} &bull; Phone: {selectedVendorDetails.phone || '—'}</p>
                      {(selectedVendorDetails.gstNumber || selectedVendorDetails.drugLicenseNo) && (
                        <p className="font-mono">GST: {selectedVendorDetails.gstNumber || '—'} &bull; Lic: {selectedVendorDetails.drugLicenseNo || '—'}</p>
                      )}
                      {(selectedVendorDetails.address || selectedVendorDetails.paymentTerms) && (
                        <p>{selectedVendorDetails.address || ''} ({selectedVendorDetails.paymentTerms || 'Net 30'})</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                {isFieldVisible('returnQty') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Units to Return (Max {selectedBatchItem.stockQty}) {isFieldMandatory('returnQty') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={selectedBatchItem.stockQty}
                      required={isFieldMandatory('returnQty')}
                      value={returnQty}
                      onChange={e => setReturnQty(parseInt(e.target.value) || 1)}
                      className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-black text-sm text-[#111D12]"
                    />
                  </div>
                )}

                {isFieldVisible('unitPrice') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Unit Rate (₹) {isFieldMandatory('unitPrice') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="number"
                      readOnly
                      value={selectedBatchItem.unitPrice}
                      className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-stone-100 font-bold text-[#111D12]"
                    />
                  </div>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA] flex justify-between items-center text-xs">
                <span className="text-[#2D4530] font-bold">Total Debit Memo Value:</span>
                <span className="font-display font-black text-base text-[#1D3B23]">
                  ₹{((Number(returnQty) || 0) * selectedBatchItem.unitPrice).toLocaleString()}
                </span>
              </div>

              {isFieldVisible('remarks') && (
                <div>
                  <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                    Remarks / Return Reason {isFieldMandatory('remarks') && <span className="text-rose-500 font-bold">*</span>}
                  </label>
                  <input
                    type="text"
                    required={isFieldMandatory('remarks')}
                    value={remarks}
                    onChange={e => setRemarks(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-medium text-[#111D12]"
                  />
                </div>
              )}

              {/* Custom Form Fields Added by Admin */}
              {activeCustomFields.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {activeCustomFields.map(field => (
                    <div key={field.id} className={field.fieldType === 'textarea' ? 'sm:col-span-2' : ''}>
                      <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                        {field.label} {field.isCompulsory && <span className="text-rose-500 font-bold">*</span>}
                      </label>
                      {field.fieldType === 'select' ? (
                        <select
                          value={customFieldValues[field.fieldName] || ''}
                          onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                          required={field.isCompulsory}
                          className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-xs font-semibold text-[#111D12]"
                        >
                          <option value="">Select option</option>
                          {field.options?.map(opt => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      ) : field.fieldType === 'textarea' ? (
                        <textarea
                          value={customFieldValues[field.fieldName] || ''}
                          onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                          placeholder={field.placeholder || ''}
                          required={field.isCompulsory}
                          rows={2}
                          className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-xs font-semibold text-[#111D12]"
                        />
                      ) : field.fieldType === 'checkbox' ? (
                        <label className="flex items-center gap-2 mt-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!customFieldValues[field.fieldName]}
                            onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.checked }))}
                            className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className="font-semibold text-[#111D12]">{field.label}</span>
                        </label>
                      ) : (
                        <input
                          type={field.fieldType === 'number' ? 'number' : field.fieldType === 'date' ? 'date' : 'text'}
                          value={customFieldValues[field.fieldName] || ''}
                          onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                          placeholder={field.placeholder || ''}
                          required={field.isCompulsory}
                          className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-xs font-semibold text-[#111D12]"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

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
