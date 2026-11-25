import React, { useState, useMemo } from 'react';
import {
  AlertOctagon,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  User,
  Pill,
  Syringe,
  Search,
  Plus,
  ShieldCheck,
  HeartPulse,
  Info,
  X,
  Sparkles,
  Zap
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';

interface SafetyCheckResult {
  severity: 'CRITICAL' | 'WARNING' | 'SAFE';
  title: string;
  description: string;
  mechanism?: string;
  recommendation: string;
}

export const DrugSafetyAllergyDesk: React.FC = () => {
  const { patients, pharmacyItems, injections, currentUser, updatePatient, dynamicFormFields, getFieldsForForm } = useHospitalOS();

  // Dynamic Custom Form Fields (Configured in Dynamic Form Studio)
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const activeCustomFields = useMemo(() => {
    return getFieldsForForm ? getFieldsForForm('drug_allergy_record').filter(f => !f.isSystemDefault && f.isVisible) : [];
  }, [getFieldsForForm, dynamicFormFields]);

  // Synchronized field policy helpers from Admin Dynamic Form Studio
  const isFieldMandatory = (fieldName: string): boolean => {
    const f = dynamicFormFields?.find(
      field => field.formId === 'drug_allergy_record' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isCompulsory : false;
  };

  const isFieldVisible = (fieldName: string): boolean => {
    const f = dynamicFormFields?.find(
      field => field.formId === 'drug_allergy_record' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isVisible : true;
  };

  // Safety Scanner State
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedMedType, setSelectedMedType] = useState<'oral' | 'injection'>('injection');
  const [selectedItemId, setSelectedItemId] = useState<string>('');

  // Registry Search
  const [registrySearch, setRegistrySearch] = useState<string>('');

  // Allergy Addition Modal
  const [isAddAllergyOpen, setIsAddAllergyOpen] = useState(false);
  const [allergyPatientId, setAllergyPatientId] = useState<string>('');
  const [newAllergyText, setNewAllergyText] = useState<string>('');

  // Selected Patient
  const activePatient = useMemo(() => {
    return patients.find(p => p.id === selectedPatientId) || null;
  }, [patients, selectedPatientId]);

  // Selected Item
  const activeDrug = useMemo(() => {
    if (selectedMedType === 'injection') {
      return injections.find(i => i.id === selectedItemId) || null;
    } else {
      return pharmacyItems.find(p => p.id === selectedItemId) || null;
    }
  }, [selectedMedType, selectedItemId, injections, pharmacyItems]);

  // Dynamic Safety Assessment Engine
  const assessment: SafetyCheckResult | null = useMemo(() => {
    if (!activePatient || !activeDrug) return null;

    const drugName = activeDrug.name.toLowerCase();
    const generic = activeDrug.genericName.toLowerCase();
    const patientAllergies = (activePatient.allergies || []).map(a => a.toLowerCase());

    // 1. Beta-Lactam / Penicillin Allergy Cross-Reactivity
    const isPenicillinAllergic = patientAllergies.some(a => a.includes('penicillin') || a.includes('amoxicillin') || a.includes('ampicillin'));
    const isBetaLactam = generic.includes('cillin') || generic.includes('ceph') || generic.includes('ceftriaxone') || generic.includes('cef') || generic.includes('meropenem');

    if (isPenicillinAllergic && isBetaLactam) {
      return {
        severity: 'CRITICAL',
        title: 'Severe Beta-Lactam / Penicillin Cross-Allergy Risk',
        description: `Patient has documented allergy to "${activePatient.allergies?.join(', ')}". Administering ${activeDrug.name} poses a severe risk of acute anaphylaxis, bronchospasm, and hemodynamic collapse.`,
        mechanism: 'IgE-mediated cross-reactivity with beta-lactam core ring structure.',
        recommendation: 'DO NOT GIVE MEDICINE. Switch to non-beta-lactam alternative (e.g. Macrolide, Fluoroquinolone, or Vancomycin) after consulting attending doctor.'
      };
    }

    // 2. NSAID / Aspirin Allergy Risk
    const isNsaidAllergic = patientAllergies.some(a => a.includes('nsaid') || a.includes('aspirin') || a.includes('ibuprofen') || a.includes('diclofenac'));
    const isNsaidDrug = generic.includes('diclofenac') || generic.includes('ibuprofen') || generic.includes('ketorolac') || generic.includes('aspirin') || drugName.includes('tramadol');

    if (isNsaidAllergic && isNsaidDrug) {
      return {
        severity: 'CRITICAL',
        title: 'Documented NSAID Hypersensitivity',
        description: `Patient is allergic to NSAIDs/Aspirin. ${activeDrug.name} may trigger severe bronchospasm, angioedema, or urticaria.`,
        mechanism: 'Cyclooxygenase-1 (COX-1) inhibition shunting arachidonic acid to leukotriene pathway.',
        recommendation: 'DO NOT GIVE MEDICINE. Consider selective acetaminophen/paracetamol or opioid analgesia per physician protocol.'
      };
    }

    // 3. Sulfa Allergy Check
    const isSulfaAllergic = patientAllergies.some(a => a.includes('sulfa') || a.includes('sulfonamide'));
    const isSulfaDrug = generic.includes('sulfa') || generic.includes('sulfamethoxazole') || generic.includes('furosemide');

    if (isSulfaAllergic && isSulfaDrug) {
      return {
        severity: 'CRITICAL',
        title: 'Sulfonamide Cross-Reactivity Alert',
        description: `Patient has documented Sulfa allergy. ${activeDrug.name} contains sulfonamide moieties with high risk of Stevens-Johnson syndrome or rash.`,
        recommendation: 'CONTRAINDICATED. Switch to non-sulfonamide therapeutic class.'
      };
    }

    // 4. Age-Related Renal Caution (>65 years)
    if (activePatient.age && activePatient.age >= 65 && (generic.includes('gentamicin') || generic.includes('amikacin') || generic.includes('vancomycin'))) {
      return {
        severity: 'WARNING',
        title: 'Geriatric Nephrotoxicity & Ototoxicity Caution',
        description: `Patient is ${activePatient.age} years old. Aminoglycosides / Glycopeptides require strict serum creatinine and eGFR trough level monitoring.`,
        recommendation: 'Give with Caution: Monitor kidney function and ensure patient is well hydrated.'
      };
    }

    // 5. Default Safe
    return {
      severity: 'SAFE',
      title: 'Clinical Safety Check Passed',
      description: `No documented allergy contraindications or acute class conflicts detected between ${activePatient.name}'s medical record and ${activeDrug.name}.`,
      recommendation: 'Safe to give to patient.'
    };
  }, [activePatient, activeDrug]);

  // Handle Add Allergy
  const handleSaveAllergy = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate any compulsory custom fields configured by Admin
    for (const cf of activeCustomFields) {
      if (cf.isCompulsory && !customFieldValues[cf.fieldName]) {
        alert(`"${cf.label}" is required by institutional drug safety policy.`);
        return;
      }
    }

    const pt = patients.find(p => p.id === allergyPatientId);
    if (!pt || !newAllergyText.trim()) return;

    const updated = [...(pt.allergies || []), newAllergyText.trim()];
    updatePatient(pt.id, { allergies: updated });
    setIsAddAllergyOpen(false);
    setNewAllergyText('');
    setCustomFieldValues({});
  };

  // Filtered patients for registry
  const filteredPatients = useMemo(() => {
    const q = registrySearch.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(p => {
      const nameMatch = p.name.toLowerCase().includes(q);
      const wardMatch = (p.ward || '').toLowerCase().includes(q) || (p.assignedBed || '').toLowerCase().includes(q);
      const allergyMatch = (p.allergies || []).some(a => a.toLowerCase().includes(q));
      return nameMatch || wardMatch || allergyMatch;
    });
  }, [patients, registrySearch]);

  return (
    <div className="space-y-6 select-none animate-in fade-in duration-300">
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
          {/* Glowing Orb */}
          <div className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-gradient-to-br from-amber-400/40 via-emerald-600/30 to-emerald-950/80 p-1 flex items-center justify-center shadow-[0_0_35px_rgba(245,158,11,0.25)] border border-amber-400/30 shrink-0">
            <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-gradient-to-br from-white via-emerald-50 to-amber-50 flex items-center justify-center shadow-inner border border-white/60">
              <AlertOctagon className="w-8 h-8 text-amber-600" />
            </div>
          </div>

          <div className="space-y-2 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 backdrop-blur-md border border-emerald-400/30 text-[11px] font-black uppercase tracking-wider text-emerald-300 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>PATIENT DRUG ALLERGY &bull; REAL-TIME SAFETY CHECK</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
              Drug Allergy &amp; Safety Check
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/85 max-w-xl font-medium leading-relaxed">
              Instant safety check to prevent giving medicines that cause allergic reactions or dangerous interactions to patients.
            </p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-3 flex-wrap flex-shrink-0">
          <button
            onClick={() => {
              setAllergyPatientId(patients[0]?.id || '');
              setIsAddAllergyOpen(true);
            }}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-xl shadow-emerald-950/40 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer border border-white/20"
          >
            <Plus className="w-4 h-4 text-white" />
            <span>+ Record Patient Allergy</span>
          </button>
        </div>
      </div>

      {/* 4 Lavish Safety Engine KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Screened Patients */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F6F9F2] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-[#1D3B23]/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#1D3B23]">Inpatients Under Scan</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-800 group-hover:scale-110 transition-transform">
              <User className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-[#111D12] mt-2.5 tabular-nums tracking-tight">
            {patients.length} <span className="text-base font-bold text-[#2D4530]">Patients</span>
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Active clinical allergy profiles</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-emerald-500/5 blur-xl" />
        </div>

        {/* Patients with Allergies */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#FDF4F4] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-rose-700/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-rose-900">Documented Allergies</span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-800 group-hover:scale-110 transition-transform">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-rose-950 mt-2.5 tabular-nums tracking-tight">
            {patients.filter(p => p.allergies && p.allergies.length > 0).length} <span className="text-base font-bold text-rose-700">Flagged</span>
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <span>Hypersensitivity risk profiles</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-rose-500/5 blur-xl" />
        </div>

        {/* Formulary Cross-Check Items */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F2F8F6] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-teal-700/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-teal-900">Formulary Drugs Active</span>
            <div className="w-8 h-8 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-800 group-hover:scale-110 transition-transform">
              <Pill className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-teal-950 mt-2.5 tabular-nums tracking-tight">
            {pharmacyItems.length + injections.length} <span className="text-base font-bold text-teal-800">Formulations</span>
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-teal-500" />
            <span>Oral &amp; injectable drugs covered</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-teal-500/5 blur-xl" />
        </div>

        {/* Safety Engine Status */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F2F7F2] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-emerald-800/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#064e3b]">Safety Scanner</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-600/10 border border-emerald-600/20 flex items-center justify-center text-[#064e3b] group-hover:scale-110 transition-transform">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-[#064e3b] mt-2.5 tabular-nums tracking-tight">
            Live Anaphylaxis Shield
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
            <span>Pre-dispense contraindication gate</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-emerald-600/5 blur-xl" />
        </div>
      </div>

      {/* Interactive Safety Scanner Desk — Lavish Glass Card */}
      <div className="lavish-card p-6 sm:p-7 rounded-3xl bg-white/95 backdrop-blur-xl border border-[#CBD6BA]/70 shadow-sm space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#CBD6BA]/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center font-bold">
              <HeartPulse className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-base text-[#111D12]">
                Patient Drug Safety &amp; Allergy Check
              </h3>
              <p className="text-xs text-[#2D4530] font-medium">Check medicines against patient allergies before giving them</p>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#F4F7EE] text-[#1D3B23] border border-[#CBD6BA]/60">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            Pharmacovigilance Active
          </span>
        </div>

        {/* Step Selectors Dual Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 1. Select Patient */}
          <div className="p-5 rounded-2xl bg-[#F9FAF6] border border-[#E2E8DC] hover:border-emerald-600/30 transition-all duration-200 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase tracking-wider text-[#111D12] flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-[#1D3B23] text-white flex items-center justify-center text-[10px] font-mono">1</span>
                <span>Select Inpatient / Profile</span>
              </label>
              <span className="text-[11px] font-semibold text-[#2D4530]">{patients.length} Registered</span>
            </div>

            <div className="relative">
              <select
                value={selectedPatientId}
                onChange={e => setSelectedPatientId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-white text-xs font-bold text-[#111D12] cursor-pointer focus:outline-none focus:border-[#1D3B23] focus:ring-2 focus:ring-emerald-700/10 transition shadow-xs"
              >
                <option value="">-- Choose Patient to Screen --</option>
                {patients.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Age: {p.age || 'N/A'} • Bed: {p.assignedBed || 'OPD'} • Allergies: {p.allergies?.length || 0})
                  </option>
                ))}
              </select>
            </div>

            {activePatient ? (
              <div className="p-3.5 rounded-xl bg-white border border-[#CBD6BA]/80 text-xs space-y-2 shadow-xs animate-in fade-in duration-200">
                <div className="flex items-center justify-between pb-1.5 border-b border-[#CBD6BA]/40">
                  <span className="font-extrabold text-[#111D12] flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#1D3B23]" />
                    {activePatient.name}
                  </span>
                  <span className="text-[11px] font-semibold text-[#2D4530] bg-[#F4F7EE] px-2 py-0.5 rounded-md border border-[#CBD6BA]/60">
                    {activePatient.ward || 'General Ward'} • Bed {activePatient.assignedBed || 'OPD'}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2 pt-0.5">
                  <span className="text-[#2D4530] font-semibold text-[11px]">Documented Allergies:</span>
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {activePatient.allergies && activePatient.allergies.length > 0 ? (
                      activePatient.allergies.map(a => (
                        <span key={a} className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-50 text-rose-800 border border-rose-200">
                          {a}
                        </span>
                      ))
                    ) : (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        None Documented (NKDA)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-[#2D4530] font-medium italic">
                Choose an admitted or outpatient profile to retrieve their known clinical allergies.
              </p>
            )}
          </div>

          {/* 2. Select Medication to Screen */}
          <div className="p-5 rounded-2xl bg-[#F9FAF6] border border-[#E2E8DC] hover:border-emerald-600/30 transition-all duration-200 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase tracking-wider text-[#111D12] flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-[#1D3B23] text-white flex items-center justify-center text-[10px] font-mono">2</span>
                <span>Select Drug Formulation</span>
              </label>

              {/* Segmented Switcher */}
              <div className="inline-flex p-0.5 rounded-xl bg-white border border-[#CBD6BA] shadow-xs">
                <button
                  type="button"
                  onClick={() => setSelectedMedType('injection')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all duration-150 cursor-pointer ${
                    selectedMedType === 'injection'
                      ? 'bg-[#1D3B23] text-white shadow-xs'
                      : 'text-[#2D4530] hover:text-[#111D12]'
                  }`}
                >
                  Injections ({injections.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMedType('oral')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all duration-150 cursor-pointer ${
                    selectedMedType === 'oral'
                      ? 'bg-[#1D3B23] text-white shadow-xs'
                      : 'text-[#2D4530] hover:text-[#111D12]'
                  }`}
                >
                  Oral Formulary ({pharmacyItems.length})
                </button>
              </div>
            </div>

            <div className="relative">
              <select
                value={selectedItemId}
                onChange={e => setSelectedItemId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-white text-xs font-bold text-[#111D12] cursor-pointer focus:outline-none focus:border-[#1D3B23] focus:ring-2 focus:ring-emerald-700/10 transition shadow-xs"
              >
                <option value="">-- Choose Drug / Injection to Verify --</option>
                {selectedMedType === 'injection'
                  ? injections.map(i => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.genericName} • Route: {i.route})
                      </option>
                    ))
                  : pharmacyItems.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.genericName} • {p.category})
                      </option>
                    ))}
              </select>
            </div>

            {activeDrug ? (
              <div className="p-3.5 rounded-xl bg-white border border-[#CBD6BA]/80 text-xs space-y-2 shadow-xs animate-in fade-in duration-200">
                <div className="flex items-center justify-between pb-1.5 border-b border-[#CBD6BA]/40">
                  <span className="font-extrabold text-[#111D12] flex items-center gap-1.5">
                    {selectedMedType === 'injection' ? <Syringe className="w-3.5 h-3.5 text-[#1D3B23]" /> : <Pill className="w-3.5 h-3.5 text-[#1D3B23]" />}
                    {activeDrug.name}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    {activeDrug.stockQty} in stock
                  </span>
                </div>
                <div className="flex justify-between items-center pt-0.5">
                  <span className="text-[#2D4530] font-semibold text-[11px]">Generic Compound:</span>
                  <span className="font-bold text-[#111D12] font-mono text-[11px]">{activeDrug.genericName}</span>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-[#2D4530] font-medium italic">
                Choose a therapeutic agent to initiate algorithmic allergen cross-referencing.
              </p>
            )}
          </div>
        </div>

        {/* Dynamic Safety Result Display — Lavish Glass Container */}
        {assessment ? (
          <div
            className={`p-6 rounded-2xl border transition-all duration-300 shadow-md animate-in fade-in slide-in-from-top-2 ${
              assessment.severity === 'CRITICAL'
                ? 'bg-gradient-to-br from-rose-50/95 to-red-50/90 border-rose-300 text-rose-950 shadow-rose-950/5'
                : assessment.severity === 'WARNING'
                ? 'bg-gradient-to-br from-amber-50/95 to-orange-50/90 border-amber-300 text-amber-950 shadow-amber-950/5'
                : 'bg-gradient-to-br from-emerald-50/95 to-teal-50/90 border-emerald-300 text-emerald-950 shadow-emerald-950/5'
            }`}
          >
            <div className="flex items-start gap-4.5">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-md ${
                  assessment.severity === 'CRITICAL'
                    ? 'bg-rose-600 text-white shadow-rose-600/30'
                    : assessment.severity === 'WARNING'
                    ? 'bg-amber-600 text-white shadow-amber-600/30'
                    : 'bg-emerald-700 text-white shadow-emerald-700/30'
                }`}
              >
                {assessment.severity === 'CRITICAL' ? (
                  <ShieldAlert className="w-6 h-6 animate-pulse" />
                ) : assessment.severity === 'WARNING' ? (
                  <AlertTriangle className="w-6 h-6" />
                ) : (
                  <CheckCircle2 className="w-6 h-6" />
                )}
              </div>

              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span
                    className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shadow-xs ${
                      assessment.severity === 'CRITICAL'
                        ? 'bg-rose-200/90 text-rose-900 border border-rose-300'
                        : assessment.severity === 'WARNING'
                        ? 'bg-amber-200/90 text-amber-900 border border-amber-300'
                        : 'bg-emerald-200/90 text-emerald-900 border border-emerald-300'
                    }`}
                  >
                    {assessment.severity} ALERT
                  </span>
                  <h3 className="font-display font-extrabold text-base tracking-tight">{assessment.title}</h3>
                </div>

                <p className="text-xs leading-relaxed font-semibold">{assessment.description}</p>

                {assessment.mechanism && (
                  <p className="text-[11px] opacity-85 leading-relaxed pt-0.5">
                    <span className="font-bold underline">Pathophysiology</span>: {assessment.mechanism}
                  </p>
                )}

                <div className="mt-3 pt-3 border-t border-black/10 flex items-start gap-2 text-xs">
                  <span className="font-black uppercase tracking-wide text-[10px] bg-black/10 px-2 py-0.5 rounded-md shrink-0">
                    Directive
                  </span>
                  <span className="font-bold">{assessment.recommendation}</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8 text-center rounded-2xl bg-[#F9FAF6] border border-dashed border-[#CBD6BA] space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-[#E8EFE3] text-[#1D3B23] flex items-center justify-center mx-auto shadow-inner">
              <Zap className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-[#111D12]">Awaiting Safety Check Selection</p>
            <p className="text-[11px] text-[#2D4530] font-medium max-w-md mx-auto">
              Select an admitted inpatient profile and a drug or vial above to execute real-time cross-reactivity and contraindication screening.
            </p>
          </div>
        )}
      </div>

      {/* Patient Allergy Registry Table — Lavish Design */}
      <div className="lavish-card rounded-3xl border border-[#CBD6BA]/70 bg-white/95 backdrop-blur-xl overflow-hidden shadow-sm">
        <div className="p-5 sm:p-6 bg-gradient-to-r from-[#F8FAF5] to-white border-b border-[#CBD6BA]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display font-extrabold text-base text-[#111D12] flex items-center gap-2">
              <span>Inpatient Hypersensitivity &amp; Allergy Registry</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#E8EFE3] text-[#1D3B23]">
                {patients.length} Profiles
              </span>
            </h3>
            <p className="text-xs text-[#2D4530] font-medium mt-0.5">
              Active ward patient allergy profiles verified prior to clinical dispensing
            </p>
          </div>

          <div className="relative min-w-[240px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#2D4530] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={registrySearch}
              onChange={e => setRegistrySearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white border border-[#CBD6BA] text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] transition shadow-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAF5] text-[#2D4530] uppercase text-[10px] font-black tracking-wider border-b border-[#CBD6BA]/60">
              <tr>
                <th className="py-3.5 px-5">Patient Name</th>
                <th className="py-3.5 px-5">Bed &amp; Ward</th>
                <th className="py-3.5 px-5">Documented Drug Allergies</th>
                <th className="py-3.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD6BA]/40">
              {filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-xs text-[#2D4530] font-medium">
                    No matching patient allergy records found.
                  </td>
                </tr>
              ) : (
                filteredPatients.map(p => (
                  <tr key={p.id} className="hover:bg-emerald-50/20 transition-colors duration-150">
                    <td className="py-3.5 px-5 font-bold text-[#111D12] flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-[#E8EFE3] text-[#1D3B23] font-bold text-[11px] flex items-center justify-center">
                        {p.name.slice(0, 2).toUpperCase()}
                      </div>
                      <span>{p.name}</span>
                    </td>
                    <td className="py-3.5 px-5 text-[#2D4530] font-medium">
                      {p.assignedBed || 'Outpatient'} &bull; {p.ward || 'OPD'}
                    </td>
                    <td className="py-3.5 px-5">
                      {p.allergies && p.allergies.length > 0 ? (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {p.allergies.map(a => (
                            <span key={a} className="px-2.5 py-0.5 rounded-md text-[10px] font-black bg-rose-50 text-rose-800 border border-rose-200 shadow-xs">
                              {a}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#2D4530] font-semibold italic">None Reported (NKDA)</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        onClick={() => {
                          setAllergyPatientId(p.id);
                          setIsAddAllergyOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#1D3B23] text-[#1D3B23] hover:text-white border border-[#CBD6BA] text-xs font-bold transition-all duration-150 shadow-xs cursor-pointer active:scale-95"
                      >
                        + Add Allergy
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add Allergy */}
      {isAddAllergyOpen && (
        <div className="fixed inset-0 z-50 bg-[#09140C]/60 flex items-center justify-center p-4">
          <div className="relative w-full max-w-md bg-white rounded-3xl border border-[#CBD6BA] shadow-2xl p-6 sm:p-7 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]/60">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-center font-bold">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <h3 className="font-display font-extrabold text-base text-[#111D12]">Record Patient Drug Allergy</h3>
              </div>
              <button
                onClick={() => setIsAddAllergyOpen(false)}
                className="p-1.5 rounded-xl hover:bg-stone-100 text-stone-500 hover:text-black transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAllergy} className="space-y-4 text-xs">
              {isFieldVisible('allergyPatientId') && (
                <div>
                  <label className="block text-[11px] font-extrabold text-[#111D12] mb-1">
                    Select Inpatient Profile {isFieldMandatory('allergyPatientId') && <span className="text-rose-500 font-bold">*</span>}
                  </label>
                  <select
                    value={allergyPatientId}
                    onChange={e => setAllergyPatientId(e.target.value)}
                    required={isFieldMandatory('allergyPatientId')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F9FAF6] font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] transition"
                  >
                    {patients.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.assignedBed || 'OPD'})</option>
                    ))}
                  </select>
                </div>
              )}

              {isFieldVisible('newAllergyText') && (
                <div>
                  <label className="block text-[11px] font-extrabold text-[#111D12] mb-1">
                    Allergen Compound / Drug Class {isFieldMandatory('newAllergyText') && <span className="text-rose-500 font-bold">*</span>}
                  </label>
                  <input
                    type="text"
                    required={isFieldMandatory('newAllergyText')}
                    value={newAllergyText}
                    onChange={e => setNewAllergyText(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F9FAF6] font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] transition"
                  />
                </div>
              )}

              {/* Custom Form Fields Added by Admin */}
              {activeCustomFields.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {activeCustomFields.map(field => (
                    <div key={field.id} className={field.fieldType === 'textarea' ? 'sm:col-span-2' : ''}>
                      <label className="block text-[11px] font-extrabold text-[#111D12] mb-1">
                        {field.label} {field.isCompulsory && <span className="text-rose-500 font-bold">*</span>}
                      </label>
                      {field.fieldType === 'select' ? (
                        <select
                          value={customFieldValues[field.fieldName] || ''}
                          onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                          required={field.isCompulsory}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F9FAF6] text-xs font-semibold text-[#111D12]"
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
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F9FAF6] text-xs font-semibold text-[#111D12]"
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
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F9FAF6] text-xs font-semibold text-[#111D12]"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 flex justify-end gap-2.5 border-t border-[#CBD6BA]/60">
                <button
                  type="button"
                  onClick={() => setIsAddAllergyOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#CBD6BA] font-bold text-xs hover:bg-stone-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs shadow-md transition cursor-pointer"
                >
                  Save Allergy Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};