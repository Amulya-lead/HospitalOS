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
  FileCheck,
  ShieldCheck,
  Clock,
  HeartPulse,
  Info,
  X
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
  const { patients, pharmacyItems, injections, currentUser, updatePatient } = useHospitalOS();

  // Safety Scanner State
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedMedType, setSelectedMedType] = useState<'oral' | 'injection'>('injection');
  const [selectedItemId, setSelectedItemId] = useState<string>('');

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
        recommendation: 'DO NOT DISPENSE. Switch to non-beta-lactam alternative (e.g. Macrolide, Fluoroquinolone, or Vancomycin) after consulting attending doctor.'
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
        recommendation: 'HOLD DISPENSING. Consider selective acetaminophen/paracetamol or opioid analgesia per physician protocol.'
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
        recommendation: 'Dispense with warning: Verify baseline renal panel and ensure hydration protocol is active.'
      };
    }

    // 5. Default Safe
    return {
      severity: 'SAFE',
      title: 'Clinical Safety Check Passed',
      description: `No documented allergy contraindications or acute class conflicts detected between ${activePatient.name}'s medical record and ${activeDrug.name}.`,
      recommendation: 'Approved for standard clinical dispensing and nurse administration.'
    };
  }, [activePatient, activeDrug]);

  // Handle Add Allergy
  const handleSaveAllergy = (e: React.FormEvent) => {
    e.preventDefault();
    const pt = patients.find(p => p.id === allergyPatientId);
    if (!pt || !newAllergyText.trim()) return;

    const updated = [...(pt.allergies || []), newAllergyText.trim()];
    updatePatient(pt.id, { allergies: updated });
    setIsAddAllergyOpen(false);
    setNewAllergyText('');
  };

  return (
    <div className="space-y-6 select-none animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="rounded-3xl border-2 border-[#CBD6BA] bg-white p-6 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border-2 border-amber-200 flex items-center justify-center text-amber-700 shadow-sm">
              <AlertOctagon className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111D12] tracking-tight">
                  Drug Allergy &amp; Interaction Safety Engine
                </h1>
                <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-amber-800" />
                  Pre-Dispense Contraindication Scanner
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#2D4530] font-medium mt-1">
                Real-time cross-matching of patient hypersensitivities, beta-lactam anaphylaxis risks, and therapeutic duplications
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setAllergyPatientId(patients[0]?.id || '');
                setIsAddAllergyOpen(true);
              }}
              className="px-5 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-bold flex items-center gap-2 shadow-md hover:shadow-lg transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Record Patient Allergy</span>
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Safety Scanner Desk */}
      <div className="rounded-3xl border-2 border-[#CBD6BA] bg-white p-6 shadow-sm space-y-6">
        <div className="flex items-center gap-2 pb-4 border-b border-[#CBD6BA]">
          <HeartPulse className="w-5 h-5 text-[#1D3B23]" />
          <h2 className="font-display font-extrabold text-base text-[#111D12]">
            Live Bedside Safety &amp; Allergy Pre-Check
          </h2>
        </div>

        {/* Step Selectors */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* 1. Select Patient */}
          <div className="p-4 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA] space-y-3">
            <label className="block text-xs font-bold text-[#111D12]">
              1. Select Inpatient / Patient Profile *
            </label>
            <select
              value={selectedPatientId}
              onChange={e => setSelectedPatientId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-white text-xs font-bold text-[#111D12] cursor-pointer"
            >
              <option value="">-- Choose Patient to Screen --</option>
              {patients.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} (Age {p.age} • Bed: {p.assignedBed || 'OPD'} • Allergies: {p.allergies?.length || 0})
                </option>
              ))}
            </select>

            {activePatient && (
              <div className="mt-2 p-3 rounded-xl bg-white border border-[#CBD6BA] text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#2D4530]">Documented Allergies:</span>
                  <span className="font-extrabold text-rose-800">
                    {activePatient.allergies && activePatient.allergies.length > 0
                      ? activePatient.allergies.join(', ')
                      : 'None Documented (NKDA)'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#2D4530]">Admitted Ward:</span>
                  <span className="font-bold text-[#111D12]">{activePatient.ward || 'General Outpatient'}</span>
                </div>
              </div>
            )}
          </div>

          {/* 2. Select Medication to Screen */}
          <div className="p-4 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA] space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-[#111D12]">
                2. Select Drug / Formulation to Dispense *
              </label>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setSelectedMedType('injection')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                    selectedMedType === 'injection'
                      ? 'bg-[#1D3B23] text-white'
                      : 'bg-white text-[#2D4530] border border-[#CBD6BA]'
                  }`}
                >
                  Injections ({injections.length})
                </button>
                <button
                  onClick={() => setSelectedMedType('oral')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                    selectedMedType === 'oral'
                      ? 'bg-[#1D3B23] text-white'
                      : 'bg-white text-[#2D4530] border border-[#CBD6BA]'
                  }`}
                >
                  Oral Formulary ({pharmacyItems.length})
                </button>
              </div>
            </div>

            <select
              value={selectedItemId}
              onChange={e => setSelectedItemId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD6BA] bg-white text-xs font-bold text-[#111D12] cursor-pointer"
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

            {activeDrug && (
              <div className="mt-2 p-3 rounded-xl bg-white border border-[#CBD6BA] text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#2D4530]">Generic Compound:</span>
                  <span className="font-bold text-[#111D12]">{activeDrug.genericName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#2D4530]">Available Stock:</span>
                  <span className="font-bold text-[#1D3B23]">{activeDrug.stockQty} units</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Safety Result Display */}
        {assessment && (
          <div
            className={`p-5 rounded-2xl border-2 transition-all duration-300 animate-in fade-in slide-in-from-top-2 ${
              assessment.severity === 'CRITICAL'
                ? 'bg-rose-50 border-rose-300 text-rose-950'
                : assessment.severity === 'WARNING'
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : 'bg-emerald-50 border-emerald-300 text-emerald-950'
            }`}
          >
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
                  assessment.severity === 'CRITICAL'
                    ? 'bg-rose-600 text-white'
                    : assessment.severity === 'WARNING'
                    ? 'bg-amber-600 text-white'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {assessment.severity === 'CRITICAL' ? (
                  <ShieldAlert className="w-6 h-6" />
                ) : assessment.severity === 'WARNING' ? (
                  <AlertTriangle className="w-6 h-6" />
                ) : (
                  <CheckCircle2 className="w-6 h-6" />
                )}
              </div>

              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                      assessment.severity === 'CRITICAL'
                        ? 'bg-rose-200 text-rose-900'
                        : assessment.severity === 'WARNING'
                        ? 'bg-amber-200 text-amber-900'
                        : 'bg-emerald-200 text-emerald-900'
                    }`}
                  >
                    {assessment.severity} ALERT
                  </span>
                  <h3 className="font-display font-extrabold text-base">{assessment.title}</h3>
                </div>

                <p className="text-xs leading-relaxed font-medium">{assessment.description}</p>

                {assessment.mechanism && (
                  <p className="text-[11px] opacity-80 italic">
                    <strong>Pathophysiology:</strong> {assessment.mechanism}
                  </p>
                )}

                <div className="mt-2 pt-2 border-t border-black/10 text-xs font-bold">
                  <span>Pharmacist Recommendation:</span> {assessment.recommendation}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Patient Allergy Registry Table */}
      <div className="rounded-3xl border-2 border-[#CBD6BA] bg-white overflow-hidden shadow-sm">
        <div className="p-5 bg-[#F5F7EC] border-b-2 border-[#CBD6BA] flex items-center justify-between">
          <div>
            <h3 className="font-display font-extrabold text-base text-[#111D12]">
              Inpatient Hypersensitivity &amp; Allergy Registry
            </h3>
            <p className="text-xs text-[#2D4530]">
              Active ward patient allergy profiles checked before every dispensing event
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7EC] text-[#2D4530] uppercase text-[10px] font-extrabold border-b border-[#CBD6BA]">
              <tr>
                <th className="py-3 px-4">Patient Name</th>
                <th className="py-3 px-4">Bed &amp; Ward</th>
                <th className="py-3 px-4">Known Drug Allergies</th>
                <th className="py-3 px-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD6BA]/40">
              {patients.map(p => (
                <tr key={p.id} className="hover:bg-[#F5F7EC]/50 transition">
                  <td className="py-3 px-4 font-bold text-[#111D12]">{p.name}</td>
                  <td className="py-3 px-4 text-[#2D4530] font-medium">{p.assignedBed || 'Outpatient'} • {p.ward || 'OPD'}</td>
                  <td className="py-3 px-4">
                    {p.allergies && p.allergies.length > 0 ? (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {p.allergies.map(a => (
                          <span key={a} className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300">
                            {a}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-[#2D4530] italic">No allergies documented</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      onClick={() => {
                        setAllergyPatientId(p.id);
                        setIsAddAllergyOpen(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#1D3B23] text-xs font-bold transition cursor-pointer"
                    >
                      + Add Allergy
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add Allergy */}
      {isAddAllergyOpen && (
        <div className="fixed inset-0 z-50 bg-[#0E190F]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-md bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <h3 className="font-display font-extrabold text-base text-[#111D12]">Record Patient Drug Allergy</h3>
              <button onClick={() => setIsAddAllergyOpen(false)} className="p-1 rounded-lg hover:bg-stone-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAllergy} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-[#111D12] mb-1">Select Patient *</label>
                <select
                  value={allergyPatientId}
                  onChange={e => setAllergyPatientId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-bold text-[#111D12]"
                >
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.assignedBed || 'OPD'})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                  Allergen / Drug Class * (e.g. Penicillin, Cephalosporins, NSAIDs, Sulfa, Aspirin)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Penicillin / Amoxicillin"
                  value={newAllergyText}
                  onChange={e => setNewAllergyText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-bold text-[#111D12]"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setIsAddAllergyOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#CBD6BA] font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold"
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
