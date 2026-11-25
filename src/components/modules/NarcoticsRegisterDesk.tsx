import React, { useState, useMemo, useEffect } from 'react';
import {
  ShieldAlert,
  Plus,
  Lock,
  Key,
  Printer,
  Search,
  CheckCircle2,
  X,
  FileText,
  UserCheck,
  AlertTriangle,
  ClipboardList
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';

export interface ControlledDrug {
  id: string;
  name: string;
  genericFormula: string;
  classification: 'Schedule X Narcotic' | 'High-Alert Controlled Sedative' | 'Restricted Opioid';
  packUnit: 'Ampoules' | 'Vials' | 'Tablets';
  stockQty: number;
  batchNo: string;
  expiryDate: string;
  safeVaultLocation: string; // e.g. "Pharmacy Double-Lock Vault #1"
  scheduleLicenseNo: string;
}

export interface NarcoticDispenseRecord {
  id: string;
  drugId: string;
  drugName: string;
  batchNo: string;
  quantity: number;
  patientName: string;
  patientId: string;
  prescribingDoctor: string;
  dispensingPharmacist: string;
  witnessNurse: string;
  dispensedAt: string;
  clinicalReason: string;
  balanceOnHand: number;
}

export const NarcoticsRegisterDesk: React.FC = () => {
  const { currentTenant, currentUser, patients, dynamicFormFields, getFieldsForForm } = useHospitalOS();
  const tenantId = currentTenant?.id || 'default';

  // Dynamic Custom Form Fields (Configured in Dynamic Form Studio)
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const activeCustomFields = useMemo(() => {
    return getFieldsForForm ? getFieldsForForm('narcotics_dispense').filter(f => !f.isSystemDefault && f.isVisible) : [];
  }, [getFieldsForForm, dynamicFormFields]);

  // Synchronized field policy helpers from Admin Dynamic Form Studio
  const isFieldMandatory = (fieldName: string): boolean => {
    const f = dynamicFormFields?.find(
      field => field.formId === 'narcotics_dispense' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isCompulsory : false;
  };

  const isFieldVisible = (fieldName: string): boolean => {
    const f = dynamicFormFields?.find(
      field => field.formId === 'narcotics_dispense' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isVisible : true;
  };

  // Persistent Controlled Drugs in Safe Vault
  const [controlledDrugs, setControlledDrugs] = useState<ControlledDrug[]>(() => {
    try {
      const saved = localStorage.getItem(`hospital_narcotics__${tenantId}`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: 'NAR-001',
        name: 'Inj. Morphine Sulphate 10mg/ml',
        genericFormula: 'Morphine Sulphate',
        classification: 'Schedule X Narcotic',
        packUnit: 'Ampoules',
        stockQty: 25,
        batchNo: 'MRP-2026-X1',
        expiryDate: '2028-06-30',
        safeVaultLocation: 'Double-Lock Vault Tier A',
        scheduleLicenseNo: 'DL-SCH-X-8910'
      },
      {
        id: 'NAR-002',
        name: 'Inj. Fentanyl Citrate 50mcg/ml',
        genericFormula: 'Fentanyl Citrate',
        classification: 'Restricted Opioid',
        packUnit: 'Ampoules',
        stockQty: 40,
        batchNo: 'FNT-2026-09',
        expiryDate: '2027-12-31',
        safeVaultLocation: 'Double-Lock Vault Tier A',
        scheduleLicenseNo: 'DL-SCH-X-8910'
      },
      {
        id: 'NAR-003',
        name: 'Inj. Midazolam 5mg/ml',
        genericFormula: 'Midazolam Hydrochloride',
        classification: 'High-Alert Controlled Sedative',
        packUnit: 'Ampoules',
        stockQty: 50,
        batchNo: 'MDZ-2026-44',
        expiryDate: '2028-09-15',
        safeVaultLocation: 'ICU Controlled Lockbox',
        scheduleLicenseNo: 'DL-SCH-X-8910'
      }
    ];
  });

  // Persistent Dispense Records
  const [records, setRecords] = useState<NarcoticDispenseRecord[]>(() => {
    try {
      const saved = localStorage.getItem(`hospital_narcotic_logs__${tenantId}`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(`hospital_narcotics__${tenantId}`, JSON.stringify(controlledDrugs));
    } catch {}
  }, [controlledDrugs, tenantId]);

  useEffect(() => {
    try {
      localStorage.setItem(`hospital_narcotic_logs__${tenantId}`, JSON.stringify(records));
    } catch {}
  }, [records, tenantId]);

  // Modals
  const [isDispenseOpen, setIsDispenseOpen] = useState(false);
  const [isAddDrugOpen, setIsAddDrugOpen] = useState(false);
  const [selectedDrug, setSelectedDrug] = useState<ControlledDrug | null>(null);

  // Dispense Form State
  const [dispenseData, setDispenseData] = useState({
    patientId: '',
    patientName: '',
    prescribingDoctor: '',
    witnessNurse: '',
    quantity: 1,
    clinicalReason: ''
  });

  // Add Drug Form State
  const [newDrugForm, setNewDrugForm] = useState({
    name: '',
    genericFormula: '',
    classification: 'Schedule X Narcotic' as ControlledDrug['classification'],
    packUnit: 'Ampoules' as ControlledDrug['packUnit'],
    stockQty: 20,
    batchNo: '',
    expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    safeVaultLocation: 'Double-Lock Vault Tier A',
    scheduleLicenseNo: 'DL-SCH-X-8910'
  });

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  // Submit Dispense with Dual-Signatory Verification
  const handleExecuteDispense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDrug) return;

    // Validate any compulsory custom fields configured by Admin
    for (const cf of activeCustomFields) {
      if (cf.isCompulsory && !customFieldValues[cf.fieldName]) {
        alert(`"${cf.label}" is required by institutional narcotics policy.`);
        return;
      }
    }

    if (!dispenseData.witnessNurse.trim()) {
      alert('DUAL SIGNATORY REQUIRED: Please enter the verifying witness nurse or doctor signature before dispensing.');
      return;
    }

    if (dispenseData.quantity <= 0 || dispenseData.quantity > selectedDrug.stockQty) {
      alert(`Invalid quantity. Available in vault: ${selectedDrug.stockQty}`);
      return;
    }

    const remaining = selectedDrug.stockQty - dispenseData.quantity;

    const newRecord: NarcoticDispenseRecord = {
      id: `NAR-LOG-${Date.now().toString().slice(-6)}`,
      drugId: selectedDrug.id,
      drugName: selectedDrug.name,
      batchNo: selectedDrug.batchNo,
      quantity: Number(dispenseData.quantity),
      patientName: dispenseData.patientName,
      patientId: dispenseData.patientId || 'MRN-MANUAL',
      prescribingDoctor: dispenseData.prescribingDoctor || 'Attending Physician',
      dispensingPharmacist: currentUser.name || 'Chief Pharmacist',
      witnessNurse: dispenseData.witnessNurse,
      dispensedAt: new Date().toISOString(),
      clinicalReason: dispenseData.clinicalReason || 'Post-Op Intensive Analgesia',
      balanceOnHand: remaining
    };

    setRecords(prev => [newRecord, ...prev]);

    // Decrement stock
    setControlledDrugs(prev =>
      prev.map(d => (d.id === selectedDrug.id ? { ...d, stockQty: remaining } : d))
    );

    triggerToast(`Dispensed ${dispenseData.quantity} of ${selectedDrug.name} (Witnessed by ${dispenseData.witnessNurse})`);
    setCustomFieldValues({});
    setIsDispenseOpen(false);
    setSelectedDrug(null);
  };

  // Add Drug Submit
  const handleAddDrug = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDrugForm.name.trim()) return;

    const newDrug: ControlledDrug = {
      id: `NAR-${Date.now().toString().slice(-4)}`,
      name: newDrugForm.name.trim(),
      genericFormula: newDrugForm.genericFormula.trim(),
      classification: newDrugForm.classification,
      packUnit: newDrugForm.packUnit,
      stockQty: Number(newDrugForm.stockQty) || 0,
      batchNo: newDrugForm.batchNo || `BAT-${Date.now().toString().slice(-4)}`,
      expiryDate: newDrugForm.expiryDate,
      safeVaultLocation: newDrugForm.safeVaultLocation,
      scheduleLicenseNo: newDrugForm.scheduleLicenseNo
    };

    setControlledDrugs(prev => [...prev, newDrug]);
    triggerToast(`Added ${newDrug.name} to Double-Lock Safe Vault`);
    setIsAddDrugOpen(false);
  };

  const totalVaultUnits = useMemo(() => {
    return controlledDrugs.reduce((acc, d) => acc + d.stockQty, 0);
  }, [controlledDrugs]);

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
            <div className="w-14 h-14 rounded-2xl bg-rose-50 border-2 border-rose-200 flex items-center justify-center text-rose-700 shadow-sm">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111D12] tracking-tight">
                  Narcotics &amp; Schedule X Register
                </h1>
                <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-900 border border-rose-300 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-rose-700" />
                  Dual-Signatory Safe Vault
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#2D4530] font-medium mt-1">
                Statutory controlled substances ledger, double-lock inventory, and two-person verification for restricted drugs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={() => window.print()}
              className="px-4 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] hover:bg-[#E5E8CE] text-[#111D12] text-xs font-bold flex items-center gap-2 transition cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#1D3B23]" />
              <span>Print Schedule X Register</span>
            </button>

            <button
              onClick={() => setIsAddDrugOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-bold flex items-center gap-2 shadow-md hover:shadow-lg transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Register Controlled Drug</span>
            </button>
          </div>
        </div>

        {/* Real KPI Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t-2 border-[#CBD6BA]/60">
          <div className="p-3.5 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA]">
            <span className="text-[10px] font-bold text-[#2D4530] uppercase tracking-wider block">Controlled Formulations</span>
            <span className="text-xl font-extrabold text-[#111D12] mt-0.5 block">{controlledDrugs.length} Drugs</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200">
            <span className="text-[10px] font-bold text-rose-800 uppercase tracking-wider block">Total Vault Stock</span>
            <span className="text-xl font-extrabold text-rose-950 mt-0.5 block">{totalVaultUnits} Units</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA]">
            <span className="text-[10px] font-bold text-[#2D4530] uppercase tracking-wider block">Signatory Protocol</span>
            <span className="text-xl font-extrabold text-[#1D3B23] mt-0.5 block">Dual Verification</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA]">
            <span className="text-[10px] font-bold text-[#2D4530] uppercase tracking-wider block">Dispensed Entries</span>
            <span className="text-xl font-extrabold text-[#111D12] mt-0.5 block">{records.length} Logs</span>
          </div>
        </div>
      </div>

      {/* Safe Vault Inventory Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {controlledDrugs.map(drug => (
          <div key={drug.id} className="rounded-3xl border-2 border-[#CBD6BA] bg-white p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="px-2 py-0.5 rounded text-[9px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300">
                    {drug.classification}
                  </span>
                  <h3 className="font-display font-extrabold text-base text-[#111D12] mt-2">{drug.name}</h3>
                  <p className="text-xs text-[#2D4530] font-medium">{drug.genericFormula}</p>
                </div>
                <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                  <Lock className="w-4 h-4" />
                </div>
              </div>

              <div className="mt-4 p-3 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA] space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#2D4530] font-medium">Vault Location:</span>
                  <span className="font-bold text-[#111D12]">{drug.safeVaultLocation}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#2D4530] font-medium">Batch Number:</span>
                  <span className="font-mono font-bold text-[#111D12]">{drug.batchNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#2D4530] font-medium">Expiry Date:</span>
                  <span className="font-bold text-[#111D12]">{drug.expiryDate}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#CBD6BA] flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Vault Stock</span>
                <span className="text-lg font-black text-[#1D3B23]">
                  {drug.stockQty} {drug.packUnit}
                </span>
              </div>

              <button
                onClick={() => {
                  setSelectedDrug(drug);
                  setDispenseData({
                    patientId: '',
                    patientName: '',
                    prescribingDoctor: '',
                    witnessNurse: '',
                    quantity: 1,
                    clinicalReason: ''
                  });
                  setIsDispenseOpen(true);
                }}
                disabled={drug.stockQty === 0}
                className="px-4 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5 transition cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Dual Dispense</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Official Schedule X Register Table */}
      <div className="rounded-3xl border-2 border-[#CBD6BA] bg-white overflow-hidden shadow-sm">
        <div className="p-5 bg-[#F5F7EC] border-b-2 border-[#CBD6BA] flex items-center justify-between">
          <div>
            <h3 className="font-display font-extrabold text-base text-[#111D12]">
              Official Schedule X &amp; Narcotics Dispensing Register
            </h3>
            <p className="text-xs text-[#2D4530]">
              Every entry includes dual signature verification from Pharmacist and Witness Staff Nurse
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA]">
            {records.length} Audit Entries
          </span>
        </div>

        {records.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ClipboardList className="w-8 h-8 text-[#CBD6BA] mx-auto" />
            <p className="text-xs font-bold text-[#111D12]">No controlled drugs dispensed yet</p>
            <p className="text-xs text-[#2D4530]">Whenever a narcotic is released with dual signatures, the complete audit trace will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7EC] text-[#2D4530] uppercase text-[10px] font-extrabold border-b border-[#CBD6BA]">
                <tr>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Drug &amp; Batch</th>
                  <th className="py-3 px-4">Qty</th>
                  <th className="py-3 px-4">Patient &amp; Indication</th>
                  <th className="py-3 px-4">Doctor (Prescriber)</th>
                  <th className="py-3 px-4">Pharmacist &amp; Witness Nurse</th>
                  <th className="py-3 px-4">Balance Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD6BA]/40">
                {records.map(rec => (
                  <tr key={rec.id} className="hover:bg-[#F5F7EC]/50 transition">
                    <td className="py-3 px-4 font-mono text-[11px] text-[#111D12]">
                      {new Date(rec.dispensedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-bold text-[#111D12] block">{rec.drugName}</span>
                      <span className="font-mono text-[10px] text-[#2D4530]">Batch: {rec.batchNo}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded font-extrabold bg-rose-100 text-rose-900 border border-rose-300">
                        {rec.quantity}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-bold text-[#111D12] block">{rec.patientName}</span>
                      <span className="text-[10px] text-[#2D4530] block">{rec.clinicalReason}</span>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#111D12]">{rec.prescribingDoctor}</td>
                    <td className="py-3 px-4 text-[11px]">
                      <span className="font-bold text-[#1D3B23] block">Pharm: {rec.dispensingPharmacist}</span>
                      <span className="font-bold text-rose-800 block">Witness: {rec.witnessNurse}</span>
                    </td>
                    <td className="py-3 px-4 font-mono font-black text-sm text-[#111D12]">
                      {rec.balanceOnHand}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Dual-Signatory Dispense */}
      {isDispenseOpen && selectedDrug && (
        <div className="fixed inset-0 z-50 bg-[#0E190F]/50 flex items-center justify-center p-4">
          <div className="relative w-full max-w-lg bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <div>
                <h3 className="font-display font-extrabold text-base text-[#111D12]">Dual Sign-off Narcotic Release</h3>
                <p className="text-xs text-[#2D4530]">{selectedDrug.name} &bull; Stock: {selectedDrug.stockQty} {selectedDrug.packUnit}</p>
              </div>
              <button onClick={() => setIsDispenseOpen(false)} className="p-1 rounded-lg hover:bg-stone-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExecuteDispense} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-[#111D12] mb-1">Select Patient from Ward</label>
                <select
                  onChange={e => {
                    const pt = patients.find(p => p.id === e.target.value);
                    if (pt) {
                      setDispenseData({
                        ...dispenseData,
                        patientId: pt.id,
                        patientName: pt.name
                      });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-semibold text-[#111D12]"
                >
                  <option value="">-- Choose Admitted Inpatient --</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.assignedBed || 'OPD'})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {isFieldVisible('patientName') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Patient Full Name {isFieldMandatory('patientName') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="text"
                      required={isFieldMandatory('patientName')}
                      value={dispenseData.patientName}
                      onChange={e => setDispenseData({ ...dispenseData, patientName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-bold text-[#111D12]"
                    />
                  </div>
                )}

                {isFieldVisible('quantity') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Quantity {isFieldMandatory('quantity') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={selectedDrug.stockQty}
                      required={isFieldMandatory('quantity')}
                      value={dispenseData.quantity}
                      onChange={e => setDispenseData({ ...dispenseData, quantity: parseInt(e.target.value) || 1 })}
                      className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-black text-[#111D12]"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {isFieldVisible('prescribingDoctor') && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                      Prescribing Doctor {isFieldMandatory('prescribingDoctor') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="text"
                      required={isFieldMandatory('prescribingDoctor')}
                      value={dispenseData.prescribingDoctor}
                      onChange={e => setDispenseData({ ...dispenseData, prescribingDoctor: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-semibold text-[#111D12]"
                    />
                  </div>
                )}

                {isFieldVisible('witnessNurse') && (
                  <div>
                    <label className="block text-[11px] font-bold text-rose-800 mb-1">
                      Witness Staff Nurse (Dual Sign) {isFieldMandatory('witnessNurse') && <span className="text-rose-500 font-bold">*</span>}
                    </label>
                    <input
                      type="text"
                      required={isFieldMandatory('witnessNurse')}
                      value={dispenseData.witnessNurse}
                      onChange={e => setDispenseData({ ...dispenseData, witnessNurse: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border-2 border-rose-300 bg-rose-50/50 font-bold text-[#111D12]"
                    />
                  </div>
                )}
              </div>

              {isFieldVisible('clinicalReason') && (
                <div>
                  <label className="block text-[11px] font-bold text-[#111D12] mb-1">
                    Clinical Indication / Procedure {isFieldMandatory('clinicalReason') && <span className="text-rose-500 font-bold">*</span>}
                  </label>
                  <input
                    type="text"
                    required={isFieldMandatory('clinicalReason')}
                    value={dispenseData.clinicalReason}
                    onChange={e => setDispenseData({ ...dispenseData, clinicalReason: e.target.value })}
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

              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-snug">
                <strong>Statutory Notice:</strong> This release will be permanently logged in the digital Schedule X Narcotic Register with your name ({currentUser.name}) and witness ({dispenseData.witnessNurse || 'Pending'}).
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setIsDispenseOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#CBD6BA] font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-extrabold shadow-sm"
                >
                  Authorize &amp; Dispense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Controlled Drug */}
      {isAddDrugOpen && (
        <div className="fixed inset-0 z-50 bg-[#0E190F]/50 flex items-center justify-center p-4">
          <div className="relative w-full max-w-md bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <h3 className="font-display font-extrabold text-base text-[#111D12]">Register Controlled Substance</h3>
              <button onClick={() => setIsAddDrugOpen(false)} className="p-1 rounded-lg hover:bg-stone-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddDrug} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-[#111D12] mb-1">Medication Name *</label>
                <input
                  type="text"
                  required
                  value={newDrugForm.name}
                  onChange={e => setNewDrugForm({ ...newDrugForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-bold text-[#111D12]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#111D12] mb-1">Classification *</label>
                  <select
                    value={newDrugForm.classification}
                    onChange={e => setNewDrugForm({ ...newDrugForm, classification: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-bold text-[#111D12]"
                  >
                    <option value="Schedule X Narcotic">Schedule X Narcotic</option>
                    <option value="Restricted Opioid">Restricted Opioid</option>
                    <option value="High-Alert Controlled Sedative">Controlled Sedative</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#111D12] mb-1">Packaging *</label>
                  <select
                    value={newDrugForm.packUnit}
                    onChange={e => setNewDrugForm({ ...newDrugForm, packUnit: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-bold text-[#111D12]"
                  >
                    <option value="Ampoules">Ampoules</option>
                    <option value="Vials">Vials</option>
                    <option value="Tablets">Tablets</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#111D12] mb-1">Stock Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newDrugForm.stockQty}
                    onChange={e => setNewDrugForm({ ...newDrugForm, stockQty: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-black text-[#111D12]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#111D12] mb-1">Batch Number *</label>
                  <input
                    type="text"
                    required
                    value={newDrugForm.batchNo}
                    onChange={e => setNewDrugForm({ ...newDrugForm, batchNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-mono font-bold text-[#111D12]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#111D12] mb-1">Vault Storage Location *</label>
                <input
                  type="text"
                  required
                  value={newDrugForm.safeVaultLocation}
                  onChange={e => setNewDrugForm({ ...newDrugForm, safeVaultLocation: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] bg-[#F5F7EC] font-semibold text-[#111D12]"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setIsAddDrugOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#CBD6BA] font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold"
                >
                  Save to Vault
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
