import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Syringe,
  Plus,
  Search,
  Filter,
  AlertTriangle,
  Snowflake,
  ShieldAlert,
  Clock,
  CheckCircle2,
  Trash2,
  Edit2,
  Package,
  Calendar,
  User,
  BedDouble,
  FileText,
  X,
  RefreshCw,
  Building2,
  ChevronDown,
  Printer
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { printTabularReport } from '../../lib/printTabular';
import {
  InjectionItem,
  InjectionRoute,
  InjectionPackaging,
  InjectionStorage,
  InjectionAdministrationRecord
} from '../../types';

export const InjectionsInfusionsDesk: React.FC = () => {
  const {
    injections,
    injectionLogs,
    patients,
    currentUser,
    currentTenant,
    addInjection,
    updateInjection,
    removeInjection,
    dispenseInjection,
    restockInjection,
    dynamicFormFields,
    getFieldsForForm
  } = useHospitalOS();

  // Dynamic Custom Form Fields (Configured in Dynamic Form Studio)
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const activeCustomFields = useMemo(() => {
    return getFieldsForForm ? getFieldsForForm('injection_administration').filter(f => !f.isSystemDefault && f.isVisible) : [];
  }, [getFieldsForForm, dynamicFormFields]);

  // Synchronized field policy helpers from Admin Dynamic Form Studio
  const isFieldMandatory = (fieldName: string): boolean => {
    const f = dynamicFormFields?.find(
      field => field.formId === 'injection_administration' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isCompulsory : false;
  };

  const isFieldVisible = (fieldName: string): boolean => {
    const f = dynamicFormFields?.find(
      field => field.formId === 'injection_administration' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isVisible : true;
  };

  // Navigation & View Tabs
  const [activeTab, setActiveTab] = useState<'formulary' | 'logs'>('formulary');

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRoute, setSelectedRoute] = useState<string>('ALL');
  const [selectedStorage, setSelectedStorage] = useState<string>('ALL');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'LOW' | 'OUT' | 'COLD'>('ALL');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingInjection, setEditingInjection] = useState<InjectionItem | null>(null);
  const [dispenseTarget, setDispenseTarget] = useState<InjectionItem | null>(null);
  const [restockTarget, setRestockTarget] = useState<InjectionItem | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Add / Edit Form State
  const initialFormState = {
    name: '',
    genericName: '',
    brandName: '',
    route: 'IV' as InjectionRoute,
    packaging: 'Vial' as InjectionPackaging,
    strength: '',
    batchNo: '',
    stockQty: 50,
    reorderLevel: 10,
    unitCost: 25,
    mrp: 45,
    expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    manufacturer: '',
    storageCondition: 'Room Temp (15-25°C)' as InjectionStorage,
    reconstitutionNotes: '',
    isHighAlert: false,
    scheduleDrug: 'Schedule H' as InjectionItem['scheduleDrug'],
    rackLocation: ''
  };

  const [formData, setFormData] = useState(initialFormState);

  // Dispense Form State
  const [dispenseForm, setDispenseForm] = useState({
    patientId: '',
    patientName: '',
    bedNumber: '',
    ward: '',
    quantity: 1,
    routeUsed: 'IV',
    diluentUsed: '',
    doseGiven: '',
    notes: ''
  });

  // Restock Form State
  const [restockForm, setRestockForm] = useState({
    quantity: 50,
    newBatchNo: '',
    newExpiryDate: ''
  });

  // Filtered Injections
  const filteredInjections = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return injections.filter(inj => {
      const matchesSearch =
        !q ||
        inj.name.toLowerCase().includes(q) ||
        inj.genericName.toLowerCase().includes(q) ||
        (inj.brandName && inj.brandName.toLowerCase().includes(q)) ||
        inj.batchNo.toLowerCase().includes(q) ||
        (inj.rackLocation && inj.rackLocation.toLowerCase().includes(q));

      const matchesRoute = selectedRoute === 'ALL' || inj.route === selectedRoute;
      const matchesStorage = selectedStorage === 'ALL' || inj.storageCondition === selectedStorage;

      let matchesStock = true;
      if (stockFilter === 'LOW') {
        matchesStock = inj.stockQty > 0 && inj.stockQty <= inj.reorderLevel;
      } else if (stockFilter === 'OUT') {
        matchesStock = inj.stockQty === 0;
      } else if (stockFilter === 'COLD') {
        matchesStock = inj.storageCondition.includes('Cold');
      }

      return matchesSearch && matchesRoute && matchesStorage && matchesStock;
    });
  }, [injections, searchTerm, selectedRoute, selectedStorage, stockFilter]);

  // Real KPI Metrics derived from actual data
  const metrics = useMemo(() => {
    let totalStock = 0;
    let coldChainCount = 0;
    let lowStockCount = 0;
    let highAlertCount = 0;

    injections.forEach(inj => {
      totalStock += inj.stockQty;
      if (inj.storageCondition.includes('Cold')) coldChainCount += inj.stockQty;
      if (inj.stockQty <= inj.reorderLevel) lowStockCount++;
      if (inj.isHighAlert) highAlertCount++;
    });

    return {
      totalTypes: injections.length,
      totalStock,
      coldChainCount,
      lowStockCount,
      highAlertCount,
      totalDispensed: injectionLogs.reduce((acc, log) => acc + log.quantity, 0)
    };
  }, [injections, injectionLogs]);

  // Open Edit Modal
  const handleOpenEdit = (inj: InjectionItem) => {
    setEditingInjection(inj);
    setFormData({
      name: inj.name,
      genericName: inj.genericName,
      brandName: inj.brandName || '',
      route: inj.route,
      packaging: inj.packaging,
      strength: inj.strength,
      batchNo: inj.batchNo,
      stockQty: inj.stockQty,
      reorderLevel: inj.reorderLevel,
      unitCost: inj.unitCost,
      mrp: inj.mrp,
      expiryDate: inj.expiryDate,
      manufacturer: inj.manufacturer,
      storageCondition: inj.storageCondition,
      reconstitutionNotes: inj.reconstitutionNotes || '',
      isHighAlert: Boolean(inj.isHighAlert),
      scheduleDrug: inj.scheduleDrug || 'Schedule H',
      rackLocation: inj.rackLocation || ''
    });
    setIsAddModalOpen(true);
  };

  // Submit Add / Edit
  const handleSubmitInjection = (e: React.FormEvent) => {
    e.preventDefault();

    // 1. Validate mandatory system fields based on Admin Studio policy
    const systemMandatoryCheck: Record<string, { val: any; label: string }> = {
      name: { val: formData.name, label: 'Injection Name' },
      genericName: { val: formData.genericName, label: 'Generic Name / Chemical Formula' },
      route: { val: formData.route, label: 'Injection Route' },
      packaging: { val: formData.packaging, label: 'Packaging' },
      strength: { val: formData.strength, label: 'Strength / Concentration' },
      batchNo: { val: formData.batchNo, label: 'Batch Number' },
      stockQty: { val: formData.stockQty, label: 'Initial Stock (Vials / Ampoules)' },
      reorderLevel: { val: formData.reorderLevel, label: 'Reorder Alert Level' },
      storageCondition: { val: formData.storageCondition, label: 'Storage Condition' },
      expiryDate: { val: formData.expiryDate, label: 'Expiry Date' },
      rackLocation: { val: formData.rackLocation, label: 'Hospital Storage Location' },
      reconstitutionNotes: { val: formData.reconstitutionNotes, label: 'Reconstitution Diluent & Method' },
      manufacturer: { val: formData.manufacturer, label: 'Manufacturer / Pharma Supplier' },
      scheduleDrug: { val: formData.scheduleDrug, label: 'Prescription Category / Type' }
    };

    for (const [key, item] of Object.entries(systemMandatoryCheck)) {
      if (isFieldMandatory(key) && (item.val === undefined || item.val === null || String(item.val).trim() === '')) {
        alert(`"${item.label}" is required by institutional injection policy.`);
        return;
      }
    }

    // 2. Validate custom fields created by Admin
    for (const cf of activeCustomFields) {
      if (cf.isCompulsory && (!customFieldValues[cf.fieldName] || String(customFieldValues[cf.fieldName]).trim() === '')) {
        alert(`"${cf.label}" is required by institutional injection policy.`);
        return;
      }
    }

    if (editingInjection) {
      updateInjection(editingInjection.id, {
        ...formData,
        stockQty: Number(formData.stockQty),
        reorderLevel: Number(formData.reorderLevel),
        unitCost: Number(formData.unitCost),
        mrp: Number(formData.mrp),
        customFields: Object.keys(customFieldValues).length > 0 ? { ...customFieldValues } : undefined
      });
      triggerToast(`Updated ${formData.name} successfully!`);
    } else {
      addInjection({
        ...formData,
        stockQty: Number(formData.stockQty),
        reorderLevel: Number(formData.reorderLevel),
        unitCost: Number(formData.unitCost),
        mrp: Number(formData.mrp),
        customFields: Object.keys(customFieldValues).length > 0 ? { ...customFieldValues } : undefined
      });
      triggerToast(`Registered ${formData.name} into formulary!`);
    }

    setCustomFieldValues({});
    setIsAddModalOpen(false);
    setEditingInjection(null);
    setFormData(initialFormState);
  };

  // Open Dispense Modal
  const handleOpenDispense = (inj: InjectionItem) => {
    setDispenseTarget(inj);
    setDispenseForm({
      patientId: '',
      patientName: '',
      bedNumber: '',
      ward: '',
      quantity: 1,
      routeUsed: inj.route === 'Multi-Route' ? 'IV' : inj.route,
      diluentUsed: inj.reconstitutionNotes ? 'Sterile Water for Injection 10mL' : 'Direct Bolus',
      doseGiven: inj.strength || '',
      notes: ''
    });
  };

  // Execute Dispense
  const handleExecuteDispense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispenseTarget) return;

    if (!dispenseForm.patientName.trim()) {
      alert('Please enter patient name or select an admitted inpatient.');
      return;
    }

    if (dispenseForm.quantity <= 0 || dispenseForm.quantity > dispenseTarget.stockQty) {
      alert(`Invalid quantity. Available stock: ${dispenseTarget.stockQty} ${dispenseTarget.packaging}s.`);
      return;
    }

    dispenseInjection({
      injectionId: dispenseTarget.id,
      injectionName: dispenseTarget.name,
      batchNo: dispenseTarget.batchNo,
      quantity: Number(dispenseForm.quantity),
      patientId: dispenseForm.patientId || undefined,
      patientName: dispenseForm.patientName,
      bedNumber: dispenseForm.bedNumber || undefined,
      ward: dispenseForm.ward || undefined,
      administeredBy: currentUser.name || 'Hospital Pharmacist',
      routeUsed: dispenseForm.routeUsed,
      diluentUsed: dispenseForm.diluentUsed || undefined,
      doseGiven: dispenseForm.doseGiven || undefined,
      notes: dispenseForm.notes || undefined
    });

    triggerToast(`Dispensed ${dispenseForm.quantity} ${dispenseTarget.packaging}(s) of ${dispenseTarget.name} for ${dispenseForm.patientName}`);
    setDispenseTarget(null);
  };

  // Execute Restock
  const handleExecuteRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;

    if (restockForm.quantity <= 0) {
      alert('Please enter a valid restock quantity greater than 0.');
      return;
    }

    restockInjection(
      restockTarget.id,
      Number(restockForm.quantity),
      restockForm.newBatchNo || undefined,
      restockForm.newExpiryDate || undefined
    );

    triggerToast(`Added ${restockForm.quantity} ${restockTarget.packaging}s to ${restockTarget.name} stock!`);
    setRestockTarget(null);
    setRestockForm({ quantity: 50, newBatchNo: '', newExpiryDate: '' });
  };

  // Print Formulary Sheet
  const handlePrintFormulary = () => {
    printTabularReport({
      hospitalName: currentTenant?.name || 'HospitalOS',
      title: 'Injections & IV Infusions Stock Register',
      subtitle: `Route: ${selectedRoute} | Storage: ${selectedStorage}`,
      columns: [
        { label: 'Injection / Vial', width: '24%' },
        { label: 'Route', width: '10%' },
        { label: 'Batch No', width: '14%' },
        { label: 'Storage', width: '16%' },
        { label: 'Stock Qty', align: 'right', width: '10%' },
        { label: 'Expiry', width: '12%' },
        { label: 'Rack', width: '14%' }
      ],
      rows: filteredInjections.map(i => [
        i.name,
        i.route,
        i.batchNo,
        i.storageCondition,
        i.stockQty,
        i.expiryDate,
        i.rackLocation || '—'
      ])
    });
  };

  return (
    <div className="space-y-6 select-none animate-in fade-in duration-300">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-6 right-6 z-50 bg-[#1D3B23] text-white px-5 py-3 rounded-2xl shadow-2xl border border-white/20 flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300">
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
          {/* Glowing Syringe Orb */}
          <div className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-gradient-to-br from-teal-400/40 via-emerald-600/30 to-emerald-950/80 p-1 flex items-center justify-center shadow-[0_0_35px_rgba(20,184,166,0.3)] border border-teal-300/40 shrink-0">
            <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-gradient-to-br from-white via-emerald-50 to-teal-50 flex items-center justify-center shadow-inner border border-white/60">
              <Syringe className="w-8 h-8 text-emerald-700" />
            </div>
          </div>

          <div className="space-y-2 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 backdrop-blur-md border border-emerald-400/30 text-[11px] font-black uppercase tracking-wider text-emerald-300 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>HOSPITAL INJECTIONS &bull; {metrics.totalTypes} MEDICINES IN STOCK</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
              Injections &amp; IV Drips
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/85 max-w-xl font-medium leading-relaxed">
              Hospital injectable medicines, sterile vials, IV drips, and bedside injections.
            </p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-3 flex-wrap flex-shrink-0">
          <button
            onClick={handlePrintFormulary}
            className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-extrabold text-xs flex items-center gap-2 shadow-xl backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 cursor-pointer border border-white/20"
            title="Print Injections List"
          >
            <Printer className="w-4 h-4 text-emerald-300" />
            <span>Print Injections List</span>
          </button>

          <button
            onClick={() => {
              setEditingInjection(null);
              setFormData(initialFormState);
              setIsAddModalOpen(true);
            }}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-xl shadow-emerald-950/40 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer border border-white/20 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Register New Injection</span>
          </button>
        </div>
      </div>

      {/* Real KPI Metrics Cards — Lavish Elevation */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white to-[#F6F9F2] p-4 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-[#1D3B23]/40 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black text-[#1D3B23] uppercase tracking-wider block">
              Formulations
            </span>
            <div className="w-6 h-6 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-800 group-hover:scale-110 transition-transform">
              <Syringe className="w-3.5 h-3.5" />
            </div>
          </div>
          <span className="text-2xl font-black text-[#111D12] mt-2 block font-mono">
            {metrics.totalTypes}
          </span>
          <span className="text-[10px] font-semibold text-[#2D4530] mt-0.5 block">Approved list</span>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white to-[#F2F8F6] p-4 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-teal-700/40 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black text-teal-900 uppercase tracking-wider block">
              Total Vials
            </span>
            <div className="w-6 h-6 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-800 group-hover:scale-110 transition-transform">
              <Package className="w-3.5 h-3.5" />
            </div>
          </div>
          <span className="text-2xl font-black text-[#1D3B23] mt-2 block font-mono">
            {metrics.totalStock}
          </span>
          <span className="text-[10px] font-semibold text-[#2D4530] mt-0.5 block">Stocked in vault</span>
        </div>

        <div className="lavish-card p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200/80 shadow-xs">
          <span className="text-[10px] font-black text-sky-800 uppercase tracking-wider flex items-center gap-1">
            <Snowflake className="w-3 h-3 text-sky-600" /> Cold Chain (2-8°C)
          </span>
          <span className="text-xl font-extrabold text-sky-950 mt-1 block font-mono">
            {metrics.coldChainCount}
          </span>
        </div>

        <div className={`lavish-card p-3.5 rounded-2xl border shadow-xs ${metrics.lowStockCount > 0 ? 'bg-amber-50/70 border-amber-200/80' : 'bg-white/95 border-[#CBD6BA]/70'}`}>
          <span className="text-[10px] font-black text-amber-800 uppercase tracking-wider flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-amber-600" /> Low Stock
          </span>
          <span className="text-xl font-extrabold text-amber-950 mt-1 block font-mono">
            {metrics.lowStockCount}
          </span>
        </div>

        <div className="lavish-card p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200/80 shadow-xs">
          <span className="text-[10px] font-black text-rose-800 uppercase tracking-wider flex items-center gap-1">
            <ShieldAlert className="w-3 h-3 text-rose-600" /> High Alert
          </span>
          <span className="text-xl font-extrabold text-rose-950 mt-1 block font-mono">
            {metrics.highAlertCount}
          </span>
        </div>

        <div className="lavish-card p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 shadow-xs">
          <span className="text-[10px] font-black text-[#1D3B23] uppercase tracking-wider block">
            Dispensed Today
          </span>
          <span className="text-xl font-extrabold text-[#1D3B23] mt-1 block font-mono">
            {metrics.totalDispensed}
          </span>
        </div>
      </div>

      {/* Tabs & Filters Navigation Bar */}
      <div className="rounded-2xl border-2 border-[#CBD6BA] bg-white p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Tab switch */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('formulary')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${activeTab === 'formulary'
              ? 'bg-[#1D3B23] text-white shadow-xs'
              : 'bg-[#F5F7EC] text-[#2D4530] hover:bg-[#E5E8CE]'
              }`}
          >
            <Package className="w-4 h-4" />
            <span>Injectables Stock & Formulary ({injections.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${activeTab === 'logs'
              ? 'bg-[#1D3B23] text-white shadow-xs'
              : 'bg-[#F5F7EC] text-[#2D4530] hover:bg-[#E5E8CE]'
              }`}
          >
            <FileText className="w-4 h-4" />
            <span>Dispensing & Administration Logs ({injectionLogs.length})</span>
          </button>
        </div>

        {/* Tab 1 Filters */}
        {activeTab === 'formulary' && (
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Search */}
            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#2D4530]" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[#CBD6BA] text-xs font-medium bg-[#F5F7EC] text-[#111D12] focus:bg-white focus:outline-none focus:border-[#1D3B23]"
              />
            </div>

            {/* Route Filter */}
            <select
              value={selectedRoute}
              onChange={e => setSelectedRoute(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-[#CBD6BA] text-xs font-bold bg-[#F5F7EC] text-[#111D12] cursor-pointer"
            >
              <option value="ALL">All Routes</option>
              <option value="IV">IV (Intravenous)</option>
              <option value="IM">IM (Intramuscular)</option>
              <option value="SC">SC (Subcutaneous)</option>
              <option value="ID">ID (Intradermal)</option>
              <option value="IV Infusion">IV Infusion</option>
              <option value="Multi-Route">Multi-Route</option>
            </select>

            {/* Storage Filter */}
            <select
              value={selectedStorage}
              onChange={e => setSelectedStorage(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-[#CBD6BA] text-xs font-bold bg-[#F5F7EC] text-[#111D12] cursor-pointer"
            >
              <option value="ALL">All Storage</option>
              <option value="Cold Storage 2-8°C (Refrigerator)">Cold Storage (2-8°C)</option>
              <option value="Room Temp (15-25°C)">Room Temp (15-25°C)</option>
              <option value="Deep Freeze (-20°C)">Deep Freeze (-20°C)</option>
            </select>

            {/* Stock status filter */}
            <select
              value={stockFilter}
              onChange={e => setStockFilter(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-xl border border-[#CBD6BA] text-xs font-bold bg-[#F5F7EC] text-[#111D12] cursor-pointer"
            >
              <option value="ALL">All Stock Levels</option>
              <option value="LOW">Low Stock Only</option>
              <option value="OUT">Out of Stock (0)</option>
              <option value="COLD">Cold Chain Only</option>
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: FORMULARY VIEW */}
      {activeTab === 'formulary' && (
        <>
          {filteredInjections.length === 0 ? (
            /* CLEAN ZERO-MOCK DATA EMPTY STATE */
            <div className="rounded-3xl border-2 border-dashed border-[#CBD6BA] bg-white p-12 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#E5E8CE] border-2 border-[#1D3B23]/20 flex items-center justify-center text-[#1D3B23] mx-auto shadow-sm">
                <Syringe className="w-8 h-8" />
              </div>
              <div className="max-w-md mx-auto space-y-1.5">
                <h3 className="font-display text-lg font-extrabold text-[#111D12]">
                  {searchTerm || selectedRoute !== 'ALL' || selectedStorage !== 'ALL' || stockFilter !== 'ALL'
                    ? 'No Matching Injections Found'
                    : 'No Injections Registered Yet'}
                </h3>
                <p className="text-xs text-[#2D4530] font-medium leading-relaxed">
                  {searchTerm || selectedRoute !== 'ALL' || selectedStorage !== 'ALL' || stockFilter !== 'ALL'
                    ? 'Try clearing or modifying your search and filters to view registered injectables.'
                    : 'As per hospital pharmacy protocols, register custom injectable vials, ampoules, infusions, and cold-chain medications using the button below. No default dummy entries are stored.'}
                </p>
              </div>
              <div className="pt-2">
                <button
                  onClick={() => {
                    setEditingInjection(null);
                    setFormData(initialFormState);
                    setIsAddModalOpen(true);
                  }}
                  className="px-6 py-3 rounded-full bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-extrabold shadow-md hover:shadow-lg transition cursor-pointer inline-flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Register First Hospital Injection</span>
                </button>
              </div>
            </div>
          ) : (
            /* INJECTIONS GRID */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredInjections.map(inj => {
                const isCold = inj.storageCondition.includes('Cold');
                const isLow = inj.stockQty <= inj.reorderLevel;
                const isOut = inj.stockQty === 0;

                return (
                  <div
                    key={inj.id}
                    className="rounded-3xl border-2 border-[#CBD6BA] bg-white overflow-hidden shadow-xs hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      {/* Card Header Banner */}
                      <div className="p-4 sm:p-5 bg-[#F5F7EC] border-b-2 border-[#CBD6BA] flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-[#1D3B23] text-white">
                              {inj.route}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-[#2D4530] border border-[#CBD6BA]">
                              {inj.packaging}
                            </span>
                            {inj.isHighAlert && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1">
                                <ShieldAlert className="w-2.5 h-2.5 text-rose-600" />
                                HIGH ALERT
                              </span>
                            )}
                            {inj.scheduleDrug && (
                              <span className="px-2 py-0.5 rounded-md text-[9px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
                                {inj.scheduleDrug}
                              </span>
                            )}
                          </div>

                          <h3 className="font-display font-extrabold text-base text-[#111D12] truncate" title={inj.name}>
                            {inj.name}
                          </h3>
                          <p className="text-xs text-[#2D4530] font-medium truncate" title={inj.genericName}>
                            {inj.genericName} {inj.brandName && `• (${inj.brandName})`}
                          </p>
                        </div>

                        {/* Route / Packaging Icon */}
                        <div className="w-10 h-10 rounded-2xl bg-white border border-[#CBD6BA] flex items-center justify-center text-[#1D3B23] shrink-0 shadow-xs">
                          <Syringe className="w-5 h-5" />
                        </div>
                      </div>

                      {/* Card Body Specs */}
                      <div className="p-4 sm:p-5 space-y-3.5 text-xs">
                        {/* Strength & Batch */}
                        <div className="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA]">
                          <div>
                            <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Dose / Strength</span>
                            <span className="font-extrabold text-[#111D12] text-xs">{inj.strength || 'Standard'}</span>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Batch Number</span>
                            <span className="font-mono font-bold text-[#111D12] text-xs">{inj.batchNo}</span>
                          </div>
                        </div>

                        {/* Storage condition & Location */}
                        <div className="flex items-center justify-between text-xs pt-1">
                          <span className="text-[#2D4530] font-medium flex items-center gap-1.5">
                            {isCold ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-300 flex items-center gap-1">
                                <Snowflake className="w-3 h-3 text-sky-600" />
                                2-8°C Cold Chain
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 text-stone-800 border border-stone-300">
                                Room Temp
                              </span>
                            )}
                          </span>

                          <span className="text-[11px] font-bold text-[#111D12] truncate max-w-[150px]">
                            📍 {inj.rackLocation || 'Crash Cart / Shelf'}
                          </span>
                        </div>

                        {/* Reconstitution notes if available */}
                        {inj.reconstitutionNotes && (
                          <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11px] text-amber-900 leading-snug">
                            <span className="font-bold">Diluent:</span> {inj.reconstitutionNotes}
                          </div>
                        )}

                        {/* Stock & Expiry row */}
                        <div className="flex items-center justify-between pt-2 border-t border-[#CBD6BA]">
                          <div>
                            <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Current Stock</span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className={`text-base font-extrabold ${isOut ? 'text-rose-700' : isLow ? 'text-amber-700' : 'text-[#1D3B23]'}`}>
                                {inj.stockQty} {inj.packaging}s
                              </span>
                              {isOut && <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-rose-100 text-rose-800">OUT</span>}
                              {isLow && !isOut && <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-amber-100 text-amber-800">LOW</span>}
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Expiry Date</span>
                            <span className="text-xs font-bold text-[#111D12]">{inj.expiryDate}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions Footer */}
                    <div className="p-4 bg-[#F5F7EC] border-t-2 border-[#CBD6BA] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleOpenDispense(inj)}
                          disabled={inj.stockQty === 0}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${inj.stockQty === 0
                            ? 'bg-stone-200 text-stone-500 cursor-not-allowed'
                            : 'bg-[#1D3B23] hover:bg-[#122617] text-white shadow-xs'
                            }`}
                          title="Issue injection to patient"
                        >
                          <Syringe className="w-3.5 h-3.5" />
                          <span>Issue Injection</span>
                        </button>

                        <button
                          onClick={() => {
                            setRestockTarget(inj);
                            setRestockForm({ quantity: 50, newBatchNo: '', newExpiryDate: '' });
                          }}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] transition cursor-pointer"
                          title="Restock vials"
                        >
                          + Restock
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleOpenEdit(inj)}
                          className="p-1.5 rounded-xl hover:bg-[#E5E8CE] text-[#2D4530] hover:text-[#111D12] transition cursor-pointer"
                          title="Edit Injection Details"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to delete ${inj.name} from hospital formulary?`)) {
                              removeInjection(inj.id);
                              triggerToast(`Removed ${inj.name} from formulary`);
                            }
                          }}
                          className="p-1.5 rounded-xl hover:bg-rose-50 text-stone-400 hover:text-rose-700 transition cursor-pointer"
                          title="Delete Injection"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: DISPENSING & ADMINISTRATION LOGS VIEW */}
      {activeTab === 'logs' && (
        <div className="rounded-3xl border-2 border-[#CBD6BA] bg-white overflow-hidden shadow-sm">
          <div className="p-5 bg-[#F5F7EC] border-b-2 border-[#CBD6BA] flex items-center justify-between">
            <div>
              <h3 className="font-display font-extrabold text-base text-[#111D12]">
                Injection Administration & Dispense Audit Trail
              </h3>
              <p className="text-xs text-[#2D4530] font-medium">
                Live chronological log of vials and ampoules administered to patients
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA]">
              {injectionLogs.length} Records Logged
            </span>
          </div>

          {injectionLogs.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <FileText className="w-10 h-10 text-[#CBD6BA] mx-auto" />
              <h4 className="font-display font-bold text-sm text-[#111D12]">
                No Injection Dispensing Records Yet
              </h4>
              <p className="text-xs text-[#2D4530] max-w-sm mx-auto">
                Whenever an injection is dispensed to an admitted patient or emergency ward, the record will automatically appear here with exact timestamp and staff signatory.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F7EC] text-[#2D4530] uppercase text-[10px] font-extrabold border-b border-[#CBD6BA]">
                  <tr>
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4">Injection & Batch</th>
                    <th className="py-3 px-4">Qty</th>
                    <th className="py-3 px-4">Patient & Ward</th>
                    <th className="py-3 px-4">Route & Diluent</th>
                    <th className="py-3 px-4">Administered By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#CBD6BA]/40">
                  {injectionLogs.map(log => (
                    <tr key={log.id} className="hover:bg-[#F5F7EC]/50 transition">
                      <td className="py-3.5 px-4 font-mono text-[11px] text-[#111D12]">
                        {new Date(log.administeredAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-[#111D12] block">{log.injectionName}</span>
                        <span className="font-mono text-[10px] text-[#2D4530]">Batch: {log.batchNo}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-md font-extrabold bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA]">
                          {log.quantity}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-[#111D12] block">{log.patientName}</span>
                        <span className="text-[10px] text-[#2D4530]">
                          {log.bedNumber ? `Bed ${log.bedNumber}` : ''} {log.ward ? `• ${log.ward}` : 'OPD'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-stone-100 text-stone-800 border border-stone-200">
                          {log.routeUsed}
                        </span>
                        {log.diluentUsed && (
                          <span className="text-[10px] text-[#2D4530] block mt-0.5 truncate max-w-[140px]">
                            {log.diluentUsed}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#111D12]">
                        {log.administeredBy}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: REGISTER / EDIT INJECTION */}
      {isAddModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 bg-[#F5F7EC] border-b-2 border-[#CBD6BA] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#E5E8CE] border border-[#CBD6BA] flex items-center justify-center text-[#1D3B23]">
                  <Syringe className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-lg text-[#111D12]">
                    {editingInjection ? 'Edit Hospital Injection' : 'Register New Hospital Injection'}
                  </h3>
                  <p className="text-xs text-[#2D4530] font-medium">
                    Enter clinical injection specifications, storage temperature & batch info
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingInjection(null);
                }}
                className="p-2 rounded-xl hover:bg-[#CBD6BA] text-[#111D12] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitInjection} className="p-5 sm:p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Injection Name */}
                {isFieldVisible('name') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Injection Name {isFieldMandatory('name') && <span className="text-rose-500 font-bold">*</span>} (e.g., Inj. Ceftriaxone 1g)
                    </label>
                    <input
                      type="text"
                      required={isFieldMandatory('name')}
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                )}

                {/* Generic Molecule */}
                {isFieldVisible('genericName') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Generic Name / Chemical Formula {isFieldMandatory('genericName') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="text"
                      required={isFieldMandatory('genericName')}
                      value={formData.genericName}
                      onChange={e => setFormData({ ...formData, genericName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Route */}
                {isFieldVisible('route') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Injection Route {isFieldMandatory('route') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <select
                      value={formData.route}
                      onChange={e => setFormData({ ...formData, route: e.target.value as InjectionRoute })}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold cursor-pointer"
                    >
                      <option value="IV">IV (Intravenous)</option>
                      <option value="IM">IM (Intramuscular)</option>
                      <option value="SC">SC (Subcutaneous)</option>
                      <option value="ID">ID (Intradermal)</option>
                      <option value="IV Infusion">IV Infusion</option>
                      <option value="Multi-Route">Multi-Route (IV/IM/SC)</option>
                    </select>
                  </div>
                )}

                {/* Packaging */}
                {isFieldVisible('packaging') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Packaging {isFieldMandatory('packaging') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <select
                      value={formData.packaging}
                      onChange={e => setFormData({ ...formData, packaging: e.target.value as InjectionPackaging })}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold cursor-pointer"
                    >
                      <option value="Vial">Vial (Sterile Powder/Liquid)</option>
                      <option value="Ampoule">Ampoule (Glass Breakable)</option>
                      <option value="Pre-filled Syringe">Pre-filled Syringe (PFS)</option>
                      <option value="Infusion Bottle">Infusion Bottle / Bag</option>
                      <option value="Cartridge">Cartridge / Pen</option>
                    </select>
                  </div>
                )}

                {/* Strength / Dose */}
                {isFieldVisible('strength') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Strength / Concentration {isFieldMandatory('strength') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="text"
                      required={isFieldMandatory('strength')}
                      value={formData.strength}
                      onChange={e => setFormData({ ...formData, strength: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Batch No */}
                {isFieldVisible('batchNo') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Batch Number {isFieldMandatory('batchNo') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="text"
                      required={isFieldMandatory('batchNo')}
                      value={formData.batchNo}
                      onChange={e => setFormData({ ...formData, batchNo: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-mono font-bold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                )}

                {/* Stock Quantity */}
                {isFieldVisible('stockQty') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Initial Stock (Vials / Ampoules) {isFieldMandatory('stockQty') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="number"
                      min="0"
                      required={isFieldMandatory('stockQty')}
                      value={formData.stockQty}
                      onChange={e => setFormData({ ...formData, stockQty: parseInt(e.target.value) || 0 })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-extrabold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                )}

                {/* Reorder Level */}
                {isFieldVisible('reorderLevel') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Reorder Alert Level {isFieldMandatory('reorderLevel') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="number"
                      min="1"
                      required={isFieldMandatory('reorderLevel')}
                      value={formData.reorderLevel}
                      onChange={e => setFormData({ ...formData, reorderLevel: parseInt(e.target.value) || 1 })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-bold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Storage Condition */}
                {isFieldVisible('storageCondition') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Storage Condition {isFieldMandatory('storageCondition') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <select
                      value={formData.storageCondition}
                      onChange={e => setFormData({ ...formData, storageCondition: e.target.value as InjectionStorage })}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold cursor-pointer"
                    >
                      <option value="Room Temp (15-25°C)">Room Temp (15-25°C)</option>
                      <option value="Cold Storage 2-8°C (Refrigerator)">Cold Storage 2-8°C (Refrigerator)</option>
                      <option value="Deep Freeze (-20°C)">Deep Freeze (-20°C)</option>
                      <option value="Protect from Light">Protect from Light</option>
                    </select>
                  </div>
                )}

                {/* Expiry Date */}
                {isFieldVisible('expiryDate') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Expiry Date {isFieldMandatory('expiryDate') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="date"
                      required={isFieldMandatory('expiryDate')}
                      value={formData.expiryDate}
                      onChange={e => setFormData({ ...formData, expiryDate: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-bold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                )}

                {/* Location */}
                {isFieldVisible('rackLocation') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Hospital Storage Location {isFieldMandatory('rackLocation') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="text"
                      required={isFieldMandatory('rackLocation')}
                      value={formData.rackLocation}
                      onChange={e => setFormData({ ...formData, rackLocation: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Diluent / Reconstitution notes */}
                {isFieldVisible('reconstitutionNotes') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Reconstitution Diluent & Method {isFieldMandatory('reconstitutionNotes') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="text"
                      required={isFieldMandatory('reconstitutionNotes')}
                      value={formData.reconstitutionNotes}
                      onChange={e => setFormData({ ...formData, reconstitutionNotes: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-medium focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                )}

                {/* Manufacturer */}
                {isFieldVisible('manufacturer') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Manufacturer / Pharma Supplier {isFieldMandatory('manufacturer') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="text"
                      required={isFieldMandatory('manufacturer')}
                      value={formData.manufacturer}
                      onChange={e => setFormData({ ...formData, manufacturer: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                )}
              </div>

              {/* High Alert Toggle & Drug Classification */}
              {(isFieldVisible('isHighAlert') || isFieldVisible('scheduleDrug')) && (
                <div className="p-3.5 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  {isFieldVisible('isHighAlert') && (
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.isHighAlert}
                        onChange={e => setFormData({ ...formData, isHighAlert: e.target.checked })}
                        className="w-4 h-4 rounded text-[#1D3B23] focus:ring-[#1D3B23]"
                      />
                      <div>
                        <span className="font-bold text-[#111D12] block">High Alert Medication (ISMP Protocol)</span>
                        <span className="text-[10px] text-[#2D4530]">E.g., Insulin, Heparin, Potassium Chloride, concentrated electrolytes</span>
                      </div>
                    </label>
                  )}

                  {isFieldVisible('scheduleDrug') && (
                    <select
                      value={formData.scheduleDrug}
                      onChange={e => setFormData({ ...formData, scheduleDrug: e.target.value as any })}
                      className="px-2.5 py-1.5 rounded-xl border border-[#CBD6BA] text-xs font-bold bg-white text-[#111D12] cursor-pointer"
                    >
                      <option value="Schedule H">Schedule H Drug</option>
                      <option value="Schedule H1">Schedule H1 Drug (Restricted)</option>
                      <option value="Schedule X">Schedule X (Psychotropic/Narcotic)</option>
                      <option value="General Rx">General Prescription</option>
                    </select>
                  )}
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
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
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
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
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
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Submit / Cancel Buttons */}
              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingInjection(null);
                  }}
                  className="px-5 py-2.5 rounded-xl border border-[#CBD6BA] text-[#111D12] hover:bg-[#F5F7EC] font-bold text-xs transition cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs shadow-md transition cursor-pointer"
                >
                  {editingInjection ? 'Save Changes' : 'Register Injection'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: DISPENSE / ADMINISTER INJECTION */}
      {dispenseTarget && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-5 bg-[#F5F7EC] border-b-2 border-[#CBD6BA] flex items-center justify-between">
              <div>
                <h3 className="font-display font-extrabold text-base text-[#111D12]">
                  Issue / Give Injection to Patient
                </h3>
                <p className="text-xs text-[#2D4530]">
                  {dispenseTarget.name} &bull; Available Stock: <span className="font-extrabold text-[#1D3B23]">{dispenseTarget.stockQty} {dispenseTarget.packaging}s</span>
                </p>
              </div>

              <button
                onClick={() => setDispenseTarget(null)}
                className="p-1.5 rounded-xl hover:bg-[#CBD6BA] text-[#111D12] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleExecuteDispense} className="p-5 space-y-4 text-xs">
              {/* Quick Select Patient from Active Admitted Patients */}
              <div>
                <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                  Select Admitted Inpatient (or enter name below)
                </label>
                <select
                  onChange={e => {
                    const ptId = e.target.value;
                    const pt = patients.find(p => p.id === ptId);
                    if (pt) {
                      setDispenseForm({
                        ...dispenseForm,
                        patientId: pt.id,
                        patientName: pt.name,
                        bedNumber: pt.assignedBed || '',
                        ward: pt.ward || 'General'
                      });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold cursor-pointer"
                >
                  <option value="">-- Choose Admitted Patient --</option>
                  {patients
                    .filter(p => p.status === 'Admitted' || p.status === 'In Emergency')
                    .map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.assignedBed || 'Bed Unassigned'} • {p.ward || 'Ward'})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                    Patient Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={dispenseForm.patientName}
                    onChange={e => setDispenseForm({ ...dispenseForm, patientName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-bold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                    Bed / Ward
                  </label>
                  <input
                    type="text"
                    value={dispenseForm.bedNumber ? `${dispenseForm.bedNumber} (${dispenseForm.ward || ''})` : dispenseForm.ward}
                    onChange={e => setDispenseForm({ ...dispenseForm, bedNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-semibold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                    Quantity to Dispense *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={dispenseTarget.stockQty}
                    required
                    value={dispenseForm.quantity}
                    onChange={e => setDispenseForm({ ...dispenseForm, quantity: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-extrabold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                    Route Administered
                  </label>
                  <select
                    value={dispenseForm.routeUsed}
                    onChange={e => setDispenseForm({ ...dispenseForm, routeUsed: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-bold cursor-pointer"
                  >
                    <option value="IV">IV (Intravenous)</option>
                    <option value="IM">IM (Intramuscular)</option>
                    <option value="SC">SC (Subcutaneous)</option>
                    <option value="IV Infusion">IV Infusion</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                  Diluent / Flush Used
                </label>
                <input
                  type="text"
                  value={dispenseForm.diluentUsed}
                  onChange={e => setDispenseForm({ ...dispenseForm, diluentUsed: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-medium focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setDispenseTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#CBD6BA] text-[#111D12] font-bold transition hover:bg-[#F5F7EC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold shadow-sm transition cursor-pointer"
                >
                  Confirm & Deduct Stock
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 3: QUICK RESTOCK INJECTION */}
      {restockTarget && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative w-full max-w-md bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
            <div className="p-5 bg-[#F5F7EC] border-b-2 border-[#CBD6BA] flex items-center justify-between">
              <div>
                <h3 className="font-display font-extrabold text-base text-[#111D12]">
                  Restock Injectable Inventory
                </h3>
                <p className="text-xs text-[#2D4530]">
                  {restockTarget.name} &bull; Current: <span className="font-extrabold text-[#111D12]">{restockTarget.stockQty} {restockTarget.packaging}s</span>
                </p>
              </div>

              <button
                onClick={() => setRestockTarget(null)}
                className="p-1.5 rounded-xl hover:bg-[#CBD6BA] text-[#111D12] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteRestock} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                  Quantity to Add ({restockTarget.packaging}s) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={restockForm.quantity}
                  onChange={e => setRestockForm({ ...restockForm, quantity: parseInt(e.target.value) || 1 })}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-extrabold text-sm focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                  New Batch Number
                </label>
                <input
                  type="text"
                  value={restockForm.newBatchNo}
                  onChange={e => setRestockForm({ ...restockForm, newBatchNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-mono font-bold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                  New Expiry Date
                </label>
                <input
                  type="date"
                  value={restockForm.newExpiryDate}
                  onChange={e => setRestockForm({ ...restockForm, newExpiryDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] text-[#111D12] font-bold focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setRestockTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#CBD6BA] text-[#111D12] font-bold transition hover:bg-[#F5F7EC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold shadow-sm transition cursor-pointer"
                >
                  + Add Stock Units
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
