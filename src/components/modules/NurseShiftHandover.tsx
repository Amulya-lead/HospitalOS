import React, { useState, useEffect } from 'react';
import {
  FileText,
  Clock,
  Send,
  Search,
  User,
  BedDouble,
  ShieldCheck,
  CheckCircle2,
  Printer,
  RotateCcw,
  Plus,
  AlertCircle,
  Calendar,
  Filter,
  Check,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  X,
  Sliders
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { fetchHandoverNotesFromDb, upsertHandoverNoteInDb } from '../../lib/supabase';
import { InlineFormCustomizer } from '../common/InlineFormCustomizer';
import { printTabularReport } from '../../lib/printTabular';

export interface ShiftHandoverNote {
  id: string;
  patientName: string;
  bedNumber: string;
  ward?: string;
  shift: 'Morning Shift (08:00 - 16:00)' | 'Evening Shift (16:00 - 00:00)' | 'Night Shift (00:00 - 08:00)';
  outgoingNurse: string;
  incomingNurse?: string;
  currentCondition: string; // Plain language: How is the patient feeling right now?
  medicalBackground?: string; // Plain language: Admission reason & history
  vitalsAndObservations: string; // Plain language: BP, Pulse, Temp, Oxygen, IV
  instructionsForNextShift: string; // Plain language: What must the next nurse do?
  timestamp: string;
  customFields?: Record<string, any>;
}

const DEFAULT_HANDOVER_NOTES: ShiftHandoverNote[] = [
  {
    id: 'handover-1',
    patientName: 'Uday',
    bedNumber: 'ICU-102',
    ward: 'Intensive Care Unit (ICU)',
    shift: 'Morning Shift (08:00 - 16:00)',
    outgoingNurse: 'Sister Anita Roy, RN',
    incomingNurse: 'Sister Geeta, RN',
    currentCondition: 'Patient awake and stable. Acute respiratory infection fever is reducing.',
    medicalBackground: 'Admitted yesterday with high fever and cough. Started on IV antibiotics.',
    vitalsAndObservations: 'BP: 120/80 mmHg, Pulse: 76 bpm, Temp: 98.6°F, SpO2: 98% on room air.',
    instructionsForNextShift: 'Check 2:00 PM vitals, monitor breath sounds, and confirm evening chest X-Ray order.',
    timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ')
  },
  {
    id: 'handover-2',
    patientName: 'Priya Sharma',
    bedNumber: 'WAR-204',
    ward: 'General Ward',
    shift: 'Evening Shift (16:00 - 00:00)',
    outgoingNurse: 'Staff Nurse Geeta',
    incomingNurse: 'Night Nurse Sunita',
    currentCondition: 'Post-op Day 1 laparoscopic surgery. Alert and taking clear liquids comfortably.',
    medicalBackground: 'Allergic to penicillin. Surgical dressing is clean and dry.',
    vitalsAndObservations: 'Pain level 2/10. Vitals stable: BP 118/76, Pulse 72 bpm, Temp 98.2°F.',
    instructionsForNextShift: 'Maintain IV fluids at 75ml/hr. Re-check surgical dressing and pain score at midnight.',
    timestamp: new Date(Date.now() - 3600000 * 5).toISOString().slice(0, 16).replace('T', ' ')
  }
];

export const NurseShiftHandover: React.FC = () => {
  const {
    currentUser,
    currentRole,
    patients,
    currentTenant,
    getFieldsForForm,
    dynamicFormFields
  } = useHospitalOS();
  const currentTenantId = currentTenant?.id || 'hosp-default';
  const tenantSbarKey = `hospital_nursing_sbar_handoffs__${currentTenantId}`;

  // Load handovers from localStorage (scoped per tenant)
  const [notes, setNotes] = useState<ShiftHandoverNote[]>(() => {
    try {
      const saved = localStorage.getItem(tenantSbarKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item: any) => ({
            id: item.id || 'h-' + Date.now(),
            patientName: item.patientName || 'Inpatient',
            bedNumber: item.bedNumber || 'Ward',
            ward: item.ward || 'Inpatient Ward',
            shift: item.shift?.includes('Morning')
              ? 'Morning Shift (08:00 - 16:00)'
              : item.shift?.includes('Evening')
              ? 'Evening Shift (16:00 - 00:00)'
              : 'Night Shift (00:00 - 08:00)',
            outgoingNurse: item.outgoingNurse || item.nurseName || 'On-Duty Nurse',
            incomingNurse: item.incomingNurse || '',
            currentCondition: item.currentCondition || item.situation || 'Patient clinically stable.',
            medicalBackground: item.medicalBackground || item.background || '',
            vitalsAndObservations: item.vitalsAndObservations || item.assessment || 'Vitals within normal limits.',
            instructionsForNextShift: item.instructionsForNextShift || item.recommendation || 'Continue routine care.',
            timestamp: item.timestamp || new Date().toISOString().slice(0, 16).replace('T', ' ')
          }));
        }
      }
    } catch (e) {
      console.error('Error loading handover notes:', e);
    }
    return [];
  });

  // Reload tenant-scoped handover notes when active hospital switches
  useEffect(() => {
    try {
      const saved = localStorage.getItem(tenantSbarKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setNotes(parsed);
          return;
        }
      }
    } catch (e) {
      console.error('Error reloading handover notes:', e);
    }
    setNotes([]);
  }, [tenantSbarKey]);

  // Cloud Hydration for Multi-Computer Sync
  useEffect(() => {
    if (!currentTenantId) return;
    fetchHandoverNotesFromDb(currentTenantId).then(cloudNotes => {
      if (cloudNotes && cloudNotes.length > 0) {
        setNotes(prev => {
          const map = new Map(prev.map(n => [n.id, n]));
          cloudNotes.forEach(cn => map.set(cn.id, cn as any));
          return Array.from(map.values());
        });
      }
    }).catch(() => {});
  }, [currentTenantId]);

  // Track expanded accordion/dropdown IDs
  const [expandedNoteIds, setExpandedNoteIds] = useState<Record<string, boolean>>({
    'handover-1': true // First one expanded by default for easy viewing
  });

  const toggleExpand = (id: string) => {
    setExpandedNoteIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Sync across tabs/windows
  useEffect(() => {
    const handleStorageChange = () => {
      try {
        const saved = localStorage.getItem(tenantSbarKey);
        if (saved) setNotes(JSON.parse(saved));
      } catch (e) {}
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('sbar_notes_updated', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('sbar_notes_updated', handleStorageChange);
    };
  }, [tenantSbarKey]);

  const saveNotes = (updated: ShiftHandoverNote[]) => {
    setNotes(updated);
    try {
      localStorage.setItem(tenantSbarKey, JSON.stringify(updated));
      window.dispatchEvent(new Event('sbar_notes_updated'));
      if (updated[0] && currentTenantId) {
        upsertHandoverNoteInDb(updated[0], currentTenantId);
      }
    } catch (e) {
      console.error('Error saving handover notes:', e);
    }
  };

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Modal State for adding new note
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);

  // Dynamic Custom Form Fields
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const activeCustomFields = React.useMemo(() => {
    return getFieldsForForm ? getFieldsForForm('nurse_shift_handover').filter(f => !f.isSystemDefault && f.isVisible) : [];
  }, [getFieldsForForm, dynamicFormFields]);

  // Synchronized field policy helpers from Admin Dynamic Form Studio
  const isHandoverFieldMandatory = (fieldName: string): boolean => {
    const f = dynamicFormFields.find(
      field => field.formId === 'nurse_shift_handover' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isCompulsory : false;
  };

  // Form State
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [patientName, setPatientName] = useState<string>('');
  const [bedNumber, setBedNumber] = useState<string>('');
  const [ward, setWard] = useState<string>('Intensive Care Unit (ICU)');
  const [shift, setShift] = useState<ShiftHandoverNote['shift']>('Morning Shift (08:00 - 16:00)');
  const [outgoingNurse, setOutgoingNurse] = useState<string>(currentUser?.name || '');
  const [incomingNurse, setIncomingNurse] = useState<string>('');
  const [currentCondition, setCurrentCondition] = useState('');
  const [medicalBackground, setMedicalBackground] = useState('');
  const [vitalsAndObservations, setVitalsAndObservations] = useState('');
  const [instructionsForNextShift, setInstructionsForNextShift] = useState('');

  // Filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [shiftFilter, setShiftFilter] = useState<string>('ALL');

  // Admitted inpatients list for dropdown
  const admittedPatients = patients.filter(p => p.status === 'Admitted' || p.status === 'In Emergency');

  // When patient dropdown selection changes
  const handleSelectPatientDropdown = (pId: string) => {
    setSelectedPatientId(pId);
    const target = patients.find(p => p.id === pId);
    if (target) {
      setPatientName(target.name);
      setBedNumber(target.assignedBed || 'Ward Bed');
      setWard(target.ward || 'General Ward');
      if (target.chronicConditions && target.chronicConditions.length > 0) {
        setMedicalBackground(`Admitted under ${target.assignedDoctorName || 'Duty Doctor'}. History: ${target.chronicConditions.join(', ')}.`);
      } else {
        setMedicalBackground(`Admitted under ${target.assignedDoctorName || 'Duty Doctor'}.`);
      }
      if (target.vitals) {
        setVitalsAndObservations(`BP: ${target.vitals.bloodPressure || '120/80'}, Pulse: ${target.vitals.pulseRate || 72} bpm, Temp: ${target.vitals.temperature || '98.6°F'}, Oxygen: ${target.vitals.spO2 || 99}%.`);
      }
    }
  };

  // Submit Handover Note
  const handleSubmitHandover = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCondition.trim()) {
      showToast('Please enter the patient current condition.');
      return;
    }

    // Validate any custom compulsory fields
    for (const cf of activeCustomFields) {
      if (cf.isCompulsory && (!customFieldValues[cf.fieldName] || String(customFieldValues[cf.fieldName]).trim() === '')) {
        alert(`"${cf.label}" is required by nursing handover policy.`);
        return;
      }
    }

    const newNote: ShiftHandoverNote = {
      id: 'handover-' + Date.now(),
      patientName: patientName.trim() || 'Inpatient',
      bedNumber: bedNumber.trim() || 'Ward Bed',
      ward: ward.trim() || 'General Ward',
      shift,
      outgoingNurse: outgoingNurse.trim() || 'On-Duty Nurse',
      incomingNurse: incomingNurse.trim() || undefined,
      currentCondition: currentCondition.trim(),
      medicalBackground: medicalBackground.trim() || undefined,
      vitalsAndObservations: vitalsAndObservations.trim() || 'Vitals stable on this shift.',
      instructionsForNextShift: instructionsForNextShift.trim() || 'Continue regular medication and observations.',
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
      customFields: Object.keys(customFieldValues).length > 0 ? { ...customFieldValues } : undefined
    };

    const updated = [newNote, ...notes];
    saveNotes(updated);
    setExpandedNoteIds(prev => ({ ...prev, [newNote.id]: true }));
    setIsAddModalOpen(false);
    showToast(`Handover recorded for ${newNote.patientName} (${newNote.bedNumber})`);

    // Reset fields
    setSelectedPatientId('');
    setPatientName('');
    setBedNumber('');
    setCurrentCondition('');
    setMedicalBackground('');
    setVitalsAndObservations('');
    setInstructionsForNextShift('');
    setIncomingNurse('');
    setCustomFieldValues({});
  };

  // Filtered Notes
  const filteredNotes = notes.filter(note => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      note.patientName.toLowerCase().includes(query) ||
      note.bedNumber.toLowerCase().includes(query) ||
      note.outgoingNurse.toLowerCase().includes(query) ||
      (note.incomingNurse && note.incomingNurse.toLowerCase().includes(query)) ||
      note.currentCondition.toLowerCase().includes(query);

    const matchesShift =
      shiftFilter === 'ALL' || note.shift.startsWith(shiftFilter);

    return matchesSearch && matchesShift;
  });

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#1D3B23] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 border-2 border-[#CBD6BA] animate-in fade-in slide-in-from-top-4 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span className="text-xs font-bold">{toastMessage}</span>
        </div>
      )}

      {/* Clean Modern Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#CBD6BA]">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-[#E5E8CE] border border-[#CBD6BA] text-[10px] font-black uppercase tracking-wider text-[#1D3B23] mb-1.5">
            <FileText className="w-3.5 h-3.5 text-[#1D3B23]" />
            <span>Nurse Shift Handover &bull; Daily Ward Protocol</span>
          </div>
          <h2 className="font-display text-2xl font-black text-[#111D12] tracking-tight">
            Nurse Shift Handover Notes
          </h2>
          <p className="text-xs text-[#2D4530]">
            Clear handover communication and instructions between outgoing and incoming nursing shifts.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black transition flex items-center gap-2 shadow-sm cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>+ Record Handover Note</span>
          </button>

          <button
            type="button"
            onClick={() => {
              printTabularReport({
                hospitalName: currentTenant?.name || 'HospitalOS',
                title: 'Nurse SBAR Shift Handover Log',
                subtitle: `Shift Filter: ${shiftFilter}`,
                columns: [
                  { label: 'Patient', width: '18%' },
                  { label: 'Bed / Ward', width: '12%' },
                  { label: 'Shift', width: '16%' },
                  { label: 'Outgoing Nurse', width: '15%' },
                  { label: 'Incoming Nurse', width: '15%' },
                  { label: 'Condition', width: '12%' },
                  { label: 'Next Shift Instructions', width: '12%' }
                ],
                rows: filteredNotes.map(n => [
                  n.patientName,
                  `${n.bedNumber}${n.ward ? ` (${n.ward})` : ''}`,
                  n.shift,
                  n.outgoingNurse,
                  n.incomingNurse || '—',
                  n.currentCondition,
                  n.instructionsForNextShift
                ])
              });
            }}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F5F7EC] text-[#1D3B23] border border-[#CBD6BA] text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Log</span>
          </button>
        </div>
      </div>

      {/* Filter Bar with Dropdowns and Search */}
      <div className="bg-white rounded-2xl border-2 border-[#CBD6BA] p-3 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#2D4530]" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full h-9 bg-[#F5F7EC] rounded-xl pl-9 pr-3 text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] border border-[#CBD6BA]"
          />
        </div>

        {/* Shift Dropdown Filter */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-bold text-[#111D12] whitespace-nowrap flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-[#1D3B23]" />
            <span>Duty Shift:</span>
          </span>
          <select
            value={shiftFilter}
            onChange={e => setShiftFilter(e.target.value)}
            className="h-9 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] cursor-pointer shadow-xs"
          >
            <option value="ALL">All Duty Shifts ({notes.length})</option>
            <option value="Morning">Morning Shift (08:00 - 16:00)</option>
            <option value="Evening">Evening Shift (16:00 - 00:00)</option>
            <option value="Night">Night Shift (00:00 - 08:00)</option>
          </select>
        </div>
      </div>

      {/* Inline Record Handover Form: No backdrop, No blur, 100% natural scrolling */}
      {isAddModalOpen && (
        <div className="bg-white rounded-3xl border-2 border-[#1D3B23] shadow-md p-5 sm:p-6 space-y-4 animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Form Header */}
          <div className="flex items-center justify-between pb-3 border-b-2 border-[#CBD6BA]">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#1D3B23] text-white flex items-center justify-center shadow-xs">
                <Plus className="w-5 h-5 text-[#E5E8CE]" />
              </div>
              <div>
                <h3 className="font-display font-black text-base text-[#111D12]">
                  Record Shift Handover Note
                </h3>
                <p className="text-[11px] text-[#2D4530] font-medium">
                  Quickly log patient status and instructions for the incoming nurse
                </p>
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
                onClick={() => setIsAddModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-[#F5F7EC] hover:bg-[#E5E8CE] text-[#111D12] flex items-center justify-center font-bold text-sm cursor-pointer transition"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Inline Form Customizer: Only accessible in Admin portal */}
          {currentRole === 'admin' && (
            <InlineFormCustomizer
              formId="nurse_shift_handover"
              isOpen={isCustomizerOpen}
              onClose={() => setIsCustomizerOpen(false)}
              accentTitle="Shift Handover Form Format"
            />
          )}

          <form onSubmit={handleSubmitHandover} className="space-y-3.5 text-xs">
            {/* Select Patient Dropdown */}
            <div className="space-y-1">
              <label className="font-bold text-[#111D12] block">Select Inpatient (From Ward) *</label>
              <select
                value={selectedPatientId}
                onChange={e => handleSelectPatientDropdown(e.target.value)}
                className="w-full h-10 bg-[#F5F7EC] border-2 border-[#CBD6BA] rounded-xl px-3 font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] cursor-pointer"
              >
                <option value="">-- Choose Admitted Patient --</option>
                {admittedPatients.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} — Bed: {p.assignedBed || 'Ward'} ({p.ward || 'Inpatient'})
                  </option>
                ))}
              </select>
            </div>

            {/* Patient Name and Bed Number (Auto-filled or editable) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Patient Name *</label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={e => setPatientName(e.target.value)}
                  className="w-full h-9 bg-white border border-[#CBD6BA] rounded-xl px-3 font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Bed / Ward *</label>
                <input
                  type="text"
                  required
                  value={bedNumber}
                  onChange={e => setBedNumber(e.target.value)}
                  className="w-full h-9 bg-white border border-[#CBD6BA] rounded-xl px-3 font-mono font-bold text-[#1D3B23] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>
            </div>

            {/* Duty Shift & Outgoing Nurse */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Duty Shift *</label>
                <select
                  value={shift}
                  onChange={e => setShift(e.target.value as ShiftHandoverNote['shift'])}
                  className="w-full h-9 bg-white border border-[#CBD6BA] rounded-xl px-2.5 font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] cursor-pointer"
                >
                  <option value="Morning Shift (08:00 - 16:00)">Morning (08:00 - 16:00)</option>
                  <option value="Evening Shift (16:00 - 00:00)">Evening (16:00 - 00:00)</option>
                  <option value="Night Shift (00:00 - 08:00)">Night (00:00 - 08:00)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Outgoing Nurse *</label>
                <input
                  type="text"
                  required
                  value={outgoingNurse}
                  onChange={e => setOutgoingNurse(e.target.value)}
                  className="w-full h-9 bg-white border border-[#CBD6BA] rounded-xl px-3 font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>
            </div>

            {/* Incoming Nurse */}
            <div className="space-y-1">
              <label className="font-bold text-[#111D12] block">Incoming Nurse (Taking over shift)</label>
              <input
                type="text"
                value={incomingNurse}
                onChange={e => setIncomingNurse(e.target.value)}
                className="w-full h-9 bg-white border border-[#CBD6BA] rounded-xl px-3 font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
              />
            </div>

            {/* Simple Handover Notes */}
            <div className="space-y-3 pt-1">
              <div className="space-y-1">
                <label className="font-black text-[#1D3B23] block">
                  1. Patient Current Condition *
                </label>
                <input
                  type="text"
                  required
                  value={currentCondition}
                  onChange={e => setCurrentCondition(e.target.value)}
                  className="w-full h-9 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-black text-[#1D3B23] block">
                  2. Instructions &amp; Next Steps for Shift *
                </label>
                <input
                  type="text"
                  required
                  value={instructionsForNextShift}
                  onChange={e => setInstructionsForNextShift(e.target.value)}
                  className="w-full h-9 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#2D4530] block">
                  3. Vitals &amp; Observations
                </label>
                <input
                  type="text"
                  value={vitalsAndObservations}
                  onChange={e => setVitalsAndObservations(e.target.value)}
                  className="w-full h-9 bg-white border border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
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

            {/* Action Buttons */}
            <div className="flex justify-end gap-2 pt-2 border-t border-[#CBD6BA]">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#CBD6BA] text-xs font-bold text-[#2D4530] hover:bg-[#F5F7EC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black shadow-sm transition active:scale-95 cursor-pointer flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Save Handover Note</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Handover Notes Accordion / Dropdown Display */}
      <div className="space-y-3">
        {filteredNotes.length === 0 ? (
          <div className="bg-white rounded-3xl border-2 border-[#CBD6BA] p-12 text-center space-y-3 shadow-xs">
            <FileText className="w-12 h-12 text-[#CBD6BA] mx-auto" />
            <h3 className="font-display font-black text-base text-[#111D12]">
              No Shift Handover Notes Found
            </h3>
            <p className="text-xs text-[#2D4530] max-w-sm mx-auto">
              There are no handover records matching your search or shift filter. Click "+ Record Handover Note" above to write a new one.
            </p>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#1D3B23] text-white text-xs font-bold hover:bg-[#122617] transition cursor-pointer shadow-xs"
            >
              + Record Handover Note
            </button>
          </div>
        ) : (
          filteredNotes.map(note => {
            const isExpanded = !!expandedNoteIds[note.id];
            const isMorning = note.shift.includes('Morning');
            const isEvening = note.shift.includes('Evening');

            return (
              <div
                key={note.id}
                className="bg-white rounded-2xl border-2 border-[#CBD6BA] shadow-xs overflow-hidden transition hover:border-[#1D3B23]/40"
              >
                {/* Collapsed Top Bar: Perfectly Aligned Dropdown Header */}
                <div
                  onClick={() => toggleExpand(note.id)}
                  className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-[#F5F7EC]/50 transition select-none"
                >
                  {/* Left: Patient, Bed, Shift Badge */}
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="w-9 h-9 rounded-xl bg-[#1D3B23] text-white flex items-center justify-center font-bold text-xs flex-shrink-0 shadow-xs">
                      <User className="w-4 h-4 text-[#E5E8CE]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-black text-sm text-[#111D12]">
                          {note.patientName}
                        </span>
                        <span className="font-mono text-[11px] font-black bg-[#E5E8CE] text-[#1D3B23] px-2.5 py-0.5 rounded-md border border-[#CBD6BA]">
                          {note.bedNumber}
                        </span>
                        <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
                          isMorning
                            ? 'bg-amber-50 text-amber-900 border-amber-300'
                            : isEvening
                            ? 'bg-indigo-50 text-indigo-900 border-indigo-300'
                            : 'bg-purple-50 text-purple-900 border-purple-300'
                        }`}>
                          {note.shift}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#2D4530] font-medium mt-0.5 truncate max-w-md">
                        {note.currentCondition}
                      </p>
                    </div>
                  </div>

                  {/* Right: Nurse Sign-off, Time, and Dropdown Toggle */}
                  <div className="flex items-center gap-3 sm:gap-4 flex-shrink-0 self-end sm:self-auto">
                    <div className="text-right hidden md:block">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#111D12]">
                        <span>{note.outgoingNurse}</span>
                        {note.incomingNurse && (
                          <>
                            <ArrowRight className="w-3 h-3 text-[#1D3B23]" />
                            <span className="text-[#1D3B23]">{note.incomingNurse}</span>
                          </>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-[#2D4530]">
                        {note.timestamp}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="px-2.5 py-1.5 rounded-xl bg-[#F5F7EC] hover:bg-[#E5E8CE] text-[#1D3B23] text-xs font-bold flex items-center gap-1.5 transition border border-[#CBD6BA]"
                    >
                      <span>{isExpanded ? 'Hide Details' : 'View Details'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Details Body: Simple Plain Terms */}
                {isExpanded && (
                  <div className="p-4 sm:p-5 bg-[#FDFEFB] border-t-2 border-[#CBD6BA] space-y-3.5 animate-in fade-in duration-150">
                    {/* Nurse Handover Attribution Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F5F7EC] px-3.5 py-2 rounded-xl border border-[#CBD6BA] text-xs">
                      <div className="flex items-center gap-2 flex-wrap text-[#111D12]">
                        <span><strong>Outgoing Nurse:</strong> {note.outgoingNurse}</span>
                        {note.incomingNurse && (
                          <>
                            <span className="text-[#CBD6BA]">&bull;</span>
                            <span><strong>Incoming Nurse (Receiving Duty):</strong> {note.incomingNurse}</span>
                          </>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-[#2D4530] font-semibold">
                        Recorded on: {note.timestamp}
                      </span>
                    </div>

                    {/* Simple Plain-English Details Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      {/* Current Patient Condition */}
                      <div className="p-3.5 rounded-2xl bg-white border border-[#CBD6BA] space-y-1">
                        <span className="font-black text-[#1D3B23] text-[11px] uppercase tracking-wide flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-600" />
                          <span>Patient Current Condition</span>
                        </span>
                        <p className="text-[#111D12] font-semibold leading-relaxed pt-0.5">
                          {note.currentCondition}
                        </p>
                      </div>

                      {/* Instructions for Next Nurse */}
                      <div className="p-3.5 rounded-2xl bg-[#E5E8CE]/40 border-2 border-[#1D3B23]/25 space-y-1">
                        <span className="font-black text-[#1D3B23] text-[11px] uppercase tracking-wide flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-amber-600" />
                          <span>Instructions &amp; Next Steps for Shift</span>
                        </span>
                        <p className="text-[#111D12] font-bold leading-relaxed pt-0.5">
                          {note.instructionsForNextShift}
                        </p>
                      </div>

                      {/* Vitals & Observations */}
                      <div className="p-3.5 rounded-2xl bg-white border border-[#CBD6BA] space-y-1">
                        <span className="font-black text-[#2D4530] text-[11px] uppercase tracking-wide flex items-center gap-1.5">
                          <Clock className="w-3 h-3 text-[#1D3B23]" />
                          <span>Vitals &amp; Observations</span>
                        </span>
                        <p className="text-[#111D12] font-medium leading-relaxed pt-0.5 font-mono">
                          {note.vitalsAndObservations}
                        </p>
                      </div>

                      {/* Medical Background */}
                      <div className="p-3.5 rounded-2xl bg-white border border-[#CBD6BA] space-y-1">
                        <span className="font-black text-[#2D4530] text-[11px] uppercase tracking-wide flex items-center gap-1.5">
                          <BedDouble className="w-3 h-3 text-[#1D3B23]" />
                          <span>Medical Background &amp; Ward Info</span>
                        </span>
                        <p className="text-[#111D12] font-medium leading-relaxed pt-0.5">
                          {note.medicalBackground || `Admitted to ${note.ward || 'Ward'} (${note.bedNumber}).`}
                        </p>
                      </div>

                      {/* Institutional Custom Fields */}
                      {note.customFields && Object.keys(note.customFields).length > 0 && (
                        <div className="p-3.5 rounded-2xl bg-[#F4F7EE] border border-[#CBD6BA] space-y-2">
                          <span className="font-black text-[#1D3B23] text-[11px] uppercase tracking-wide flex items-center gap-1.5">
                            <Sliders className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Additional Institutional Shift Data</span>
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-0.5">
                            {Object.entries(note.customFields).map(([k, v]) => (
                              <div key={k} className="p-2 rounded-xl bg-white border border-[#CBD6BA] text-xs">
                                <span className="text-[10px] text-[#2D4530] font-bold block capitalize">{k.replace(/_/g, ' ')}</span>
                                <span className="font-mono font-bold text-[#111D12]">{String(v || 'N/A')}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
