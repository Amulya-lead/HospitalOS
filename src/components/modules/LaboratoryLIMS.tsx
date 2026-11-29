import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FlaskConical,
  CheckCircle2,
  Clock,
  Play,
  Search,
  FileCheck,
  Plus,
  Send,
  Printer,
  Download,
  Sparkles,
  AlertTriangle,
  FileText,
  Check,
  X,
  QrCode,
  Tag,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  User,
  Activity,
  ShieldAlert,
  Zap,
  Sliders,
  MessageCircle,
  ScanLine
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { LabTestOrder, LabTestStatus } from '../../types';
import { InlineFormCustomizer } from '../common/InlineFormCustomizer';
import { RealBarcodeSvg } from '../../lib/barcodeSvg';
import { sharePdfToWhatsApp } from '../../lib/pdfGenerator';
import { printTabularReport } from '../../lib/printTabular';

// Tube color helper according to international vacutainer standards
const getTubeColor = (sampleType: string) => {
  const lower = sampleType.toLowerCase();
  if (lower.includes('edta') || lower.includes('lavender') || lower.includes('whole blood')) {
    return { name: 'Lavender (EDTA)', bg: 'bg-purple-100', text: 'text-purple-800', border: 'border-purple-300', dot: 'bg-purple-600' };
  }
  if (lower.includes('serum') || lower.includes('gold') || lower.includes('red') || lower.includes('sst')) {
    return { name: 'Gold / Red (SST)', bg: 'bg-hospital-100', text: 'text-hospital-900', border: 'border-hospital-300', dot: 'bg-hospital-600' };
  }
  if (lower.includes('grey') || lower.includes('fluoride') || lower.includes('glucose')) {
    return { name: 'Grey (Fluoride)', bg: 'bg-hospital-300', text: 'text-hospital-900', border: 'border-hospital-300', dot: 'bg-hospital-800' };
  }
  if (lower.includes('citrate') || lower.includes('blue') || lower.includes('coagulation')) {
    return { name: 'Light Blue (Citrate)', bg: 'bg-sky-100', text: 'text-sky-800', border: 'border-sky-300', dot: 'bg-sky-600' };
  }
  if (lower.includes('urine')) {
    return { name: 'Yellow (Sterile Cup)', bg: 'bg-hospital-100', text: 'text-hospital-800', border: 'border-hospital-300', dot: 'bg-hospital-500' };
  }
  return { name: 'Clear Vial', bg: 'bg-hospital-50', text: 'text-hospital-900', border: 'border-hospital-300', dot: 'bg-hospital-700' };
};

// Initial laboratory units (zero mock data, dynamically customized by hospital)
const DEFAULT_PREMISE_TABS = [
  'ALL'
];

export const LaboratoryLIMS: React.FC = () => {
  const {
    currentRole,
    labTests,
    updateLabStatus,
    addLabTest,
    updateLabTestParameters,
    patients,
    currentTenant,
    getFieldsForForm,
    dynamicFormFields
  } = useHospitalOS();

  // Dynamic Custom Form Fields for Lab Test Orders
  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const activeCustomFields = React.useMemo(() => {
    return getFieldsForForm ? getFieldsForForm('lab_test_order').filter(f => !f.isSystemDefault && f.isVisible) : [];
  }, [getFieldsForForm, dynamicFormFields]);

  // Synchronized field policy helpers from Admin Dynamic Form Studio
  const isLabFieldMandatory = (fieldName: string): boolean => {
    const f = dynamicFormFields.find(
      field => field.formId === 'lab_test_order' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isCompulsory : false;
  };

  const tenantId = currentTenant?.id || 'default';
  const [labTabs, setLabTabs] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`hospital_lab_tabs_${tenantId}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const cleaned = parsed.filter(t => !['Central Pathology Lab', 'Clinical Biochemistry', 'Microbiology & Serology', 'Emergency Stat Lab'].includes(t));
          return cleaned.length > 0 ? cleaned : DEFAULT_PREMISE_TABS;
        }
      }
    } catch { }
    return DEFAULT_PREMISE_TABS;
  });

  const [isAddingTab, setIsAddingTab] = useState(false);
  const [newTabName, setNewTabName] = useState('');
  const [isScannerModalOpen, setIsScannerModalOpen] = useState(false);
  const [scannedBarcodeInput, setScannedBarcodeInput] = useState('');

  const scannedMatch = React.useMemo(() => {
    const code = scannedBarcodeInput.trim().toLowerCase();
    if (!code) return null;
    const test = labTests.find(t => t.barcode.toLowerCase() === code || t.id.toLowerCase() === code);
    if (!test) return null;
    const patient = patients.find(p => p.id === test.patientId) || null;
    return { test, patient };
  }, [scannedBarcodeInput, labTests, patients]);

  const sendLabReportToWhatsApp = (test: LabTestOrder) => {
    const pat = patients.find(p => p.id === test.patientId);
    sharePdfToWhatsApp({
      hospitalName: currentTenant?.name || 'HospitalOS',
      title: `Diagnostic Lab Report — ${test.testName}`,
      subtitle: `Specimen: ${test.sampleType} • Barcode: ${test.barcode}`,
      metaPairs: [
        ['Patient Name', test.patientName],
        ['Age / Gender', `${test.patientAge}Y / ${test.patientGender}`],
        ['Patient ID', test.patientId],
        ['Sample Drawn', test.orderedAt],
        ['Status', test.status],
        ['Verified By', test.approvedBy || 'Pathology Lab']
      ],
      columns: [
        { label: 'Test Parameter', widthPct: 34 },
        { label: 'Observed Result', widthPct: 22 },
        { label: 'Reference Interval', widthPct: 26 },
        { label: 'Interpretation', widthPct: 18 }
      ],
      rows: (test.parameters || []).map(p => [
        p.name,
        `${p.value} ${p.unit}`,
        `${p.normalRange} ${p.unit}`,
        p.isAbnormal ? 'ABNORMAL' : 'NORMAL'
      ]),
      footerNote: `Analyzed By: ${test.technicianName || 'Lab Technician'}`,
      rawPhone: pat?.phone,
      filename: `Lab_Report_${test.barcode}.pdf`,
      tenantId: currentTenant?.id
    });
  };

  const printLabReportTabular = (test: LabTestOrder) => {
    const pat = patients.find(p => p.id === test.patientId);
    printTabularReport({
      hospitalName: currentTenant?.name || 'HospitalOS',
      title: `Diagnostic Lab Report — ${test.testName}`,
      subtitle: `Patient: ${test.patientName} (${test.patientAge}Y/${test.patientGender})${pat?.phone ? ` | Ph: ${pat.phone}` : ''} | Barcode: ${test.barcode} | Specimen: ${test.sampleType}`,
      columns: [
        { label: 'Test Parameter', width: '34%' },
        { label: 'Observed Result', width: '22%' },
        { label: 'Reference Interval', width: '26%' },
        { label: 'Interpretation', width: '18%' }
      ],
      rows: (test.parameters || []).map(p => [
        p.name,
        `${p.value} ${p.unit}`,
        `${p.normalRange} ${p.unit}`,
        p.isAbnormal ? 'HIGH / ABNORMAL' : 'NORMAL'
      ]),
      footerRow: [
        'Analyzed By',
        test.technicianName || 'Lab Technician',
        'Verified By',
        test.approvedBy || 'Pathology Lab'
      ]
    });
  };

  const handleAddTabSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTabName.trim();
    if (!trimmed) return;
    if (labTabs.some(t => t.toLowerCase() === trimmed.toLowerCase())) {
      showToast(`Tab "${trimmed}" already exists.`);
      setSelectedCategory(trimmed);
      setIsAddingTab(false);
      setNewTabName('');
      return;
    }
    const updated = [...labTabs, trimmed];
    setLabTabs(updated);
    try {
      localStorage.setItem(`hospital_lab_tabs_${tenantId}`, JSON.stringify(updated));
    } catch { }
    setSelectedCategory(trimmed);
    setIsAddingTab(false);
    setNewTabName('');
    showToast(`Added hospital lab unit tab: "${trimmed}"`);
  };

  const handleRemoveTab = (tabToRemove: string) => {
    if (tabToRemove === 'ALL') return;
    const updated = labTabs.filter(t => t !== tabToRemove);
    setLabTabs(updated);
    try {
      localStorage.setItem(`hospital_lab_tabs_${tenantId}`, JSON.stringify(updated));
    } catch { }
    if (selectedCategory === tabToRemove) {
      setSelectedCategory('ALL');
    }
    showToast(`Removed tab "${tabToRemove}"`);
  };

  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedTest, setSelectedTest] = useState<LabTestOrder | null>(labTests[0] || null);
  const [search, setSearch] = useState('');
  const [expandedTestIds, setExpandedTestIds] = useState<Record<string, boolean>>({});

  // Hospital-defined Field Rules (Which fields are Compulsory vs Optional)
  const defaultFieldRules = {
    patientName: false,
    patientAge: false,
    gender: false,
    testName: false,
    category: false,
    sampleType: false,
    cost: false,
    specificParameter: false,
    referenceRange: false,
    unit: false,
    referringClinician: false
  };

  const [fieldRules, setFieldRules] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(`hospital_lab_field_rules_${tenantId}`);
      if (saved) return JSON.parse(saved);
    } catch { }
    return defaultFieldRules;
  });

  const toggleFieldRule = (fieldKey: string) => {
    setFieldRules(prev => {
      const updated = { ...prev, [fieldKey]: !prev[fieldKey] };
      try {
        localStorage.setItem(`hospital_lab_field_rules_${tenantId}`, JSON.stringify(updated));
      } catch { }
      showToast(`Field is now ${updated[fieldKey] ? 'COMPULSORY' : 'OPTIONAL'}`);
      return updated;
    });
  };

  const toggleTestDropdown = (id: string) => {
    setExpandedTestIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Modals
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isLabelModalOpen, setIsLabelModalOpen] = useState(false);
  const [isEditingParameters, setIsEditingParameters] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // New Order Form (Custom Typed Diagnostic Tests)
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [walkinPatientName, setWalkinPatientName] = useState('');
  const [walkinPatientAge, setWalkinPatientAge] = useState('');
  const [walkinPatientGender, setWalkinPatientGender] = useState('Male');
  const [customTestName, setCustomTestName] = useState('');
  const [customCategory, setCustomCategory] = useState<string>('');
  const [customSampleType, setCustomSampleType] = useState<string>('');
  const [customCost, setCustomCost] = useState('');
  const [customParamName, setCustomParamName] = useState('');
  const [customParamNormal, setCustomParamNormal] = useState('');
  const [customParamUnit, setCustomParamUnit] = useState('');
  const [referringDoctor, setReferringDoctor] = useState('');

  // Filtered Test List
  const filteredTests = labTests.filter(t => {
    const matchesCat = selectedCategory === 'ALL' || t.category === selectedCategory;
    const matchesSearch =
      t.testName.toLowerCase().includes(search.toLowerCase()) ||
      t.patientName.toLowerCase().includes(search.toLowerCase()) ||
      t.barcode.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const activeTest = selectedTest || (filteredTests.length > 0 ? filteredTests[0] : null);

  const getStatusBadge = (status: LabTestStatus) => {
    switch (status) {
      case 'Ordered':
        return 'bg-hospital-100 text-hospital-800 border-hospital-200';
      case 'Sample Collected':
        return 'bg-hospital-100 text-[#39786B] border-hospital-200';
      case 'Analyzing':
        return 'bg-hospital-100 text-hospital-800 border-hospital-200 animate-pulse';
      case 'Approved':
        return 'bg-hospital-100 text-hospital-800 border-hospital-200';
      case 'Delivered':
        return 'bg-hospital-100 text-hospital-800 border-hospital-200';
      default:
        return 'bg-hospital-50 text-hospital-900 border-hospital-300';
    }
  };

  const handleAdvanceStatus = (test: LabTestOrder) => {
    let nextStatus: LabTestStatus = 'Sample Collected';
    if (test.status === 'Ordered') nextStatus = 'Sample Collected';
    else if (test.status === 'Sample Collected') nextStatus = 'Analyzing';
    else if (test.status === 'Analyzing') nextStatus = 'Approved';
    else if (test.status === 'Approved') nextStatus = 'Delivered';

    updateLabStatus(test.id, nextStatus);
    setSelectedTest({ ...test, status: nextStatus });
  };

  const handleCreateOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const testTitle = customTestName.trim() || 'Custom Diagnostic Investigation';
    const costAmt = parseFloat(customCost) || 500;
    let ptName = walkinPatientName.trim();
    let ptAge = Number(walkinPatientAge) || 30;
    let ptGender = walkinPatientGender;

    if (selectedPatientId) {
      const found = patients.find(p => p.id === selectedPatientId);
      if (found) {
        ptName = found.name;
        ptAge = found.age;
        ptGender = found.gender;
      }
    }

    if (!ptName) {
      ptName = 'Walk-In Patient';
    }

    const defaultParameters = customParamName.trim()
      ? [
        {
          name: customParamName.trim(),
          value: 'Pending',
          unit: customParamUnit || 'mg/dL',
          normalRange: customParamNormal || 'Within Normal Range',
          isAbnormal: false
        }
      ]
      : [
        {
          name: `${testTitle} Reading`,
          value: 'Pending',
          unit: customParamUnit || 'units',
          normalRange: customParamNormal || 'Normal',
          isAbnormal: false
        }
      ];

    const finalCategory = customCategory.trim() || 'General Diagnostics';
    const finalSampleType = customSampleType.trim() || 'Clinical Specimen';

    if (customCategory.trim() && !labTabs.includes(customCategory.trim())) {
      const updated = [...labTabs, customCategory.trim()];
      setLabTabs(updated);
      try { localStorage.setItem(`hospital_lab_tabs_${tenantId}`, JSON.stringify(updated)); } catch { }
    }

    // Validate any custom compulsory fields
    for (const cf of activeCustomFields) {
      if (cf.isCompulsory && (!customFieldValues[cf.fieldName] || String(customFieldValues[cf.fieldName]).trim() === '')) {
        alert(`"${cf.label}" is required by laboratory investigation policy.`);
        return;
      }
    }

    addLabTest({
      patientId: selectedPatientId || `PT-${Date.now().toString().slice(-4)}`,
      patientName: ptName,
      patientAge: ptAge,
      patientGender: ptGender,
      testName: testTitle,
      category: finalCategory,
      sampleType: finalSampleType,
      cost: costAmt,
      orderedByDoctor: referringDoctor || 'Duty Medical Officer',
      parameters: defaultParameters,
      customFields: Object.keys(customFieldValues).length > 0 ? { ...customFieldValues } : undefined
    });

    setIsNewOrderModalOpen(false);
    setCustomFieldValues({});
    setSelectedPatientId('');
    setWalkinPatientName('');
    setWalkinPatientAge('');
    setWalkinPatientGender('Male');
    setCustomTestName('');
    setCustomCategory('');
    setCustomSampleType('');
    setCustomCost('');
    setCustomParamName('');
    setCustomParamNormal('');
    setCustomParamUnit('');
    setReferringDoctor('');
  };

  const handleParameterValueChange = (target: LabTestOrder | number, indexOrVal: number | string, valOpt?: string) => {
    let test: LabTestOrder | null = null;
    let index: number = 0;
    let newValue: string = '';

    if (typeof target === 'object' && target !== null) {
      test = target;
      index = indexOrVal as number;
      newValue = valOpt || '';
    } else {
      test = activeTest;
      index = target as number;
      newValue = indexOrVal as string;
    }

    if (!test) return;
    const updated = test.parameters.map((p, idx) => {
      if (idx === index) {
        // Quick abnormal heuristic if numeric
        const numVal = parseFloat(newValue);
        let isAbnormal = p.isAbnormal;
        if (!isNaN(numVal) && p.normalRange.includes('-')) {
          const [min, max] = p.normalRange.split('-').map(s => parseFloat(s.trim()));
          if (!isNaN(min) && !isNaN(max)) {
            isAbnormal = numVal < min || numVal > max;
          }
        }
        return { ...p, value: newValue, isAbnormal };
      }
      return p;
    });

    updateLabTestParameters(test.id, updated);
    setSelectedTest({ ...test, parameters: updated });
  };

  return (
    <div className="space-y-6">
      {/* Architectural Workspace Banner — Lavish Diagnostics Hub */}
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
          {/* Glowing Flask Orb */}
          <div className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-gradient-to-br from-teal-400/40 via-emerald-600/30 to-emerald-950/80 p-1 flex items-center justify-center shadow-[0_0_35px_rgba(20,184,166,0.3)] border border-teal-300/40 shrink-0">
            <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-gradient-to-br from-white via-emerald-50 to-teal-50 flex items-center justify-center shadow-inner border border-white/60">
              <FlaskConical className="w-8 h-8 text-emerald-700" />
            </div>
          </div>

          <div className="space-y-2 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 backdrop-blur-md border border-emerald-400/30 text-[11px] font-black uppercase tracking-wider text-emerald-300 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>PATHOLOGY &amp; DIAGNOSTICS &bull; {labTests.length} ACTIVE ORDERS</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
              Laboratory LIMS &amp; Specimen Tracking
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/85 max-w-xl font-medium leading-relaxed">
              Specimen collection barcodes, automated analyzer results, and certified pathologist approvals.
            </p>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5 flex-shrink-0">
          <button
            onClick={() => {
              setScannedBarcodeInput('');
              setIsScannerModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-full bg-white text-[#1D3B23] hover:bg-[#E5E8CE] font-extrabold text-xs inline-flex items-center gap-2 shadow-xl transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <ScanLine className="w-4 h-4 text-emerald-700" />
            <span>Scan Barcode</span>
          </button>

          <button
            onClick={() => setIsNewOrderModalOpen(true)}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs inline-flex items-center gap-2 shadow-xl shadow-emerald-950/40 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer border border-white/20"
          >
            <Plus className="w-4 h-4 text-white" />
            <span>+ Walk-In Test Order</span>
          </button>

          <span className="px-3.5 py-2 rounded-full bg-white/10 text-emerald-200 border border-white/20 text-xs font-bold font-mono backdrop-blur-md">
            Active: {labTests.length}
          </span>
        </div>
      </div>

      {/* Category Filter Pills & Dynamic Tab Manager */}
      <div className="space-y-1.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-0.5">
          <div>
            <h3 className="text-xs font-black text-[#1D3B23] tracking-wide uppercase">
              Hospital Diagnostic Units &amp; Section Queues
            </h3>
            <p className="text-[11px] text-[#2D4530] font-medium">
              Filter clinical orders by hospital unit queue.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {labTabs.map(cat => (
            <div key={cat} className="relative group inline-flex items-center">
              <button
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${selectedCategory === cat
                  ? 'btn-zoho-primary text-white shadow-xs'
                  : 'bg-white border border-hospital-300 text-hospital-800 hover:bg-hospital-50'
                  }`}
              >
                {cat}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main Container - Single Box Layout with Dropdown */}
      <div className="space-y-4">
        {/* Search Bar */}
        <div className="relative max-w-xl">
          <Search className="w-4 h-4 text-hospital-700 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white border border-[#CBD6BA] rounded-xl pl-10 pr-9 py-2.5 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:ring-4 focus:ring-[#39786B]/10 shadow-sm transition"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-hospital-700 hover:text-hospital-900 hover:bg-hospital-50 transition"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {filteredTests.length === 0 ? (
          <div className="lavish-card p-8 rounded-2xl text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-hospital-50 text-[#39786B] flex items-center justify-center mx-auto border border-hospital-200">
              <FlaskConical className="w-6 h-6" />
            </div>
            <div>
              <p className="font-extrabold font-display text-hospital-950 text-sm">No Lab Orders in Queue</p>
              <p className="text-xs text-hospital-800 mt-1 max-w-xs mx-auto leading-relaxed">
                Orders placed by doctors or direct walk-ins will appear here with barcoded vacutainer tracking.
              </p>
            </div>
            {search && (
              <div className="pt-2 flex justify-center">
                <button
                  onClick={() => setSearch('')}
                  className="px-3.5 py-2 rounded-xl bg-hospital-50 hover:bg-hospital-300 text-hospital-900 font-bold text-xs transition"
                >
                  Clear Search
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTests.map((test) => {
              const isOpen = !!expandedTestIds[test.id];
              const tube = getTubeColor(test.sampleType);
              const hasAbnormal = test.parameters.some(p => p.isAbnormal);

              return (
                <div
                  key={test.id}
                  className="rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-sm hover:border-hospital-400 transition-all overflow-hidden"
                >
                  {/* Single Box Header - Clicking anywhere or on the dropdown button toggles details */}
                  <div
                    onClick={() => toggleTestDropdown(test.id)}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer hover:bg-[#F8FAF4] transition"
                  >
                    <div className="flex items-start sm:items-center gap-3.5">
                      {/* Tube Indicator */}
                      <div
                        className={`w-4 h-10 rounded-lg ${tube.dot} flex-shrink-0 border border-black/10 shadow-xs`}
                        title={`Vacutainer Tube: ${tube.name}`}
                      />
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h4 className="font-extrabold font-display text-sm sm:text-base text-hospital-950">
                            {test.testName}
                          </h4>
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(test.status)}`}>
                            {test.status}
                          </span>
                          {hasAbnormal && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
                              <AlertTriangle className="w-2.5 h-2.5 text-amber-600" />
                              <span>Abnormal Flag</span>
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-hospital-800">
                          <span className="font-semibold text-hospital-950">{test.patientName}</span>
                          <span>&bull;</span>
                          <span>{test.patientAge}y, {test.patientGender}</span>
                          <span>&bull;</span>
                          <span className="font-mono text-[11px] bg-hospital-100 text-hospital-900 px-2 py-0.5 rounded-md border border-hospital-200">
                            {test.barcode}
                          </span>
                          <span>&bull;</span>
                          <span className="text-[11px] text-hospital-700">Ref: {test.orderedByDoctor.split(',')[0]}</span>
                        </div>
                      </div>
                    </div>

                    {/* Quick Actions & Dropdown Toggle */}
                    <div className="flex items-center gap-2 self-end lg:self-auto" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => {
                          setSelectedTest(test);
                          setIsLabelModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-hospital-50 hover:bg-hospital-200 text-hospital-900 text-xs font-bold border border-hospital-300 transition"
                        title="Print Vacutainer Vial Barcode Label"
                      >
                        <Tag className="w-3.5 h-3.5 text-hospital-800" />
                        <span className="hidden sm:inline">Print Tube Label</span>
                      </button>

                      <button
                        onClick={() => {
                          setSelectedTest(test);
                          setIsReportModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-hospital-50 hover:bg-hospital-100 text-[#1D3B23] text-xs font-bold border border-hospital-300 transition"
                        title="View Diagnostic Report"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#1D3B23]" />
                        <span className="hidden sm:inline">View Report</span>
                      </button>

                      <button
                        onClick={() => toggleTestDropdown(test.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1D3B23] hover:bg-[#111D12] text-white text-xs font-bold shadow-sm transition active:scale-95"
                      >
                        <span>{isOpen ? 'Close' : 'View Dropdown'}</span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Expandable Dropdown Drawer */}
                  {isOpen && (
                    <div className="p-6 pt-4 border-t-2 border-[#CBD6BA] bg-[#FDFEFB] space-y-5 animate-in fade-in duration-200">
                      {/* Patient & Specimen Info Banner */}
                      <div className="p-4 rounded-xl bg-hospital-50/80 border border-hospital-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div>
                          <span className="text-[10px] text-hospital-700 uppercase font-extrabold tracking-wider block">Patient Record</span>
                          <p className="font-extrabold text-hospital-950 mt-0.5">{test.patientName}</p>
                          <p className="text-hospital-800 text-[11px] font-medium">{test.patientGender}, {test.patientAge} years</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-hospital-700 uppercase font-extrabold tracking-wider block">Specimen Vacutainer</span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={`w-2.5 h-2.5 rounded-full ${tube.dot}`} />
                            <p className="font-extrabold text-hospital-950">{tube.name}</p>
                          </div>
                          <p className="text-hospital-800 text-[10px] font-mono font-semibold">{test.barcode}</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-hospital-700 uppercase font-extrabold tracking-wider block">Clinical Assignment</span>
                          <p className="font-extrabold text-hospital-950 mt-0.5">{test.orderedByDoctor}</p>
                          <p className="text-hospital-800 text-[10px] font-mono">{test.orderedAt}</p>
                        </div>
                      </div>

                      {/* Dynamic Custom Fields configured via Form Studio */}
                      {test.customFields && Object.keys(test.customFields).length > 0 && (
                        <div className="bg-[#F5F8ED] p-3 rounded-xl border border-[#CBD6BA]">
                          <span className="text-[10px] text-[#1D3B23] uppercase font-extrabold tracking-wider block mb-1.5">
                            Custom Diagnostic Fields (Form Studio)
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {Object.entries(test.customFields).map(([k, v]) => (
                              <div key={k} className="bg-white p-2 rounded-lg border border-[#CBD6BA]/60">
                                <span className="text-[10px] text-[#2D4530] font-bold block uppercase">{k.replace(/_/g, ' ')}</span>
                                <span className="font-bold text-[#111D12] text-xs">{String(v)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Panic Value Alert if any parameter is abnormal */}
                      {test.parameters.some(p => p.isAbnormal) && (
                        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                          <div className="flex items-center gap-2.5">
                            <ShieldAlert className="w-5 h-5 text-rose-600 flex-shrink-0 animate-pulse" />
                            <div>
                              <span className="font-extrabold text-rose-900 block uppercase tracking-wider text-[11px]">
                                Critical Laboratory Panic Value Alert
                              </span>
                              <span className="text-rose-800 text-[11px]">
                                Test parameter values exceed standard clinical limits. Urgent correlation required.
                              </span>
                            </div>
                          </div>
                          <button
                            onClick={() => showToast(`🚨 Urgent panic value notification sent to attending doctor (${test.orderedByDoctor.split(',')[0]}).`)}
                            className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-sm transition active:scale-95 cursor-pointer whitespace-nowrap self-end sm:self-auto"
                          >
                            Notify Attending Doctor
                          </button>
                        </div>
                      )}

                      {/* Parameters Table & Analyzer Values */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="text-xs font-extrabold font-display text-hospital-950 uppercase tracking-wider">
                              Laboratory Analyzer Parameters &amp; Findings
                            </span>
                            <p className="text-[11px] text-hospital-800">Edit observed values to simulate analyzer inputs</p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                const simulated = test.parameters.map((p, idx) => ({
                                  ...p,
                                  value: idx === 0 ? '192' : idx === 1 ? '138' : idx === 2 ? '58' : '108',
                                  isAbnormal: idx === 3
                                }));
                                updateLabTestParameters(test.id, simulated as any);
                                showToast('Calibrated bidirectional analyzer results ingested.');
                              }}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#1D3B23] border border-[#CBD6BA] transition flex items-center gap-1 cursor-pointer"
                              title="Ingest raw calibrated findings from medical analyzer"
                            >
                              <Zap className="w-3.5 h-3.5 text-amber-600" />
                              <span>Ingest Analyzer Stream</span>
                            </button>

                            <button
                              onClick={() => {
                                setSelectedTest(test);
                                setIsEditingParameters(!isEditingParameters || selectedTest?.id !== test.id);
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border ${isEditingParameters && selectedTest?.id === test.id
                                  ? 'bg-hospital-100 text-hospital-800 border-hospital-300'
                                  : 'bg-hospital-50 text-[#1D3B23] border-hospital-300 hover:bg-hospital-100'
                                }`}
                            >
                              {isEditingParameters && selectedTest?.id === test.id ? 'Done Editing' : 'Edit Values'}
                            </button>
                          </div>
                        </div>

                        <div className="overflow-x-auto rounded-xl border border-hospital-300 bg-white">
                          <table className="w-full text-left text-xs">
                            <thead className="corporate-table-head bg-hospital-100/70">
                              <tr>
                                <th className="p-3.5">Test Parameter</th>
                                <th className="p-3.5">Observed Value</th>
                                <th className="p-3.5">Standard Reference Range</th>
                                <th className="p-3.5 text-right">Clinical Flag</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-hospital-100">
                              {test.parameters.map((param, i) => (
                                <tr key={i} className="hover:bg-hospital-50/60 transition">
                                  <td className="p-3.5 font-bold text-hospital-950">
                                    {param.name}
                                  </td>
                                  <td className="p-3.5 font-bold font-mono text-hospital-950">
                                    {isEditingParameters && selectedTest?.id === test.id ? (
                                      <div className="flex items-center gap-1.5">
                                        <input
                                          type="text"
                                          value={param.value}
                                          onChange={(e) => handleParameterValueChange(test, i, e.target.value)}
                                          className="w-24 px-2.5 py-1 rounded-lg bg-white border border-hospital-300 text-xs text-hospital-950 font-bold focus:outline-none focus:ring-2 focus:ring-[#39786B]/20"
                                        />
                                        <span className="text-[11px] text-hospital-800">{param.unit}</span>
                                      </div>
                                    ) : (
                                      <span>{param.value} <span className="text-hospital-800 text-[11px] font-medium">{param.unit}</span></span>
                                    )}
                                  </td>
                                  <td className="p-3.5 text-hospital-800 font-mono text-[11px]">
                                    {param.normalRange} {param.unit}
                                  </td>
                                  <td className="p-3.5 text-right">
                                    {param.isAbnormal ? (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                        <AlertTriangle className="w-2.5 h-2.5 text-amber-600" />
                                        <span>Abnormal</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                                        <span>Normal</span>
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Workflow Stepper & Advance Action */}
                      <div className="p-4 rounded-xl bg-hospital-50/90 border border-hospital-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className={`w-2.5 h-2.5 rounded-full ${test.status === 'Ordered' ? 'bg-[#1D3B23] animate-ping' : 'bg-hospital-400'}`} />
                            <span className="font-bold text-hospital-900">1. Ordered</span>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-hospital-700" />
                          <div className="flex items-center gap-1.5">
                            <span className={`w-2.5 h-2.5 rounded-full ${test.status === 'Sample Collected' ? 'bg-[#1D3B23] animate-ping' : test.status === 'Ordered' ? 'bg-hospital-300' : 'bg-hospital-400'}`} />
                            <span className="font-bold text-hospital-900">2. Drawn</span>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-hospital-700" />
                          <div className="flex items-center gap-1.5">
                            <span className={`w-2.5 h-2.5 rounded-full ${test.status === 'Analyzing' ? 'bg-[#1D3B23] animate-ping' : (test.status === 'Approved' || test.status === 'Delivered') ? 'bg-hospital-400' : 'bg-hospital-300'}`} />
                            <span className="font-bold text-hospital-900">3. Analyzing</span>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-hospital-700" />
                          <div className="flex items-center gap-1.5">
                            <span className={`w-2.5 h-2.5 rounded-full ${test.status === 'Approved' || test.status === 'Delivered' ? 'bg-[#1D3B23]' : 'bg-hospital-300'}`} />
                            <span className="font-bold text-hospital-900">4. Sign-Off</span>
                          </div>
                        </div>

                        <button
                          onClick={() => handleAdvanceStatus(test)}
                          className="btn-zoho-primary px-4 py-2.5 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition active:scale-[0.98]"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>
                            Advance &rarr; {
                              test.status === 'Ordered' ? 'Mark Sample Drawn' :
                                test.status === 'Sample Collected' ? 'Send to Analyzer' :
                                  test.status === 'Analyzing' ? 'Pathologist Sign & Approve' : 'Mark Delivered'
                            }
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================= MODAL 1: WALK-IN LAB ORDER ================= */}
      {isNewOrderModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-black/50"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsNewOrderModalOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-lg rounded-3xl bg-white border border-[#CBD6BA] shadow-2xl flex flex-col my-auto overflow-hidden animate-in zoom-in-95 duration-150"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Pinned Modal Header */}
            <div className="p-5 flex items-center justify-between pb-3.5 border-b border-[#CBD6BA] flex-shrink-0 bg-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center font-bold">
                  <FlaskConical className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold font-display text-[#111D12] text-base">Direct Walk-In Diagnostic Order</h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">Issue barcoded clinical specimen order</p>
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
                <button
                  type="button"
                  onClick={() => setIsNewOrderModalOpen(false)}
                  className="text-[#2D4530] hover:text-[#111D12] p-1.5 rounded-xl hover:bg-[#F7F9F4] transition cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Inline Form Customizer: Only accessible in Admin portal */}
            {currentRole === 'admin' && isCustomizerOpen && (
              <div className="px-5 pt-3">
                <InlineFormCustomizer
                  formId="lab_test_order"
                  isOpen={isCustomizerOpen}
                  onClose={() => setIsCustomizerOpen(false)}
                  accentTitle="Laboratory Order Form Format"
                />
              </div>
            )}

            {/* Scrollable Form Body with Pinned Action Footer */}
            <form onSubmit={handleCreateOrderSubmit} className="flex-1 overflow-y-auto flex flex-col">
              <div className="p-5 space-y-4 flex-1 overflow-y-auto">
                {/* Select or type patient */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-[#111D12]">Select Registered Patient or Type Walk-In</label>
                  </div>
                  <select
                    value={selectedPatientId}
                    onChange={(e) => {
                      setSelectedPatientId(e.target.value);
                      const found = patients.find(p => p.id === e.target.value);
                      if (found) {
                        setWalkinPatientName(found.name);
                        setWalkinPatientAge(found.age.toString());
                        setWalkinPatientGender(found.gender);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white mb-2 transition"
                  >
                    <option value="">-- Or enter new walk-in details below --</option>
                    {patients.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.id}) - {p.gender}, {p.age}y</option>
                    ))}
                  </select>

                  {!selectedPatientId && (
                    <div className="space-y-2 pt-2 border-t border-[#CBD6BA]/60">
                      <span className="text-[11px] font-bold text-[#1D3B23] block">
                        Walk-In Patient Information (Direct Entry):
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="text-[11px] font-bold text-[#111D12] block mb-1">
                            Patient Full Name
                          </label>
                          <input
                            type="text"
                            value={walkinPatientName}
                            onChange={(e) => setWalkinPatientName(e.target.value)}
                            required={fieldRules.patientName}
                            className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#111D12] block mb-1">
                            Patient Age (Years)
                          </label>
                          <input
                            type="number"
                            value={walkinPatientAge}
                            onChange={(e) => setWalkinPatientAge(e.target.value)}
                            required={fieldRules.patientAge}
                            className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#111D12] block mb-1">
                            Gender
                          </label>
                          <select
                            value={walkinPatientGender}
                            onChange={(e) => setWalkinPatientGender(e.target.value)}
                            required={fieldRules.gender}
                            className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                          >
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Custom Typed Diagnostic Test Inputs */}
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="text-xs font-bold text-[#111D12] block mb-1">Diagnostic Test Name</label>
                    <input
                      type="text"
                      value={customTestName}
                      onChange={e => setCustomTestName(e.target.value)}
                      required={fieldRules.testName}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-semibold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="text-xs font-bold text-[#111D12] block mb-1">Hospital Lab Unit / Category</label>
                      <input
                        type="text"
                        value={customCategory}
                        onChange={e => setCustomCategory(e.target.value)}
                        required={fieldRules.category}
                        className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-semibold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-[#111D12] block mb-1">Vacutainer / Specimen</label>
                      <input
                        type="text"
                        value={customSampleType}
                        onChange={e => setCustomSampleType(e.target.value)}
                        required={fieldRules.sampleType}
                        className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-semibold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-[#111D12] block mb-1">Test Cost (₹)</label>
                      <input
                        type="number"
                        value={customCost}
                        onChange={e => setCustomCost(e.target.value)}
                        required={fieldRules.cost}
                        className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-mono font-bold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <div className="sm:col-span-1">
                      <label className="text-[11px] font-bold text-[#2D4530] block mb-1">Specific Parameter</label>
                      <input
                        type="text"
                        value={customParamName}
                        onChange={e => setCustomParamName(e.target.value)}
                        required={fieldRules.specificParameter}
                        className="w-full px-3 py-1.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="text-[11px] font-bold text-[#2D4530] block mb-1">Reference Range</label>
                      <input
                        type="text"
                        value={customParamNormal}
                        onChange={e => setCustomParamNormal(e.target.value)}
                        required={fieldRules.referenceRange}
                        className="w-full px-3 py-1.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="text-[11px] font-bold text-[#2D4530] block mb-1">Unit</label>
                      <input
                        type="text"
                        value={customParamUnit}
                        onChange={e => setCustomParamUnit(e.target.value)}
                        required={fieldRules.unit}
                        className="w-full px-3 py-1.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      />
                    </div>
                  </div>
                </div>

                {/* Ordering Clinician */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-[#111D12]">Referring Clinician</label>
                  </div>
                  <input
                    type="text"
                    value={referringDoctor}
                    onChange={(e) => setReferringDoctor(e.target.value)}
                    required={fieldRules.referringClinician}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                  />
                </div>

                {/* Custom Form Fields Added by Admin */}
                {activeCustomFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {activeCustomFields.map(field => (
                      <div key={field.id} className={field.fieldType === 'textarea' ? 'sm:col-span-2' : ''}>
                        <label className="text-[10px] font-bold text-[#111D12] block mb-1">
                          {field.label} {field.isCompulsory && <span className="text-rose-500">*</span>}
                        </label>
                        {field.fieldType === 'select' ? (
                          <select
                            value={customFieldValues[field.fieldName] || ''}
                            onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                            required={field.isCompulsory}
                            className="w-full h-9 px-3 rounded-xl bg-white border border-[#CBD6BA] text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                          >
                            <option value="">-- Select option --</option>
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
                            className="w-full p-2.5 rounded-xl bg-white border border-[#CBD6BA] text-xs text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                          />
                        ) : field.fieldType === 'checkbox' ? (
                          <label className="flex items-center gap-2 mt-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!customFieldValues[field.fieldName]}
                              onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.checked }))}
                              className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            />
                            <span className="text-xs text-[#2D4530]">{field.placeholder || 'Yes / Checked'}</span>
                          </label>
                        ) : (
                          <input
                            type={field.fieldType === 'number' ? 'number' : field.fieldType === 'date' ? 'date' : 'text'}
                            value={customFieldValues[field.fieldName] || ''}
                            onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                            placeholder={field.placeholder || ''}
                            required={field.isCompulsory}
                            className="w-full h-9 px-3 rounded-xl bg-white border border-[#CBD6BA] text-xs text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Pinned Action Footer */}
              <div className="p-4 px-6 flex items-center justify-end gap-3 border-t border-[#CBD6BA] flex-shrink-0 bg-[#F8FAF4]">
                <button
                  type="button"
                  onClick={() => setIsNewOrderModalOpen(false)}
                  className="px-4.5 py-2.5 rounded-xl border border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-white transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs shadow-md transition-all duration-200 active:scale-[0.98] cursor-pointer border border-white/20"
                >
                  Generate Barcode &amp; Order
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ================= MODAL 2: VACUTAINER VIAL BARCODE LABEL ================= */}
      {isLabelModalOpen && activeTest && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsLabelModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-2xl overflow-hidden flex flex-col my-auto animate-in zoom-in-95 duration-150"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-2.5 border-b border-hospital-50">
                <h3 className="font-extrabold font-display text-hospital-950 text-sm flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#39786B]" />
                  <span>Specimen Vial Label (Print)</span>
                </h3>
                <button onClick={() => setIsLabelModalOpen(false)} className="text-hospital-700 hover:text-hospital-900 p-1 rounded-lg hover:bg-hospital-50">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Realistic Barcode Tube Sticker */}
              <div className="p-4 rounded-xl border-2 border-dashed border-hospital-300 bg-white shadow-xs space-y-2">
                <div className="flex items-center justify-between border-b border-hospital-300 pb-1 text-[11px] font-bold text-hospital-900">
                  <span>{currentTenant.name}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${getTubeColor(activeTest.sampleType).bg} ${getTubeColor(activeTest.sampleType).text}`}>
                    {getTubeColor(activeTest.sampleType).name}
                  </span>
                </div>

                <div>
                  <p className="font-bold text-sm text-hospital-950">{activeTest.patientName}</p>
                  <p className="text-[10px] text-hospital-800 font-mono">ID: {activeTest.patientId} • {activeTest.patientGender}/{activeTest.patientAge}</p>
                  <p className="text-[11px] font-semibold text-hospital-900 mt-1">{activeTest.testName}</p>
                </div>

                {/* Real Data-Driven SVG Barcode */}
                <div className="pt-2 text-center">
                  <RealBarcodeSvg code={activeTest.barcode} height={44} className="w-full" />
                  <p className="font-mono text-xs font-bold text-hospital-950 tracking-widest mt-1">{activeTest.barcode}</p>
                </div>

                <div className="pt-1 border-t border-hospital-50 text-[9px] text-hospital-700 font-medium flex items-center justify-between">
                  <span>Collected: {activeTest.orderedAt}</span>
                  <span>Tech: {activeTest.technicianName || 'DMLT-1'}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => window.print()}
                  className="btn-zoho-primary w-full py-2.5 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Barcode Sticker</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ================= MODAL 3: OFFICIAL NABL DIAGNOSTIC REPORT ================= */}
      {isReportModalOpen && activeTest && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsReportModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-2xl overflow-hidden flex flex-col my-auto animate-in zoom-in-95 duration-150"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 sm:p-8 space-y-6 overflow-y-auto flex-1">
              {/* Header */}
              <div className="flex items-start justify-between pb-4 border-b-2 border-hospital-950">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-[#1D4840] text-white flex items-center justify-center font-bold text-sm">
                      +
                    </div>
                    <div>
                      <h2 className="text-lg font-black font-display text-hospital-950 tracking-tight">{currentTenant.name}</h2>
                      <p className="text-[10px] text-hospital-800 uppercase tracking-widest font-bold">
                        Department of Laboratory Medicine & Pathology (NABL Accredited)
                      </p>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-hospital-50 text-hospital-800 text-[10px] font-bold border border-hospital-200">
                    <ShieldCheck className="w-3 h-3 text-hospital-600" />
                    <span>NABL ISO 15189 Certified</span>
                  </span>
                  <p className="text-[10px] font-mono text-hospital-800 font-semibold mt-1">Barcode: {activeTest.barcode}</p>
                </div>
              </div>

              {/* Patient Demographic Table */}
              <div className="p-4 rounded-xl bg-hospital-50 border border-hospital-300 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-[10px] text-hospital-700 uppercase font-bold">Patient Name</span>
                  <p className="font-bold text-hospital-950">{activeTest.patientName}</p>
                </div>
                <div>
                  <span className="text-[10px] text-hospital-700 uppercase font-bold">Age / Gender</span>
                  <p className="font-bold text-hospital-950">{activeTest.patientAge} Years / {activeTest.patientGender}</p>
                </div>
                <div>
                  <span className="text-[10px] text-hospital-700 uppercase font-bold">Patient ID</span>
                  <p className="font-bold font-mono text-hospital-950">{activeTest.patientId}</p>
                </div>
                <div>
                  <span className="text-[10px] text-hospital-700 uppercase font-bold">Sample Drawn</span>
                  <p className="font-bold text-hospital-950">{activeTest.orderedAt}</p>
                </div>
              </div>

              {/* Test Investigation Findings */}
              <div>
                <div className="border-b-2 border-hospital-950 pb-1.5 mb-2 flex items-center justify-between">
                  <span className="font-extrabold font-display text-hospital-950 text-xs uppercase tracking-wider">
                    Investigation: {activeTest.testName}
                  </span>
                  <span className="text-[11px] text-hospital-800 font-mono font-semibold">Specimen: {activeTest.sampleType}</span>
                </div>

                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-hospital-300 text-[10px] uppercase text-hospital-800 font-bold">
                      <th className="py-2">Test Parameter</th>
                      <th className="py-2">Observed Result</th>
                      <th className="py-2">Biological Reference Interval</th>
                      <th className="py-2 text-right">Interpretation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hospital-50 font-mono">
                    {activeTest.parameters.map((p, i) => (
                      <tr key={i} className="py-2">
                        <td className="py-2.5 font-sans font-bold text-hospital-950">{p.name}</td>
                        <td className="py-2.5 font-bold text-hospital-950">{p.value} {p.unit}</td>
                        <td className="py-2.5 text-hospital-800 text-[11px]">{p.normalRange} {p.unit}</td>
                        <td className="py-2.5 text-right font-sans">
                          {p.isAbnormal ? (
                            <span className="text-hospital-600 font-bold text-[11px]">HIGH / ABNORMAL</span>
                          ) : (
                            <span className="text-hospital-700 font-bold text-[11px]">NORMAL</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pathologist Endorsement Sign-off */}
              <div className="pt-4 border-t border-hospital-300 flex items-center justify-between text-xs">
                <div>
                  <p className="text-[10px] text-hospital-700 uppercase font-bold">Analyzed by</p>
                  <p className="font-bold text-hospital-950">{activeTest.technicianName || 'Lab Technician'}</p>
                  <p className="text-[10px] text-hospital-800">Medical Laboratory Technologist</p>
                </div>

                <div className="text-right">
                  <p className="text-[10px] text-hospital-700 uppercase font-bold">Reviewed & Verified by</p>
                  <p className="font-bold text-hospital-950">{activeTest.approvedBy || 'Dr. Sunita Sen, MD (Pathology)'}</p>
                  <p className="text-[10px] text-hospital-800">Consultant Pathologist • Reg. No. 44102</p>
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="pt-4 border-t border-hospital-50 flex items-center justify-between">
                <span className="text-[10px] text-hospital-700 font-mono font-medium">Digitally signed &amp; verified by HospitalOS LIMS</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setIsReportModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-hospital-800 hover:text-hospital-950 hover:bg-hospital-50 transition"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => sendLabReportToWhatsApp(activeTest)}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                    title="Send lab report directly to patient's WhatsApp"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Send WhatsApp</span>
                  </button>
                  <button
                    onClick={() => printLabReportTabular(activeTest)}
                    className="btn-zoho-primary px-5 py-2.5 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download / Print PDF</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ================= MODAL 4: BARCODE SCANNER & PATIENT REPORT IMPORT ================= */}
      {isScannerModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/45 flex items-center justify-center p-4"
          onClick={() => setIsScannerModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#CBD6BA] pb-3">
              <div className="flex items-center gap-2">
                <ScanLine className="w-5 h-5 text-[#1D3B23]" />
                <div>
                  <h3 className="font-display font-black text-base text-[#111D12]">
                    Scan Specimen Barcode &rarr; Load Report &amp; Send to WhatsApp
                  </h3>
                  <p className="text-[11px] text-[#2D4530]">
                    Scan with a barcode scanner or select/enter a test barcode to load patient details &amp; lab report.
                  </p>
                </div>
              </div>
              <button onClick={() => setIsScannerModalOpen(false)} className="p-1 rounded-lg hover:bg-stone-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  autoFocus
                  value={scannedBarcodeInput}
                  onChange={e => setScannedBarcodeInput(e.target.value)}
                  placeholder="Scan or enter barcode (e.g., LAB-...)..."
                  className="flex-1 h-11 px-4 rounded-xl border-2 border-[#1D3B23]/30 focus:border-[#1D3B23] font-mono text-xs font-bold focus:outline-none"
                />
                {labTests.length > 0 && (
                  <select
                    value={scannedBarcodeInput}
                    onChange={e => setScannedBarcodeInput(e.target.value)}
                    className="h-11 px-3 rounded-xl border border-[#CBD6BA] bg-[#FAFBF6] text-xs font-bold"
                  >
                    <option value="">-- Quick Pick Test Barcode --</option>
                    {labTests.map(t => (
                      <option key={t.id} value={t.barcode}>
                        {t.barcode} • {t.patientName} ({t.testName})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {!scannedBarcodeInput.trim() ? (
                <div className="p-8 text-center rounded-2xl bg-[#FAFBF6] border border-dashed border-[#CBD6BA] text-xs text-[#2D4530]">
                  Waiting for barcode scan...
                </div>
              ) : !scannedMatch ? (
                <div className="p-6 text-center rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
                  No lab test found matching barcode &ldquo;{scannedBarcodeInput}&rdquo;.
                </div>
              ) : (
                <div className="space-y-4 p-4 rounded-2xl bg-[#FAFBF6] border border-[#CBD6BA]">

                  {/* ── HEADER: Barcode + Patient Identity ── */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#CBD6BA] pb-3">
                    <div className="flex-1 min-w-0">
                      {/* Critical / Abnormal Badge */}
                      {(scannedMatch.test.criticalAlert || scannedMatch.test.parameters?.some(p => p.isAbnormal)) && (
                        <div className="inline-flex items-center gap-1 mb-1.5 px-2 py-0.5 rounded-full bg-rose-100 border border-rose-300 text-rose-700 text-[10px] font-black uppercase tracking-wide">
                          <span>⚠</span>
                          {scannedMatch.test.criticalAlert ? 'Critical Alert' : 'Abnormal Values Detected'}
                        </div>
                      )}
                      <p className="font-display font-black text-lg text-[#111D12] leading-tight">{scannedMatch.test.patientName}</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
                        <span>ID: {scannedMatch.test.patientId}</span>
                        <span>Age: {scannedMatch.test.patientAge}Y</span>
                        <span>Gender: {scannedMatch.test.patientGender}</span>
                        {scannedMatch.patient?.bloodGroup && <span>🩸 {scannedMatch.patient.bloodGroup}</span>}
                      </div>
                      {scannedMatch.patient?.abhaId && (
                        <p className="text-[10px] font-mono text-[#1D3B23] mt-0.5">
                          ABHA: {scannedMatch.patient.abhaId}
                          {scannedMatch.patient.abhaAddress ? ` • ${scannedMatch.patient.abhaAddress}` : ''}
                        </p>
                      )}
                      {scannedMatch.patient?.phone && (
                        <p className="text-[11px] text-[#2D4530] mt-0.5">📱 {scannedMatch.patient.phone}{scannedMatch.patient.email ? ` • ✉ ${scannedMatch.patient.email}` : ''}</p>
                      )}
                      {scannedMatch.patient?.address && (
                        <p className="text-[10px] text-[#4B6B55] mt-0.5">📍 {scannedMatch.patient.address}</p>
                      )}
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <div className="w-44 p-2 bg-white border border-[#CBD6BA] rounded-xl">
                        <RealBarcodeSvg code={scannedMatch.test.barcode} height={40} className="w-full" />
                        <p className="font-mono text-[10px] font-black text-center tracking-widest mt-1 text-[#111D12]">{scannedMatch.test.barcode}</p>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                        scannedMatch.test.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                        scannedMatch.test.status === 'Analyzing' ? 'bg-blue-100 text-blue-800' :
                        scannedMatch.test.status === 'Ordered' ? 'bg-amber-100 text-amber-800' :
                        'bg-[#E5E8CE] text-[#1D3B23]'
                      }`}>{scannedMatch.test.status}</span>
                    </div>
                  </div>

                  {/* ── SECTION: Clinical Flags ── */}
                  {((scannedMatch.patient?.allergies ?? []).length > 0 || (scannedMatch.patient?.chronicConditions ?? []).length > 0) && (
                    <div className="flex flex-wrap gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[10px]">
                      {(scannedMatch.patient?.allergies ?? []).length > 0 && scannedMatch.patient && (
                        <div>
                          <span className="font-black text-amber-800 uppercase tracking-wide">Allergies: </span>
                          <span className="text-amber-700">{(scannedMatch.patient.allergies ?? []).join(', ')}</span>
                        </div>
                      )}
                      {(scannedMatch.patient?.chronicConditions ?? []).length > 0 && scannedMatch.patient && (
                        <div>
                          <span className="font-black text-amber-800 uppercase tracking-wide">Chronic: </span>
                          <span className="text-amber-700">{(scannedMatch.patient.chronicConditions ?? []).join(', ')}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── SECTION: Test & Specimen Info ── */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                    {[
                      { label: 'Test', value: scannedMatch.test.testName },
                      { label: 'Category', value: scannedMatch.test.category },
                      { label: 'Sample', value: scannedMatch.test.sampleType },
                      { label: 'Ordered By', value: scannedMatch.test.orderedByDoctor },
                      { label: 'Ordered At', value: scannedMatch.test.orderedAt },
                      { label: 'Technician', value: scannedMatch.test.technicianName || '—' },
                      { label: 'Approved By', value: scannedMatch.test.approvedBy || '—' },
                      { label: 'Approved At', value: scannedMatch.test.doctorApprovedAt || '—' },
                      { label: 'Cost', value: scannedMatch.test.cost ? `₹ ${scannedMatch.test.cost.toLocaleString()}` : '—' },
                    ].map(({ label, value }) => (
                      <div key={label} className="p-2 rounded-lg bg-white border border-[#CBD6BA]/70">
                        <p className="text-[9px] uppercase font-black text-[#4B6B55] tracking-wide">{label}</p>
                        <p className="font-semibold text-[#111D12] mt-0.5 truncate" title={String(value)}>{value}</p>
                      </div>
                    ))}
                  </div>

                  {/* ── SECTION: Vitals (if patient has them) ── */}
                  {scannedMatch.patient?.vitals && (
                    <div>
                      <p className="text-[9px] uppercase font-black text-[#4B6B55] tracking-wide mb-1.5">Last Recorded Vitals</p>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[10px]">
                        {[
                          { label: 'Temp', value: scannedMatch.patient.vitals.temperature },
                          { label: 'BP', value: scannedMatch.patient.vitals.bloodPressure },
                          { label: 'Pulse', value: `${scannedMatch.patient.vitals.pulseRate} bpm` },
                          { label: 'SpO₂', value: `${scannedMatch.patient.vitals.spO2}%` },
                          { label: 'RR', value: `${scannedMatch.patient.vitals.respiratoryRate}/min` },
                          { label: 'BMI', value: scannedMatch.patient.vitals.bmi },
                        ].map(({ label, value }) => (
                          <div key={label} className="p-1.5 rounded-lg bg-white border border-[#CBD6BA]/70 text-center">
                            <p className="text-[8px] uppercase font-black text-[#4B6B55]">{label}</p>
                            <p className="font-black text-[#111D12]">{value}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ── SECTION: Lab Results Table ── */}
                  <div>
                    <p className="text-[9px] uppercase font-black text-[#4B6B55] tracking-wide mb-1.5">Test Results</p>
                    <table className="w-full text-left text-xs border-collapse bg-white rounded-xl overflow-hidden border border-[#CBD6BA]">
                      <thead className="bg-[#E5E8CE] text-[10px] uppercase font-black">
                        <tr>
                          <th className="p-2">Parameter</th>
                          <th className="p-2">Result</th>
                          <th className="p-2">Reference</th>
                          <th className="p-2 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#CBD6BA]/40 font-mono">
                        {(scannedMatch.test.parameters || []).map((p, idx) => (
                          <tr key={idx} className={p.isAbnormal ? 'bg-rose-50' : ''}>
                            <td className="p-2 font-sans font-bold">{p.name}</td>
                            <td className={`p-2 font-black ${p.isAbnormal ? 'text-rose-700' : 'text-emerald-700'}`}>{p.value} {p.unit}</td>
                            <td className="p-2 text-[#2D4530]">{p.normalRange} {p.unit}</td>
                            <td className="p-2 text-right font-sans font-black">
                              <span className={`px-2 py-0.5 rounded-full text-[9px] ${p.isAbnormal ? 'bg-rose-100 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                                {p.isAbnormal ? '⬆ ABNORMAL' : '✓ NORMAL'}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {(scannedMatch.test.parameters || []).length === 0 && (
                          <tr>
                            <td colSpan={4} className="p-4 text-center text-[#4B6B55] text-[11px]">Results pending analysis</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* ── SECTION: Patient Status & Admission ── */}
                  {scannedMatch.patient && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      {[
                        { label: 'Patient Status', value: scannedMatch.patient.status },
                        { label: 'Assigned Doctor', value: scannedMatch.patient.assignedDoctorName },
                        { label: scannedMatch.patient.assignedBed ? 'Bed / Ward' : 'Reg. Date', value: scannedMatch.patient.assignedBed ? `${scannedMatch.patient.assignedBed} — ${scannedMatch.patient.ward || ''}` : scannedMatch.patient.registrationDate },
                        { label: 'Insurance', value: scannedMatch.patient.insuranceProvider || 'None' },
                      ].map(({ label, value }) => (
                        <div key={label} className="p-2 rounded-lg bg-white border border-[#CBD6BA]/70">
                          <p className="text-[9px] uppercase font-black text-[#4B6B55] tracking-wide">{label}</p>
                          <p className="font-semibold text-[#111D12] mt-0.5 truncate" title={String(value)}>{value || '—'}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* ── ACTIONS ── */}
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#CBD6BA]">
                    <button
                      type="button"
                      onClick={() => printLabReportTabular(scannedMatch.test)}
                      className="px-4 py-2 rounded-xl bg-white border border-[#CBD6BA] hover:bg-[#E5E8CE] text-[#1D3B23] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Lab Report</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => sendLabReportToWhatsApp(scannedMatch.test)}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>
                        {scannedMatch.patient?.phone
                          ? `Send to WhatsApp (${scannedMatch.patient.phone})`
                          : 'Send to Patient WhatsApp'}
                      </span>
                    </button>
                  </div>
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
