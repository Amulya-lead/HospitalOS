import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Stethoscope,
  Search,
  UserCheck,
  Clock,
  Building2,
  Phone,
  Users,
  CalendarCheck,
  X,
  Trash2,
  CheckCircle2,
  FileText,
  Plus,
  Printer,
  Pill,
  Download,
  ShieldCheck,
  Activity,
  Heart,
  ChevronRight,
  ChevronDown,
  AlertTriangle,
  FlaskConical,
  Sliders,
  MessageCircle
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { StaffEmployee, Patient } from '../../types';
import { STANDARD_DEPARTMENTS } from '../../data/hospitalConstants';
import { InlineFormCustomizer } from '../common/InlineFormCustomizer';
import { printTabularReport } from '../../lib/printTabular';
import { sharePdfToWhatsApp } from '../../lib/pdfGenerator';

const DOC_CARD_THEMES = [
  'bg-[#1D4840]',
  'bg-[#39786B]',
  'bg-hospital-700'
];

export interface PrescribedDrugItem {
  id: string;
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface PrescriptionSlip {
  id: string;
  patientId: string;
  patientName: string;
  patientAge: string | number;
  patientGender: string;
  doctorId: string;
  doctorName: string;
  doctorDesignation: string;
  department: string;
  date: string;
  diagnosis: string;
  vitalsSummary?: string;
  medicines: PrescribedDrugItem[];
  dietaryAdvice: string;
  followUp: string;
  customFields?: Record<string, any>;
}

const STORAGE_KEY_PRESCRIPTIONS = 'hospital_os_doctor_prescriptions';

export const DoctorManagement: React.FC = () => {
  const {
    staff,
    patients,
    removeStaffMember,
    updatePatient,
    currentTenant,
    setActiveModule,
    currentUser,
    currentRole,
    getAllowedModulesForRole,
    addLabTest,
    getFieldsForForm,
    dynamicFormFields
  } = useHospitalOS();
  const allowedModules = getAllowedModulesForRole(currentRole);

  // Dynamic Custom Form Fields for Prescription (Configured via Admin Studio)
  const [rxCustomFieldValues, setRxCustomFieldValues] = useState<Record<string, any>>({});
  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
  const activeRxCustomFields = useMemo(() => {
    return getFieldsForForm ? getFieldsForForm('doctor_prescription').filter(f => !f.isSystemDefault && f.isVisible) : [];
  }, [getFieldsForForm, dynamicFormFields]);

  // Synchronized field policy helpers from Admin Dynamic Form Studio
  const isRxFieldMandatory = (fieldName: string): boolean => {
    const f = dynamicFormFields.find(
      field => field.formId === 'doctor_prescription' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isCompulsory : false;
  };

  const isRxFieldVisible = (fieldName: string): boolean => {
    const f = dynamicFormFields.find(
      field => field.formId === 'doctor_prescription' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isVisible : true;
  };

  const [expandedRxIds, setExpandedRxIds] = useState<Record<string, boolean>>({});
  const [showPhysiciansDirectory, setShowPhysiciansDirectory] = useState(false);
  const toggleRxDropdown = (id: string) => {
    setExpandedRxIds(prev => ({ ...prev, [id]: !prev[id] }));
  };
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Connected Lab Test Requisition state
  const [orderLabTestWithRx, setOrderLabTestWithRx] = useState(false);
  const [selectedLabPanel, setSelectedLabPanel] = useState('Complete Blood Count (CBC)');

  // Prescription modal states
  const [isWritePrescriptionOpen, setIsWritePrescriptionOpen] = useState(false);
  const [viewingPrescription, setViewingPrescription] = useState<PrescriptionSlip | null>(null);

  const tenantRxKey = `${STORAGE_KEY_PRESCRIPTIONS}__${currentTenant?.id || 'default'}`;
  const loadedTenantRxKeyRef = useRef<string>(tenantRxKey);

  // Prescriptions list state with persistence (strictly scoped per tenant, no mock seed data)
  const [prescriptions, setPrescriptions] = useState<PrescriptionSlip[]>(() => {
    try {
      const saved = localStorage.getItem(tenantRxKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Filter out legacy mock seed prescription
          return parsed.filter(rx => rx && rx.id !== 'RX-82914');
        }
      }
    } catch (e) {
      console.warn('Failed reading prescriptions from localStorage', e);
    }
    return [];
  });

  // Reload prescriptions when active hospital tenant switches
  useEffect(() => {
    loadedTenantRxKeyRef.current = tenantRxKey;
    try {
      const saved = localStorage.getItem(tenantRxKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setPrescriptions(parsed.filter(rx => rx && rx.id !== 'RX-82914'));
          return;
        }
      }
    } catch (e) {
      console.warn('Failed reloading prescriptions from localStorage', e);
    }
    setPrescriptions([]);
  }, [tenantRxKey]);

  // Sync prescriptions to tenant-scoped localStorage
  useEffect(() => {
    if (loadedTenantRxKeyRef.current !== tenantRxKey) return;
    try {
      localStorage.setItem(tenantRxKey, JSON.stringify(prescriptions));
    } catch (e) {
      console.warn('Failed saving prescriptions', e);
    }
  }, [prescriptions, tenantRxKey]);

  // Form State for Writing Prescription (Starts clean with zero autofill)
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [rxDiagnosis, setRxDiagnosis] = useState('');
  const [rxDepartment, setRxDepartment] = useState('Cardiology');
  const [rxDietAdvice, setRxDietAdvice] = useState('');
  const [rxFollowUp, setRxFollowUp] = useState('');
  const [rxMedicines, setRxMedicines] = useState<PrescribedDrugItem[]>([
    {
      id: 'med-' + Date.now(),
      medicineName: '',
      dosage: '',
      frequency: '1-0-1 (After Food)',
      duration: '',
      instructions: ''
    }
  ]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const doctorList = useMemo(
    () => staff.filter(s => s.role === 'doctor'),
    [staff]
  );

  const activeDoctorStaff = useMemo(() => {
    return doctorList.find(d => d.name === currentUser.name || d.id === currentUser.id);
  }, [doctorList, currentUser]);

  const defaultDoctorDept = useMemo(() => {
    if (currentUser.department && currentUser.department !== 'Hospital Administration & Governance' && currentUser.department !== 'General') {
      return currentUser.department;
    }
    return activeDoctorStaff?.department || 'Cardiology';
  }, [currentUser, activeDoctorStaff]);

  // Set default rxDepartment whenever doctor identity or department initializes
  useEffect(() => {
    if (defaultDoctorDept) {
      setRxDepartment(defaultDoctorDept);
    }
  }, [defaultDoctorDept]);

  const departments = useMemo(() => {
    const fromDocs = doctorList.map(d => d.department).filter(Boolean);
    const set = new Set(['ALL', ...STANDARD_DEPARTMENTS, ...fromDocs]);
    return Array.from(set);
  }, [doctorList]);

  // Department Isolation:
  // If logged in as Doctor or a department filter chip is chosen, isolate view to that department.
  // For example, a Cardiology doctor only sees Cardiology patients and Cardiology prescriptions.
  const effectiveDoctorDept = useMemo(() => {
    if (selectedDept !== 'ALL') return selectedDept;
    if (currentRole === 'doctor' || currentUser.role === 'doctor') {
      return defaultDoctorDept;
    }
    return 'ALL';
  }, [selectedDept, currentRole, currentUser.role, defaultDoctorDept]);

  // Patients eligible for prescription under this doctor/department:
  // If a patient was previously filled or registered under Cardiology, only Cardiology doctor sees them.
  // Unassigned new patients without any department history can also be diagnosed.
  const eligiblePatientsForRx = useMemo(() => {
    if (effectiveDoctorDept === 'ALL') return patients;
    const targetDept = effectiveDoctorDept.toLowerCase();

    return patients.filter(p => {
      // 1. Patient directly assigned to this department
      if (p.department) {
        return p.department.toLowerCase().includes(targetDept);
      }
      // 2. Patient has prescription filled under this department
      const hasRxInDept = prescriptions.some(
        rx => rx.patientId === p.id && (rx.department || '').toLowerCase().includes(targetDept)
      );
      if (hasRxInDept) return true;
      // 3. Patient assigned to a doctor of this department
      if (p.assignedDoctorName) {
        const doc = doctorList.find(d => d.name.toLowerCase() === p.assignedDoctorName.toLowerCase());
        if (doc && doc.department.toLowerCase().includes(targetDept)) return true;
      }
      // 4. Fresh unassigned patient with no prior departmental history
      const hasAnyDepartmentHistory = Boolean(
        p.department || prescriptions.some(rx => rx.patientId === p.id)
      );
      return !hasAnyDepartmentHistory;
    });
  }, [patients, effectiveDoctorDept, prescriptions, doctorList]);

  const assignedCountByDocId = useMemo(() => {
    const counts = new Map<string, number>();
    const lowerDoctors = doctorList.map(d => ({ id: d.id, nameLower: d.name.toLowerCase() }));

    for (const p of patients) {
      if (p.assignedDoctorId) {
        counts.set(p.assignedDoctorId, (counts.get(p.assignedDoctorId) || 0) + 1);
      }
      if (p.assignedDoctorName) {
        const ptDocLower = p.assignedDoctorName.toLowerCase();
        for (const d of lowerDoctors) {
          if (d.id !== p.assignedDoctorId && ptDocLower.includes(d.nameLower)) {
            counts.set(d.id, (counts.get(d.id) || 0) + 1);
          }
        }
      }
    }
    return counts;
  }, [patients, doctorList]);

  const filteredDoctors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return doctorList.filter(doc => {
      const matchesSearch =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        doc.designation.toLowerCase().includes(q) ||
        doc.department.toLowerCase().includes(q);
      const matchesDept = selectedDept === 'ALL' || doc.department === selectedDept;
      return matchesSearch && matchesDept;
    });
  }, [doctorList, search, selectedDept]);

  const filteredPrescriptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prescriptions.filter(rx => {
      // Department Isolation: Only show prescriptions belonging to the doctor's department (e.g. Cardiology)
      if (effectiveDoctorDept !== 'ALL') {
        const rxDept = (rx.department || '').toLowerCase();
        const targetDept = effectiveDoctorDept.toLowerCase();
        if (!rxDept.includes(targetDept) && !targetDept.includes(rxDept)) {
          return false;
        }
      }

      if (!q) return true;
      return (
        rx.id.toLowerCase().includes(q) ||
        rx.patientName.toLowerCase().includes(q) ||
        rx.diagnosis.toLowerCase().includes(q) ||
        rx.doctorName.toLowerCase().includes(q) ||
        (rx.department && rx.department.toLowerCase().includes(q))
      );
    });
  }, [prescriptions, search, effectiveDoctorDept]);

  // Handle adding another medicine row
  const handleAddMedicineRow = () => {
    setRxMedicines(prev => [
      ...prev,
      {
        id: 'med-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
        medicineName: '',
        dosage: '',
        frequency: '1-0-1 (After Food)',
        duration: '',
        instructions: ''
      }
    ]);
  };

  // Handle removing medicine row
  const handleRemoveMedicineRow = (id: string) => {
    if (rxMedicines.length === 1) {
      showToast('Prescription must have at least one medicine.');
      return;
    }
    setRxMedicines(prev => prev.filter(m => m.id !== id));
  };

  // Handle medicine field update
  const handleUpdateMedicine = (id: string, field: keyof PrescribedDrugItem, value: string) => {
    setRxMedicines(prev =>
      prev.map(m => (m.id === id ? { ...m, [field]: value } : m))
    );
  };

  // Submit Prescription
  const handleCreatePrescriptionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetPatient = eligiblePatientsForRx.find(p => p.id === selectedPatientId) || patients.find(p => p.id === selectedPatientId) || eligiblePatientsForRx[0] || patients[0];
    if (!targetPatient) {
      showToast('Please select a registered patient.');
      return;
    }

    if (!rxDiagnosis.trim()) {
      showToast('Please enter a clinical diagnosis.');
      return;
    }

    const validMedicines = rxMedicines.filter(m => m.medicineName.trim());
    if (validMedicines.length === 0) {
      showToast('Please prescribe at least one valid medication name.');
      return;
    }

    // Dynamic Form Mandatory System Field Validations
    if (isRxFieldMandatory('dietAdvice') && !rxDietAdvice.trim()) {
      showToast('Dietary & Lifestyle Advice is required by prescription policy.');
      return;
    }
    if (isRxFieldMandatory('followUp') && !rxFollowUp.trim()) {
      showToast('Follow-Up Schedule is required by prescription policy.');
      return;
    }

    // Validate any custom compulsory prescription fields configured by Admin
    for (const cf of activeRxCustomFields) {
      if (cf.isCompulsory && (!rxCustomFieldValues[cf.fieldName] || String(rxCustomFieldValues[cf.fieldName]).trim() === '')) {
        showToast(`"${cf.label}" is required by institutional prescription policy.`);
        return;
      }
    }

    const activeDoctor = doctorList.find(d => d.name === currentUser.name) || doctorList[0] || {
      id: 'DOC-101',
      name: currentUser.name || 'Duty Medical Officer',
      designation: 'Consultant Physician',
      department: rxDepartment || 'Cardiology'
    };

    const finalDepartment = rxDepartment.trim() || activeDoctor.department || 'Cardiology';

    const newRx: PrescriptionSlip = {
      id: 'RX-' + Math.floor(10000 + Math.random() * 90000),
      patientId: targetPatient.id,
      patientName: targetPatient.name,
      patientAge: targetPatient.age,
      patientGender: targetPatient.gender,
      doctorId: activeDoctor.id,
      doctorName: activeDoctor.name,
      doctorDesignation: activeDoctor.designation,
      department: finalDepartment,
      date: new Date().toISOString().slice(0, 10),
      diagnosis: rxDiagnosis.trim(),
      vitalsSummary: `Temp: ${targetPatient.vitals.temperature} • BP: ${targetPatient.vitals.bloodPressure} • Pulse: ${targetPatient.vitals.pulseRate} bpm • SpO2: ${targetPatient.vitals.spO2}%`,
      medicines: validMedicines,
      dietaryAdvice: rxDietAdvice.trim(),
      followUp: rxFollowUp.trim(),
      customFields: Object.keys(rxCustomFieldValues).length > 0 ? { ...rxCustomFieldValues } : undefined
    };

    // Update the patient so they are bound under this department (e.g. Cardiology doctor isolation)
    updatePatient(targetPatient.id, {
      department: finalDepartment,
      recentDiagnosis: rxDiagnosis.trim(),
      assignedDoctorName: activeDoctor.name,
      assignedDoctorId: activeDoctor.id
    });

    const updatedPrescriptions = [newRx, ...prescriptions];
    setPrescriptions(updatedPrescriptions);
    try {
      localStorage.setItem(tenantRxKey, JSON.stringify(updatedPrescriptions));
    } catch (e) {
      console.warn('Failed saving prescriptions to localStorage', e);
    }

    if (orderLabTestWithRx) {
      addLabTest({
        patientId: targetPatient.id,
        patientName: targetPatient.name,
        patientAge: Number(targetPatient.age) || 40,
        patientGender: targetPatient.gender,
        testName: selectedLabPanel,
        category: 'Biochemistry',
        sampleType: 'Clinical Sample',
        cost: 650,
        orderedByDoctor: activeDoctor.name,
        status: 'Ordered'
      });
      showToast(`Prescription ${newRx.id} created & ${selectedLabPanel} requisition sent to Laboratory LIMS!`);
    } else {
      showToast(`Prescription ${newRx.id} created & digitally signed for ${targetPatient.name}!`);
    }

    setIsWritePrescriptionOpen(false);
    setViewingPrescription(newRx); // Open print preview right away

    // Reset Form to blank state
    setRxDiagnosis('');
    setRxDietAdvice('');
    setRxFollowUp('');
    setRxCustomFieldValues({});
    setOrderLabTestWithRx(false);
    setRxMedicines([
      {
        id: 'med-' + Date.now(),
        medicineName: '',
        dosage: '',
        frequency: '1-0-1 (After Food)',
        duration: '',
        instructions: ''
      }
    ]);
  };

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#111D12] text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 border border-[#CBD6BA] animate-in fade-in slide-in-from-top-4 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-gray-400 hover:text-white ml-2 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Architectural Photographic Banner — Lavish Clinical Composition */}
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
          {/* Glowing Stethoscope Orb */}
          <div className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-gradient-to-br from-teal-400/40 via-emerald-600/30 to-emerald-950/80 p-1 flex items-center justify-center shadow-[0_0_35px_rgba(20,184,166,0.3)] border border-teal-300/40 shrink-0">
            <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-gradient-to-br from-white via-emerald-50 to-teal-50 flex items-center justify-center shadow-inner border border-white/60">
              <Stethoscope className="w-8 h-8 text-emerald-700" />
            </div>
          </div>

          <div className="space-y-2 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 backdrop-blur-md border border-emerald-400/30 text-[11px] font-black uppercase tracking-wider text-emerald-300 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>CLINICAL OPD &bull; {doctorList.length} PHYSICIANS &bull; {prescriptions.length} PRESCRIPTIONS</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
              Doctor Clinical Desk &amp; Prescriptions
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/85 max-w-xl font-medium leading-relaxed">
              Write digital medical prescriptions (Rx), review patient diagnoses, prescribe pharmacological regimens, and view OPD chamber schedules.
            </p>
          </div>
        </div>

        {/* Primary Action Button: Write Prescription */}
        <div className="relative z-10 flex items-center gap-3 flex-wrap flex-shrink-0">
          <button
            onClick={() => {
              if (patients.length > 0 && !selectedPatientId) {
                setSelectedPatientId(patients[0].id);
              }
              setIsWritePrescriptionOpen(true);
            }}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs inline-flex items-center gap-2 shadow-xl shadow-emerald-950/40 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer border border-white/20"
          >
            <FileText className="w-4 h-4 text-white" />
            <span>+ Write Prescription (Rx)</span>
          </button>
        </div>
      </div>

      {/* 4 Lavish Doctor OPD KPI Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Prescriptions Written */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F6F9F2] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-[#1D3B23]/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#1D3B23]">Digital Prescriptions</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-800 group-hover:scale-110 transition-transform">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-[#111D12] mt-2.5 tabular-nums tracking-tight">
            {prescriptions.length} <span className="text-base font-bold text-[#2D4530]">Slips</span>
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Digitally signed OPD medical charts</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-emerald-500/5 blur-xl" />
        </div>

        {/* Patients Queue */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F2F8F6] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-teal-700/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-teal-900">Patients in System</span>
            <div className="w-8 h-8 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-800 group-hover:scale-110 transition-transform">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-teal-950 mt-2.5 tabular-nums tracking-tight">
            {patients.length} <span className="text-base font-bold text-teal-800">Patients</span>
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-teal-500" />
            <span>OPD &amp; Inpatient clinical charts</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-teal-500/5 blur-xl" />
        </div>

        {/* Consultant Doctors */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F7F9F2] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-[#1D3B23]/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#1D3B23]">Active Doctors</span>
            <div className="w-8 h-8 rounded-xl bg-[#1D3B23]/10 border border-[#1D3B23]/20 flex items-center justify-center text-[#1D3B23] group-hover:scale-110 transition-transform">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-[#1D3B23] mt-2.5 tabular-nums tracking-tight">
            {doctorList.length} <span className="text-base font-bold text-[#2D4530]">Physicians</span>
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Multi-speciality OPD chamber coverage</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-amber-500/5 blur-xl" />
        </div>

        {/* LIMS Lab Requisitions */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F2F7F2] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-emerald-800/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#064e3b]">Laboratory LIMS</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-600/10 border border-emerald-600/20 flex items-center justify-center text-[#064e3b] group-hover:scale-110 transition-transform">
              <FlaskConical className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-[#064e3b] mt-2.5 tabular-nums tracking-tight">
            Biochemistry Synced
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            <span>Instant test requisition pipeline</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-emerald-600/5 blur-xl" />
        </div>
      </div>

      {/* Department Isolation Filter & Scope Badge */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-[#CBD6BA] shadow-2xs">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] text-xs font-black">
            <Building2 className="w-3.5 h-3.5 text-[#1D3B23]" />
            <span>
              {effectiveDoctorDept !== 'ALL'
                ? `Department Scoped: ${effectiveDoctorDept}`
                : 'All Hospital Departments'}
            </span>
          </div>
        </div>

        {/* Quick Department Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {departments.slice(0, 8).map(dept => (
            <button
              key={dept}
              type="button"
              onClick={() => setSelectedDept(dept)}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${(selectedDept === dept || (selectedDept === 'ALL' && dept === effectiveDoctorDept))
                ? 'bg-[#1D3B23] text-white shadow-xs'
                : 'bg-[#F7F9F4] hover:bg-[#E5E8CE] text-[#2D4530] border border-[#CBD6BA]'
                }`}
            >
              {dept}
            </button>
          ))}
        </div>
      </div>

      {/* Single Unified Header Bar: Prescriptions Count, Optional Physicians Drawer & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 lavish-card p-3.5">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#E5E8CE]/80 border border-[#CBD6BA] text-[#1D3B23] font-extrabold text-xs shadow-2xs">
            <FileText className="w-3.5 h-3.5 text-[#1D3B23]" />
            <span>Digital Prescriptions ({filteredPrescriptions.length}{effectiveDoctorDept !== 'ALL' ? ` in ${effectiveDoctorDept}` : ''})</span>
          </div>

          <button
            type="button"
            onClick={() => setShowPhysiciansDirectory(prev => !prev)}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 border border-[#CBD6BA] cursor-pointer ${showPhysiciansDirectory
              ? 'bg-[#1D3B23] text-white shadow-xs'
              : 'bg-white hover:bg-[#F8FAF4] text-[#2D4530]'
              }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{showPhysiciansDirectory ? 'Hide Doctors' : 'OPD Doctors List'} ({doctorList.length})</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${showPhysiciansDirectory ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-hospital-700" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
          />
        </div>
      </div>

      {/* ================= PRESCRIPTIONS (RX) IN DROPDOWN FORM ONLY ================= */}
      <div className="space-y-3.5">
        {filteredPrescriptions.length === 0 ? (
          <div className="p-12 lavish-card text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] flex items-center justify-center mx-auto">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="font-display font-bold text-hospital-950 text-base">No Prescriptions Found</h3>
            <p className="text-xs text-hospital-900 max-w-sm mx-auto">
              Click &quot;Write Prescription (Rx)&quot; above to prescribe diagnostic medications, dosages, and follow-up schedules.
            </p>
            <div className="pt-2">
              <button
                onClick={() => setIsWritePrescriptionOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs shadow-sm transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Write First Prescription</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredPrescriptions.map(rx => {
              const isExpanded = !!expandedRxIds[rx.id];

              return (
                <div
                  key={rx.id}
                  className="rounded-3xl border border-[#CBD6BA] bg-gradient-to-r from-white via-[#FAFBF8] to-[#F5F8F0] overflow-hidden shadow-xs hover:shadow-lg hover:border-[#1D3B23]/40 transition-all duration-300 hover:-translate-y-0.5 group"
                >
                  {/* Single Box Main Row — Lavish Doctor Rx Card */}
                  <div
                    onClick={() => toggleRxDropdown(rx.id)}
                    className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 cursor-pointer hover:bg-white/60 transition"
                  >
                    {/* Left: Icon & Prescription Identity */}
                    <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1D3B23] via-[#122818] to-[#0A180E] text-white font-serif font-black text-xl flex items-center justify-center flex-shrink-0 shadow-md shadow-[#1D3B23]/25 border border-emerald-400/20 group-hover:scale-105 transition-transform">
                        ℞
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-display font-black text-base text-hospital-950 capitalize">
                            {rx.patientName}
                          </h4>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA]">
                            {rx.id}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs">
                            <Pill className="w-3 h-3 text-emerald-700" />
                            <span>{rx.medicines.length} {rx.medicines.length === 1 ? 'Medicine' : 'Medicines Prescribed'}</span>
                          </span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap text-xs text-[#2D4530] font-medium mt-1">
                          <span>{rx.patientGender}, {rx.patientAge} yrs</span>
                          <span className="text-hospital-300">&bull;</span>
                          <span>Prescribed: <strong className="text-hospital-900">{rx.date}</strong></span>
                          <span className="text-hospital-300">&bull;</span>
                          <span className="flex items-center gap-1 font-semibold text-hospital-900">
                            <Stethoscope className="w-3.5 h-3.5 text-[#1D3B23]" />
                            {rx.doctorName}
                          </span>
                        </div>
                        <p className="text-xs text-hospital-700 mt-1 line-clamp-1">
                          <span className="font-bold text-hospital-900">Diagnosis:</span> {rx.diagnosis}
                        </p>
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-2 flex-shrink-0 self-end xl:self-auto" onClick={(e) => e.stopPropagation()}>
                      <button
                        title="Delete Prescription"
                        onClick={() => {
                          if (window.confirm(`Delete prescription ${rx.id}?`)) {
                            setPrescriptions(prev => prev.filter(p => p.id !== rx.id));
                            showToast(`Deleted prescription ${rx.id}.`);
                          }
                        }}
                        className="p-2 rounded-xl text-hospital-700 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => setViewingPrescription(rx)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F2F5EB] text-[#1D3B23] text-xs font-bold border border-[#CBD6BA] shadow-2xs hover:shadow-xs transition active:scale-95 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#1D3B23]" />
                        <span>View &amp; Print Rx Slip</span>
                      </button>

                      <button
                        onClick={() => toggleRxDropdown(rx.id)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold shadow-sm transition active:scale-95 cursor-pointer ${isExpanded
                          ? 'bg-stone-200 hover:bg-stone-300 text-stone-800'
                          : 'bg-[#1D3B23] hover:bg-[#122818] text-white'
                          }`}
                      >
                        <span>{isExpanded ? 'Close Details' : 'View Details'}</span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Dropdown Drawer */}
                  {isExpanded && (
                    <div className="p-5 sm:p-6 border-t-2 border-[#CBD6BA] bg-[#FDFEFB] space-y-4 animate-in fade-in duration-200">
                      {/* Clinical Overview Grid */}
                      <div className="p-4 rounded-xl bg-hospital-50/70 border border-hospital-200 grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#1D4840] block mb-0.5">
                            Clinical Diagnosis
                          </span>
                          <p className="font-extrabold text-hospital-950 text-sm">{rx.diagnosis}</p>
                          {rx.vitalsSummary && (
                            <p className="text-[11px] text-[#2D4530] font-mono mt-1 font-semibold">{rx.vitalsSummary}</p>
                          )}
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#1D4840] block mb-0.5">
                            Consulting Physician &amp; Dept
                          </span>
                          <p className="font-extrabold text-hospital-950">{rx.doctorName}</p>
                          <p className="text-[11px] text-[#2D4530] font-medium">{rx.doctorDesignation} &bull; {rx.department}</p>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#1D4840] block mb-0.5">
                            Follow-Up &amp; Review
                          </span>
                          <p className="font-extrabold text-hospital-950">{rx.followUp || 'As required by clinical progress'}</p>
                          <p className="text-[11px] text-[#2D4530] font-medium">Date Prescribed: {rx.date}</p>
                        </div>
                      </div>

                      {/* Prescribed Medications Regimen Table */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#1D3B23] flex items-center gap-1.5">
                            <Pill className="w-3.5 h-3.5" />
                            <span>Prescribed Medications Regimen ({rx.medicines.length})</span>
                          </span>
                          <span className="text-[10px] font-bold text-hospital-700">Digital Rx &bull; Verified Format</span>
                        </div>

                        <div className="overflow-x-auto rounded-xl border border-[#CBD6BA] bg-white shadow-2xs">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#E5E8CE]/60 text-[#1D3B23] uppercase font-extrabold text-[10px] border-b border-[#CBD6BA]">
                              <tr>
                                <th className="py-2.5 px-3">#</th>
                                <th className="py-2.5 px-3">Medication Name</th>
                                <th className="py-2.5 px-3">Dosage</th>
                                <th className="py-2.5 px-3">Frequency &amp; Timing</th>
                                <th className="py-2.5 px-3">Duration</th>
                                <th className="py-2.5 px-3">Administration Instructions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E5E8CE]">
                              {rx.medicines.map((med, mIdx) => (
                                <tr key={med.id || mIdx} className="hover:bg-[#F8FAF4] transition-colors">
                                  <td className="py-2.5 px-3 font-mono font-bold text-[#2D4530]">{mIdx + 1}</td>
                                  <td className="py-2.5 px-3 font-extrabold text-[#111D12]">
                                    <div className="flex items-center gap-2">
                                      <div className="w-2 h-2 rounded-full bg-[#1D3B23]" />
                                      <span>{med.medicineName}</span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 font-mono font-bold text-hospital-900">{med.dosage}</td>
                                  <td className="py-2.5 px-3 font-bold text-[#1D3B23]">
                                    <span className="px-2 py-0.5 rounded-md bg-[#E5E8CE]/80 border border-[#CBD6BA]/80">
                                      {med.frequency}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 font-semibold text-hospital-900">{med.duration}</td>
                                  <td className="py-2.5 px-3 text-hospital-800 font-medium">{med.instructions || 'Take as directed'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Dietary & Lifestyle Advice */}
                      {rx.dietaryAdvice && (
                        <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs">
                          <span className="font-extrabold text-amber-900 uppercase text-[10px] tracking-wider block mb-0.5">
                            Dietary &amp; General Clinical Advice:
                          </span>
                          <p className="text-amber-950 font-medium">{rx.dietaryAdvice}</p>
                        </div>
                      )}

                      {/* Dynamic Custom Clinical Fields (Form Studio) */}
                      {rx.customFields && Object.keys(rx.customFields).length > 0 && (
                        <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1.5">
                          <span className="font-extrabold text-emerald-950 uppercase text-[10px] tracking-wider block">
                            Additional Clinical Fields (Form Studio):
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {Object.entries(rx.customFields).map(([k, v]) => (
                              <div key={k} className="bg-white p-2 rounded-lg border border-emerald-200/60">
                                <span className="text-[10px] text-emerald-800 font-bold block uppercase">{k.replace(/_/g, ' ')}</span>
                                <span className="font-bold text-[#111D12] text-xs">{String(v)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================= OPTIONAL OPD CHAMBER PHYSICIANS ROSTER (SAME SINGLE TAB) ================= */}
      {showPhysiciansDirectory && (
        <div className="mt-8 pt-6 border-t-2 border-[#CBD6BA] space-y-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[#1D3B23]" />
              <h3 className="font-display font-extrabold text-lg text-hospital-950">OPD Chamber Physicians Directory</h3>
            </div>
            <span className="text-xs text-hospital-700 font-bold">{filteredDoctors.length} Active Consultants</span>
          </div>

          {/* Department Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            {departments.map(dept => (
              <button
                key={dept}
                onClick={() => setSelectedDept(dept)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${selectedDept === dept
                  ? 'bg-[#1D3B23] text-white shadow-sm'
                  : 'bg-hospital-50 border border-hospital-300 text-hospital-900 hover:text-[#1D3B23] hover:bg-white'
                  }`}
              >
                {dept}
              </button>
            ))}
          </div>

          {filteredDoctors.length === 0 ? (
            <div className="p-10 lavish-card text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-hospital-50 text-[#39786B] flex items-center justify-center mx-auto border border-hospital-200/80">
                <Stethoscope className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-hospital-950 text-base">No Physicians Found</h3>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredDoctors.map((doc, idx) => {
                const assignedCount = assignedCountByDocId.get(doc.id) || 0;
                const isCurrentLoggedInUser = currentUser.id === doc.id || currentUser.name === doc.name;
                const theme = DOC_CARD_THEMES[idx % DOC_CARD_THEMES.length];
                const initials =
                  doc.name
                    .replace(/^(Dr\.|Mr\.|Ms\.|Mrs\.)\s+/i, '')
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map(w => w[0]?.toUpperCase() || '')
                    .join('') || 'DR';

                return (
                  <div
                    key={doc.id}
                    className="relative overflow-hidden lavish-card lavish-card-hover p-5 space-y-4"
                  >
                    {/* Doctor Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-11 h-11 rounded-lg ${theme} text-white font-display font-bold flex items-center justify-center text-xs flex-shrink-0 shadow-card`}>
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="font-display font-bold text-hospital-950 text-sm truncate">{doc.name}</h4>
                            {isCurrentLoggedInUser && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-hospital-50 text-[#39786B] border border-hospital-200">
                                You
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#39786B] font-bold truncate">{doc.designation}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-lg bg-hospital-50 text-hospital-900 border border-hospital-300/80 whitespace-nowrap">
                          {doc.id}
                        </span>
                        <button
                          title="Remove Doctor"
                          onClick={() => {
                            if (window.confirm(`Remove ${doc.name} from hospital physicians?`)) {
                              removeStaffMember(doc.id);
                              showToast(`Removed ${doc.name}.`);
                            }
                          }}
                          className="p-1 rounded-lg text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Details Grid */}
                    <div className="space-y-2 pt-3 border-t border-hospital-50 text-xs">
                      <div className="flex items-center justify-between text-hospital-900">
                        <span className="flex items-center gap-1.5 text-hospital-800 font-semibold">
                          <Building2 className="w-3.5 h-3.5 text-[#39786B]" /> Department
                        </span>
                        <span className="font-bold text-hospital-950">{doc.department}</span>
                      </div>

                      <div className="flex items-center justify-between text-hospital-900">
                        <span className="flex items-center gap-1.5 text-hospital-800 font-semibold">
                          <Clock className="w-3.5 h-3.5 text-hospital-600" /> Duty Shift
                        </span>
                        <span className="font-semibold text-hospital-950">{doc.shift}</span>
                      </div>

                      <div className="flex items-center justify-between text-hospital-900">
                        <span className="flex items-center gap-1.5 text-hospital-800 font-semibold">
                          <Phone className="w-3.5 h-3.5 text-hospital-600" /> Contact
                        </span>
                        <span className="font-mono font-semibold text-hospital-900">{doc.phone || 'Not provided'}</span>
                      </div>

                      <div className="flex items-center justify-between text-hospital-900">
                        <span className="flex items-center gap-1.5 text-hospital-800 font-semibold">
                          <Users className="w-3.5 h-3.5 text-hospital-600" /> Assigned Patients
                        </span>
                        <span className="font-bold text-[#39786B] bg-hospital-50 px-2.5 py-0.5 rounded-full border border-hospital-200/80">
                          {assignedCount} Active
                        </span>
                      </div>
                    </div>

                    {/* Status & Actions */}
                    <div className="pt-3 border-t border-hospital-50 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-hospital-50 text-hospital-800 border border-hospital-200">
                        <UserCheck className="w-3 h-3 text-hospital-600" />
                        <span>On Duty</span>
                      </span>

                      {allowedModules.includes('patients') && (
                        <button
                          onClick={() => setActiveModule('patients')}
                          className="text-xs font-bold text-[#39786B] hover:text-[#1D4840] flex items-center gap-1 transition cursor-pointer"
                        >
                          <CalendarCheck className="w-3.5 h-3.5" />
                          <span>Patient Records</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= MODAL 1: WRITE PRESCRIPTION (RX) ================= */}
      {isWritePrescriptionOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsWritePrescriptionOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-2xl rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-2xl flex flex-col my-auto overflow-hidden animate-in zoom-in-95 duration-150"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Pinned Header */}
            <div className="p-5 flex items-center justify-between pb-3.5 border-b border-[#CBD6BA] flex-shrink-0 bg-white">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] flex items-center justify-center font-bold text-base">
                  ℞
                </div>
                <div>
                  <h3 className="font-extrabold font-display text-[#111D12] text-base">Write Clinical Prescription (Rx)</h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">Issue digital prescription with doctor sign-off &amp; pharmacy routing</p>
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
                  onClick={() => setIsWritePrescriptionOpen(false)}
                  className="text-[#2D4530] hover:text-[#111D12] p-1.5 rounded-lg hover:bg-[#E5E8CE]/60 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Inline Form Customizer: Only accessible in Admin portal */}
            {currentRole === 'admin' && isCustomizerOpen && (
              <div className="px-5 pt-3">
                <InlineFormCustomizer
                  formId="doctor_prescription"
                  isOpen={isCustomizerOpen}
                  onClose={() => setIsCustomizerOpen(false)}
                  accentTitle="Doctor Prescription Form Format"
                />
              </div>
            )}

            {/* Scrollable Form Body */}
            <form onSubmit={handleCreatePrescriptionSubmit} className="flex-1 overflow-y-auto flex flex-col">
              <div className="p-5 sm:p-6 space-y-4 flex-1 overflow-y-auto">
                {/* Patient Selection, Consulting Doctor & Clinical Department */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#111D12] block mb-1">
                      Select Patient *
                      {effectiveDoctorDept !== 'ALL' && (
                        <span className="text-[10px] text-emerald-800 font-bold ml-1">({effectiveDoctorDept})</span>
                      )}
                    </label>
                    <select
                      value={selectedPatientId}
                      onChange={e => setSelectedPatientId(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition cursor-pointer"
                    >
                      <option value="">-- Choose Patient --</option>
                      {eligiblePatientsForRx.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.id}) &bull; {p.gender}, {p.age}y {p.department ? `[${p.department}]` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#111D12] block mb-1">Prescribing Doctor</label>
                    <input
                      type="text"
                      disabled
                      value={currentUser.name || activeDoctorStaff?.name || 'Consultant Physician'}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-100/70 border border-[#CBD6BA] text-xs font-bold text-hospital-900"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#111D12] block mb-1">Clinical Department *</label>
                    <select
                      value={rxDepartment}
                      onChange={e => setRxDepartment(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-bold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition cursor-pointer"
                    >
                      {STANDARD_DEPARTMENTS.map(dept => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Clinical Diagnosis / Condition */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-[#111D12] block">Clinical Diagnosis / Medical Condition *</label>
                    <span className="text-[10px] text-[#2D4530]">Doctor's evaluation</span>
                  </div>
                  <input
                    type="text"
                    required
                    value={rxDiagnosis}
                    onChange={e => setRxDiagnosis(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-semibold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                  />
                </div>

                {/* Prescribed Medications Section */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between border-b border-[#CBD6BA] pb-1.5">
                    <div className="flex items-center gap-2">
                      <Pill className="w-4 h-4 text-[#1D3B23]" />
                      <h4 className="font-extrabold text-xs text-[#111D12] uppercase tracking-wider">
                        Prescribed Medications (Rx)
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddMedicineRow}
                      className="px-3 py-1 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#1D3B23] font-bold text-xs flex items-center gap-1 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Medicine</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {rxMedicines.map((med, index) => (
                      <div
                        key={med.id}
                        className="p-3.5 rounded-xl bg-hospital-50/70 border border-[#CBD6BA] space-y-2.5 relative"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase text-[#1D3B23] bg-[#E5E8CE] px-2 py-0.5 rounded-md border border-[#CBD6BA]">
                            Medicine #{index + 1}
                          </span>
                          {rxMedicines.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMedicineRow(med.id)}
                              className="text-red-600 hover:text-red-800 p-1 rounded-md hover:bg-red-50 transition cursor-pointer"
                              title="Remove medication"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="sm:col-span-2">
                            <label className="text-[10px] font-bold text-[#111D12] block mb-0.5">Drug / Brand Name *</label>
                            <input
                              type="text"
                              required
                              value={med.medicineName}
                              onChange={e => handleUpdateMedicine(med.id, 'medicineName', e.target.value)}
                              className="w-full px-3 py-1.5 rounded-lg bg-white border border-[#CBD6BA] text-xs font-semibold text-hospital-950 focus:outline-none focus:border-[#1D3B23]"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-[#111D12] block mb-0.5">Dosage</label>
                            <input
                              type="text"

                              value={med.dosage}
                              onChange={e => handleUpdateMedicine(med.id, 'dosage', e.target.value)}
                              className="w-full px-3 py-1.5 rounded-lg bg-white border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="text-[10px] font-bold text-[#111D12] block mb-0.5">Frequency</label>
                            <select
                              value={med.frequency}
                              onChange={e => handleUpdateMedicine(med.id, 'frequency', e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23] cursor-pointer"
                            >
                              <option value="1-0-1 (After Food)">1-0-1 (Morning &amp; Night after food)</option>
                              <option value="1-0-0 (Morning Before Food)">1-0-0 (Morning empty stomach)</option>
                              <option value="0-0-1 (Bedtime)">0-0-1 (Night before sleep)</option>
                              <option value="1-1-1 (TID - 3 Times)">1-1-1 (Thrice daily after food)</option>
                              <option value="SOS (As Needed)">SOS (As needed for pain/fever)</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-[#111D12] block mb-0.5">Duration</label>
                            <input
                              type="text"

                              value={med.duration}
                              onChange={e => handleUpdateMedicine(med.id, 'duration', e.target.value)}
                              className="w-full px-3 py-1.5 rounded-lg bg-white border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23]"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-[#111D12] block mb-0.5">Special Advice</label>
                            <input
                              type="text"
                              value={med.instructions}
                              onChange={e => handleUpdateMedicine(med.id, 'instructions', e.target.value)}
                              className="w-full px-3 py-1.5 rounded-lg bg-white border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23]"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Dietary Advice & Follow-up */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {isRxFieldVisible('dietAdvice') && (
                    <div>
                      <label className="text-xs font-bold text-[#111D12] block mb-1">
                        Dietary &amp; Lifestyle Advice {isRxFieldMandatory('dietAdvice') && <span className="text-rose-500 font-bold">*</span>}
                      </label>
                      <textarea
                        rows={2}
                        required={isRxFieldMandatory('dietAdvice')}
                        placeholder="e.g. Low sodium, high protein, avoid oily foods..."
                        value={rxDietAdvice}
                        onChange={e => setRxDietAdvice(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs text-hospital-950 focus:outline-none focus:border-[#1D3B23]"
                      />
                    </div>
                  )}

                  {isRxFieldVisible('followUp') && (
                    <div>
                      <label className="text-xs font-bold text-[#111D12] block mb-1">
                        Follow-Up Schedule {isRxFieldMandatory('followUp') && <span className="text-rose-500 font-bold">*</span>}
                      </label>
                      <textarea
                        rows={2}
                        required={isRxFieldMandatory('followUp')}
                        placeholder="e.g. Review after 5 days with repeat blood sugar"
                        value={rxFollowUp}
                        onChange={e => setRxFollowUp(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs text-hospital-950 focus:outline-none focus:border-[#1D3B23]"
                      />
                    </div>
                  )}
                </div>

                {/* Custom Prescription Fields Added by Admin */}
                {activeRxCustomFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {activeRxCustomFields.map(field => (
                      <div key={field.id} className={field.fieldType === 'textarea' ? 'sm:col-span-2' : ''}>
                        <label className="text-xs font-bold text-[#111D12] block mb-1">
                          {field.label} {field.isCompulsory && <span className="text-rose-500 font-bold">*</span>}
                        </label>
                        {field.fieldType === 'select' ? (
                          <select
                            value={rxCustomFieldValues[field.fieldName] || ''}
                            onChange={e => setRxCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                            required={field.isCompulsory}
                            className="w-full px-3 py-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23]"
                          >
                            <option value="">Select option</option>
                            {field.options?.map(opt => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        ) : field.fieldType === 'textarea' ? (
                          <textarea
                            value={rxCustomFieldValues[field.fieldName] || ''}
                            onChange={e => setRxCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                            placeholder={field.placeholder || ''}
                            required={field.isCompulsory}
                            rows={2}
                            className="w-full px-3 py-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23]"
                          />
                        ) : field.fieldType === 'checkbox' ? (
                          <label className="flex items-center gap-2 mt-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!rxCustomFieldValues[field.fieldName]}
                              onChange={e => setRxCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.checked }))}
                              className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                            />
                            <span className="text-xs font-semibold text-[#111D12]">{field.label}</span>
                          </label>
                        ) : (
                          <input
                            type={field.fieldType === 'number' ? 'number' : field.fieldType === 'date' ? 'date' : 'text'}
                            value={rxCustomFieldValues[field.fieldName] || ''}
                            onChange={e => setRxCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                            placeholder={field.placeholder || ''}
                            required={field.isCompulsory}
                            className="w-full px-3 py-2.5 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#1D3B23]"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Connected Lab Diagnostics Requisition */}
                <div className="p-3.5 rounded-xl bg-[#E5E8CE]/60 border border-[#CBD6BA] space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={orderLabTestWithRx}
                      onChange={e => setOrderLabTestWithRx(e.target.checked)}
                      className="w-4 h-4 rounded text-[#1D3B23] focus:ring-[#1D3B23] cursor-pointer"
                    />
                    <span className="text-xs font-extrabold text-[#111D12] flex items-center gap-1.5">
                      <FlaskConical className="w-3.5 h-3.5 text-[#1D3B23]" />
                      <span>Order Connected Diagnostic Laboratory Panel (Auto-Routes directly to LIMS)</span>
                    </span>
                  </label>

                  {orderLabTestWithRx && (
                    <div className="pl-6 pt-1 flex items-center gap-2 flex-wrap animate-in fade-in duration-150">
                      <span className="text-[11px] text-[#2D4530] font-bold">Select Laboratory Panel:</span>
                      <select
                        value={selectedLabPanel}
                        onChange={e => setSelectedLabPanel(e.target.value)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#CBD6BA] text-xs font-bold text-[#111D12] cursor-pointer"
                      >
                        <option value="Complete Blood Count (CBC)">Complete Blood Count (CBC)</option>
                        <option value="Complete Lipid Profile">Complete Lipid Profile</option>
                        <option value="Random Blood Sugar (RBS)">Random Blood Sugar (RBS)</option>
                        <option value="Liver Function Test (LFT)">Liver Function Test (LFT)</option>
                        <option value="Thyroid Stimulating Hormone (TSH)">Thyroid Stimulating Hormone (TSH)</option>
                        <option value="Serum Electrolytes">Serum Electrolytes (Na/K/Cl)</option>
                      </select>
                      <span className="text-[10px] font-mono text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 font-bold">
                        Clinical Requisition
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Pinned Action Footer */}
              <div className="p-4 px-6 flex items-center justify-end gap-2.5 border-t border-[#CBD6BA] flex-shrink-0 bg-[#F8FAF4]">
                <button
                  type="button"
                  onClick={() => setIsWritePrescriptionOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-white transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs shadow-md transition active:scale-[0.98] cursor-pointer flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Issue &amp; Sign Prescription (Rx)</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ================= MODAL 2: OFFICIAL PRINTABLE RX SLIP ================= */}
      {viewingPrescription && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewingPrescription(null);
          }}
        >
          <div
            className="relative w-full max-w-2xl rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-2xl flex flex-col my-auto overflow-hidden animate-in zoom-in-95 duration-150"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Toolbar */}
            <div className="p-4 px-6 bg-[#1D3B23] text-white flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#CBD6BA]" />
                <span className="font-extrabold text-sm">Official Medical Prescription &bull; {viewingPrescription.id}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const pat = patients.find(p => p.id === viewingPrescription.patientId);
                    sharePdfToWhatsApp({
                      hospitalName: currentTenant?.name || 'HospitalOS',
                      title: `Official Medical Prescription (${viewingPrescription.id})`,
                      subtitle: `${viewingPrescription.doctorName} (${viewingPrescription.doctorDesignation}) • Dept: ${viewingPrescription.department}`,
                      metaPairs: [
                        ['Patient Name', viewingPrescription.patientName],
                        ['Age / Gender', `${viewingPrescription.patientAge}Y / ${viewingPrescription.patientGender}`],
                        ['Rx Ref', viewingPrescription.id],
                        ['Date Issued', viewingPrescription.date],
                        ['Diagnosis', viewingPrescription.diagnosis || 'OPD Consultation'],
                        ['Vitals', viewingPrescription.vitalsSummary || 'Recorded in OPD']
                      ],
                      columns: [
                        { label: '#', widthPct: 6 },
                        { label: 'Medicine / Generic', widthPct: 30 },
                        { label: 'Dosage', widthPct: 16 },
                        { label: 'Frequency', widthPct: 18 },
                        { label: 'Duration', widthPct: 12 },
                        { label: 'Instructions', widthPct: 18 }
                      ],
                      rows: viewingPrescription.medicines.map((m, idx) => [
                        idx + 1,
                        m.medicineName,
                        m.dosage,
                        m.frequency,
                        m.duration,
                        m.instructions || 'As advised'
                      ]),
                      footerNote: `Advice: ${viewingPrescription.dietaryAdvice || '—'} | Follow-up: ${viewingPrescription.followUp || '—'}`,
                      rawPhone: pat?.phone,
                      filename: `Prescription_${viewingPrescription.id}.pdf`
                    });
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-sm"
                  title="Download & share Prescription PDF on patient's WhatsApp"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Send PDF (WhatsApp)</span>
                </button>
                <button
                  onClick={() => {
                    const pat = patients.find(p => p.id === viewingPrescription.patientId);
                    printTabularReport({
                      hospitalName: currentTenant?.name || 'HospitalOS',
                      title: `Medical Prescription — ${viewingPrescription.id}`,
                      subtitle: `Patient: ${viewingPrescription.patientName} (${viewingPrescription.patientAge}Y/${viewingPrescription.patientGender})${pat?.phone ? ` | Ph: ${pat.phone}` : ''} | Doctor: ${viewingPrescription.doctorName} (${viewingPrescription.department}) | Diagnosis: ${viewingPrescription.diagnosis || 'OPD'}`,
                      columns: [
                        { label: 'Medicine', width: '30%' },
                        { label: 'Dosage', width: '16%' },
                        { label: 'Frequency', width: '18%' },
                        { label: 'Duration', width: '14%' },
                        { label: 'Instructions', width: '22%' }
                      ],
                      rows: viewingPrescription.medicines.map(m => [
                        m.medicineName,
                        m.dosage,
                        m.frequency,
                        m.duration,
                        m.instructions || '—'
                      ]),
                      footerRow: [
                        'Advice',
                        viewingPrescription.dietaryAdvice || '—',
                        'Follow-up',
                        viewingPrescription.followUp || '—',
                        `Date: ${viewingPrescription.date}`
                      ]
                    });
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Rx</span>
                </button>
                <button
                  onClick={() => setViewingPrescription(null)}
                  className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Prescription Body — Stylish, Neat & Uncluttered */}
            <div className="p-6 sm:p-8 space-y-5 overflow-y-auto flex-1 bg-white text-[#111D12]">
              {/* Executive Clinical Letterhead */}
              <div className="border-b-2 border-[#1D3B23] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#1D3B23] text-[#A3E635] flex items-center justify-center font-serif font-black text-2xl shadow-sm shrink-0">
                    ℞
                  </div>
                  <div>
                    <h2 className="font-display font-black text-xl text-[#111D12] tracking-tight leading-none">
                      {currentTenant.name}
                    </h2>
                    <p className="text-[11px] font-bold text-[#2D4530] uppercase tracking-wider mt-1">
                      Dept. of {viewingPrescription.department} &bull; Outpatient Clinical Record
                    </p>
                  </div>
                </div>

                <div className="sm:text-right border-l-2 sm:border-l-0 sm:border-r-2 border-[#1D3B23]/30 pl-3 sm:pl-0 sm:pr-3">
                  <h3 className="font-display font-black text-sm text-[#111D12]">
                    {viewingPrescription.doctorName}
                  </h3>
                  <p className="text-[11px] font-bold text-[#1D3B23]">{viewingPrescription.doctorDesignation}</p>
                  <p className="text-[10.5px] text-gray-500 font-mono">Reg: MED-IN-{viewingPrescription.doctorId.replace(/[^0-9]/g, '') || '88392'}</p>
                </div>
              </div>

              {/* Clean Patient Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-[#FAFBF6] border border-[#CBD6BA] text-xs">
                <div>
                  <span className="text-[9.5px] uppercase font-black tracking-wider text-[#2D4530] block">Patient</span>
                  <span className="font-black text-[#111D12] text-sm">{viewingPrescription.patientName}</span>
                </div>
                <div>
                  <span className="text-[9.5px] uppercase font-black tracking-wider text-[#2D4530] block">Age / Gender</span>
                  <span className="font-bold text-[#111D12]">{viewingPrescription.patientAge}Y &bull; {viewingPrescription.patientGender}</span>
                </div>
                <div>
                  <span className="text-[9.5px] uppercase font-black tracking-wider text-[#2D4530] block">Rx Reference</span>
                  <span className="font-mono font-bold text-[#1D3B23]">{viewingPrescription.id}</span>
                </div>
                <div>
                  <span className="text-[9.5px] uppercase font-black tracking-wider text-[#2D4530] block">Date</span>
                  <span className="font-bold text-[#111D12]">{viewingPrescription.date}</span>
                </div>
              </div>

              {/* Diagnosis & Vitals Strip */}
              <div className="px-4 py-3 rounded-2xl bg-white border border-[#CBD6BA] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-[#2D4530] block">Diagnosis</span>
                  <span className="font-black text-[#111D12] text-sm">{viewingPrescription.diagnosis || 'General Consultation'}</span>
                </div>
                {viewingPrescription.vitalsSummary && (
                  <div className="sm:text-right">
                    <span className="text-[9.5px] font-black uppercase tracking-wider text-[#2D4530] block">Vitals</span>
                    <span className="font-mono text-[11px] font-semibold text-[#1D3B23]">{viewingPrescription.vitalsSummary}</span>
                  </div>
                )}
              </div>

              {/* Clean Bordered Rx Table */}
              <div className="rounded-2xl border border-[#CBD6BA] overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#E5E8CE] text-[#111D12] text-[10px] uppercase font-black tracking-wider border-b border-[#CBD6BA]">
                      <th className="py-2.5 px-3 w-8">#</th>
                      <th className="py-2.5 px-3">Medicine</th>
                      <th className="py-2.5 px-3">Dosage</th>
                      <th className="py-2.5 px-3">Frequency</th>
                      <th className="py-2.5 px-3">Duration</th>
                      <th className="py-2.5 px-3 text-right">Instructions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#CBD6BA]/50">
                    {viewingPrescription.medicines.map((m, i) => (
                      <tr key={m.id || i} className={i % 2 === 1 ? 'bg-[#FAFBF6]' : 'bg-white'}>
                        <td className="py-2.5 px-3 font-bold text-gray-400">{i + 1}</td>
                        <td className="py-2.5 px-3 font-black text-[#111D12]">{m.medicineName}</td>
                        <td className="py-2.5 px-3 font-mono text-[#2D4530]">{m.dosage}</td>
                        <td className="py-2.5 px-3 font-bold text-[#1D3B23]">{m.frequency}</td>
                        <td className="py-2.5 px-3 font-mono text-[#2D4530]">{m.duration}</td>
                        <td className="py-2.5 px-3 text-right text-gray-700">{m.instructions || 'As advised'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Advice & Follow-up */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-[#FAFBF6] border border-[#CBD6BA]">
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-[#2D4530] block mb-1">
                    Clinical &amp; Dietary Advice
                  </span>
                  <p className="text-[#111D12] font-medium leading-relaxed">{viewingPrescription.dietaryAdvice || 'Maintain hydration & rest.'}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FAFBF6] border border-[#CBD6BA]">
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-[#2D4530] block mb-1">
                    Follow-Up
                  </span>
                  <p className="text-[#111D12] font-medium leading-relaxed">{viewingPrescription.followUp || 'Review as needed.'}</p>
                </div>
              </div>

              {/* Clean Signature Footer */}
              <div className="pt-4 border-t border-[#CBD6BA] flex items-end justify-between text-[11px] text-[#2D4530]">
                <span>Digitally Verified &bull; {currentTenant.name}</span>
                <div className="text-right">
                  <div className="w-36 border-b border-[#111D12]/40 mb-1 ml-auto" />
                  <span className="font-black text-[#111D12]">{viewingPrescription.doctorName}</span>
                </div>
              </div>

              {/* Institutional Custom Fields */}
              {viewingPrescription.customFields && Object.keys(viewingPrescription.customFields).length > 0 && (
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block mb-1 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-emerald-700" />
                    Additional Institutional Notes &amp; Observations
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-1.5">
                    {Object.entries(viewingPrescription.customFields).map(([key, val]) => (
                      <div key={key} className="bg-white p-2 rounded-lg border border-emerald-100">
                        <span className="text-[10px] text-gray-500 font-bold block capitalize">{key.replace(/_/g, ' ')}</span>
                        <span className="font-semibold text-gray-900">{String(val || 'N/A')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Signature Block */}
              <div className="pt-6 border-t border-gray-200 flex items-end justify-between text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-700 font-bold text-[11px]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Digitally Signed via HospitalOS ABDM Gateway</span>
                  </div>
                  <p className="text-[10px] text-gray-500 font-mono">Timestamp: {viewingPrescription.date} &bull; Valid across all network pharmacies</p>
                </div>

                <div className="text-right space-y-1">
                  <div className="font-serif italic text-sm text-[#1D3B23] font-bold">
                    {viewingPrescription.doctorName}
                  </div>
                  <div className="w-36 h-0.5 bg-gray-300 ml-auto" />
                  <p className="text-[10px] uppercase font-bold text-gray-600">Consultant Physician Signature</p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 px-6 bg-[#F8FAF4] border-t border-[#CBD6BA] flex items-center justify-between flex-shrink-0">
              <span className="text-[11px] text-gray-500 font-mono">Present this slip at the hospital pharmacy counter for direct dispensation.</span>
              <button
                onClick={() => setViewingPrescription(null)}
                className="px-5 py-2 rounded-xl bg-[#1D3B23] text-white text-xs font-bold hover:bg-[#122617] transition cursor-pointer"
              >
                Close Slip
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
