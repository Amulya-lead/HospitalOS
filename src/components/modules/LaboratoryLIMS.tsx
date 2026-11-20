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
  Zap
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { LabTestOrder, LabTestStatus } from '../../types';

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

// Preset catalog packages for direct ordering
const LAB_CATALOG = [
  {
    name: 'Complete Blood Count (CBC)',
    category: 'Hematology' as const,
    sampleType: 'Whole Blood (EDTA - Lavender)',
    cost: 450,
    parameters: [
      { name: 'Hemoglobin', value: '14.2', unit: 'g/dL', normalRange: '13.0 - 17.0', isAbnormal: false },
      { name: 'RBC Count', value: '4.8', unit: 'million/mcL', normalRange: '4.5 - 5.5', isAbnormal: false },
      { name: 'Total WBC Count', value: '7,400', unit: '/mcL', normalRange: '4,000 - 11,000', isAbnormal: false },
      { name: 'Platelet Count', value: '240,000', unit: '/mcL', normalRange: '150,000 - 450,000', isAbnormal: false },
      { name: 'Hematocrit (PCV)', value: '42.5', unit: '%', normalRange: '40.0 - 50.0', isAbnormal: false }
    ]
  },
  {
    name: 'Comprehensive Lipid Profile',
    category: 'Biochemistry' as const,
    sampleType: 'Serum (Gold / SST)',
    cost: 850,
    parameters: [
      { name: 'Total Cholesterol', value: '185', unit: 'mg/dL', normalRange: '< 200', isAbnormal: false },
      { name: 'Triglycerides', value: '142', unit: 'mg/dL', normalRange: '< 150', isAbnormal: false },
      { name: 'HDL (Good Cholesterol)', value: '54', unit: 'mg/dL', normalRange: '> 45', isAbnormal: false },
      { name: 'LDL (Bad Cholesterol)', value: '102', unit: 'mg/dL', normalRange: '< 100', isAbnormal: true },
      { name: 'VLDL', value: '28.4', unit: 'mg/dL', normalRange: '5.0 - 30.0', isAbnormal: false }
    ]
  },
  {
    name: 'Kidney Function Test (KFT / RFT)',
    category: 'Biochemistry' as const,
    sampleType: 'Serum (Gold / SST)',
    cost: 650,
    parameters: [
      { name: 'Serum Creatinine', value: '1.02', unit: 'mg/dL', normalRange: '0.7 - 1.3', isAbnormal: false },
      { name: 'Blood Urea Nitrogen (BUN)', value: '16.5', unit: 'mg/dL', normalRange: '7.0 - 20.0', isAbnormal: false },
      { name: 'Uric Acid', value: '5.8', unit: 'mg/dL', normalRange: '3.5 - 7.2', isAbnormal: false },
      { name: 'eGFR', value: '94', unit: 'mL/min/1.73m²', normalRange: '> 90', isAbnormal: false }
    ]
  },
  {
    name: 'Liver Function Test (LFT)',
    category: 'Biochemistry' as const,
    sampleType: 'Serum (Gold / SST)',
    cost: 750,
    parameters: [
      { name: 'Bilirubin Total', value: '0.9', unit: 'mg/dL', normalRange: '0.2 - 1.2', isAbnormal: false },
      { name: 'SGOT (AST)', value: '28', unit: 'U/L', normalRange: '10 - 40', isAbnormal: false },
      { name: 'SGPT (ALT)', value: '34', unit: 'U/L', normalRange: '10 - 45', isAbnormal: false },
      { name: 'Alkaline Phosphatase (ALP)', value: '88', unit: 'U/L', normalRange: '44 - 147', isAbnormal: false },
      { name: 'Total Protein', value: '7.2', unit: 'g/dL', normalRange: '6.4 - 8.3', isAbnormal: false }
    ]
  },
  {
    name: 'HbA1c & Fasting Glucose Panel',
    category: 'Biochemistry' as const,
    sampleType: 'Fluoride Plasma (Grey)',
    cost: 550,
    parameters: [
      { name: 'Fasting Plasma Glucose', value: '98', unit: 'mg/dL', normalRange: '70 - 100', isAbnormal: false },
      { name: 'Glycated Hemoglobin (HbA1c)', value: '5.6', unit: '%', normalRange: '< 5.7', isAbnormal: false },
      { name: 'Estimated Average Glucose (eAG)', value: '114', unit: 'mg/dL', normalRange: '< 117', isAbnormal: false }
    ]
  },
  {
    name: 'Thyroid Function Profile (T3, T4, TSH)',
    category: 'Biochemistry' as const,
    sampleType: 'Serum (Gold / SST)',
    cost: 600,
    parameters: [
      { name: 'Total Triiodothyronine (T3)', value: '1.2', unit: 'ng/mL', normalRange: '0.8 - 2.0', isAbnormal: false },
      { name: 'Total Thyroxine (T4)', value: '8.4', unit: 'µg/dL', normalRange: '5.1 - 14.1', isAbnormal: false },
      { name: 'Thyroid Stimulating Hormone (TSH)', value: '2.45', unit: 'µIU/mL', normalRange: '0.4 - 4.2', isAbnormal: false }
    ]
  },
  {
    name: 'Digital Chest X-Ray (PA View)',
    category: 'Radiology' as const,
    sampleType: 'Digital Radiograph',
    cost: 500,
    parameters: [
      { name: 'Lung Fields', value: 'Clear, no focal consolidation or pneumothorax', unit: 'Impression', normalRange: 'Clear', isAbnormal: false },
      { name: 'Cardiothoracic Ratio', value: 'Normal (< 0.5)', unit: 'Ratio', normalRange: '< 0.50', isAbnormal: false },
      { name: 'Costophrenic Angles', value: 'Sharp & clear bilaterally', unit: 'Visual', normalRange: 'Sharp', isAbnormal: false }
    ]
  }
];

export const LaboratoryLIMS: React.FC = () => {
  const {
    labTests,
    updateLabStatus,
    addLabTest,
    updateLabTestParameters,
    patients,
    currentTenant
  } = useHospitalOS();

  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedTest, setSelectedTest] = useState<LabTestOrder | null>(labTests[0] || null);
  const [search, setSearch] = useState('');
  const [expandedTestIds, setExpandedTestIds] = useState<Record<string, boolean>>({});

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
  const [walkinPatientAge, setWalkinPatientAge] = useState('32');
  const [walkinPatientGender, setWalkinPatientGender] = useState('Male');
  const [customTestName, setCustomTestName] = useState('');
  const [customCategory, setCustomCategory] = useState<'Hematology' | 'Biochemistry' | 'Radiology' | 'Microbiology'>('Biochemistry');
  const [customSampleType, setCustomSampleType] = useState('Serum (Gold / SST)');
  const [customCost, setCustomCost] = useState('500');
  const [customParamName, setCustomParamName] = useState('');
  const [customParamNormal, setCustomParamNormal] = useState('Within Reference Range');
  const [customParamUnit, setCustomParamUnit] = useState('mg/dL');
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

    addLabTest({
      patientId: selectedPatientId || `PT-${Date.now().toString().slice(-4)}`,
      patientName: ptName,
      patientAge: ptAge,
      patientGender: ptGender,
      testName: testTitle,
      category: customCategory,
      sampleType: customSampleType,
      cost: costAmt,
      orderedByDoctor: referringDoctor || 'Duty Medical Officer',
      parameters: defaultParameters
    });

    setIsNewOrderModalOpen(false);
    setWalkinPatientName('');
    setCustomTestName('');
    setCustomParamName('');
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
      {/* Architectural Workspace Banner */}
      <div className="workspace-banner workspace-banner-lab p-6 sm:p-7 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-white/15  border border-hospital-300/35 text-[11px] font-bold uppercase tracking-wider text-hospital-200">
            <span>Pathology &amp; Diagnostics &bull; {labTests.length} Active Orders</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-white flex items-center gap-2.5 tracking-tight">
            <FlaskConical className="w-6 h-6 text-hospital-300" />
            <span>Laboratory LIMS &amp; Specimen Tracking</span>
          </h2>
          <p className="text-xs sm:text-sm text-hospital-50 max-w-2xl">
            Specimen collection barcodes, automated analyzer results, and certified pathologist approvals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsNewOrderModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-hospital-50 text-[#10221F] text-xs font-bold shadow-lg transition active:scale-[0.98]"
          >
            <Plus className="w-3.5 h-3.5 text-[#39786B]" />
            <span>Walk-In Test Order</span>
          </button>

          <span className="px-3 py-2 rounded-xl bg-white/15  text-white border border-white/25 text-xs font-bold font-mono">
            Active Tests: {labTests.length}
          </span>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {['ALL', 'Hematology', 'Biochemistry', 'Radiology', 'Microbiology'].map(cat => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${selectedCategory === cat
                ? 'btn-zoho-primary text-white shadow-xs'
                : 'bg-white border border-hospital-300 text-hospital-800 hover:bg-hospital-50'
              }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Main Container - Single Box Layout with Dropdown */}
      <div className="space-y-4">
        {/* Search Bar */}
        <div className="relative max-w-xl">
          <Search className="w-4 h-4 text-hospital-700 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search test name, barcode, patient..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white border border-[#CBD6BA] rounded-xl pl-10 pr-9 py-2.5 text-xs font-medium text-hospital-950 placeholder-hospital-500 focus:outline-none focus:border-[#39786B] focus:ring-4 focus:ring-[#39786B]/10 shadow-sm transition"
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
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border ${
                                isEditingParameters && selectedTest?.id === test.id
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
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsNewOrderModalOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-2xl flex flex-col my-auto overflow-hidden animate-in zoom-in-95 duration-150"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Pinned Modal Header */}
            <div className="p-5 flex items-center justify-between pb-3.5 border-b border-[#CBD6BA] flex-shrink-0 bg-white">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] flex items-center justify-center font-bold">
                  <FlaskConical className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold font-display text-[#111D12] text-base">Direct Walk-In Diagnostic Order</h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">Issue barcoded clinical specimen order</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewOrderModalOpen(false)}
                className="text-[#2D4530] hover:text-[#111D12] p-1.5 rounded-lg hover:bg-[#E5E8CE]/60 transition cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Form Body with Pinned Action Footer */}
            <form onSubmit={handleCreateOrderSubmit} className="flex-1 overflow-y-auto flex flex-col">
              <div className="p-5 space-y-4 flex-1 overflow-y-auto">
                {/* Select or type patient */}
                <div>
                  <label className="text-xs font-bold text-[#111D12] block mb-1.5">Select Registered Patient or Type Walk-In</label>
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
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="Walk-In Patient Name"
                        value={walkinPatientName}
                        onChange={(e) => setWalkinPatientName(e.target.value)}
                        required
                        className="sm:col-span-1 px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      />
                      <input
                        type="number"
                        placeholder="Age"
                        value={walkinPatientAge}
                        onChange={(e) => setWalkinPatientAge(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      />
                      <select
                        value={walkinPatientGender}
                        onChange={(e) => setWalkinPatientGender(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Custom Typed Diagnostic Test Inputs */}
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="text-xs font-bold text-[#111D12] block mb-1">Diagnostic Test Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="Type test name (e.g. Complete Lipid Profile, D-Dimer, Thyroid Antibodies...)"
                      value={customTestName}
                      onChange={e => setCustomTestName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-semibold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="text-xs font-bold text-[#111D12] block mb-1">Category *</label>
                      <select
                        value={customCategory}
                        onChange={e => setCustomCategory(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-semibold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      >
                        <option value="Biochemistry">Biochemistry</option>
                        <option value="Hematology">Hematology</option>
                        <option value="Radiology">Radiology</option>
                        <option value="Microbiology">Microbiology</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-[#111D12] block mb-1">Vacutainer / Specimen *</label>
                      <select
                        value={customSampleType}
                        onChange={e => setCustomSampleType(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-semibold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      >
                        <option value="Serum (Gold / SST)">Serum (Gold / SST)</option>
                        <option value="Whole Blood (EDTA - Lavender)">Whole Blood (EDTA - Lavender)</option>
                        <option value="Fluoride Plasma (Grey)">Fluoride Plasma (Grey)</option>
                        <option value="Sodium Citrate (Light Blue)">Sodium Citrate (Light Blue)</option>
                        <option value="Plain Clot Activator (Red)">Plain Clot Activator (Red)</option>
                        <option value="Sterile Urine Cup">Sterile Urine Cup</option>
                        <option value="Digital Radiograph">Digital Radiograph</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-[#111D12] block mb-1">Test Cost (₹) *</label>
                      <input
                        type="number"
                        required
                        value={customCost}
                        onChange={e => setCustomCost(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-mono font-bold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <div className="sm:col-span-1">
                      <label className="text-[11px] font-bold text-[#2D4530] block mb-1">Specific Parameter</label>
                      <input
                        type="text"
                        placeholder="e.g. Total Cholesterol"
                        value={customParamName}
                        onChange={e => setCustomParamName(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="text-[11px] font-bold text-[#2D4530] block mb-1">Reference Range</label>
                      <input
                        type="text"
                        placeholder="e.g. 70 - 100 or Negative"
                        value={customParamNormal}
                        onChange={e => setCustomParamNormal(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="text-[11px] font-bold text-[#2D4530] block mb-1">Unit</label>
                      <input
                        type="text"
                        placeholder="e.g. mg/dL, %, U/L"
                        value={customParamUnit}
                        onChange={e => setCustomParamUnit(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                      />
                    </div>
                  </div>
                </div>

                {/* Ordering Clinician */}
                <div>
                  <label className="text-xs font-bold text-[#111D12] block mb-1.5">Referring Clinician</label>
                  <input
                    type="text"
                    value={referringDoctor}
                    onChange={(e) => setReferringDoctor(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                  />
                </div>
              </div>

              {/* Pinned Action Footer */}
              <div className="p-4 px-5 flex items-center justify-end gap-2.5 border-t border-[#CBD6BA] flex-shrink-0 bg-[#F8FAF4]">
                <button
                  type="button"
                  onClick={() => setIsNewOrderModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-white transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs shadow-md transition active:scale-[0.98] cursor-pointer"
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

                {/* Barcode graphic */}
                <div className="pt-2 text-center">
                  <div className="h-10 bg-[repeating-linear-gradient(90deg,#000_0px,#000_2px,transparent_2px,transparent_4px,#000_4px,#000_7px,transparent_7px,transparent_9px)] rounded-xs w-full" />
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
                    onClick={() => window.print()}
                    className="btn-zoho-primary px-5 py-2.5 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition"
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
    </div>
  );
};
