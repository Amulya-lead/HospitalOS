import React, { useState, useMemo, useEffect } from 'react';
import {
  BedDouble,
  Plus,
  Wind,
  Activity,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  UserCheck,
  ChevronDown,
  Clock,
  FileText,
  Pill,
  Heart,
  ShieldAlert,
  Send,
  Thermometer,
  ArrowRight,
  History
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { Bed, Patient } from '../../types';
import { STANDARD_WARDS } from '../../data/hospitalConstants';

export interface BedOccupancyLog {
  id: string;
  patientId: string;
  patientName: string;
  admittedAt: string;
  dischargedAt?: string;
  status: 'Currently Admitted' | 'Discharged' | 'Transferred';
  wardType: string;
  diagnosis?: string;
  transferredTo?: string;
}

export function getBedPatientHistory(bed: Bed, patients: Patient[]): BedOccupancyLog[] {
  const history: BedOccupancyLog[] = [];
  const seenIds = new Set<string>();

  // 1. Current occupant
  if (bed.status === 'Occupied' && (bed.patientName || bed.patientId)) {
    const pt = patients.find(p => p.id === bed.patientId || p.name.toLowerCase() === (bed.patientName || '').toLowerCase());
    const id = `curr-${bed.id}-${bed.patientId || 'pt'}`;
    seenIds.add(id);
    history.push({
      id,
      patientId: pt?.id || bed.patientId || 'PT-CURRENT',
      patientName: pt?.name || bed.patientName || 'Admitted Patient',
      admittedAt: bed.admittedAt || pt?.admissionDate || 'Active Stay',
      status: 'Currently Admitted',
      wardType: bed.wardType,
      diagnosis: pt?.recentDiagnosis || pt?.chronicConditions?.join(', ') || 'Inpatient Clinical Care'
    });
  }

  // 2. Patients whose lastBed or assignedBed matches this bed
  patients.forEach(p => {
    const isCurrent = p.assignedBed === bed.bedNumber && bed.status === 'Occupied';
    if (!isCurrent && (p.lastBed === bed.bedNumber || p.assignedBed === bed.bedNumber)) {
      const id = `pt-${p.id}-${bed.bedNumber}`;
      if (!seenIds.has(id)) {
        seenIds.add(id);
        history.push({
          id,
          patientId: p.id,
          patientName: p.name,
          admittedAt: p.admissionDate || p.registrationDate || '2026-11-15 09:30',
          dischargedAt: p.dischargeDate || 'Discharged',
          status: 'Discharged',
          wardType: p.lastWard || bed.wardType,
          diagnosis: p.dischargeSummary || p.recentDiagnosis || 'Care completed'
        });
      }
    }

    // Check transfer records
    if (p.transferHistory && Array.isArray(p.transferHistory)) {
      p.transferHistory.forEach((t, idx) => {
        if (t.fromBedNumber === bed.bedNumber) {
          const id = `tr-from-${p.id}-${idx}`;
          if (!seenIds.has(id)) {
            seenIds.add(id);
            history.push({
              id,
              patientId: p.id,
              patientName: p.name,
              admittedAt: p.admissionDate || t.transferredAt,
              dischargedAt: t.transferredAt,
              status: 'Transferred',
              wardType: t.fromWard || bed.wardType,
              diagnosis: t.reason || `Transferred to ${t.toBedNumber} (${t.toWard})`,
              transferredTo: `${t.toBedNumber} (${t.toWard})`
            });
          }
        }
        if (t.toBedNumber === bed.bedNumber) {
          const id = `tr-to-${p.id}-${idx}`;
          if (!seenIds.has(id)) {
            seenIds.add(id);
            history.push({
              id,
              patientId: p.id,
              patientName: p.name,
              admittedAt: t.transferredAt,
              dischargedAt: p.dischargeDate || (p.assignedBed === bed.bedNumber ? undefined : 'Transferred'),
              status: p.assignedBed === bed.bedNumber && p.status === 'Admitted' ? 'Currently Admitted' : 'Transferred',
              wardType: t.toWard || bed.wardType,
              diagnosis: t.reason || `Transferred from ${t.fromBedNumber} (${t.fromWard})`
            });
          }
        }
      });
    }
  });

  // 3. LocalStorage persistence for bed occupancy events
  try {
    const raw = localStorage.getItem(`hospital_bed_history_${bed.bedNumber}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((item: any) => {
          if (!seenIds.has(item.id)) {
            seenIds.add(item.id);
            history.push(item);
          }
        });
      }
    }
  } catch {}

  return history.sort((a, b) => (b.admittedAt || '').localeCompare(a.admittedAt || ''));
}



function computeNEWS2(vitals?: Patient['vitals']) {
  if (!vitals) return { score: 0, level: 'Normal', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  let score = 0;
  const temp = parseFloat(vitals.temperature) || 98.6;
  if (temp < 95.0) score += 3;
  else if (temp < 96.8) score += 1;
  else if (temp > 102.2) score += 2;
  else if (temp > 100.4) score += 1;

  const bpMatch = vitals.bloodPressure?.match(/(\d+)\s*\/\s*(\d+)/);
  const systolic = bpMatch ? parseInt(bpMatch[1]) : 120;
  if (systolic < 90) score += 3;
  else if (systolic < 100) score += 2;
  else if (systolic < 111) score += 1;
  else if (systolic > 219) score += 3;

  const pulse = vitals.pulseRate || 75;
  if (pulse < 40) score += 3;
  else if (pulse < 51) score += 1;
  else if (pulse > 130) score += 3;
  else if (pulse > 110) score += 2;
  else if (pulse > 90) score += 1;

  const spo2 = vitals.spO2 || 98;
  if (spo2 <= 91) score += 3;
  else if (spo2 <= 93) score += 2;
  else if (spo2 <= 95) score += 1;

  if (score >= 5) return { score, level: 'High Risk (Critical Alert)', color: 'bg-rose-50 text-rose-800 border-rose-300' };
  if (score >= 3) return { score, level: 'Medium Risk (Monitor)', color: 'bg-amber-50 text-amber-800 border-amber-300' };
  return { score, level: 'Low Risk (Stable)', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
}

export const HospitalOperations: React.FC = () => {
  const { beds, addBed, removeBed, updateBedStatus, patients, setActiveModule, recordPatientWardTransfer, currentUser } = useHospitalOS();

  const [selectedWardFilter, setSelectedWardFilter] = useState<string>('ALL');
  const [isAddBedModalOpen, setIsAddBedModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferSourceBed, setTransferSourceBed] = useState<Bed | null>(null);
  const [transferTargetBedId, setTransferTargetBedId] = useState('');
  const [transferReason, setTransferReason] = useState('Condition improved / Step-down from ICU to General Ward');
  const [assignBedModal, setAssignBedModal] = useState<Bed | null>(null);
  const [historyModalBed, setHistoryModalBed] = useState<Bed | null>(null);
  const [selectedPatientForBed, setSelectedPatientForBed] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Bed Transfer Submit
  const handleTransferBedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferSourceBed || !transferTargetBedId) return;

    const target = beds.find(b => b.id === transferTargetBedId);
    if (!target) return;

    // 1. Record transfer history on the patient's permanent record
    if (transferSourceBed.patientId) {
      recordPatientWardTransfer(transferSourceBed.patientId, {
        fromBedNumber: transferSourceBed.bedNumber,
        fromWard: transferSourceBed.wardType,
        toBedNumber: target.bedNumber,
        toWard: target.wardType,
        reason: transferReason || 'Ward transfer / Clinical management',
        transferredBy: currentUser?.name || 'On-Duty Ward Nurse'
      });
    }

    // 2. Update bed allocations
    updateBedStatus(transferTargetBedId, 'Occupied', transferSourceBed.patientId, transferSourceBed.patientName);
    updateBedStatus(transferSourceBed.id, 'Cleaning');
    showToast(`✓ Transferred ${transferSourceBed.patientName} from ${transferSourceBed.bedNumber} to ${target.bedNumber}. Transfer details recorded.`);
    setIsTransferModalOpen(false);
    setTransferSourceBed(null);
    setTransferTargetBedId('');
    setTransferReason('Condition improved / Step-down from ICU to General Ward');
  };

  // Form for New Bed
  const [bedForm, setBedForm] = useState({
    bedNumber: '',
    wardType: 'ICU (Intensive Care Unit)',
    floor: 'Floor 1',
    dailyRate: '2500',
    oxygenEquipped: true,
    ventilatorEquipped: false
  });

  const filteredBeds = useMemo(
    () => beds.filter(b => selectedWardFilter === 'ALL' || b.wardType.includes(selectedWardFilter) || b.wardType === selectedWardFilter),
    [beds, selectedWardFilter]
  );

  const { availableCount, occupiedCount, cleaningCount, occupancyRate } = useMemo(() => {
    let available = 0;
    let occupied = 0;
    let cleaning = 0;
    for (const b of beds) {
      if (b.status === 'Available') available++;
      else if (b.status === 'Occupied') occupied++;
      else if (b.status === 'Cleaning' || b.status === 'Maintenance') cleaning++;
    }
    return {
      availableCount: available,
      occupiedCount: occupied,
      cleaningCount: cleaning,
      occupancyRate: beds.length > 0 ? Math.round((occupied / beds.length) * 100) : 0
    };
  }, [beds]);

  const handleAddBedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bedForm.bedNumber.trim()) return;

    addBed({
      bedNumber: bedForm.bedNumber.trim(),
      wardType: bedForm.wardType as any,
      floor: bedForm.floor,
      dailyRate: parseFloat(bedForm.dailyRate) || 1500,
      oxygenEquipped: bedForm.oxygenEquipped,
      ventilatorEquipped: bedForm.ventilatorEquipped,
      status: 'Available'
    });

    setBedForm({
      bedNumber: '',
      wardType: 'ICU (Intensive Care Unit)',
      floor: 'Floor 1',
      dailyRate: '2500',
      oxygenEquipped: true,
      ventilatorEquipped: false
    });
    setIsAddBedModalOpen(false);
  };

  const handleAssignPatientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignBedModal || !selectedPatientForBed.trim()) return;

    const chosenName = selectedPatientForBed.trim();
    const matched = patients.find(p => p.name.toLowerCase() === chosenName.toLowerCase());
    const ptId = matched ? matched.id : `PT-${Date.now().toString().slice(-4)}`;

    updateBedStatus(assignBedModal.id, 'Occupied', ptId, chosenName);

    // Save to persistent bed history
    try {
      const storageKey = `hospital_bed_history_${assignBedModal.bedNumber}`;
      const existing: BedOccupancyLog[] = JSON.parse(localStorage.getItem(storageKey) || '[]');
      const newEntry: BedOccupancyLog = {
        id: `admit-${Date.now()}`,
        patientId: ptId,
        patientName: chosenName,
        admittedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
        status: 'Currently Admitted',
        wardType: assignBedModal.wardType,
        diagnosis: matched?.recentDiagnosis || 'Inpatient Bed Admission'
      };
      existing.unshift(newEntry);
      localStorage.setItem(storageKey, JSON.stringify(existing));
    } catch {}

    showToast(`✓ Patient ${chosenName} admitted to ${assignBedModal.bedNumber}.`);
    setAssignBedModal(null);
    setSelectedPatientForBed('');
  };

  return (
    <div className="space-y-6">
      {/* Architectural Workspace Banner */}
      <div className="workspace-banner workspace-banner-wards p-6 sm:p-7 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-white/15  border border-hospital-300/35 text-[11px] font-bold uppercase tracking-wider text-hospital-200">
            <span>Ward &amp; ICU Operations &bull; {occupancyRate}% Occupancy</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-white flex items-center gap-2.5 tracking-tight">
            <BedDouble className="w-6 h-6 text-hospital-300" />
            <span>Hospital Bed Allocation &amp; Ward Matrix</span>
          </h2>
          <p className="text-xs sm:text-sm text-hospital-50 max-w-2xl">
            Inpatient bed management, real-time ward occupancy, step-down ICU transfers, and bed allocation matrix.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setIsAddBedModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-hospital-50 text-[#10221F] font-bold text-xs flex items-center gap-2 shadow-lg transition active:scale-[0.98] flex-shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#39786B]" />
            <span>Add New Bed</span>
          </button>
        </div>
      </div>

      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#111D12] text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 border border-[#CBD6BA] animate-in fade-in slide-in-from-top-4 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-gray-400 hover:text-white ml-2 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}





      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="relative overflow-hidden lavish-card lavish-card-hover p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-hospital-900 block">Total Hospital Beds</span>
          <span className="font-display text-2xl font-extrabold text-hospital-950 font-mono mt-1 block">{beds.length}</span>
        </div>

        <div className="relative overflow-hidden lavish-card lavish-card-hover p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-hospital-800 block">Available Beds</span>
          <span className="font-display text-2xl font-extrabold text-hospital-700 font-mono mt-1 block">{availableCount}</span>
        </div>

        <div className="relative overflow-hidden lavish-card lavish-card-hover p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-hospital-800 block">Occupied Beds</span>
          <span className="font-display text-2xl font-extrabold text-hospital-700 font-mono mt-1 block">{occupiedCount}</span>
        </div>

        <div className="relative overflow-hidden lavish-card lavish-card-hover p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-[#39786B] block">Bed Occupancy Rate</span>
          <span className="font-display text-2xl font-bold text-[#39786B] font-mono mt-1 block tabular-nums">{occupancyRate}%</span>
        </div>
      </div>

      {/* Ward Filters */}
      <div className="flex flex-wrap items-center gap-1.5 pb-1">
        {['ALL', 'ICU', 'Emergency', 'General', 'Deluxe', 'Pediatric', 'Maternity'].map(ward => (
          <button
            key={ward}
            onClick={() => setSelectedWardFilter(ward)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${selectedWardFilter === ward
                ? 'btn-zoho-primary text-white shadow-xs'
                : 'bg-white border border-hospital-300/90 text-hospital-900 hover:text-[#39786B] hover:border-hospital-200 hover:bg-hospital-50/50'
              }`}
          >
            {ward === 'ALL' ? 'All Wards' : ward}
          </button>
        ))}
      </div>

      {/* Bed Matrix Grid */}
      {filteredBeds.length === 0 ? (
        <div className="p-12 lavish-card text-center space-y-2.5">
          <div className="w-12 h-12 rounded-xl bg-hospital-50 text-[#39786B] border border-hospital-200/80 flex items-center justify-center mx-auto">
            <BedDouble className="w-6 h-6" />
          </div>
          <h3 className="font-display font-bold text-hospital-950 text-base">No Beds Added Yet</h3>
          <p className="text-xs text-hospital-900 max-w-sm mx-auto">
            Click &quot;Add New Bed&quot; in the header banner above to create beds for ICU, General Ward, Emergency, or Private Rooms.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredBeds.map(bed => {
            const isOccupied = bed.status === 'Occupied';
            const isAvailable = bed.status === 'Available';
            const isCleaning = bed.status === 'Cleaning' || bed.status === 'Maintenance';

            return (
              <div
                key={bed.id}
                className={`relative overflow-hidden lavish-card lavish-card-hover p-4 flex flex-col justify-between ${isOccupied
                    ? 'border-hospital-200/90'
                    : isAvailable
                      ? 'border-hospital-200/90'
                      : 'border-hospital-200/90'
                  }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-display font-bold text-base text-hospital-950">{bed.bedNumber}</span>
                      <p className="text-[11px] font-medium text-hospital-900">{bed.wardType} &bull; {bed.floor}</p>
                    </div>

                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${isOccupied
                        ? 'bg-hospital-50 text-hospital-800 border-hospital-200'
                        : isAvailable
                          ? 'bg-hospital-50 text-hospital-800 border-hospital-200'
                          : 'bg-hospital-50 text-hospital-800 border-hospital-200'
                      }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${isOccupied ? 'bg-hospital-500' : isAvailable ? 'bg-hospital-500' : 'bg-hospital-500'}`} />
                      <span>{bed.status}</span>
                    </span>
                  </div>

                  <div className="mt-3 p-3 rounded-lg bg-hospital-50/70 border border-hospital-200/90 space-y-1.5">
                    {isOccupied ? (
                      <div>
                        <p className="text-[10px] text-hospital-800 uppercase font-bold tracking-wider">Admitted Patient</p>
                        <p className="font-display font-bold text-xs text-hospital-950 mt-0.5">{bed.patientName || 'Patient Admitted'}</p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-[10px] text-hospital-800 uppercase font-bold tracking-wider">Ready for Admission</p>
                        <p className="text-xs text-hospital-800 font-bold mt-0.5">Clean &amp; Sanitized</p>
                      </div>
                    )}

                    {isOccupied && (
                      <div className="pt-2 border-t border-hospital-200/60 flex items-center justify-between gap-1 flex-wrap">
                        {(() => {
                          const patient = patients.find(p => p.name.toLowerCase() === (bed.patientName || '').toLowerCase() || p.id === bed.patientId);
                          const news = computeNEWS2(patient?.vitals);
                          return (
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${news.color}`}>
                              NEWS2: {news.score} ({news.level})
                            </span>
                          );
                        })()}

                        <button
                          type="button"
                          onClick={() => {
                            setTransferSourceBed(bed);
                            setIsTransferModalOpen(true);
                          }}
                          className="text-[11px] font-bold text-[#1D3B23] hover:underline flex items-center gap-1 cursor-pointer"
                          title="Transfer patient to another bed"
                        >
                          <ArrowRight className="w-3 h-3 text-[#1D3B23]" />
                          <span>Shift Bed</span>
                        </button>
                      </div>
                    )}

                    {(() => {
                      const hist = getBedPatientHistory(bed, patients);
                      if (hist.length === 0) return null;
                      return (
                        <div className="pt-1.5 border-t border-hospital-200/60 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => setHistoryModalBed(bed)}
                            className="text-[10px] text-[#2D4530] font-bold hover:underline flex items-center gap-1 cursor-pointer"
                            title="Click to view full admission history for this bed"
                          >
                            <History className="w-3 h-3 text-[#39786B]" />
                            <span>Past Admissions: {hist.length}</span>
                          </button>
                        </div>
                      );
                    })()}

                    <div className="pt-1.5 flex items-center justify-between text-[11px] text-hospital-900 border-t border-hospital-300/80 font-mono">
                      <span className="font-semibold">Rate: ₹{bed.dailyRate}/day</span>
                      <div className="flex items-center gap-1 text-[10px]">
                        {bed.oxygenEquipped && <span className="text-[#39786B] font-bold">O2</span>}
                        {bed.ventilatorEquipped && <span className="text-hospital-700 font-bold">&bull; Vent</span>}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 pt-2.5 border-t border-hospital-50 flex items-center justify-between gap-1.5">
                  {isAvailable && (
                    <button
                      onClick={() => setAssignBedModal(bed)}
                      className="flex-1 py-1.5 px-2.5 rounded-xl btn-zoho-primary text-white text-xs font-bold transition"
                    >
                      Admit Patient
                    </button>
                  )}

                  {isOccupied && (
                    <button
                      onClick={() => updateBedStatus(bed.id, 'Cleaning')}
                      className="flex-1 py-1.5 px-2.5 rounded-xl bg-hospital-50 hover:bg-hospital-300 text-hospital-950 text-xs font-bold transition"
                    >
                      Discharge &amp; Sanitize
                    </button>
                  )}

                  {isCleaning && (
                    <button
                      onClick={() => updateBedStatus(bed.id, 'Available')}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-hospital-600 hover:bg-hospital-700 text-white text-xs font-semibold transition"
                    >
                      Mark Available
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setHistoryModalBed(bed)}
                    className="p-1.5 rounded-lg text-hospital-800 hover:text-hospital-950 hover:bg-hospital-50 border border-hospital-200 transition cursor-pointer"
                    title={`View Admission History for ${bed.bedNumber}`}
                  >
                    <History className="w-3.5 h-3.5 text-[#39786B]" />
                  </button>

                  <button
                    onClick={() => removeBed(bed.id)}
                    className="p-1.5 rounded-lg text-hospital-700 hover:text-hospital-700 hover:bg-hospital-50 transition"
                    title="Delete Bed"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Bed Modal */}
      {isAddBedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/15 p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-xl bg-white border border-hospital-200 shadow-modal overflow-hidden">
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-hospital-50">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-hospital-50 text-[#39786B] border border-hospital-200/80">
                    <BedDouble className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-hospital-950 text-base">Add Hospital Bed</h3>
                    <p className="text-xs font-medium text-hospital-900">Name bed and assign to a ward</p>
                  </div>
                </div>
                <button onClick={() => setIsAddBedModalOpen(false)} className="text-hospital-800 hover:text-hospital-950 hover:bg-hospital-50 rounded-lg p-1.5">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddBedSubmit} className="space-y-3.5">
                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">
                    Bed Name / Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ICU-01, Deluxe-204, Ward A-Bed 3"
                    value={bedForm.bedNumber}
                    onChange={e => setBedForm({ ...bedForm, bedNumber: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-hospital-900 block mb-1">
                      Ward Type *
                    </label>
                    <select
                      value={bedForm.wardType}
                      onChange={e => setBedForm({ ...bedForm, wardType: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                    >
                      {STANDARD_WARDS.map(w => (
                        <option key={w} value={w}>{w}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-hospital-900 block mb-1">
                      Floor / Room
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Floor 2, Room 204"
                      value={bedForm.floor}
                      onChange={e => setBedForm({ ...bedForm, floor: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">
                    Daily Charge (₹/Day) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="100"
                    placeholder="e.g. 2500"
                    value={bedForm.dailyRate}
                    onChange={e => setBedForm({ ...bedForm, dailyRate: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-mono font-bold text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-semibold text-hospital-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bedForm.oxygenEquipped}
                      onChange={e => setBedForm({ ...bedForm, oxygenEquipped: e.target.checked })}
                      className="rounded accent-[#39786B]"
                    />
                    <span>Central O2 Pipeline</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-semibold text-hospital-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bedForm.ventilatorEquipped}
                      onChange={e => setBedForm({ ...bedForm, ventilatorEquipped: e.target.checked })}
                      className="rounded accent-[#39786B]"
                    />
                    <span>Ventilator Hookup</span>
                  </label>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl btn-zoho-primary text-white font-bold text-xs transition active:scale-[0.98]"
                  >
                    Save &amp; Add Bed
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Assign Patient to Bed Modal */}
      {assignBedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/15 p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-xl bg-white border border-hospital-200 shadow-modal overflow-hidden">
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-hospital-50">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-hospital-50 text-[#39786B] border border-hospital-200/80">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-hospital-950 text-base">Admit Patient to {assignBedModal.bedNumber}</h3>
                    <p className="text-xs font-medium text-hospital-900">{assignBedModal.wardType}</p>
                  </div>
                </div>
                <button onClick={() => setAssignBedModal(null)} className="text-hospital-800 hover:text-hospital-950 hover:bg-hospital-50 rounded-lg p-1.5">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAssignPatientSubmit} className="space-y-3.5">
                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">
                    Patient Name *
                  </label>
                  {patients.length > 0 ? (
                    <div className="space-y-2">
                      <select
                        value={selectedPatientForBed}
                        onChange={e => setSelectedPatientForBed(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                      >
                        <option value="">-- Choose Registered Patient --</option>
                        {patients.map(p => (
                          <option key={p.id} value={p.name}>{p.name} ({p.gender}, {p.age}y)</option>
                        ))}
                      </select>
                      <p className="text-[11px] font-medium text-hospital-800">or type a new patient name below:</p>
                      <input
                        type="text"
                        placeholder="Type patient name..."
                        value={selectedPatientForBed}
                        onChange={e => setSelectedPatientForBed(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                      />
                    </div>
                  ) : (
                    <input
                      type="text"
                      required
                      placeholder="Enter patient name for admission"
                      value={selectedPatientForBed}
                      onChange={e => setSelectedPatientForBed(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                    />
                  )}
                </div>

                {/* Prior Patient Admission History for this bed */}
                {(() => {
                  const pastHistory = getBedPatientHistory(assignBedModal, patients);
                  return (
                    <div className="p-3 rounded-xl bg-hospital-50 border border-hospital-200/90 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-hospital-950 flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5 text-[#39786B]" />
                          <span>Admission History for {assignBedModal.bedNumber}</span>
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-hospital-200 text-hospital-800">
                          {pastHistory.length} Prior {pastHistory.length === 1 ? 'Patient' : 'Patients'}
                        </span>
                      </div>

                      {pastHistory.length === 0 ? (
                        <p className="text-[11px] text-hospital-800 italic">
                          No prior patient history recorded on this bed (Fresh bed).
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                          {pastHistory.slice(0, 5).map(item => (
                            <div key={item.id} className="p-2 rounded-lg bg-white border border-hospital-200/80 text-[11px] flex items-center justify-between gap-2">
                              <div>
                                <span className="font-bold text-hospital-950 block">{item.patientName}</span>
                                <span className="text-[10px] text-hospital-800 font-medium">
                                  {item.admittedAt} {item.dischargedAt ? `• Discharged: ${item.dischargedAt}` : ''}
                                </span>
                              </div>
                              <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                item.status === 'Currently Admitted'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : item.status === 'Transferred'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-gray-100 text-gray-800'
                              }`}>
                                {item.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl btn-zoho-primary text-white font-bold text-xs transition active:scale-[0.98]"
                  >
                    Confirm Bed Admission
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      {/* Transfer Patient Bed Modal */}
      {isTransferModalOpen && transferSourceBed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/15 p-4 overflow-y-auto animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsTransferModalOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#CBD6BA] shadow-2xl p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <div className="flex items-center gap-2">
                <ArrowRight className="w-5 h-5 text-[#1D3B23]" />
                <h3 className="font-display font-extrabold text-base text-[#111D12]">Shift Bed / Ward Transfer</h3>
              </div>
              <button onClick={() => setIsTransferModalOpen(false)} className="text-gray-400 hover:text-black p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAF4] border border-[#CBD6BA] text-xs space-y-1">
              <p><strong className="text-[#1D3B23]">Patient:</strong> {transferSourceBed.patientName}</p>
              <p><strong className="text-[#1D3B23]">Current Bed:</strong> {transferSourceBed.bedNumber} ({transferSourceBed.wardType})</p>
            </div>

            <form onSubmit={handleTransferBedSubmit} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-[#111D12] block mb-1">Select Available Destination Bed *</label>
                <select
                  required
                  value={transferTargetBedId}
                  onChange={e => setTransferTargetBedId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CBD6BA] text-xs font-semibold focus:outline-none focus:border-[#1D3B23]"
                >
                  <option value="">-- Choose destination bed --</option>
                  {beds.filter(b => b.status === 'Available' && b.id !== transferSourceBed.id).map(b => (
                    <option key={b.id} value={b.id}>
                      {b.bedNumber} &bull; {b.wardType} &bull; {b.floor} (₹{b.dailyRate}/day)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-[#111D12] block mb-1">Reason for Ward / Bed Transfer *</label>
                <input
                  type="text"
                  required
                  value={transferReason}
                  onChange={e => setTransferReason(e.target.value)}
                  placeholder="e.g. Step-down from ICU to General Ward"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CBD6BA] text-xs font-semibold focus:outline-none focus:border-[#1D3B23]"
                />
                <div className="flex items-center gap-1.5 flex-wrap pt-1.5">
                  <span className="text-[10px] text-[#2D4530] font-bold">Quick:</span>
                  {[
                    'Step-down from ICU to Ward',
                    'Shifted to ICU (Close monitoring)',
                    'Shifted to HDU',
                    'Isolation protocol',
                    'Patient room upgrade'
                  ].map(r => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setTransferReason(r)}
                      className="text-[10px] bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] font-semibold px-2 py-0.5 rounded-lg border border-[#CBD6BA] transition cursor-pointer"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTransferModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!transferTargetBedId}
                  className="px-4 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#111D12] text-white text-xs font-extrabold shadow-sm disabled:opacity-50"
                >
                  Confirm Bed Shift
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bed Admission History Modal */}
      {historyModalBed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/15 p-4 overflow-y-auto animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHistoryModalBed(null);
          }}
        >
          <div className="w-full max-w-2xl rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] shadow-xs">
                  <History className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display font-extrabold text-lg text-[#111D12]">
                      Bed Admission History &bull; {historyModalBed.bedNumber}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA]">
                      {historyModalBed.wardType}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#2D4530]">
                    {historyModalBed.floor} &bull; Daily Rate: ₹{historyModalBed.dailyRate}/day &bull; Current Status: <strong className="text-[#111D12]">{historyModalBed.status}</strong>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setHistoryModalBed(null)}
                className="text-gray-400 hover:text-black hover:bg-gray-100 rounded-xl p-2 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Occupancy Status Summary */}
            <div className="p-3.5 rounded-2xl bg-[#F8FAF4] border border-[#CBD6BA] flex items-center justify-between gap-3 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#2D4530] block">Current Bed Occupant</span>
                <span className="font-extrabold text-sm text-[#111D12]">
                  {historyModalBed.status === 'Occupied'
                    ? `Occupied by ${historyModalBed.patientName || 'Admitted Patient'}`
                    : `${historyModalBed.status} (Clean & Sanitized)`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {historyModalBed.status === 'Available' && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = historyModalBed;
                      setHistoryModalBed(null);
                      setAssignBedModal(target);
                    }}
                    className="px-3.5 py-1.5 rounded-xl btn-zoho-primary text-white text-xs font-bold transition cursor-pointer shadow-xs"
                  >
                    Admit Patient Now
                  </button>
                )}
              </div>
            </div>

            {/* Chronological History Table */}
            <div>
              <h4 className="text-xs font-extrabold text-[#111D12] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#39786B]" />
                <span>Chronological Inpatient Admissions &amp; Discharges</span>
              </h4>

              {(() => {
                const historyLogs = getBedPatientHistory(historyModalBed, patients);
                if (historyLogs.length === 0) {
                  return (
                    <div className="p-8 text-center bg-[#FDFEFB] rounded-2xl border border-[#CBD6BA]">
                      <p className="text-xs font-bold text-[#2D4530]">No prior admission history recorded on this bed.</p>
                      <p className="text-[11px] text-gray-400 mt-1">This bed has not had any prior recorded inpatient stays.</p>
                    </div>
                  );
                }

                return (
                  <div className="overflow-x-auto rounded-2xl border border-[#CBD6BA] max-h-72 overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#F5F7EC] text-[10px] font-black text-[#2D4530] uppercase tracking-wider border-b border-[#CBD6BA]">
                          <th className="py-2.5 px-3">Patient Name</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Admitted At</th>
                          <th className="py-2.5 px-3">Discharged / Shifted</th>
                          <th className="py-2.5 px-3">Ward / Diagnosis</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#CBD6BA]/40">
                        {historyLogs.map(log => (
                          <tr key={log.id} className="hover:bg-[#FAFBF7]">
                            <td className="py-2.5 px-3 font-bold text-hospital-950">
                              <span>{log.patientName}</span>
                              <span className="block text-[10px] font-mono text-hospital-700">{log.patientId}</span>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                log.status === 'Currently Admitted'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : log.status === 'Transferred'
                                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                                  : 'bg-gray-100 text-gray-800 border-gray-300'
                              }`}>
                                {log.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-hospital-900">
                              {log.admittedAt}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-hospital-800">
                              {log.dischargedAt || (log.status === 'Currently Admitted' ? 'Active Inpatient' : '—')}
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-hospital-800 max-w-xs truncate">
                              {log.diagnosis || log.wardType}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setHistoryModalBed(null)}
                className="px-4 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-bold text-xs transition cursor-pointer shadow-xs"
              >
                Close History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
