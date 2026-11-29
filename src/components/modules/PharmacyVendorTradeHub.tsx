import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2,
  Plus,
  Edit3,
  Search,
  ShoppingBag,
  TrendingUp,
  RotateCcw,
  Phone,
  Mail,
  MapPin,
  FileText,
  CheckCircle2,
  X,
  Receipt,
  Printer,
  Trash2
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { printTabularReport } from '../../lib/printTabular';
import {
  PharmacyPurchaseRecord,
  PharmacySaleRecord,
  PharmacyVendor,
  loadPurchaseHistory,
  loadSalesHistory,
  loadVendors,
  savePurchaseHistory,
  saveSalesHistory,
  saveVendors
} from '../../lib/pharmacyVendorStore';
import { RTVDebitMemo } from './NearExpiryVendorDesk';

type TradeTab = 'all' | 'purchases' | 'sales' | 'vendors_rtv';

export const PharmacyVendorTradeHub: React.FC = () => {
  const { currentTenant, pharmacyItems } = useHospitalOS();
  const tenantId = currentTenant?.id || 'default';

  const [activeTab, setActiveTab] = useState<TradeTab>('all');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const [vendors, setVendors] = useState<PharmacyVendor[]>(() => loadVendors(tenantId));
  const [sales, setSales] = useState<PharmacySaleRecord[]>(() => loadSalesHistory(tenantId));
  const [purchases, setPurchases] = useState<PharmacyPurchaseRecord[]>(() => loadPurchaseHistory(tenantId));
  const [rtvMemos, setRtvMemos] = useState<RTVDebitMemo[]>(() => {
    try {
      const saved = localStorage.getItem(`hospital_rtv_memos__${tenantId}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Modals
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<PharmacyVendor | null>(null);
  const [vendorForm, setVendorForm] = useState<Omit<PharmacyVendor, 'id' | 'createdAt'>>({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    gstNumber: '',
    drugLicenseNo: '',
    address: '',
    city: '',
    paymentTerms: 'Net 30 Days',
    notes: ''
  });

  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<PharmacySaleRecord | null>(null);
  const [saleForm, setSaleForm] = useState<Omit<PharmacySaleRecord, 'id'>>({
    invoiceNo: '',
    date: new Date().toISOString().slice(0, 10),
    patientName: '',
    patientPhone: '',
    itemName: '',
    batchNo: '',
    quantity: 1,
    unitPrice: 0,
    discountPct: 0,
    totalAmount: 0,
    paymentMode: 'Cash',
    remarks: ''
  });

  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<PharmacyPurchaseRecord | null>(null);
  const [purchaseForm, setPurchaseForm] = useState<Omit<PharmacyPurchaseRecord, 'id'>>({
    billNo: '',
    date: new Date().toISOString().slice(0, 10),
    vendorId: '',
    vendorName: '',
    itemName: '',
    batchNo: '',
    expiryDate: '',
    quantity: 1,
    purchaseRate: 0,
    totalCost: 0,
    paymentStatus: 'Paid',
    remarks: ''
  });

  const [rtvModalOpen, setRtvModalOpen] = useState(false);
  const [rtvForm, setRtvForm] = useState({
    vendorName: '',
    itemName: '',
    batchNo: '',
    quantityReturned: 1,
    unitRate: 0,
    status: 'Pending Vendor Pickup' as RTVDebitMemo['status'],
    remarks: ''
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    const reload = () => {
      setVendors(loadVendors(tenantId));
      setSales(loadSalesHistory(tenantId));
      setPurchases(loadPurchaseHistory(tenantId));
      try {
        const saved = localStorage.getItem(`hospital_rtv_memos__${tenantId}`);
        setRtvMemos(saved ? JSON.parse(saved) : []);
      } catch {}
    };
    reload();
    window.addEventListener('hospitalos:pharmacy-trade-updated', reload);
    window.addEventListener('storage', reload);
    return () => {
      window.removeEventListener('hospitalos:pharmacy-trade-updated', reload);
      window.removeEventListener('storage', reload);
    };
  }, [tenantId]);

  // Metrics
  const totalSalesAmount = useMemo(() => sales.reduce((s, r) => s + (Number(r.totalAmount) || 0), 0), [sales]);
  const totalPurchaseAmount = useMemo(() => purchases.reduce((s, r) => s + (Number(r.totalCost) || 0), 0), [purchases]);
  const totalRtvCredit = useMemo(() => rtvMemos.reduce((s, r) => s + (Number(r.totalCreditAmount) || 0), 0), [rtvMemos]);

  // Filtered lists
  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sales;
    return sales.filter(
      s =>
        s.invoiceNo.toLowerCase().includes(q) ||
        s.patientName.toLowerCase().includes(q) ||
        s.itemName.toLowerCase().includes(q) ||
        s.batchNo.toLowerCase().includes(q)
    );
  }, [sales, search]);

  const filteredPurchases = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return purchases;
    return purchases.filter(
      p =>
        p.billNo.toLowerCase().includes(q) ||
        p.vendorName.toLowerCase().includes(q) ||
        p.itemName.toLowerCase().includes(q) ||
        p.batchNo.toLowerCase().includes(q)
    );
  }, [purchases, search]);

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return vendors;
    return vendors.filter(
      v =>
        v.name.toLowerCase().includes(q) ||
        v.contactPerson.toLowerCase().includes(q) ||
        v.phone.toLowerCase().includes(q) ||
        v.gstNumber.toLowerCase().includes(q) ||
        v.city.toLowerCase().includes(q)
    );
  }, [vendors, search]);

  // Handlers: Vendor
  const openAddVendor = () => {
    setEditingVendor(null);
    setVendorForm({
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      gstNumber: '',
      drugLicenseNo: '',
      address: '',
      city: '',
      paymentTerms: 'Net 30 Days',
      notes: ''
    });
    setVendorModalOpen(true);
  };

  const openEditVendor = (v: PharmacyVendor) => {
    setEditingVendor(v);
    setVendorForm({
      name: v.name,
      contactPerson: v.contactPerson,
      phone: v.phone,
      email: v.email,
      gstNumber: v.gstNumber,
      drugLicenseNo: v.drugLicenseNo,
      address: v.address,
      city: v.city,
      paymentTerms: v.paymentTerms,
      notes: v.notes || ''
    });
    setVendorModalOpen(true);
  };

  const handleSaveVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorForm.name.trim()) return;
    if (editingVendor) {
      const updated = vendors.map(v => (v.id === editingVendor.id ? { ...editingVendor, ...vendorForm } : v));
      setVendors(updated);
      saveVendors(tenantId, updated);
      showToast(`Updated vendor "${vendorForm.name}".`);
    } else {
      const created: PharmacyVendor = {
        id: `VND-${Date.now().toString(36).toUpperCase()}`,
        ...vendorForm,
        createdAt: new Date().toISOString()
      };
      const updated = [created, ...vendors];
      setVendors(updated);
      saveVendors(tenantId, updated);
      showToast(`Added vendor "${created.name}".`);
    }
    setVendorModalOpen(false);
  };

  // Handlers: Sale
  const openAddSale = () => {
    setEditingSale(null);
    setSaleForm({
      invoiceNo: `INV-${Date.now().toString().slice(-5)}`,
      date: new Date().toISOString().slice(0, 10),
      patientName: '',
      patientPhone: '',
      itemName: '',
      batchNo: '',
      quantity: 1,
      unitPrice: 0,
      discountPct: 0,
      totalAmount: 0,
      paymentMode: 'Cash',
      remarks: ''
    });
    setSaleModalOpen(true);
  };

  const openEditSale = (s: PharmacySaleRecord) => {
    setEditingSale(s);
    setSaleForm({
      invoiceNo: s.invoiceNo,
      date: s.date,
      patientName: s.patientName,
      patientPhone: s.patientPhone || '',
      itemName: s.itemName,
      batchNo: s.batchNo,
      quantity: s.quantity,
      unitPrice: s.unitPrice,
      discountPct: s.discountPct,
      totalAmount: s.totalAmount,
      paymentMode: s.paymentMode,
      remarks: s.remarks || ''
    });
    setSaleModalOpen(true);
  };

  const handleSaveSale = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(saleForm.quantity) || 0;
    const rate = Number(saleForm.unitPrice) || 0;
    const disc = Number(saleForm.discountPct) || 0;
    const computedTotal = Math.max(0, qty * rate * (1 - disc / 100));
    const payload = { ...saleForm, quantity: qty, unitPrice: rate, discountPct: disc, totalAmount: Number(saleForm.totalAmount) || computedTotal };

    if (editingSale) {
      const updated = sales.map(s => (s.id === editingSale.id ? { ...editingSale, ...payload } : s));
      setSales(updated);
      saveSalesHistory(tenantId, updated);
      showToast(`Updated sale ${payload.invoiceNo}.`);
    } else {
      const created: PharmacySaleRecord = { id: `SALE-${Date.now().toString(36)}`, ...payload };
      const updated = [created, ...sales];
      setSales(updated);
      saveSalesHistory(tenantId, updated);
      showToast(`Recorded sale ${created.invoiceNo}.`);
    }
    setSaleModalOpen(false);
  };

  // Handlers: Purchase
  const openAddPurchase = () => {
    setEditingPurchase(null);
    setPurchaseForm({
      billNo: `PO-${Date.now().toString().slice(-5)}`,
      date: new Date().toISOString().slice(0, 10),
      vendorId: vendors[0]?.id || '',
      vendorName: vendors[0]?.name || '',
      itemName: '',
      batchNo: '',
      expiryDate: '',
      quantity: 1,
      purchaseRate: 0,
      totalCost: 0,
      paymentStatus: 'Paid',
      remarks: ''
    });
    setPurchaseModalOpen(true);
  };

  const openEditPurchase = (p: PharmacyPurchaseRecord) => {
    setEditingPurchase(p);
    setPurchaseForm({
      billNo: p.billNo,
      date: p.date,
      vendorId: p.vendorId || '',
      vendorName: p.vendorName,
      itemName: p.itemName,
      batchNo: p.batchNo,
      expiryDate: p.expiryDate,
      quantity: p.quantity,
      purchaseRate: p.purchaseRate,
      totalCost: p.totalCost,
      paymentStatus: p.paymentStatus,
      remarks: p.remarks || ''
    });
    setPurchaseModalOpen(true);
  };

  const handleSavePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(purchaseForm.quantity) || 0;
    const rate = Number(purchaseForm.purchaseRate) || 0;
    const computedCost = qty * rate;
    const payload = {
      ...purchaseForm,
      quantity: qty,
      purchaseRate: rate,
      totalCost: Number(purchaseForm.totalCost) || computedCost
    };

    if (editingPurchase) {
      const updated = purchases.map(p => (p.id === editingPurchase.id ? { ...editingPurchase, ...payload } : p));
      setPurchases(updated);
      savePurchaseHistory(tenantId, updated);
      showToast(`Updated purchase ${payload.billNo}.`);
    } else {
      const created: PharmacyPurchaseRecord = { id: `PUR-${Date.now().toString(36)}`, ...payload };
      const updated = [created, ...purchases];
      setPurchases(updated);
      savePurchaseHistory(tenantId, updated);
      showToast(`Recorded purchase ${created.billNo}.`);
    }
    setPurchaseModalOpen(false);
  };

  const handleDeleteSale = (sale: PharmacySaleRecord) => {
    const updated = sales.filter(s => s.id !== sale.id);
    setSales(updated);
    saveSalesHistory(tenantId, updated);
    showToast(`Deleted sale ${sale.invoiceNo}.`);
  };

  const handleDeletePurchase = (purchase: PharmacyPurchaseRecord) => {
    const updated = purchases.filter(p => p.id !== purchase.id);
    setPurchases(updated);
    savePurchaseHistory(tenantId, updated);
    showToast(`Deleted purchase ${purchase.billNo}.`);
  };

  const handleSaveRtv = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rtvForm.vendorName.trim() || !rtvForm.itemName.trim()) return;
    const qty = Number(rtvForm.quantityReturned) || 1;
    const rate = Number(rtvForm.unitRate) || 0;
    const newMemo: RTVDebitMemo = {
      id: `RTV-${Date.now().toString().slice(-6)}`,
      memoNumber: `RTV-MEMO-${Date.now().toString().slice(-4)}`,
      vendorName: rtvForm.vendorName.trim(),
      itemName: rtvForm.itemName.trim(),
      batchNo: rtvForm.batchNo.trim() || 'N/A',
      quantityReturned: qty,
      unitRate: rate,
      totalCreditAmount: qty * rate,
      createdDate: new Date().toISOString().slice(0, 10),
      status: rtvForm.status,
      remarks: rtvForm.remarks.trim()
    };
    const updated = [newMemo, ...rtvMemos];
    setRtvMemos(updated);
    try {
      localStorage.setItem(`hospital_rtv_memos__${tenantId}`, JSON.stringify(updated));
      window.dispatchEvent(new Event('hospitalos:pharmacy-trade-updated'));
    } catch {}
    setRtvModalOpen(false);
    showToast(`Created RTV Debit Memo #${newMemo.memoNumber}.`);
  };

  const handleUpdateRtvStatus = (memoId: string, nextStatus: RTVDebitMemo['status']) => {
    const updated = rtvMemos.map(m => (m.id === memoId ? { ...m, status: nextStatus } : m));
    setRtvMemos(updated);
    try {
      localStorage.setItem(`hospital_rtv_memos__${tenantId}`, JSON.stringify(updated));
      window.dispatchEvent(new Event('hospitalos:pharmacy-trade-updated'));
    } catch {}
    showToast(
      nextStatus === 'Picked Up by Courier'
        ? 'Marked RTV as Picked Up by Courier.'
        : nextStatus === 'Credit Note Received'
        ? 'Picked return accepted & credit note received!'
        : `Updated RTV status to ${nextStatus}.`
    );
  };

  return (
    <div className="space-y-6 glide-enter text-[#111D12]">
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-[#1D3B23] text-white px-5 py-3 rounded-2xl shadow-2xl border border-white/20 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-[#A3E635]" />
          <span className="text-xs font-bold">{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#112415] via-[#1D3B23] to-[#264E2E] text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10.5px] font-black uppercase tracking-wider text-[#A3E635]">
            <Building2 className="w-3.5 h-3.5" />
            <span>Pharmacy Trade, Vendors &amp; Return Ledger</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight">
            Vendors, Sales &amp; Purchase History
          </h1>
          <p className="text-xs sm:text-sm text-white/80 max-w-2xl">
            Manage pharmaceutical distributors, audit editable Sales &amp; Purchase records, and issue Return-to-Vendor (RTV) debit notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={openAddVendor}
            className="px-4 py-2.5 rounded-xl bg-white text-[#1D3B23] hover:bg-[#E5E8CE] text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Vendor</span>
          </button>
          <button
            onClick={openAddPurchase}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Add Purchase</span>
          </button>
          <button
            onClick={openAddSale}
            className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
          >
            <Receipt className="w-4 h-4" />
            <span>Add Sale</span>
          </button>
        </div>
      </div>

      {/* Tabs + Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-[#CBD6BA] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'all' ? 'bg-[#1D3B23] text-white shadow-sm' : 'bg-[#F5F8ED] text-[#2D4530] hover:bg-[#E5E8CE]'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Sales &amp; Purchases ({sales.length + purchases.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('purchases')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'purchases' ? 'bg-[#1D3B23] text-white shadow-sm' : 'bg-[#F5F8ED] text-[#2D4530] hover:bg-[#E5E8CE]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Purchase History ({purchases.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('sales')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'sales' ? 'bg-[#1D3B23] text-white shadow-sm' : 'bg-[#F5F8ED] text-[#2D4530] hover:bg-[#E5E8CE]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Sales History ({sales.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('vendors_rtv')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'vendors_rtv' ? 'bg-[#1D3B23] text-white shadow-sm' : 'bg-[#F5F8ED] text-[#2D4530] hover:bg-[#E5E8CE]'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Vendors &amp; Return to Vendor ({vendors.length})</span>
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#2D4530]/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search invoice, bill, vendor, medicine..."
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA] text-xs font-medium focus:outline-none focus:border-[#1D3B23]"
          />
        </div>
      </div>

      {/* TAB 1: SALES HISTORY */}
      {(activeTab === 'all' || activeTab === 'sales') && (
        <div className="bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#CBD6BA]/60 bg-[#FAFBF6] flex items-center justify-between">
            <div>
              <h2 className="font-display font-black text-base text-[#111D12]">Detailed Sales History</h2>
              <p className="text-xs text-[#2D4530]">All pharmacy dispensing &amp; counter sales with inline edit</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  printTabularReport({
                    hospitalName: currentTenant?.name || 'HospitalOS',
                    title: 'Pharmacy Sales History',
                    columns: [
                      { label: 'Invoice', width: '13%' },
                      { label: 'Date', width: '11%' },
                      { label: 'Patient', width: '18%' },
                      { label: 'Medicine', width: '22%' },
                      { label: 'Batch', width: '10%' },
                      { label: 'Qty', align: 'right', width: '6%' },
                      { label: 'Mode', width: '9%' },
                      { label: 'Total (₹)', align: 'right', width: '11%' }
                    ],
                    rows: filteredSales.map(s => [
                      s.invoiceNo,
                      s.date,
                      s.patientName,
                      s.itemName,
                      s.batchNo || '—',
                      s.quantity,
                      s.paymentMode,
                      `₹${(Number(s.totalAmount) || 0).toLocaleString('en-IN')}`
                    ]),
                    footerRow: [
                      'Total',
                      '',
                      '',
                      `${filteredSales.length} Sales`,
                      '',
                      filteredSales.reduce((a, s) => a + (Number(s.quantity) || 0), 0),
                      '',
                      `₹${filteredSales.reduce((a, s) => a + (Number(s.totalAmount) || 0), 0).toLocaleString('en-IN')}`
                    ]
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-white border border-[#CBD6BA] hover:bg-[#E5E8CE] text-[#1D3B23] text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Table</span>
              </button>
              <button
                onClick={openAddSale}
                className="px-3.5 py-2 rounded-xl bg-[#1D3B23] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Sale</span>
              </button>
            </div>
          </div>
          {filteredSales.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#2D4530]">
              No sales records yet. Dispense medicine from Pharmacy or click &ldquo;New Sale&rdquo;.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F7EC] text-[#2D4530] uppercase text-[10px] font-black border-b border-[#CBD6BA]">
                  <tr>
                    <th className="py-3 px-4">Date &amp; Invoice</th>
                    <th className="py-3 px-4">Patient</th>
                    <th className="py-3 px-4">Medicine &amp; Batch</th>
                    <th className="py-3 px-4">Qty &times; Rate</th>
                    <th className="py-3 px-4">Disc %</th>
                    <th className="py-3 px-4">Payment</th>
                    <th className="py-3 px-4 text-right">Total (₹)</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#CBD6BA]/40">
                  {filteredSales.map(s => (
                    <tr key={s.id} className="hover:bg-[#F8FAF5] transition">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-[#1D3B23] block">{s.invoiceNo}</span>
                        <span className="text-[10.5px] text-[#2D4530]">{s.date}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold block">{s.patientName}</span>
                        {s.patientPhone && <span className="text-[10.5px] text-[#2D4530]">{s.patientPhone}</span>}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold block">{s.itemName}</span>
                        <span className="font-mono text-[10.5px] text-[#2D4530]">Batch: {s.batchNo || 'N/A'}</span>
                      </td>
                      <td className="py-3 px-4 font-mono">{s.quantity} &times; ₹{s.unitPrice}</td>
                      <td className="py-3 px-4 font-mono">{s.discountPct || 0}%</td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E5E8CE] text-[#1D3B23] text-[10px] font-black">
                          {s.paymentMode}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-[#1D3B23]">
                        ₹{(Number(s.totalAmount) || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openEditSale(s)}
                            className="px-2.5 py-1 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#1D3B23] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => handleDeleteSale(s)}
                            title={`Delete sale ${s.invoiceNo}`}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PURCHASE HISTORY */}
      {(activeTab === 'all' || activeTab === 'purchases') && (
        <div className="bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#CBD6BA]/60 bg-[#FAFBF6] flex items-center justify-between">
            <div>
              <h2 className="font-display font-black text-base text-[#111D12]">Detailed Purchase History</h2>
              <p className="text-xs text-[#2D4530]">All vendor procurement bills, batches, and rates with inline edit</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  printTabularReport({
                    hospitalName: currentTenant?.name || 'HospitalOS',
                    title: 'Pharmacy Purchase History',
                    columns: [
                      { label: 'Bill #', width: '12%' },
                      { label: 'Date', width: '10%' },
                      { label: 'Vendor', width: '18%' },
                      { label: 'Medicine', width: '20%' },
                      { label: 'Batch', width: '10%' },
                      { label: 'Expiry', width: '10%' },
                      { label: 'Qty', align: 'right', width: '6%' },
                      { label: 'Status', width: '6%' },
                      { label: 'Total (₹)', align: 'right', width: '8%' }
                    ],
                    rows: filteredPurchases.map(p => [
                      p.billNo,
                      p.date,
                      p.vendorName,
                      p.itemName,
                      p.batchNo || '—',
                      p.expiryDate || '—',
                      p.quantity,
                      p.paymentStatus,
                      `₹${(Number(p.totalCost) || 0).toLocaleString('en-IN')}`
                    ]),
                    footerRow: [
                      'Total',
                      '',
                      '',
                      `${filteredPurchases.length} Bills`,
                      '',
                      '',
                      filteredPurchases.reduce((a, p) => a + (Number(p.quantity) || 0), 0),
                      '',
                      `₹${filteredPurchases.reduce((a, p) => a + (Number(p.totalCost) || 0), 0).toLocaleString('en-IN')}`
                    ]
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-white border border-[#CBD6BA] hover:bg-[#E5E8CE] text-[#1D3B23] text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Table</span>
              </button>
              <button
                onClick={openAddPurchase}
                className="px-3.5 py-2 rounded-xl bg-[#1D3B23] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Purchase</span>
              </button>
            </div>
          </div>
          {filteredPurchases.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#2D4530]">
              No purchase bills recorded yet. Click &ldquo;New Purchase&rdquo; to log stock procured from a vendor.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F7EC] text-[#2D4530] uppercase text-[10px] font-black border-b border-[#CBD6BA]">
                  <tr>
                    <th className="py-3 px-4">Date &amp; Bill #</th>
                    <th className="py-3 px-4">Vendor</th>
                    <th className="py-3 px-4">Medicine &amp; Batch</th>
                    <th className="py-3 px-4">Expiry</th>
                    <th className="py-3 px-4">Qty &times; Rate</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Total Cost (₹)</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#CBD6BA]/40">
                  {filteredPurchases.map(p => (
                    <tr key={p.id} className="hover:bg-[#F8FAF5] transition">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-[#1D3B23] block">{p.billNo}</span>
                        <span className="text-[10.5px] text-[#2D4530]">{p.date}</span>
                      </td>
                      <td className="py-3 px-4 font-bold">{p.vendorName}</td>
                      <td className="py-3 px-4">
                        <span className="font-bold block">{p.itemName}</span>
                        <span className="font-mono text-[10.5px] text-[#2D4530]">Batch: {p.batchNo || 'N/A'}</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px]">{p.expiryDate || '—'}</td>
                      <td className="py-3 px-4 font-mono">{p.quantity} &times; ₹{p.purchaseRate}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                          p.paymentStatus === 'Paid'
                            ? 'bg-emerald-100 text-emerald-900'
                            : p.paymentStatus === 'Partial'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-rose-100 text-rose-900'
                        }`}>
                          {p.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-[#111D12]">
                        ₹{(Number(p.totalCost) || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setRtvForm({
                                vendorName: p.vendorName,
                                itemName: p.itemName,
                                batchNo: p.batchNo,
                                quantityReturned: 1,
                                unitRate: p.purchaseRate,
                                status: 'Pending Vendor Pickup',
                                remarks: `Return against ${p.billNo}`
                              });
                              setRtvModalOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            title="Return this item to vendor"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>RTV</span>
                          </button>
                          <button
                            onClick={() => openEditPurchase(p)}
                            className="px-2.5 py-1 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#1D3B23] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => handleDeletePurchase(p)}
                            title={`Delete purchase ${p.billNo}`}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VENDORS DIRECTORY & RETURN TO VENDOR */}
      {activeTab === 'vendors_rtv' && (
        <div className="space-y-6">
          {/* Vendors Directory */}
          <div className="bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#CBD6BA]/60 bg-[#FAFBF6] flex items-center justify-between">
              <div>
                <h2 className="font-display font-black text-base text-[#111D12]">Registered Vendors &amp; Distributors</h2>
                <p className="text-xs text-[#2D4530]">Full supplier profiles, drug licenses, GSTIN, and payment terms</p>
              </div>
              <button
                onClick={openAddVendor}
                className="px-3.5 py-2 rounded-xl bg-[#1D3B23] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Vendor</span>
              </button>
            </div>

            {filteredVendors.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#2D4530]">
                No vendors registered yet. Click &ldquo;Add Vendor&rdquo; to add a pharmaceutical distributor.
              </div>
            ) : (
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredVendors.map(v => (
                  <div key={v.id} className="p-4 rounded-2xl border border-[#CBD6BA] bg-[#FAFBF6] space-y-2.5 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display font-black text-sm text-[#111D12]">{v.name}</h3>
                          <p className="text-[11px] font-bold text-[#2D4530]">Contact: {v.contactPerson || '—'}</p>
                        </div>
                        <button
                          onClick={() => openEditVendor(v)}
                          className="px-2.5 py-1 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#1D3B23] text-[10.5px] font-black flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      </div>
                      <div className="text-[11px] text-[#2D4530] space-y-1 pt-1">
                        {v.phone && (
                          <p className="flex items-center gap-1.5"><Phone className="w-3 h-3" /> {v.phone}</p>
                        )}
                        {v.email && (
                          <p className="flex items-center gap-1.5"><Mail className="w-3 h-3" /> {v.email}</p>
                        )}
                        {(v.address || v.city) && (
                          <p className="flex items-center gap-1.5"><MapPin className="w-3 h-3" /> {[v.address, v.city].filter(Boolean).join(', ')}</p>
                        )}
                        {v.gstNumber && (
                          <p className="font-mono text-[10.5px]">GSTIN: <strong>{v.gstNumber}</strong></p>
                        )}
                        {v.drugLicenseNo && (
                          <p className="font-mono text-[10.5px]">Drug Lic: <strong>{v.drugLicenseNo}</strong></p>
                        )}
                      </div>
                    </div>
                    <div className="pt-2 border-t border-[#CBD6BA]/60 space-y-2 text-[10.5px]">
                      <div className="flex items-center justify-between text-[#2D4530]">
                        <span>Purchases: <strong>{purchases.filter(p => p.vendorName.toLowerCase() === v.name.toLowerCase()).length}</strong></span>
                        <span>RTVs: <strong>{rtvMemos.filter(m => m.vendorName.toLowerCase() === v.name.toLowerCase()).length}</strong></span>
                      </div>
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            setSearch(v.name);
                            setActiveTab('purchases');
                          }}
                          className="px-2.5 py-0.5 rounded-full bg-white border border-[#CBD6BA] font-bold text-[#1D3B23] hover:bg-[#E5E8CE] cursor-pointer"
                        >
                          Purchase History
                        </button>
                        <button
                          onClick={() => {
                            setRtvForm({
                              vendorName: v.name,
                              itemName: pharmacyItems[0]?.name || '',
                              batchNo: pharmacyItems[0]?.batchNo || '',
                              quantityReturned: 1,
                              unitRate: pharmacyItems[0]?.unitPrice || 0,
                              status: 'Pending Vendor Pickup',
                              remarks: ''
                            });
                            setRtvModalOpen(true);
                          }}
                          className="font-black text-[#1D3B23] hover:underline cursor-pointer"
                        >
                          + Return to Vendor
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Return to Vendor Log */}
          <div className="bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#CBD6BA]/60 bg-[#FAFBF6] flex items-center justify-between">
              <div>
                <h2 className="font-display font-black text-base text-[#111D12]">Return to Vendor (RTV) Memos</h2>
                <p className="text-xs text-[#2D4530]">Distributor return vouchers synced with Near-Expiry &amp; Returns</p>
              </div>
              <button
                onClick={() => {
                  setRtvForm({
                    vendorName: vendors[0]?.name || '',
                    itemName: '',
                    batchNo: '',
                    quantityReturned: 1,
                    unitRate: 0,
                    status: 'Pending Vendor Pickup',
                    remarks: ''
                  });
                  setRtvModalOpen(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Create RTV Memo</span>
              </button>
            </div>
            {rtvMemos.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#2D4530]">
                <FileText className="w-7 h-7 mx-auto mb-1 text-[#CBD6BA]" />
                No Return-to-Vendor memos yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F5F7EC] text-[#2D4530] uppercase text-[10px] font-black border-b border-[#CBD6BA]">
                    <tr>
                      <th className="py-3 px-4">Memo # &amp; Date</th>
                      <th className="py-3 px-4">Vendor</th>
                      <th className="py-3 px-4">Item &amp; Batch</th>
                      <th className="py-3 px-4">Qty</th>
                      <th className="py-3 px-4">Credit (₹)</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Accept / Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#CBD6BA]/40">
                    {rtvMemos.map(m => (
                      <tr key={m.id} className="hover:bg-[#F8FAF5]">
                        <td className="py-3 px-4">
                          <span className="font-bold block">{m.memoNumber}</span>
                          <span className="text-[10.5px] font-mono text-[#2D4530]">{m.createdDate}</span>
                        </td>
                        <td className="py-3 px-4 font-bold">{m.vendorName}</td>
                        <td className="py-3 px-4">
                          <span className="font-bold block">{m.itemName}</span>
                          <span className="text-[10.5px] font-mono text-[#2D4530]">Batch: {m.batchNo}</span>
                        </td>
                        <td className="py-3 px-4 font-bold">{m.quantityReturned}</td>
                        <td className="py-3 px-4 font-mono font-black text-[#1D3B23]">₹{m.totalCreditAmount.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                            m.status === 'Credit Note Received'
                              ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                              : m.status === 'Picked Up by Courier'
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : 'bg-[#E5E8CE] text-[#1D3B23] border-[#CBD6BA]'
                          }`}>
                            {m.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {m.status === 'Pending Vendor Pickup' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateRtvStatus(m.id, 'Picked Up by Courier')}
                              className="px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black cursor-pointer"
                            >
                              Mark Picked Up
                            </button>
                          )}
                          {m.status === 'Picked Up by Courier' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateRtvStatus(m.id, 'Credit Note Received')}
                              className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer shadow-xs"
                            >
                              Accept Picked
                            </button>
                          )}
                          {m.status === 'Credit Note Received' && (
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
        </div>
      )}

      {/* VENDOR MODAL */}
      {vendorModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4" onClick={() => setVendorModalOpen(false)}>
          <div className="w-full max-w-lg bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#CBD6BA] pb-3">
              <h3 className="font-display font-black text-base">{editingVendor ? 'Edit Vendor Profile' : 'Add New Pharmaceutical Vendor'}</h3>
              <button onClick={() => setVendorModalOpen(false)} className="p-1 rounded-lg hover:bg-stone-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveVendor} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Vendor / Company Name *</label>
                  <input required value={vendorForm.name} onChange={e => setVendorForm({ ...vendorForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Contact Person</label>
                  <input value={vendorForm.contactPerson} onChange={e => setVendorForm({ ...vendorForm, contactPerson: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Phone Number</label>
                  <input value={vendorForm.phone} onChange={e => setVendorForm({ ...vendorForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Email</label>
                  <input type="email" value={vendorForm.email} onChange={e => setVendorForm({ ...vendorForm, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">GSTIN</label>
                  <input value={vendorForm.gstNumber} onChange={e => setVendorForm({ ...vendorForm, gstNumber: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Drug License No.</label>
                  <input value={vendorForm.drugLicenseNo} onChange={e => setVendorForm({ ...vendorForm, drugLicenseNo: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">City</label>
                  <input value={vendorForm.city} onChange={e => setVendorForm({ ...vendorForm, city: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Payment Terms</label>
                  <input value={vendorForm.paymentTerms} onChange={e => setVendorForm({ ...vendorForm, paymentTerms: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Full Address</label>
                <input value={vendorForm.address} onChange={e => setVendorForm({ ...vendorForm, address: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
              </div>
              <div>
                <label className="block font-bold mb-1">Notes</label>
                <textarea rows={2} value={vendorForm.notes} onChange={e => setVendorForm({ ...vendorForm, notes: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setVendorModalOpen(false)} className="px-4 py-2 rounded-xl border border-[#CBD6BA] font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#1D3B23] text-white font-black cursor-pointer">{editingVendor ? 'Update Vendor' : 'Save Vendor'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* SALE MODAL */}
      {saleModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4" onClick={() => setSaleModalOpen(false)}>
          <div className="w-full max-w-lg bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#CBD6BA] pb-3">
              <h3 className="font-display font-black text-base">{editingSale ? 'Edit Sale Record' : 'Add Pharmacy Sale'}</h3>
              <button onClick={() => setSaleModalOpen(false)} className="p-1 rounded-lg hover:bg-stone-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveSale} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Invoice No *</label>
                  <input required value={saleForm.invoiceNo} onChange={e => setSaleForm({ ...saleForm, invoiceNo: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Date *</label>
                  <input type="date" required value={saleForm.date} onChange={e => setSaleForm({ ...saleForm, date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Patient Name *</label>
                  <input required value={saleForm.patientName} onChange={e => setSaleForm({ ...saleForm, patientName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Patient Phone</label>
                  <input value={saleForm.patientPhone} onChange={e => setSaleForm({ ...saleForm, patientPhone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Medicine / Item *</label>
                  <input required value={saleForm.itemName} onChange={e => setSaleForm({ ...saleForm, itemName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Batch No</label>
                  <input value={saleForm.batchNo} onChange={e => setSaleForm({ ...saleForm, batchNo: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Quantity *</label>
                  <input type="number" min="1" required value={saleForm.quantity} onChange={e => setSaleForm({ ...saleForm, quantity: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Unit Price (₹) *</label>
                  <input type="number" min="0" step="0.01" required value={saleForm.unitPrice} onChange={e => setSaleForm({ ...saleForm, unitPrice: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Discount %</label>
                  <input type="number" min="0" max="100" value={saleForm.discountPct} onChange={e => setSaleForm({ ...saleForm, discountPct: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Payment Mode</label>
                  <select value={saleForm.paymentMode} onChange={e => setSaleForm({ ...saleForm, paymentMode: e.target.value as any })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]">
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="Insurance / Credit">Insurance / Credit</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSaleModalOpen(false)} className="px-4 py-2 rounded-xl border border-[#CBD6BA] font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#1D3B23] text-white font-black cursor-pointer">{editingSale ? 'Update Sale' : 'Save Sale'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* PURCHASE MODAL */}
      {purchaseModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4" onClick={() => setPurchaseModalOpen(false)}>
          <div className="w-full max-w-lg bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#CBD6BA] pb-3">
              <h3 className="font-display font-black text-base">{editingPurchase ? 'Edit Purchase Record' : 'Add Vendor Purchase'}</h3>
              <button onClick={() => setPurchaseModalOpen(false)} className="p-1 rounded-lg hover:bg-stone-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSavePurchase} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">PO / Bill No *</label>
                  <input required value={purchaseForm.billNo} onChange={e => setPurchaseForm({ ...purchaseForm, billNo: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Date *</label>
                  <input type="date" required value={purchaseForm.date} onChange={e => setPurchaseForm({ ...purchaseForm, date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div className="col-span-2">
                  <label className="block font-bold mb-1">Vendor *</label>
                  {vendors.length > 0 ? (
                    <select
                      value={purchaseForm.vendorName}
                      onChange={e => {
                        const v = vendors.find(x => x.name === e.target.value);
                        setPurchaseForm({ ...purchaseForm, vendorId: v?.id || '', vendorName: e.target.value });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]"
                    >
                      <option value="">-- Select Registered Vendor --</option>
                      {vendors.map(v => <option key={v.id} value={v.name}>{v.name} ({v.city || v.phone || 'Vendor'})</option>)}
                    </select>
                  ) : (
                    <input required value={purchaseForm.vendorName} onChange={e => setPurchaseForm({ ...purchaseForm, vendorName: e.target.value })} placeholder="Enter vendor name" className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                  )}
                </div>
                <div>
                  <label className="block font-bold mb-1">Medicine / Item *</label>
                  <input required value={purchaseForm.itemName} onChange={e => setPurchaseForm({ ...purchaseForm, itemName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Batch No</label>
                  <input value={purchaseForm.batchNo} onChange={e => setPurchaseForm({ ...purchaseForm, batchNo: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Expiry Date</label>
                  <input type="date" value={purchaseForm.expiryDate} onChange={e => setPurchaseForm({ ...purchaseForm, expiryDate: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Payment Status</label>
                  <select value={purchaseForm.paymentStatus} onChange={e => setPurchaseForm({ ...purchaseForm, paymentStatus: e.target.value as any })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]">
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                    <option value="Partial">Partial</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Quantity *</label>
                  <input type="number" min="1" required value={purchaseForm.quantity} onChange={e => setPurchaseForm({ ...purchaseForm, quantity: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Purchase Rate (₹) *</label>
                  <input type="number" min="0" step="0.01" required value={purchaseForm.purchaseRate} onChange={e => setPurchaseForm({ ...purchaseForm, purchaseRate: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPurchaseModalOpen(false)} className="px-4 py-2 rounded-xl border border-[#CBD6BA] font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#1D3B23] text-white font-black cursor-pointer">{editingPurchase ? 'Update Purchase' : 'Save Purchase'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* RTV MODAL */}
      {rtvModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4" onClick={() => setRtvModalOpen(false)}>
          <div className="w-full max-w-md bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#CBD6BA] pb-3">
              <h3 className="font-display font-black text-base">Create Return-to-Vendor (RTV) Memo</h3>
              <button onClick={() => setRtvModalOpen(false)} className="p-1 rounded-lg hover:bg-stone-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveRtv} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Vendor Name *</label>
                <input required value={rtvForm.vendorName} onChange={e => setRtvForm({ ...rtvForm, vendorName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Item Name *</label>
                  <input required value={rtvForm.itemName} onChange={e => setRtvForm({ ...rtvForm, itemName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Batch No</label>
                  <input value={rtvForm.batchNo} onChange={e => setRtvForm({ ...rtvForm, batchNo: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Return Qty *</label>
                  <input type="number" min="1" required value={rtvForm.quantityReturned} onChange={e => setRtvForm({ ...rtvForm, quantityReturned: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Unit Rate (₹) *</label>
                  <input type="number" min="0" step="0.01" required value={rtvForm.unitRate} onChange={e => setRtvForm({ ...rtvForm, unitRate: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]" />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Status</label>
                <select value={rtvForm.status} onChange={e => setRtvForm({ ...rtvForm, status: e.target.value as any })} className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA]">
                  <option value="Pending Vendor Pickup">Pending Vendor Pickup</option>
                  <option value="Picked Up by Courier">Picked Up by Courier</option>
                  <option value="Credit Note Received">Credit Note Received</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRtvModalOpen(false)} className="px-4 py-2 rounded-xl border border-[#CBD6BA] font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-amber-600 text-white font-black cursor-pointer">Create RTV</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
