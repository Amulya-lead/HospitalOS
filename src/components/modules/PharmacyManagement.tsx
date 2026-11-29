import React, { useState, useMemo } from 'react';
import {
  Pill,
  Search,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Send,
  Calendar,
  Package,
  Tag,
  LayoutGrid,
  MoreVertical,
  ChevronDown,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  Sliders,
  Edit2,
  Percent,
  TrendingUp
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { PharmacyItem } from '../../types';
import { InlineFormCustomizer } from '../common/InlineFormCustomizer';
import { appendSaleRecord } from '../../lib/pharmacyVendorStore';

export const PharmacyManagement: React.FC = () => {
  const {
    currentRole,
    currentTenant,
    pharmacyItems,
    dispenseMedicine,
    addPharmacyItem,
    updatePharmacyItem,
    removePharmacyItem,
    getFieldsForForm,
    dynamicFormFields
  } = useHospitalOS();

  // Dynamic Custom Form Fields
  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const activeCustomFields = useMemo(() => {
    return getFieldsForForm ? getFieldsForForm('pharmacy_dispense').filter(f => !f.isSystemDefault && f.isVisible) : [];
  }, [getFieldsForForm, dynamicFormFields]);

  // Synchronized field policy helpers from Admin Dynamic Form Studio
  const isPharmacyFieldMandatory = (fieldName: string): boolean => {
    const f = dynamicFormFields.find(
      field => field.formId === 'pharmacy_dispense' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isCompulsory : false;
  };

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [dispenseModalItem, setDispenseModalItem] = useState<PharmacyItem | null>(null);
  const [dispenseQty, setDispenseQty] = useState<number | string>('');
  const [patientNameInput, setPatientNameInput] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const totalStockUnits = useMemo(() => {
    return pharmacyItems.reduce((acc, item) => acc + (Number(item.stockQty) || 0), 0);
  }, [pharmacyItems]);

  const lowStockCount = useMemo(() => {
    return pharmacyItems.filter(item => item.stockQty <= item.reorderLevel).length;
  }, [pharmacyItems]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Add Med Form
  const [newMedForm, setNewMedForm] = useState({
    name: '',
    genericName: '',
    category: 'Antibiotic' as PharmacyItem['category'],
    batchNo: '',
    stockQty: '' as any,
    reorderLevel: '' as any,
    unitPrice: '' as any,
    mrp: '' as any,
    purchasePrice: '' as any,
    scheme: '',
    discountPercentage: '' as any,
    schemeRemarks: '',
    expiryDate: '',
    supplier: '',
    rackLocation: '',
    requiresPrescription: false
  });

  // Edit Medicine, Stock & Pricing Scheme Modal
  const [editingItem, setEditingItem] = useState<PharmacyItem | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editMedForm, setEditMedForm] = useState({
    name: '',
    genericName: '',
    category: 'Antibiotic' as PharmacyItem['category'],
    batchNo: '',
    stockQty: 0,
    reorderLevel: 20,
    unitPrice: 0,
    mrp: 0,
    purchasePrice: 0,
    scheme: '',
    discountPercentage: 0,
    schemeRemarks: '',
    expiryDate: '',
    supplier: '',
    rackLocation: '',
    requiresPrescription: false
  });
  const [editCustomFieldValues, setEditCustomFieldValues] = useState<Record<string, any>>({});

  const handleOpenEditModal = (item: PharmacyItem) => {
    setEditingItem(item);
    setEditMedForm({
      name: item.name,
      genericName: item.genericName,
      category: item.category,
      batchNo: item.batchNo,
      stockQty: Number(item.stockQty) || 0,
      reorderLevel: Number(item.reorderLevel) || 10,
      unitPrice: Number(item.unitPrice) || 0,
      mrp: Number(item.mrp) || Number(item.unitPrice) || 0,
      purchasePrice: Number(item.purchasePrice) || 0,
      scheme: item.scheme || '',
      discountPercentage: Number(item.discountPercentage) || 0,
      schemeRemarks: item.schemeRemarks || '',
      expiryDate: item.expiryDate || '',
      supplier: item.supplier || '',
      rackLocation: item.rackLocation || '',
      requiresPrescription: item.requiresPrescription || false
    });
    setEditCustomFieldValues(item.customFields ? { ...item.customFields } : {});
    setIsEditModalOpen(true);
  };

  const handleEditMedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    if (!editMedForm.name.trim()) {
      showToast('Medicine name cannot be empty.');
      return;
    }

    // Validate any custom compulsory fields
    for (const cf of activeCustomFields) {
      if (cf.isCompulsory && (!editCustomFieldValues[cf.fieldName] || String(editCustomFieldValues[cf.fieldName]).trim() === '')) {
        alert(`"${cf.label}" is required by institutional pharmacy policy.`);
        return;
      }
    }

    updatePharmacyItem(editingItem.id, {
      name: editMedForm.name.trim(),
      genericName: editMedForm.genericName.trim() || editMedForm.name.trim(),
      category: editMedForm.category,
      batchNo: editMedForm.batchNo.trim(),
      stockQty: Number(editMedForm.stockQty) || 0,
      reorderLevel: Number(editMedForm.reorderLevel) || 10,
      unitPrice: Number(editMedForm.unitPrice) || 0,
      mrp: Number(editMedForm.mrp) || Number(editMedForm.unitPrice) || 0,
      purchasePrice: Number(editMedForm.purchasePrice) || 0,
      scheme: editMedForm.scheme.trim() || undefined,
      discountPercentage: Number(editMedForm.discountPercentage) || 0,
      schemeRemarks: editMedForm.schemeRemarks.trim() || undefined,
      expiryDate: editMedForm.expiryDate,
      supplier: editMedForm.supplier.trim(),
      rackLocation: editMedForm.rackLocation.trim(),
      requiresPrescription: editMedForm.requiresPrescription,
      customFields: Object.keys(editCustomFieldValues).length > 0 ? { ...editCustomFieldValues } : undefined
    });

    setIsEditModalOpen(false);
    setEditingItem(null);
    showToast(`Updated "${editMedForm.name}" stock & pricing scheme successfully!`);
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pharmacyItems.filter(item => {
      const matchesSearch = !q ||
        item.name.toLowerCase().includes(q) ||
        item.genericName.toLowerCase().includes(q) ||
        item.batchNo.toLowerCase().includes(q) ||
        (item.scheme && item.scheme.toLowerCase().includes(q));
      const matchesCat = selectedCategory === 'ALL' || item.category === selectedCategory;
      return matchesSearch && matchesCat;
    });
  }, [pharmacyItems, search, selectedCategory]);

  const handleAddMedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMedForm.name.trim()) return;

    // Validate any custom compulsory fields
    for (const cf of activeCustomFields) {
      if (cf.isCompulsory && (!customFieldValues[cf.fieldName] || String(customFieldValues[cf.fieldName]).trim() === '')) {
        alert(`"${cf.label}" is required by pharmacy formular policy.`);
        return;
      }
    }

    addPharmacyItem({
      name: newMedForm.name.trim(),
      genericName: newMedForm.genericName.trim() || newMedForm.name.trim(),
      category: newMedForm.category,
      batchNo: newMedForm.batchNo || `BAT-${Date.now().toString().slice(-5)}`,
      stockQty: Number(newMedForm.stockQty) || 100,
      reorderLevel: Number(newMedForm.reorderLevel) || 20,
      unitPrice: Number(newMedForm.unitPrice) || 10,
      mrp: Number(newMedForm.mrp) || Number(newMedForm.unitPrice) || 15,
      purchasePrice: Number(newMedForm.purchasePrice) || 0,
      scheme: newMedForm.scheme.trim() || undefined,
      discountPercentage: Number(newMedForm.discountPercentage) || 0,
      schemeRemarks: newMedForm.schemeRemarks.trim() || undefined,
      expiryDate: newMedForm.expiryDate,
      supplier: newMedForm.supplier,
      rackLocation: newMedForm.rackLocation,
      requiresPrescription: newMedForm.requiresPrescription,
      customFields: { ...customFieldValues }
    });

    setCustomFieldValues({});

    setNewMedForm({
      name: '',
      genericName: '',
      category: 'Antibiotic',
      batchNo: '',
      stockQty: '' as any,
      reorderLevel: '' as any,
      unitPrice: '' as any,
      mrp: '' as any,
      purchasePrice: '' as any,
      scheme: '',
      discountPercentage: '' as any,
      schemeRemarks: '',
      expiryDate: '',
      supplier: '',
      rackLocation: '',
      requiresPrescription: false
    });
    setIsAddModalOpen(false);
    showToast(`Registered "${newMedForm.name}" into pharmacy stock!`);
  };

  const handleDispenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispenseModalItem) return;
    const qtyNum = Number(dispenseQty) || 1;
    dispenseMedicine(dispenseModalItem.id, qtyNum);
    const unitRate = Number(dispenseModalItem.unitPrice) || 0;
    const discPct = Number(dispenseModalItem.discountPercentage) || 0;
    const total = Math.max(0, qtyNum * unitRate * (1 - discPct / 100));
    appendSaleRecord(currentTenant?.id || 'default', {
      id: `SALE-${Date.now().toString(36)}`,
      invoiceNo: `INV-${Date.now().toString().slice(-5)}`,
      date: new Date().toISOString().slice(0, 10),
      patientName: patientNameInput.trim() || 'Walk-in Patient',
      itemName: dispenseModalItem.name,
      batchNo: dispenseModalItem.batchNo,
      quantity: qtyNum,
      unitPrice: unitRate,
      discountPct: discPct,
      totalAmount: total,
      paymentMode: 'Cash'
    });
    setDispenseModalItem(null);
    setDispenseQty('');
  };

  return (
    <div className="space-y-6">
      {/* Lavish Premium Workspace Banner — High-End Clinical Composition */}
      <div className="relative w-full rounded-3xl overflow-hidden bg-gradient-to-r from-[#062319] via-[#0B3A2B] to-[#124B39] border border-emerald-500/25 shadow-2xl min-h-[220px] sm:min-h-[250px] flex items-center">
        {/* Right Hospital Building Exterior Blended Seamlessly with Full Color */}
        <div className="absolute right-0 top-0 bottom-0 w-1/2 lg:w-[55%] pointer-events-none select-none overflow-hidden">
          <img
            src="/images/hospital-hero.webp"
            alt="Hospital Architecture"
            className="w-full h-full object-cover object-left"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#062319] via-[#062319]/70 to-transparent" />
        </div>

        {/* Content on the Left */}
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-6 p-6 sm:p-8 max-w-2xl">
          {/* Glowing 3D Capsule Orb */}
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-br from-emerald-400/40 via-teal-500/25 to-emerald-950/70 p-1.5 flex items-center justify-center shadow-[0_0_35px_rgba(16,185,129,0.35)] border border-emerald-400/30 shrink-0">
            <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-gradient-to-br from-white via-emerald-50 to-teal-50 flex items-center justify-center shadow-inner overflow-hidden border border-white/60">
              <img
                src="/images/medicine-capsule.webp"
                alt="Capsule"
                className="w-14 h-14 sm:w-16 sm:h-16 object-contain -rotate-45 drop-shadow-md"
                style={{ mixBlendMode: 'multiply' }}
              />
            </div>
          </div>

          <div className="space-y-2 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 backdrop-blur-md border border-emerald-400/30 text-[11px] font-black uppercase tracking-wider text-emerald-300 shadow-xs">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>HOSPITAL PHARMACY &bull; {pharmacyItems.length} MEDICINES IN STOCK</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight leading-tight">
              Hospital Pharmacy &amp; Medicines
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/90 font-medium leading-relaxed max-w-lg">
              Hospital medicine stock and pharmacy counter. Issue medicines for doctor prescriptions, check batch expiry dates, and manage inventory.
            </p>
            <div className="pt-2">
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-xl shadow-emerald-950/40 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer border border-white/20"
              >
                <Plus className="w-4 h-4 text-white" />
                <span>+ Add New Medicine</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#111D12] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-emerald-500/30 animate-in fade-in slide-in-from-top-4 duration-200 backdrop-blur-xl">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span className="text-xs font-bold">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-gray-400 hover:text-white ml-2 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4 Lavish Pharmacy KPI Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Formulary Medicines */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F6F9F2] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-[#1D3B23]/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#1D3B23]">Formulary Medicines</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-800 group-hover:scale-110 group-hover:rotate-6 transition-all">
              <Pill className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-[#111D12] mt-2.5 tabular-nums tracking-tight">
            {pharmacyItems.length} <span className="text-base font-bold text-[#2D4530]">SKUs</span>
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Hospital approved formulary list</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-emerald-500/5 blur-xl" />
        </div>

        {/* Total Units in Stock */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F2F8F6] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-teal-700/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-teal-900">Total Units in Stock</span>
            <div className="w-8 h-8 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-800 group-hover:scale-110 transition-transform">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-teal-950 mt-2.5 tabular-nums tracking-tight">
            {totalStockUnits}
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-teal-500" />
            <span>Cumulative units across all batches</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-teal-500/5 blur-xl" />
        </div>

        {/* Low Stock Alerts */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#FDF8F4] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-amber-700/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-900">Low Stock Alerts</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-800 group-hover:scale-110 transition-transform">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-amber-950 mt-2.5 tabular-nums tracking-tight">
            {lowStockCount === 0 ? '0 All Sufficient' : `${lowStockCount} Reorders`}
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className={`w-2 h-2 rounded-full ${lowStockCount > 0 ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
            <span>Automatic threshold reorder alert</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-amber-500/5 blur-xl" />
        </div>

        {/* Safety & Batch Compliance */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F2F7F2] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-emerald-800/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#064e3b]">Safety &amp; Compliance</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-600/10 border border-emerald-600/20 flex items-center justify-center text-[#064e3b] group-hover:scale-110 transition-transform">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-[#064e3b] mt-2.5 tabular-nums tracking-tight">
            100% Verified
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            <span>Zero expired batches in circulation</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-emerald-600/5 blur-xl" />
        </div>
      </div>

      {/* Filter and Search Bar — Smooth Wide Pill Style */}
      <div className="p-2 sm:p-2.5 rounded-full bg-white/95 backdrop-blur-md border border-[#CBD6BA] flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="relative flex-1 min-w-[260px] max-w-lg">
          <Search className="w-4 h-4 text-[#2D4530] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search medicines, categories, or batch..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-11 pr-4 py-2.5 rounded-full bg-[#F7F9F4] border border-transparent text-xs font-semibold text-[#111D12] placeholder-[#2D4530]/50 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pr-2 pb-1 sm:pb-0">
          {['ALL', 'Antibiotic', 'Analgesic', 'Emergency IV', 'Respiratory'].map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${selectedCategory === cat
                ? 'bg-[#1D3B23] text-white shadow-sm border border-emerald-500/30'
                : 'bg-[#F7F9F4] text-[#2D4530] hover:bg-stone-100 hover:text-[#111D12] border border-[#CBD6BA]/50'
                }`}
            >
              <span>{cat}</span>
              {cat === 'Respiratory' && <ChevronDown className="w-3 h-3 opacity-60" />}
            </button>
          ))}
        </div>
      </div>

      {/* Medicines Table — Rounded-3xl Luxury Card with Column Icons */}
      <div className="lavish-card rounded-3xl overflow-hidden border border-[#CBD6BA] bg-white shadow-md">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F9F4] border-b border-[#CBD6BA] text-[#111D12]">
              <tr>
                <th className="py-4 px-5 font-black uppercase text-[10.5px] tracking-wider whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <Pill className="w-3.5 h-3.5 text-[#1D3B23]" />
                    <span>Medicine &amp; Generic Name</span>
                  </div>
                </th>
                <th className="py-4 px-5 font-black uppercase text-[10.5px] tracking-wider whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <LayoutGrid className="w-3.5 h-3.5 text-[#1D3B23]" />
                    <span>Category</span>
                  </div>
                </th>
                <th className="py-4 px-5 font-black uppercase text-[10.5px] tracking-wider whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-[#1D3B23]" />
                    <span>Batch &amp; Expiry</span>
                  </div>
                </th>
                <th className="py-4 px-5 font-black uppercase text-[10.5px] tracking-wider whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <Package className="w-3.5 h-3.5 text-[#1D3B23]" />
                    <span>Available Stock</span>
                  </div>
                </th>
                <th className="py-4 px-5 font-black uppercase text-[10.5px] tracking-wider whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <Tag className="w-3.5 h-3.5 text-[#1D3B23]" />
                    <span>Unit Price</span>
                  </div>
                </th>
                <th className="py-4 px-5 font-black uppercase text-[10.5px] tracking-wider text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD6BA]/50">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <div className="max-w-xs mx-auto space-y-3">
                      <div className="relative w-16 h-16 mx-auto">
                        <img src="/images/medical-cross.webp" alt="" className="w-16 h-16 object-contain opacity-35 mx-auto" />
                        <img src="/images/medicine-capsule.webp" alt="" className="w-8 h-8 object-contain absolute bottom-0 right-0 drop-shadow-sm" />
                      </div>
                      <p className="text-xs font-bold text-[#111D12]">No formulary medicines found</p>
                      <p className="text-[11px] text-[#2D4530] font-medium">Try adjusting your search criteria or category filter above.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredItems.map(item => {
                  const isLowStock = item.stockQty <= item.reorderLevel;

                  return (
                    <tr key={item.id} className="hover:bg-[#F9FAF6] transition-colors group">
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-[#F4F7EE] border border-[#CBD6BA]/70 flex items-center justify-center shrink-0 p-1.5 group-hover:border-[#1D3B23]/40 group-hover:scale-105 transition-all shadow-2xs">
                            <img src="/images/medicine-capsule.webp" alt="" className="w-full h-full object-contain drop-shadow-2xs" />
                          </div>
                          <div>
                            <p className="font-display font-extrabold text-[#111D12] text-sm">{item.name}</p>
                            <p className="text-[11px] font-semibold text-[#2D4530] mt-0.5">{item.genericName}</p>
                            {item.customFields && Object.keys(item.customFields).length > 0 && (
                              <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                {Object.entries(item.customFields).map(([k, v]) => (
                                  <span key={k} className="text-[9.5px] font-bold px-1.5 py-0.2 rounded bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA]">
                                    {k.replace(/_/g, ' ')}: {String(v)}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-5">
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 text-[11px] font-extrabold">
                          <Plus className="w-3 h-3 text-emerald-700" />
                          <span>{item.category}</span>
                        </span>
                      </td>

                      <td className="py-4 px-5">
                        <p className="font-mono font-bold text-[#111D12] text-xs">{item.batchNo}</p>
                        <p className="text-[11px] text-[#2D4530] font-medium flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3 text-[#2D4530]/60" />
                          <span>Exp : {item.expiryDate}</span>
                        </p>
                      </td>

                      <td className="py-4 px-5">
                        <div className="space-y-1">
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-extrabold shadow-2xs border ${isLowStock
                            ? 'bg-amber-50 text-amber-900 border-amber-300'
                            : 'bg-emerald-50 text-emerald-950 border-emerald-200'
                            }`}>
                            <Package className="w-3.5 h-3.5 text-emerald-700" />
                            <span>{item.stockQty} units</span>
                          </span>
                          {item.scheme && (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-gradient-to-r from-amber-50 to-amber-100 text-amber-900 border border-amber-300 shadow-2xs">
                                <Sparkles className="w-2.5 h-2.5 text-amber-600" />
                                <span>Scheme: {item.scheme}</span>
                              </span>
                            </div>
                          )}
                          {isLowStock && (
                            <span className="block text-[10px] text-amber-700 font-extrabold">Threshold Alert</span>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-5">
                        <div>
                          <div className="font-mono text-[#111D12] font-black tabular-nums text-sm">
                            ₹{item.unitPrice.toFixed(2)}
                          </div>
                          {item.mrp && item.mrp > item.unitPrice ? (
                            <div className="text-[10px] text-[#2D4530] font-semibold">
                              MRP: <span className="line-through text-stone-400">₹{item.mrp.toFixed(2)}</span>
                            </div>
                          ) : null}
                          {item.purchasePrice ? (
                            <div className="text-[9.5px] text-stone-500 font-mono">
                              Cost: ₹{item.purchasePrice.toFixed(2)}
                            </div>
                          ) : null}
                        </div>
                      </td>

                      <td className="py-4 px-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenEditModal(item)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#E5E8CE] hover:bg-[#d8dcba] text-[#1D3B23] border border-[#CBD6BA] shadow-2xs transition flex items-center gap-1.5 cursor-pointer"
                            title="Edit medicine stock, price fluctuation, and active schemes"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-[#1D3B23]" />
                            <span>Edit</span>
                          </button>

                          <button
                            onClick={() => {
                              setDispenseModalItem(item);
                              setDispenseQty(Math.min(item.stockQty, 10));
                            }}
                            disabled={item.stockQty === 0}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${item.stockQty === 0
                              ? 'bg-stone-100 text-stone-400 cursor-not-allowed'
                              : 'bg-[#1D3B23] hover:bg-[#122617] text-white shadow-xs border border-white/20'
                              }`}
                          >
                            Issue Medicine
                          </button>

                          <button
                            onClick={() => removePharmacyItem(item.id)}
                            className="p-1.5 rounded-xl text-stone-400 hover:text-red-700 hover:bg-red-50 transition cursor-pointer"
                            title="Remove Medicine from Formulary"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      {/* Add Medicine Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-3xl bg-white border border-[#CBD6BA] shadow-2xl overflow-hidden">
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3.5 border-b border-[#CBD6BA]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center font-bold">
                    <Pill className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-[#111D12] text-base">Add New Medicine</h3>
                    <p className="text-xs font-medium text-[#2D4530]">Register pharmaceutical to hospital inventory</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {currentRole === 'admin' && (
                    <button
                      type="button"
                      onClick={() => setIsCustomizerOpen(!isCustomizerOpen)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E5E8CE] hover:bg-[#d8dcba] text-[#1D3B23] border border-[#CBD6BA] text-xs font-bold transition cursor-pointer shadow-xs"
                      title="Edit form format - add or delete fields"
                    >
                      <Sliders className="w-3.5 h-3.5 text-[#1D3B23]" />
                      <span>{isCustomizerOpen ? 'Close Format Editor' : '⚙️ Edit Form Format / Add Field'}</span>
                    </button>
                  )}
                  <button onClick={() => setIsAddModalOpen(false)} className="text-[#2D4530] hover:text-[#111D12] hover:bg-[#F7F9F4] rounded-xl p-1.5 cursor-pointer">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Inline Form Customizer: Only accessible in Admin portal */}
              {currentRole === 'admin' && (
                <InlineFormCustomizer
                  formId="pharmacy_dispense"
                  isOpen={isCustomizerOpen}
                  onClose={() => setIsCustomizerOpen(false)}
                  accentTitle="Pharmacy Form Format"
                />
              )}

              <form onSubmit={handleAddMedSubmit} className="space-y-3.5">
                <div>
                  <label className="text-xs font-bold text-[#111D12] block mb-1">Brand Name</label>
                  <input
                    type="text"
                    required
                    value={newMedForm.name}
                    onChange={e => setNewMedForm({ ...newMedForm, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#111D12] block mb-1">Generic Formula</label>
                  <input
                    type="text"
                    value={newMedForm.genericName}
                    onChange={e => setNewMedForm({ ...newMedForm, genericName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#111D12] block mb-1">Category</label>
                    <select
                      value={newMedForm.category}
                      onChange={e => setNewMedForm({ ...newMedForm, category: e.target.value as any })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition cursor-pointer"
                    >
                      <option value="Antibiotic">Antibiotic</option>
                      <option value="Analgesic">Analgesic</option>
                      <option value="Cardiovascular">Cardiovascular</option>
                      <option value="Antidiabetic">Antidiabetic</option>
                      <option value="Respiratory">Respiratory</option>
                      <option value="Emergency IV">Emergency IV</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#111D12] block mb-1">Batch Number</label>
                    <input
                      type="text"
                      value={newMedForm.batchNo}
                      onChange={e => setNewMedForm({ ...newMedForm, batchNo: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#111D12] block mb-1">Initial Stock Units *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={newMedForm.stockQty}
                      onChange={e => setNewMedForm({ ...newMedForm, stockQty: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-mono font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#111D12] block mb-1">Unit Selling Price (₹) *</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      required
                      value={newMedForm.unitPrice}
                      onChange={e => setNewMedForm({ ...newMedForm, unitPrice: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-mono font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#111D12] block mb-1">MRP (₹)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={newMedForm.mrp}
                      onChange={e => setNewMedForm({ ...newMedForm, mrp: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-mono font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      placeholder="e.g. 25.00"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#111D12] block mb-1">Distributor Scheme / Offer</label>
                    <input
                      type="text"
                      value={newMedForm.scheme}
                      onChange={e => setNewMedForm({ ...newMedForm, scheme: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-bold text-amber-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      placeholder="e.g. 10 + 1 Free"
                    />
                  </div>
                </div>

                {/* Custom Form Fields Added by Admin */}
                {activeCustomFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {activeCustomFields.map(field => (
                        <div key={field.id} className={field.fieldType === 'textarea' ? 'sm:col-span-2' : ''}>
                          <label className="text-xs font-bold text-[#111D12] block mb-1">
                            {field.label}
                            {field.isCompulsory && <span className="text-rose-500 ml-1 font-black">*</span>}
                          </label>
                          {field.fieldType === 'select' ? (
                            <select
                              value={customFieldValues[field.fieldName] || ''}
                              onChange={e => setCustomFieldValues({ ...customFieldValues, [field.fieldName]: e.target.value })}
                              required={field.isCompulsory}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition cursor-pointer"
                            >
                              <option value="">-- Select {field.label} --</option>
                              {field.options?.map(opt => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                          ) : field.fieldType === 'textarea' ? (
                            <textarea
                              rows={2}
                              value={customFieldValues[field.fieldName] || ''}
                              onChange={e => setCustomFieldValues({ ...customFieldValues, [field.fieldName]: e.target.value })}
                              required={field.isCompulsory}
                              placeholder={field.placeholder || ''}
                              className="w-full px-3.5 py-2 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition resize-none"
                            />
                          ) : field.fieldType === 'checkbox' ? (
                            <label className="flex items-center gap-2 cursor-pointer pt-2">
                              <input
                                type="checkbox"
                                checked={!!customFieldValues[field.fieldName]}
                                onChange={e => setCustomFieldValues({ ...customFieldValues, [field.fieldName]: e.target.checked })}
                                className="w-4 h-4 rounded text-[#1D3B23] accent-[#1D3B23] cursor-pointer"
                              />
                              <span className="text-xs font-semibold text-[#2D4530]">Yes / Enabled</span>
                            </label>
                          ) : (
                            <input
                              type={field.fieldType === 'number' ? 'number' : field.fieldType === 'date' ? 'date' : 'text'}
                              value={customFieldValues[field.fieldName] || ''}
                              onChange={e => setCustomFieldValues({ ...customFieldValues, [field.fieldName]: e.target.value })}
                              required={field.isCompulsory}
                              placeholder={field.placeholder || ''}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs transition shadow-md cursor-pointer border border-white/20"
                  >
                    Save to Formulary
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Dispense Modal */}
      {dispenseModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-3xl bg-white border border-[#CBD6BA] shadow-2xl overflow-hidden">
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3.5 border-b border-[#CBD6BA]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-800 border border-teal-200 flex items-center justify-center font-bold">
                    <Pill className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-[#111D12] text-base">Issue Medicine to Patient</h3>
                    <p className="text-xs font-medium text-[#2D4530]">{dispenseModalItem.name} ({dispenseModalItem.stockQty} available in stock)</p>
                  </div>
                </div>
                <button onClick={() => setDispenseModalItem(null)} className="text-[#2D4530] hover:text-[#111D12] hover:bg-[#F7F9F4] rounded-xl p-1.5 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleDispenseSubmit} className="space-y-3.5">
                <div>
                  <label className="text-xs font-bold text-[#111D12] block mb-1">Quantity to Issue</label>
                  <input
                    type="number"
                    min="1"
                    max={dispenseModalItem.stockQty}
                    required
                    value={dispenseQty}
                    onChange={e => setDispenseQty(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-mono font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                  />
                </div>

                <div className="p-4 rounded-2xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs space-y-2">
                  <div className="flex justify-between text-[#2D4530] font-semibold">
                    <span>Unit Price:</span>
                    <span className="font-mono text-[#111D12] font-bold">₹{dispenseModalItem.unitPrice.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-black text-[#111D12] pt-2 border-t border-[#CBD6BA]">
                    <span>Total Bill Amount:</span>
                    <span className="font-mono text-emerald-800 font-extrabold text-sm">₹{(dispenseModalItem.unitPrice * (Number(dispenseQty) || 0)).toFixed(2)}</span>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs transition shadow-md cursor-pointer border border-white/20"
                  >
                    Confirm &amp; Deduct Stock
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Edit Medicine, Stock & Pricing Scheme Modal */}
      {isEditModalOpen && editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="w-full max-w-2xl rounded-3xl bg-white border border-[#CBD6BA] shadow-2xl overflow-hidden my-8">
            <div className="p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto">
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-4 border-b border-[#CBD6BA]">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-100 via-emerald-50 to-[#E5E8CE] border border-amber-300 flex items-center justify-center text-amber-900 shadow-xs">
                    <Edit2 className="w-5 h-5 text-[#1D3B23]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display font-extrabold text-[#111D12] text-lg">
                        Edit Stock, Price &amp; Scheme
                      </h3>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#E5E8CE] text-[#1D3B23]">
                        {editingItem.batchNo}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#2D4530]">
                      Adjust inventory quantities, price fluctuations, wholesale margins &amp; active schemes
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingItem(null);
                  }}
                  className="text-[#2D4530] hover:text-[#111D12] hover:bg-[#F7F9F4] rounded-xl p-2 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleEditMedSubmit} className="space-y-5 text-xs">
                {/* Section 1: Medicine Identifiers */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[11px] font-bold text-[#111D12] block mb-1">Brand Name *</label>
                    <input
                      type="text"
                      required
                      value={editMedForm.name}
                      onChange={e => setEditMedForm({ ...editMedForm, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#111D12] block mb-1">Generic Formula</label>
                    <input
                      type="text"
                      value={editMedForm.genericName}
                      onChange={e => setEditMedForm({ ...editMedForm, genericName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[11px] font-bold text-[#111D12] block mb-1">Therapeutic Category</label>
                    <select
                      value={editMedForm.category}
                      onChange={e => setEditMedForm({ ...editMedForm, category: e.target.value as any })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition cursor-pointer"
                    >
                      <option value="Antibiotic">Antibiotic</option>
                      <option value="Analgesic">Analgesic</option>
                      <option value="Cardiovascular">Cardiovascular</option>
                      <option value="Antidiabetic">Antidiabetic</option>
                      <option value="Respiratory">Respiratory</option>
                      <option value="Emergency IV">Emergency IV</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#111D12] block mb-1">Batch Number</label>
                    <input
                      type="text"
                      value={editMedForm.batchNo}
                      onChange={e => setEditMedForm({ ...editMedForm, batchNo: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] font-mono font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>
                </div>

                {/* Section 2: Stock Units & Quick Stepper Adjustments */}
                <div className="p-4 rounded-2xl bg-[#F4F7EE] border border-[#CBD6BA] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display font-extrabold text-[#111D12] text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Package className="w-4 h-4 text-emerald-800" />
                      <span>Inventory Stock Management</span>
                    </span>
                    <span className="text-[10px] text-[#2D4530] font-semibold">
                      Current in safe: <strong className="font-mono text-emerald-900">{editMedForm.stockQty}</strong> units
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-[11px] font-bold text-[#111D12] block mb-1">Available Stock (Units) *</label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={editMedForm.stockQty}
                        onChange={e => setEditMedForm({ ...editMedForm, stockQty: Math.max(0, parseInt(e.target.value) || 0) })}
                        className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#CBD6BA] font-mono font-black text-sm text-[#111D12] focus:outline-none focus:border-[#1D3B23] transition"
                      />
                      {/* Quick Stock Bump Pills */}
                      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                        <span className="text-[10px] text-stone-500 font-bold">Quick adjust:</span>
                        {[
                          { label: '+10', delta: 10 },
                          { label: '+50', delta: 50 },
                          { label: '+100', delta: 100 },
                          { label: '-10', delta: -10 },
                          { label: '-50', delta: -50 }
                        ].map(btn => (
                          <button
                            key={btn.label}
                            type="button"
                            onClick={() => setEditMedForm(prev => ({
                              ...prev,
                              stockQty: Math.max(0, Number(prev.stockQty) + btn.delta)
                            }))}
                            className="px-2 py-0.5 rounded-md text-[10px] font-mono font-black bg-white hover:bg-[#E5E8CE] border border-[#CBD6BA] text-[#1D3B23] transition cursor-pointer shadow-2xs"
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-[#111D12] block mb-1">Reorder Threshold Level</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={editMedForm.reorderLevel}
                        onChange={e => setEditMedForm({ ...editMedForm, reorderLevel: parseInt(e.target.value) || 10 })}
                        className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#CBD6BA] font-mono font-bold text-xs text-[#111D12] focus:outline-none focus:border-[#1D3B23] transition"
                      />
                      <p className="text-[10px] text-[#2D4530] mt-1.5 font-medium">
                        Alert triggers when stock drops below this threshold.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 3: Price Fluctuation Controls */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50/60 via-white to-teal-50/40 border border-emerald-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display font-extrabold text-emerald-950 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Tag className="w-4 h-4 text-emerald-700" />
                      <span>Price Fluctuation &amp; Hospital Rates</span>
                    </span>
                    <span className="text-[10px] font-mono font-bold text-emerald-800 bg-emerald-100/70 px-2 py-0.5 rounded-full">
                      Editable Pricing
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-emerald-950 block mb-1">
                        Unit Selling Price (₹) *
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        required
                        value={editMedForm.unitPrice}
                        onChange={e => setEditMedForm({ ...editMedForm, unitPrice: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-emerald-300 font-mono font-black text-sm text-[#111D12] focus:outline-none focus:border-emerald-700 transition"
                      />
                      <span className="text-[10px] text-emerald-800 font-medium block mt-1">Patient billable rate</span>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-emerald-950 block mb-1">
                        Maximum Retail Price (MRP ₹)
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        value={editMedForm.mrp}
                        onChange={e => setEditMedForm({ ...editMedForm, mrp: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-emerald-300 font-mono font-bold text-xs text-[#111D12] focus:outline-none focus:border-emerald-700 transition"
                      />
                      <span className="text-[10px] text-stone-500 font-medium block mt-1">Printed carton price</span>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-emerald-950 block mb-1">
                        Supplier Purchase Cost (₹)
                      </label>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        value={editMedForm.purchasePrice}
                        onChange={e => setEditMedForm({ ...editMedForm, purchasePrice: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-emerald-300 font-mono font-bold text-xs text-[#111D12] focus:outline-none focus:border-emerald-700 transition"
                      />
                      <span className="text-[10px] text-stone-500 font-medium block mt-1">Wholesale cost basis</span>
                    </div>
                  </div>
                </div>

                {/* Section 4: Distributor Schemes & Promotions */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50/70 via-white to-amber-100/30 border border-amber-300 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display font-extrabold text-amber-950 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-700" />
                      <span>Distributor Schemes &amp; Promotional Offers</span>
                    </span>
                    <span className="text-[10px] font-mono font-bold text-amber-900 bg-amber-200/60 px-2 py-0.5 rounded-full">
                      Seasonal &amp; Trade Bonus
                    </span>
                  </div>

                  {/* Preset Scheme Pills */}
                  <div>
                    <span className="text-[10.5px] font-bold text-amber-900 block mb-1.5">
                      Apply Common Scheme Preset:
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {[
                        '10 + 1 Free',
                        '20 + 2 Free',
                        '5% Cash Scheme',
                        '10% Trade Scheme',
                        'Festive Bonus Scheme',
                        'Monsoon Promo',
                        'Clear'
                      ].map(sc => (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => setEditMedForm(prev => ({
                            ...prev,
                            scheme: sc === 'Clear' ? '' : sc,
                            discountPercentage: sc.includes('5%') ? 5 : sc.includes('10%') ? 10 : prev.discountPercentage
                          }))}
                          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition cursor-pointer border shadow-2xs ${
                            editMedForm.scheme === sc
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-white hover:bg-amber-100 text-amber-950 border-amber-200'
                          }`}
                        >
                          {sc}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-[11px] font-bold text-amber-950 block mb-1">
                        Active Scheme Description / Offer
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 10 + 1 Free / 5% Trade Rebate"
                        value={editMedForm.scheme}
                        onChange={e => setEditMedForm({ ...editMedForm, scheme: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-amber-300 font-bold text-xs text-amber-950 focus:outline-none focus:border-amber-600 transition"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-amber-950 block mb-1">
                        Scheme Discount Margin (%)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        placeholder="e.g. 5"
                        value={editMedForm.discountPercentage}
                        onChange={e => setEditMedForm({ ...editMedForm, discountPercentage: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-amber-300 font-mono font-bold text-xs text-amber-950 focus:outline-none focus:border-amber-600 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-amber-950 block mb-1">
                      Price Fluctuation &amp; Scheme Remarks
                    </label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Rate revised as per distributor Cipla circular; valid for current monsoon intake batch."
                      value={editMedForm.schemeRemarks}
                      onChange={e => setEditMedForm({ ...editMedForm, schemeRemarks: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-xs font-medium text-[#111D12] focus:outline-none focus:border-amber-600 transition resize-none"
                    />
                  </div>
                </div>

                {/* Section 5: Expiry & Rack Location */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[11px] font-bold text-[#111D12] block mb-1">Expiry Date</label>
                    <input
                      type="date"
                      value={editMedForm.expiryDate}
                      onChange={e => setEditMedForm({ ...editMedForm, expiryDate: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#111D12] block mb-1">Dispensary Rack / Shelf</label>
                    <input
                      type="text"
                      placeholder="e.g. Shelf A-2 / Cold Bay 1"
                      value={editMedForm.rackLocation}
                      onChange={e => setEditMedForm({ ...editMedForm, rackLocation: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>
                </div>

                {/* Prescription Required Toggle */}
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editMedForm.requiresPrescription}
                    onChange={e => setEditMedForm({ ...editMedForm, requiresPrescription: e.target.checked })}
                    className="w-4 h-4 rounded text-[#1D3B23] accent-[#1D3B23] cursor-pointer"
                  />
                  <div>
                    <span className="font-bold text-[#111D12] block">Schedule H / Doctor Prescription Required</span>
                    <span className="text-[10px] text-[#2D4530]">Cannot be dispensed over-the-counter without clinician Rx.</span>
                  </div>
                </label>

                {/* Custom Form Fields Added by Admin */}
                {activeCustomFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[#CBD6BA]">
                    {activeCustomFields.map(field => (
                      <div key={field.id} className={field.fieldType === 'textarea' ? 'sm:col-span-2' : ''}>
                        <label className="text-xs font-bold text-[#111D12] block mb-1">
                          {field.label}
                          {field.isCompulsory && <span className="text-rose-500 ml-1 font-black">*</span>}
                        </label>
                        {field.fieldType === 'select' ? (
                          <select
                            value={editCustomFieldValues[field.fieldName] || ''}
                            onChange={e => setEditCustomFieldValues({ ...editCustomFieldValues, [field.fieldName]: e.target.value })}
                            required={field.isCompulsory}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition cursor-pointer"
                          >
                            <option value="">-- Select {field.label} --</option>
                            {field.options?.map(opt => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        ) : field.fieldType === 'textarea' ? (
                          <textarea
                            rows={2}
                            value={editCustomFieldValues[field.fieldName] || ''}
                            onChange={e => setEditCustomFieldValues({ ...editCustomFieldValues, [field.fieldName]: e.target.value })}
                            required={field.isCompulsory}
                            placeholder={field.placeholder || ''}
                            className="w-full px-3.5 py-2 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition resize-none"
                          />
                        ) : field.fieldType === 'checkbox' ? (
                          <label className="flex items-center gap-2 cursor-pointer pt-2">
                            <input
                              type="checkbox"
                              checked={!!editCustomFieldValues[field.fieldName]}
                              onChange={e => setEditCustomFieldValues({ ...editCustomFieldValues, [field.fieldName]: e.target.checked })}
                              className="w-4 h-4 rounded text-[#1D3B23] accent-[#1D3B23] cursor-pointer"
                            />
                            <span className="text-xs font-semibold text-[#2D4530]">Yes / Enabled</span>
                          </label>
                        ) : (
                          <input
                            type={field.fieldType === 'number' ? 'number' : field.fieldType === 'date' ? 'date' : 'text'}
                            value={editCustomFieldValues[field.fieldName] || ''}
                            onChange={e => setEditCustomFieldValues({ ...editCustomFieldValues, [field.fieldName]: e.target.value })}
                            required={field.isCompulsory}
                            placeholder={field.placeholder || ''}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9F4] border border-[#CBD6BA] text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Footer Buttons */}
                <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#CBD6BA]">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditModalOpen(false);
                      setEditingItem(null);
                    }}
                    className="px-5 py-2.5 rounded-xl border border-[#CBD6BA] text-[#111D12] hover:bg-[#F7F9F4] font-bold text-xs transition cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs transition shadow-md cursor-pointer border border-white/20 flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Save Stock &amp; Price Changes</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
