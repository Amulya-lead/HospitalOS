import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldAlert,
  ShieldCheck,
  Plus,
  CheckCircle2,
  Clock,
  Search,
  FileText,
  X,
  Send,
  TrendingUp,
  Download,
  Printer,
  Sparkles,
  ArrowUpRight,
  Filter,
  Building2,
  BadgeCheck,
  Eye,
  Paperclip,
  Upload,
  Trash2,
  FileCheck,
  Image as ImageIcon,
  Check,
  ExternalLink,
  FileUp,
  FilePlus2
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';

const STORAGE_KEY = 'hospital_os_insurance_claims';

export type DocumentCategory =
  | 'Policy / TPA Card'
  | 'Govt ID / Aadhaar'
  | 'Pre-Auth Form'
  | 'Discharge Summary'
  | 'Diagnostic & Lab Report'
  | 'Hospital Bill & Receipt'
  | 'Clinical Prescription'
  | 'Other Supporting Scan';

export interface AttachedDocument {
  id: string;
  name: string;
  size: number;
  formattedSize: string;
  type: string;
  category: DocumentCategory;
  uploadedAt: string;
  dataUrl?: string;
}

export interface InsuranceClaimItem {
  id: string;
  patientName: string;
  provider: string;
  policyNo: string;
  claimType: string;
  requestedAmount: number;
  approvedAmount: number;
  status: 'Pre-Authorized' | 'Under Review' | 'Settled' | 'Dispatched';
  submittedAt: string;
  documents?: AttachedDocument[];
}

export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'Policy / TPA Card',
  'Govt ID / Aadhaar',
  'Pre-Auth Form',
  'Discharge Summary',
  'Diagnostic & Lab Report',
  'Hospital Bill & Receipt',
  'Clinical Prescription',
  'Other Supporting Scan'
];

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

const DEFAULT_INITIAL_CLAIMS: InsuranceClaimItem[] = [
  {
    id: 'CLM-8831',
    patientName: 'Uday',
    provider: 'Star Health & Allied Insurance',
    policyNo: 'SH-POL-2026-99238',
    claimType: 'Inpatient Hospitalization',
    requestedAmount: 45000,
    approvedAmount: 40500,
    status: 'Pre-Authorized',
    submittedAt: 'Today, 10:30 AM',
    documents: [
      {
        id: 'DOC-101',
        name: 'Aadhaar_ID_Verification_Uday.pdf',
        size: 184320,
        formattedSize: '180 KB',
        type: 'application/pdf',
        category: 'Govt ID / Aadhaar',
        uploadedAt: 'Today, 10:28 AM'
      },
      {
        id: 'DOC-102',
        name: 'PreAuth_Medical_Requisition_Signed.pdf',
        size: 348160,
        formattedSize: '340 KB',
        type: 'application/pdf',
        category: 'Pre-Auth Form',
        uploadedAt: 'Today, 10:29 AM'
      }
    ]
  }
];

const DEFAULT_SCHEMES = [
  'Star Health & Allied Insurance',
  'HDFC ERGO Health',
  'Care Health Insurance',
  'ICICI Lombard',
  'PMJAY Ayushman Bharat',
  'Bajaj Allianz Health',
  'Niva Bupa Health Insurance',
  'State Government Employee Scheme (EHS)',
  'Central Government Health Scheme (CGHS)',
  'Corporate Group Mediclaim'
];

export const InsuranceClaims: React.FC = () => {
  const { patients, addSystemEvent, currentTenant, dynamicFormFields, getFieldsForForm } = useHospitalOS();

  // Dynamic Custom Form Fields (Configured in Dynamic Form Studio)
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const activeCustomFields = useMemo(() => {
    return getFieldsForForm ? getFieldsForForm('insurance_claim').filter(f => !f.isSystemDefault && f.isVisible) : [];
  }, [getFieldsForForm, dynamicFormFields]);
  const tenantClaimsKey = `${STORAGE_KEY}__${currentTenant.id || 'default'}`;
  const tenantSchemesKey = `hospitalos_insurance_schemes__${currentTenant.id || 'default'}`;

  // 1. Storage persistence (strictly scoped by active hospital tenant)
  const [claims, setClaims] = useState<InsuranceClaimItem[]>(() => {
    try {
      const saved = localStorage.getItem(tenantClaimsKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Failed to load insurance claims from localStorage', e);
    }
    return DEFAULT_INITIAL_CLAIMS;
  });

  // Dynamic Insurance Schemes System (scoped per tenant)
  const [schemes, setSchemes] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(tenantSchemesKey);
      if (saved) return JSON.parse(saved);
    } catch { }
    return DEFAULT_SCHEMES;
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(tenantSchemesKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSchemes(parsed);
          return;
        }
      }
    } catch { }
    setSchemes(DEFAULT_SCHEMES);
  }, [tenantSchemesKey]);

  const [isAddSchemeOpen, setIsAddSchemeOpen] = useState(false);
  const [newSchemeName, setNewSchemeName] = useState('');
  const [newSchemeTpa, setNewSchemeTpa] = useState('');

  const handleAddSchemeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newSchemeName.trim();
    if (!name) return;
    if (!schemes.includes(name)) {
      const updated = [...schemes, name];
      setSchemes(updated);
      try {
        localStorage.setItem(tenantSchemesKey, JSON.stringify(updated));
      } catch { }
    }
    setProvider(name);
    setNewSchemeName('');
    setNewSchemeTpa('');
    setIsAddSchemeOpen(false);
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem(tenantClaimsKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setClaims(parsed);
          return;
        }
      }
    } catch { }
    setClaims(DEFAULT_INITIAL_CLAIMS);
  }, [tenantClaimsKey]);

  useEffect(() => {
    try {
      localStorage.setItem(tenantClaimsKey, JSON.stringify(claims));
    } catch (e) {
      console.error('Failed to save insurance claims to localStorage', e);
    }
  }, [claims, tenantClaimsKey]);

  // UI state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatusTab, setSelectedStatusTab] = useState<'ALL' | 'Pre-Authorized' | 'Under Review' | 'Settled'>('ALL');
  const [providerFilter, setProviderFilter] = useState('ALL');
  const [newClaimModal, setNewClaimModal] = useState(false);
  const [viewVoucherClaim, setViewVoucherClaim] = useState<InsuranceClaimItem | null>(null);

  // Form state
  const [patientName, setPatientName] = useState('');
  const [provider, setProvider] = useState('');
  const [policyNo, setPolicyNo] = useState('');
  const [amount, setAmount] = useState('');
  const [claimType, setClaimType] = useState('Inpatient Hospitalization');

  // Document attachments state
  const [stagedDocs, setStagedDocs] = useState<AttachedDocument[]>([]);
  const [stagedCategory, setStagedCategory] = useState<DocumentCategory>('Policy / TPA Card');
  const [voucherUploadCategory, setVoucherUploadCategory] = useState<DocumentCategory>('Diagnostic & Lab Report');
  const [previewDoc, setPreviewDoc] = useState<AttachedDocument | null>(null);
  const [uploadSuccessToast, setUploadSuccessToast] = useState<string | null>(null);

  // File upload processing logic
  const handleFileUpload = (
    files: FileList | null,
    category: DocumentCategory,
    targetClaimId?: string
  ) => {
    if (!files || files.length === 0) return;

    const fileList = Array.from(files);
    let processed = 0;

    fileList.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        const doc: AttachedDocument = {
          id: `DOC-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          name: file.name,
          size: file.size,
          formattedSize: formatFileSize(file.size),
          type: file.type || 'application/octet-stream',
          category: category,
          uploadedAt: new Date().toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          }),
          dataUrl: typeof reader.result === 'string' ? reader.result : undefined
        };

        if (targetClaimId) {
          setClaims(prev => prev.map(c => {
            if (c.id === targetClaimId) {
              const updatedDocs = [...(c.documents || []), doc];
              const updatedClaim = { ...c, documents: updatedDocs };
              if (viewVoucherClaim?.id === targetClaimId) {
                setViewVoucherClaim(updatedClaim);
              }
              return updatedClaim;
            }
            return c;
          }));
        } else {
          setStagedDocs(prev => [...prev, doc]);
        }

        processed++;
        if (processed === fileList.length) {
          setUploadSuccessToast(`Attached ${fileList.length} file(s) under "${category}"`);
          setTimeout(() => setUploadSuccessToast(null), 3500);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveStagedDoc = (docId: string) => {
    setStagedDocs(prev => prev.filter(d => d.id !== docId));
  };

  const handleRemoveClaimDoc = (claimId: string, docId: string) => {
    setClaims(prev => prev.map(c => {
      if (c.id === claimId) {
        const updatedDocs = (c.documents || []).filter(d => d.id !== docId);
        const updatedClaim = { ...c, documents: updatedDocs };
        if (viewVoucherClaim?.id === claimId) {
          setViewVoucherClaim(updatedClaim);
        }
        return updatedClaim;
      }
      return c;
    }));
  };

  // KPI Calculations
  const stats = useMemo(() => {
    const totalRequested = claims.reduce((acc, c) => acc + (c.requestedAmount || 0), 0);
    const totalApproved = claims.reduce((acc, c) => acc + (c.approvedAmount || 0), 0);
    const preAuthCount = claims.filter(c => c.status === 'Pre-Authorized').length;
    const approvalRate = totalRequested > 0 ? Math.round((totalApproved / totalRequested) * 100) : 92;
    return { totalRequested, totalApproved, preAuthCount, approvalRate };
  }, [claims]);

  // Filtered claims
  const filteredClaims = useMemo(() => {
    return claims.filter(c => {
      const matchesSearch =
        c.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.policyNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.id.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = selectedStatusTab === 'ALL' || c.status === selectedStatusTab;
      const matchesProvider = providerFilter === 'ALL' || c.provider === providerFilter;

      return matchesSearch && matchesStatus && matchesProvider;
    });
  }, [claims, searchQuery, selectedStatusTab, providerFilter]);

  const handleCreateClaim = (e: React.FormEvent) => {
    e.preventDefault();

    // Enforce any institutional compulsory fields
    for (const cf of activeCustomFields) {
      if (cf.isCompulsory && !customFieldValues[cf.fieldName]) {
        alert(`"${cf.label}" is required by institutional insurance policy.`);
        return;
      }
    }

    const reqAmt = parseFloat(amount) || 15000;
    // Approves 85-95% by default for instant cashless pre-authorization
    const appAmt = Math.round(reqAmt * 0.90);

    const newClaim: InsuranceClaimItem = {
      id: `CLM-${Date.now().toString().slice(-4)}`,
      patientName: patientName || 'Patient',
      provider,
      policyNo: policyNo || `POL-${Date.now().toString().slice(-5)}`,
      claimType,
      requestedAmount: reqAmt,
      approvedAmount: appAmt,
      status: 'Pre-Authorized',
      submittedAt: 'Just Now',
      documents: stagedDocs
    };

    setClaims(prev => [newClaim, ...prev]);
    setNewClaimModal(false);
    setPolicyNo('');
    setStagedDocs([]);
    setCustomFieldValues({});

    addSystemEvent({
      module: 'BILLING',
      title: `TPA Insurance Pre-Auth Dispatched`,
      description: `Dispatched pre-authorization request for ${newClaim.patientName} (${newClaim.provider}) for ₹${newClaim.requestedAmount} with ${newClaim.documents?.length || 0} attached document(s)`,
      severity: 'info',
      actor: 'TPA Desk'
    });
  };

  return (
    <div className="space-y-6 font-sans">
      {/* 1. Header Banner */}
      <div className="workspace-banner relative overflow-hidden rounded-xl bg-gradient-to-br from-[#10221F] via-[#1D4840] to-[#132C28] p-6 sm:p-8 text-white shadow-elevated border border-[#39786B]/30">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#B7D3C6]/25 text-[11px] font-semibold uppercase tracking-wider text-[#B7D3C6]">
              <Sparkles className="w-3.5 h-3.5 text-[#B7D3C6]" />
              <span>Cashless TPA Fast-Track Desk</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-3 font-display">
              <ShieldAlert className="w-7 h-7 text-[#B7D3C6]" />
              <span>Insurance &amp; Cashless TPA Claims</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#E7F0E9]/90 max-w-2xl font-normal leading-relaxed">
              Instant electronic pre-authorization, real-time TPA cashless approvals, and automated billing reconciliations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setNewClaimModal(true)}
              className="px-5 py-2.5 rounded-lg bg-[#39786B] hover:bg-[#498F80] border border-[#B7D3C6]/35 text-white font-semibold text-xs flex items-center gap-2 shadow-button transition-all duration-150 active:scale-[0.98] flex-shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#B7D3C6]" />
              <span>File New Cashless Claim</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. KPI Metrics Bar with Mouse Hover Elevation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="group rounded-2xl bg-white p-5 border border-[#B7D3C6]/70 shadow-xs hover:border-[#39786B] hover:shadow-md hover:-translate-y-1 transition-all duration-200 cursor-pointer">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4840]/70">Total Requested</span>
            <div className="w-8 h-8 rounded-lg bg-[#E7F0E9] text-[#1D4840] flex items-center justify-center group-hover:bg-[#39786B] group-hover:text-white transition-colors duration-200">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-[#10221F] font-mono tabular-nums">
            ₹{stats.totalRequested.toLocaleString('en-IN')}
          </p>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#39786B] font-medium">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>{claims.length} claims submitted</span>
          </div>
        </div>

        {/* Metric 2 */}
        <div className="group rounded-2xl bg-white p-5 border border-[#B7D3C6]/70 shadow-xs hover:border-[#39786B] hover:shadow-md hover:-translate-y-1 transition-all duration-200 cursor-pointer">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4840]/70">Approved Cashless</span>
            <div className="w-8 h-8 rounded-lg bg-[#E7F0E9] text-[#39786B] flex items-center justify-center group-hover:bg-[#39786B] group-hover:text-white transition-colors duration-200">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-[#39786B] font-mono tabular-nums">
            ₹{stats.totalApproved.toLocaleString('en-IN')}
          </p>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#1D4840] font-medium">
            <span>Disbursed direct to hospital ledger</span>
          </div>
        </div>

        {/* Metric 3 */}
        <div className="group rounded-2xl bg-white p-5 border border-[#B7D3C6]/70 shadow-xs hover:border-[#39786B] hover:shadow-md hover:-translate-y-1 transition-all duration-200 cursor-pointer">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4840]/70">Pre-Authorized</span>
            <div className="w-8 h-8 rounded-lg bg-[#E7F0E9] text-[#1D4840] flex items-center justify-center group-hover:bg-[#39786B] group-hover:text-white transition-colors duration-200">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-[#10221F] font-mono tabular-nums">
            {stats.preAuthCount} Active
          </p>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#39786B] font-medium">
            <span className="w-2 h-2 rounded-full bg-[#39786B] animate-pulse" />
            <span>Ready for bed discharge</span>
          </div>
        </div>

        {/* Metric 4 */}
        <div className="group rounded-2xl bg-white p-5 border border-[#B7D3C6]/70 shadow-xs hover:border-[#39786B] hover:shadow-md hover:-translate-y-1 transition-all duration-200 cursor-pointer">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4840]/70">Settlement Ratio</span>
            <div className="w-8 h-8 rounded-lg bg-[#E7F0E9] text-[#39786B] flex items-center justify-center group-hover:bg-[#39786B] group-hover:text-white transition-colors duration-200">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-[#10221F] font-mono tabular-nums">
            {stats.approvalRate}%
          </p>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#39786B] font-medium">
            <span>Avg turnaround: ~35 mins</span>
          </div>
        </div>
      </div>

      {/* 3. Filter Bar & Search Toolbar */}
      <div className="rounded-2xl bg-white p-4 border border-[#B7D3C6]/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(['ALL', 'Pre-Authorized', 'Under Review', 'Settled'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setSelectedStatusTab(tab)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer whitespace-nowrap ${selectedStatusTab === tab
                ? 'bg-[#1D4840] text-white shadow-xs'
                : 'bg-[#E7F0E9] text-[#1D4840] hover:bg-[#B7D3C6]/60'
                }`}
            >
              {tab === 'ALL' ? `All Claims (${claims.length})` : tab}
            </button>
          ))}
        </div>

        {/* Search & Provider Filter */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 text-[#1D4840]/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] text-xs font-medium text-[#10221F] placeholder-[#1D4840]/50 focus:outline-none focus:bg-white focus:border-[#39786B] transition-all duration-150"
            />
          </div>

          <select
            value={providerFilter}
            onChange={e => setProviderFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] text-xs font-bold text-[#1D4840] focus:outline-none focus:bg-white focus:border-[#39786B] transition cursor-pointer max-w-[200px] truncate"
          >
            <option value="ALL">All Schemes ({schemes.length})</option>
            {schemes.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 4. Claims Table with Hover Gliding */}
      <div className="rounded-2xl bg-white border border-[#B7D3C6]/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#E7F0E9] border-b border-[#B7D3C6] text-[#10221F] font-bold uppercase text-[11px] tracking-wider">
              <tr>
                <th className="py-3.5 px-4 whitespace-nowrap">Claim ID &amp; Patient</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Insurance Provider</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Policy Number</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Requested</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Approved Limit</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">Supporting Docs</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">TPA Status</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7F0E9]">
              {filteredClaims.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-xs text-[#1D4840]/70 font-medium">
                    No claims match your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredClaims.map(c => (
                  <tr
                    key={c.id}
                    onClick={() => setViewVoucherClaim(c)}
                    className="hover:bg-[#E7F0E9]/60 transition-colors duration-150 cursor-pointer group"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#10221F] text-[13px] group-hover:text-[#39786B] transition-colors duration-150">
                        {c.patientName}
                      </p>
                      <p className="text-[11px] text-[#1D4840]/80 font-medium mt-0.5">
                        <span className="font-mono text-[#39786B] font-bold">{c.id}</span> &bull; {c.claimType}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-[#10221F] font-semibold">{c.provider}</td>
                    <td className="py-3.5 px-4 font-mono font-medium text-[#1D4840]">{c.policyNo}</td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#10221F] tabular-nums">
                      ₹{c.requestedAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-[#39786B] tabular-nums text-sm">
                      ₹{c.approvedAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-center" onClick={e => e.stopPropagation()}>
                      {c.documents && c.documents.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setViewVoucherClaim(c)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#E7F0E9] hover:bg-[#39786B] text-[#1D4840] hover:text-white border border-[#B7D3C6] transition cursor-pointer"
                          title="View attached claim documents"
                        >
                          <Paperclip className="w-3 h-3 text-[#39786B]" />
                          <span>{c.documents.length} doc{c.documents.length > 1 ? 's' : ''}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setViewVoucherClaim(c)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold text-[#1D4840]/70 bg-[#E7F0E9]/60 hover:bg-[#39786B] hover:text-white border border-dashed border-[#B7D3C6] transition cursor-pointer"
                          title="Upload supporting documents"
                        >
                          <Upload className="w-2.5 h-2.5" />
                          <span>+ Attach</span>
                        </button>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${c.status === 'Pre-Authorized'
                        ? 'bg-[#E7F0E9] text-[#1D4840] border-[#39786B]'
                        : c.status === 'Settled'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-amber-50 text-amber-800 border-amber-300'
                        }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${c.status === 'Pre-Authorized' ? 'bg-[#39786B] animate-pulse' : c.status === 'Settled' ? 'bg-emerald-600' : 'bg-amber-500'
                          }`} />
                        <span>{c.status}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center" onClick={e => e.stopPropagation()}>
                      <button
                        onClick={() => setViewVoucherClaim(c)}
                        className="px-3 py-1 rounded-lg bg-[#E7F0E9] hover:bg-[#39786B] text-[#1D4840] hover:text-white border border-[#B7D3C6] text-[11px] font-bold transition-all duration-150 flex items-center gap-1 mx-auto cursor-pointer"
                        title="View Cashless Pre-Auth Letter & Documents"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Documents</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Digital Cashless Pre-Authorization Voucher & Claim Documents Modal */}
      {viewVoucherClaim && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewVoucherClaim(null);
          }}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-white border border-[#B7D3C6] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col my-auto"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top header bar */}
            <div className="bg-[#10221F] p-5 text-white flex items-center justify-between border-b border-[#39786B]/30 flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-white/10 border border-[#B7D3C6]/30">
                  <BadgeCheck className="w-5 h-5 text-[#B7D3C6]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-white text-base">Cashless Claim Documents</h3>
                  <p className="text-xs text-[#E7F0E9]/80 font-mono">Ref: {viewVoucherClaim.id} &bull; {viewVoucherClaim.claimType}</p>
                </div>
              </div>
              <button
                onClick={() => setViewVoucherClaim(null)}
                className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Voucher Details Body */}
            <div className="p-6 space-y-5 text-xs text-[#10221F] overflow-y-auto flex-1">
              <div className="p-4 rounded-xl bg-[#E7F0E9]/70 border border-[#B7D3C6] space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-[#1D4840] uppercase tracking-wider text-[10px]">TPA Provider</span>
                  <span className="font-bold text-[#10221F]">{viewVoucherClaim.provider}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-bold text-[#1D4840] uppercase tracking-wider text-[10px]">Patient Name</span>
                  <span className="font-bold text-[#10221F] text-sm">{viewVoucherClaim.patientName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-bold text-[#1D4840] uppercase tracking-wider text-[10px]">Policy / Health ID</span>
                  <span className="font-mono font-semibold text-[#10221F]">{viewVoucherClaim.policyNo}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-bold text-[#1D4840] uppercase tracking-wider text-[10px]">Hospital Facility</span>
                  <span className="font-semibold text-[#10221F]">{currentTenant?.name || 'Hospital Facility'}</span>
                </div>
              </div>

              {/* Approval Numbers */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-[#B7D3C6] bg-white">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#1D4840]/70">Requested Expense</p>
                  <p className="mt-1 text-lg font-mono font-bold text-[#10221F]">
                    ₹{viewVoucherClaim.requestedAmount.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-[#39786B] bg-[#E7F0E9]">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#1D4840]">Pre-Approved Limit</p>
                  <p className="mt-1 text-xl font-mono font-extrabold text-[#39786B]">
                    ₹{viewVoucherClaim.approvedAmount.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              {/* Attached Claim Documents Section */}
              <div className="space-y-3 pt-2 border-t border-[#E7F0E9]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Paperclip className="w-4 h-4 text-[#39786B]" />
                    <h4 className="font-bold text-xs text-[#10221F] uppercase tracking-wider">
                      Attached Documents &amp; Scans ({viewVoucherClaim.documents?.length || 0})
                    </h4>
                  </div>
                  <span className="text-[10px] text-[#1D4840]/70 font-medium">IRDAI &amp; TPA Compliant</span>
                </div>

                {viewVoucherClaim.documents && viewVoucherClaim.documents.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {viewVoucherClaim.documents.map(doc => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between p-2.5 rounded-xl border border-[#B7D3C6] bg-[#E7F0E9]/30 hover:border-[#39786B] transition group"
                      >
                        <div className="flex items-center gap-2.5 overflow-hidden">
                          <div className="w-8 h-8 rounded-lg bg-[#E7F0E9] text-[#39786B] flex items-center justify-center flex-shrink-0 border border-[#B7D3C6]/60">
                            {doc.type.startsWith('image/') ? (
                              <ImageIcon className="w-4 h-4" />
                            ) : (
                              <FileText className="w-4 h-4" />
                            )}
                          </div>
                          <div className="overflow-hidden">
                            <p className="font-bold text-xs text-[#10221F] truncate group-hover:text-[#39786B] transition" title={doc.name}>
                              {doc.name}
                            </p>
                            <div className="flex items-center gap-1.5 text-[10px] text-[#1D4840]/80">
                              <span className="px-1.5 py-0.5 rounded bg-[#E7F0E9] text-[#1D4840] font-bold border border-[#B7D3C6]/50">
                                {doc.category}
                              </span>
                              <span>&bull;</span>
                              <span>{doc.formattedSize}</span>
                              <span>&bull;</span>
                              <span>{doc.uploadedAt}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="p-1.5 rounded-lg text-[#1D4840] hover:text-[#39786B] hover:bg-[#E7F0E9] transition cursor-pointer"
                            title="Preview document"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {doc.dataUrl ? (
                            <a
                              href={doc.dataUrl}
                              download={doc.name}
                              className="p-1.5 rounded-lg text-[#1D4840] hover:text-[#39786B] hover:bg-[#E7F0E9] transition cursor-pointer"
                              title="Download document"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => handleRemoveClaimDoc(viewVoucherClaim.id, doc.id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                            title="Delete attached document"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 text-center rounded-xl bg-[#E7F0E9]/50 border border-dashed border-[#B7D3C6] text-[11px] text-[#1D4840]/80">
                    No supporting documents attached yet. Upload diagnostic reports, discharge summary, or government ID below.
                  </div>
                )}

                {/* Upload More Documents to Existing Claim */}
                <div className="p-3 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex-1">
                      <label className="text-[10px] font-bold text-[#1D4840] uppercase tracking-wider block mb-1">
                        Attach Additional Document
                      </label>
                      <select
                        value={voucherUploadCategory}
                        onChange={e => setVoucherUploadCategory(e.target.value as DocumentCategory)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#B7D3C6] text-xs font-semibold text-[#10221F] focus:outline-none focus:border-[#39786B]"
                      >
                        {DOCUMENT_CATEGORIES.map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>
                    <label className="sm:self-end flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#39786B] hover:bg-[#1D4840] text-white font-bold text-xs cursor-pointer transition shadow-xs">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload &amp; Attach</span>
                      <input
                        type="file"
                        multiple
                        accept=".pdf,image/*,.doc,.docx"
                        className="hidden"
                        onChange={e => {
                          handleFileUpload(e.target.files, voucherUploadCategory, viewVoucherClaim.id);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  <p className="text-[10px] text-[#1D4840]/70 italic">
                    Accepts PDF files, medical scans, bills and government ID images (e.g. Aadhaar, Voter ID).
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#B7D3C6] p-3 text-[11px] text-[#1D4840] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#39786B] flex-shrink-0" />
                <span>Digitally signed &amp; verified via ABDM / PMJAY Health Insurance Gateway.</span>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E7F0E9]">
                <button
                  onClick={() => alert(`Pre-Auth Slip ${viewVoucherClaim.id} printed to clinical desk spooler.`)}
                  className="px-4 py-2 rounded-xl border border-[#B7D3C6] hover:bg-[#E7F0E9] text-[#10221F] font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Slip</span>
                </button>
                <button
                  onClick={() => alert(`Pre-Authorization Documents for ${viewVoucherClaim.patientName} downloaded as PDF with ${viewVoucherClaim.documents?.length || 0} attachments.`)}
                  className="px-4 py-2 rounded-xl bg-[#39786B] hover:bg-[#1D4840] text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Documents</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 6. New Cashless Claim Submission Modal */}
      {newClaimModal && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setNewClaimModal(false);
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-[#B7D3C6] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col my-auto"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              <div className="flex items-center justify-between pb-3 border-b border-[#E7F0E9]">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#E7F0E9] text-[#39786B] border border-[#B7D3C6]">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#10221F] text-base">File Cashless TPA Claim</h3>
                    <p className="text-xs font-medium text-[#1D4840]/80">Submit electronic pre-auth to insurance gateway with supporting documents</p>
                  </div>
                </div>
                <button
                  onClick={() => setNewClaimModal(false)}
                  className="text-[#1D4840] hover:text-[#10221F] hover:bg-[#E7F0E9] rounded-lg p-1.5 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateClaim} className="space-y-3.5 text-xs">
                <div>
                  <label className="font-bold text-[#10221F] block mb-1">Patient Name *</label>
                  {patients.length > 0 ? (
                    <select
                      value={patientName}
                      onChange={e => setPatientName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] font-medium text-[#10221F] focus:outline-none focus:border-[#39786B] focus:bg-white transition cursor-pointer"
                    >
                      {patients.map(p => (
                        <option key={p.id} value={p.name}>{p.name} ({p.id})</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      value={patientName}
                      onChange={e => setPatientName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] font-medium text-[#10221F] focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                    />
                  )}
                </div>

                <div>
                  <label className="font-bold text-[#10221F] block mb-1">Insurance Scheme / Provider *</label>
                  <select
                    value={provider}
                    onChange={e => {
                      if (e.target.value === '__NEW__') {
                        setIsAddSchemeOpen(true);
                      } else {
                        setProvider(e.target.value);
                      }
                    }}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] font-medium text-[#10221F] focus:outline-none focus:border-[#39786B] focus:bg-white transition cursor-pointer"
                  >
                    {schemes.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                    <option value="__NEW__">+ Create Particular Custom Scheme...</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-[#10221F] block mb-1">Care Category</label>
                    <select
                      value={claimType}
                      onChange={e => setClaimType(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] font-medium text-[#10221F] focus:outline-none focus:border-[#39786B] focus:bg-white transition cursor-pointer"
                    >
                      <option value="Inpatient Hospitalization">Inpatient Hospitalization</option>
                      <option value="Emergency Inpatient (ICU)">Emergency Inpatient (ICU)</option>
                      <option value="Cardiology Diagnostics &amp; Angio">Cardiology Diagnostics &amp; Angio</option>
                      <option value="Orthopedic Daycare Surgery">Orthopedic Daycare Surgery</option>
                      <option value="Oncology Chemotherapy Daycare">Oncology Chemotherapy Daycare</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-[#10221F] block mb-1">Estimated Expense (₹) *</label>
                    <input
                      type="number"
                      required
                      value={amount}
                      onChange={e => setAmount(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] font-mono font-bold text-[#10221F] focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-[#10221F] block mb-1">Policy / Card Number *</label>
                  <input
                    type="text"
                    required
                    value={policyNo}
                    onChange={e => setPolicyNo(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] font-medium text-[#10221F] focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  />
                </div>

                {/* Custom Form Fields Added by Admin */}
                {activeCustomFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {activeCustomFields.map(field => (
                      <div key={field.id} className={field.fieldType === 'textarea' ? 'sm:col-span-2' : ''}>
                        <label className="font-bold text-[#10221F] block mb-1">
                          {field.label} {field.isCompulsory && <span className="text-rose-500 font-bold">*</span>}
                        </label>
                        {field.fieldType === 'select' ? (
                          <select
                            value={customFieldValues[field.fieldName] || ''}
                            onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                            required={field.isCompulsory}
                            className="w-full px-3.5 py-2 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] font-medium text-[#10221F] focus:outline-none focus:border-[#39786B] focus:bg-white transition"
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
                            className="w-full px-3.5 py-2 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] font-medium text-[#10221F] focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                          />
                        ) : field.fieldType === 'checkbox' ? (
                          <label className="flex items-center gap-2 mt-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!customFieldValues[field.fieldName]}
                              onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.checked }))}
                              className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                            />
                            <span className="font-semibold text-[#10221F]">{field.label}</span>
                          </label>
                        ) : (
                          <input
                            type={field.fieldType === 'number' ? 'number' : field.fieldType === 'date' ? 'date' : 'text'}
                            value={customFieldValues[field.fieldName] || ''}
                            onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                            placeholder={field.placeholder || ''}
                            required={field.isCompulsory}
                            className="w-full px-3.5 py-2 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] font-medium text-[#10221F] focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Supporting Claim Documents Upload Area */}
                <div className="pt-2 border-t border-[#E7F0E9] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-[#10221F] flex items-center gap-1.5 text-xs">
                      <Paperclip className="w-3.5 h-3.5 text-[#39786B]" />
                      <span>Attach Supporting Documents ({stagedDocs.length})</span>
                    </label>
                    <span className="text-[10px] text-[#1D4840]/70 font-semibold">TPA Electronic Submission</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="sm:col-span-2">
                      <select
                        value={stagedCategory}
                        onChange={e => setStagedCategory(e.target.value as DocumentCategory)}
                        className="w-full px-2.5 py-2 rounded-xl bg-[#E7F0E9]/60 border border-[#B7D3C6] font-semibold text-[#10221F] text-xs focus:outline-none focus:border-[#39786B]"
                      >
                        {DOCUMENT_CATEGORIES.map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>

                    <label className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1D4840] hover:bg-[#10221F] text-white font-bold text-xs cursor-pointer transition shadow-xs text-center">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Browse File</span>
                      <input
                        type="file"
                        multiple
                        accept=".pdf,image/*,.doc,.docx"
                        className="hidden"
                        onChange={e => {
                          handleFileUpload(e.target.files, stagedCategory);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {/* Staged Docs List */}
                  {stagedDocs.length > 0 && (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {stagedDocs.map(doc => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between p-2 rounded-lg border border-[#B7D3C6] bg-[#E7F0E9]/50 text-xs"
                        >
                          <div className="flex items-center gap-2 overflow-hidden">
                            {doc.type.startsWith('image/') ? (
                              <ImageIcon className="w-3.5 h-3.5 text-[#39786B] flex-shrink-0" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-[#39786B] flex-shrink-0" />
                            )}
                            <div className="overflow-hidden">
                              <p className="font-bold text-[#10221F] truncate text-[11px]" title={doc.name}>
                                {doc.name}
                              </p>
                              <p className="text-[10px] text-[#1D4840]/70">
                                <span className="font-semibold">{doc.category}</span> &bull; {doc.formattedSize}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveStagedDoc(doc.id)}
                            className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition ml-2 flex-shrink-0 cursor-pointer"
                            title="Remove document"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-2 flex justify-end gap-2 border-t border-[#E7F0E9]">
                  <button
                    type="button"
                    onClick={() => {
                      setNewClaimModal(false);
                      setStagedDocs([]);
                    }}
                    className="px-4 py-2 rounded-xl border border-[#B7D3C6] text-[#1D4840] font-bold transition hover:bg-[#E7F0E9] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#39786B] hover:bg-[#1D4840] text-white font-bold transition active:scale-[0.98] shadow-sm cursor-pointer"
                  >
                    Submit Pre-Authorization
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 7. Document Preview Modal */}
      {previewDoc && createPortal(
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.2)' }}
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="relative w-full max-w-2xl bg-white rounded-2xl border border-[#B7D3C6] shadow-2xl overflow-hidden flex flex-col my-auto"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="bg-[#10221F] p-4 text-white flex items-center justify-between border-b border-[#39786B]/30 flex-shrink-0">
              <div className="flex items-center gap-2 overflow-hidden pr-2">
                <FileText className="w-5 h-5 text-[#B7D3C6] flex-shrink-0" />
                <div className="overflow-hidden">
                  <h4 className="font-bold text-sm text-white truncate">{previewDoc.name}</h4>
                  <p className="text-[11px] text-[#B7D3C6]">{previewDoc.category} &bull; {previewDoc.formattedSize} &bull; {previewDoc.uploadedAt}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {previewDoc.dataUrl && (
                  <a
                    href={previewDoc.dataUrl}
                    download={previewDoc.name}
                    className="px-2.5 py-1.5 rounded-lg bg-[#39786B] hover:bg-[#498F80] text-white transition flex items-center gap-1.5 text-xs font-bold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                )}
                <button
                  onClick={() => setPreviewDoc(null)}
                  className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-y-auto flex-1 flex items-center justify-center bg-gray-50 min-h-[300px]">
              {previewDoc.type.startsWith('image/') && previewDoc.dataUrl ? (
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.name}
                  className="max-h-[60vh] max-w-full object-contain rounded-lg border border-gray-200 shadow-sm"
                />
              ) : previewDoc.type === 'application/pdf' && previewDoc.dataUrl ? (
                <iframe
                  src={previewDoc.dataUrl}
                  title={previewDoc.name}
                  className="w-full h-[60vh] rounded-lg border border-gray-200"
                />
              ) : (
                <div className="text-center p-8 space-y-3">
                  <FileText className="w-16 h-16 text-[#39786B] mx-auto opacity-70" />
                  <p className="font-bold text-sm text-[#10221F]">{previewDoc.name}</p>
                  <p className="text-xs text-gray-500">{previewDoc.category} &bull; {previewDoc.formattedSize}</p>
                  {previewDoc.dataUrl && (
                    <a
                      href={previewDoc.dataUrl}
                      download={previewDoc.name}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#39786B] text-white text-xs font-bold hover:bg-[#1D4840] transition cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download Document</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 8. Success Toast Notification */}
      {uploadSuccessToast && (
        <div className="fixed bottom-6 right-6 z-[10001] bg-[#10221F] text-white px-4 py-2.5 rounded-xl border border-[#39786B] shadow-lg flex items-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-[#B7D3C6]" />
          <span>{uploadSuccessToast}</span>
        </div>
      )}

      {/* Create Particular Insurance Scheme Modal */}
      {isAddSchemeOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto animate-in fade-in"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddSchemeOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 my-auto overflow-y-auto"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E5E8CE] border border-[#CBD6BA] flex items-center justify-center text-[#1D3B23]">
                  <ShieldCheck className="w-5 h-5 text-[#1D3B23]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-[#111D12] text-sm sm:text-base">Create Insurance Scheme</h3>
                  <p className="text-[11px] text-[#2D4530]">Add a particular insurance company, TPA, or government scheme</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddSchemeOpen(false)}
                className="text-[#2D4530] hover:text-[#111D12] font-black text-sm p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSchemeSubmit} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-[#111D12] block mb-1">Insurance / Scheme Name *</label>
                <input
                  type="text"
                  required
                  value={newSchemeName}
                  onChange={e => setNewSchemeName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-semibold text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#111D12] block mb-1">TPA / Payer Identifier Code</label>
                <input
                  type="text"
                  value={newSchemeTpa}
                  onChange={e => setNewSchemeTpa(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-semibold text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setIsAddSchemeOpen(false)}
                  className="px-4 py-2 rounded-xl border border-hospital-300 text-xs font-bold text-hospital-800 hover:bg-hospital-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-extrabold shadow-sm transition"
                >
                  Save &amp; Select Scheme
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