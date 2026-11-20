import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  Search,
  Plus,
  Heart,
  Thermometer,
  Wind,
  Activity,
  Phone,
  UserPlus,
  Trash2,
  X,
  BedDouble,
  Stethoscope,
  Calendar,
  AlertCircle,
  FileText,
  Clock,
  ShieldAlert,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  QrCode,
  Printer,
  Zap,
  ShieldCheck,
  RotateCcw,
  ArrowRight,
  History,
  LayoutGrid,
  Layers,
  ListFilter
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { Patient } from '../../types';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const MONTH_OPTIONS = [
  { value: 'ALL', label: 'All Months' },
  { value: '01', label: '01 - January' },
  { value: '02', label: '02 - February' },
  { value: '03', label: '03 - March' },
  { value: '04', label: '04 - April' },
  { value: '05', label: '05 - May' },
  { value: '06', label: '06 - June' },
  { value: '07', label: '07 - July' },
  { value: '08', label: '08 - August' },
  { value: '09', label: '09 - September' },
  { value: '10', label: '10 - October' },
  { value: '11', label: '11 - November' },
  { value: '12', label: '12 - December' }
];

const DAY_OPTIONS = [
  { value: 'ALL', label: 'All Days' },
  ...Array.from({ length: 31 }, (_, i) => {
    const d = String(i + 1).padStart(2, '0');
    return { value: d, label: `Day ${d}` };
  })
];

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

  const pulse = Number(vitals.pulseRate) || 75;
  if (pulse < 41) score += 3;
  else if (pulse < 51) score += 1;
  else if (pulse > 130) score += 3;
  else if (pulse > 110) score += 2;
  else if (pulse > 90) score += 1;

  const spo2 = Number(vitals.spO2) || 98;
  if (spo2 < 92) score += 3;
  else if (spo2 < 94) score += 2;
  else if (spo2 < 96) score += 1;

  let level = 'Low Risk';
  let color = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (score >= 7) {
    level = 'High Risk (Critical)';
    color = 'bg-rose-50 text-rose-800 border-rose-300 font-black animate-pulse';
  } else if (score >= 5) {
    level = 'Medium Risk';
    color = 'bg-amber-50 text-amber-800 border-amber-300 font-bold';
  }

  return { score, level, color };
}

export const PatientManagement: React.FC = () => {
  const { patients, addPatient, updatePatient, dischargePatient, removePatient, staff, beds, currentRole, currentUser, recordPatientWardTransfer, updateBedStatus, isFieldCompulsory } = useHospitalOS();

  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  const currentYear = new Date().getFullYear();
  const currentMonth = String(new Date().getMonth() + 1).padStart(2, '0');
  const currentDay = String(new Date().getDate()).padStart(2, '0');

  // Month, Date (Day), and Year Filter states
  const [selectedYear, setSelectedYear] = useState<string>('ALL'); // 'ALL' or '2026', '2025', etc.
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL'); // 'ALL' or '01' through '12'
  const [selectedDay, setSelectedDay] = useState<string>('ALL'); // 'ALL' or '01' through '31'

  // Visual Interactive Calendar & Date Range states
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarViewYear, setCalendarViewYear] = useState(currentYear);
  const [calendarViewMonth, setCalendarViewMonth] = useState(new Date().getMonth()); // 0-indexed (0 = Jan)
  const [dateFilterMode, setDateFilterMode] = useState<'single' | 'range'>('single');
  const [dateRangeStart, setDateRangeStart] = useState<string>(''); // 'YYYY-MM-DD'
  const [dateRangeEnd, setDateRangeEnd] = useState<string>('');     // 'YYYY-MM-DD'

  // View Mode: All Patients List vs Ward-Aligned Admissions Matrix
  const [patientViewMode, setPatientViewMode] = useState<'list' | 'wardMatrix'>('list');

  const [timeRangeFilter, setTimeRangeFilter] = useState<'ALL' | '15Y' | '10Y' | '5Y' | '1Y'>('ALL');
  const [careFilter, setCareFilter] = useState<'ALL' | 'MY'>('ALL');

  // Ward & Bed Transfer Modal state
  const [transferModalPatient, setTransferModalPatient] = useState<Patient | null>(null);
  const [transferTargetBedId, setTransferTargetBedId] = useState('');
  const [transferReason, setTransferReason] = useState('Step-down from ICU to General Ward');

  const handlePatientTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferModalPatient || !transferTargetBedId) return;

    const target = beds.find(b => b.id === transferTargetBedId);
    if (!target) return;

    const sourceBedNumber = transferModalPatient.assignedBed || 'Previous Ward Bed';
    const sourceWard = transferModalPatient.ward || 'General Ward';

    // 1. Record transfer in patient history
    recordPatientWardTransfer(transferModalPatient.id, {
      fromBedNumber: sourceBedNumber,
      fromWard: sourceWard,
      toBedNumber: target.bedNumber,
      toWard: target.wardType,
      reason: transferReason || 'Ward transfer / Clinical management',
      transferredBy: currentUser?.name || 'Staff Nurse'
    });

    // 2. Update destination bed to Occupied
    updateBedStatus(target.id, 'Occupied', transferModalPatient.id, transferModalPatient.name);

    // 3. If old bed exists in beds list, set it to Cleaning
    const oldBedObj = beds.find(b => b.bedNumber === sourceBedNumber);
    if (oldBedObj) {
      updateBedStatus(oldBedObj.id, 'Cleaning');
    }

    setTransferModalPatient(null);
    setTransferTargetBedId('');
    setTransferReason('Step-down from ICU to General Ward');
  };

  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    yearsSet.add(currentYear);
    patients.forEach(p => {
      const pDate = p.admissionDate || p.registrationDate || p.dischargeDate;
      if (pDate) {
        const y = parseInt(pDate.slice(0, 4));
        if (!isNaN(y) && y > 2000 && y <= currentYear + 1) yearsSet.add(y);
      }
    });
    for (let i = 0; i < 15; i++) {
      yearsSet.add(currentYear - i);
    }
    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [patients, currentYear]);

  // Calendar Days Grid Calculator
  const calendarGrid = useMemo(() => {
    const year = calendarViewYear;
    const month = calendarViewMonth;
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 for Sunday
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    // Map patient counts by day in this viewed month
    const patientCountsByDay: Record<number, number> = {};
    const monthStr = String(month + 1).padStart(2, '0');
    const yearStr = String(year);

    patients.forEach(p => {
      const pDate = p.admissionDate || p.registrationDate || p.dischargeDate || '';
      if (pDate.startsWith(`${yearStr}-${monthStr}`)) {
        const dayNum = parseInt(pDate.slice(8, 10));
        if (!isNaN(dayNum)) {
          patientCountsByDay[dayNum] = (patientCountsByDay[dayNum] || 0) + 1;
        }
      }
    });

    const cells: Array<{
      day: number;
      isCurrentMonth: boolean;
      dateStr: string;
      patientCount: number;
      isToday: boolean;
      isSelected: boolean;
      isRangeStart?: boolean;
      isRangeEnd?: boolean;
      isInRange?: boolean;
    }> = [];

    // Leading days from previous month
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      cells.push({
        day: prevMonthDays - i,
        isCurrentMonth: false,
        dateStr: '',
        patientCount: 0,
        isToday: false,
        isSelected: false,
        isRangeStart: false,
        isRangeEnd: false,
        isInRange: false
      });
    }

    // Days in current month
    const todayDateStr = new Date().toISOString().slice(0, 10);
    for (let d = 1; d <= daysInMonth; d++) {
      const dayStr = String(d).padStart(2, '0');
      const dateStr = `${yearStr}-${monthStr}-${dayStr}`;
      const isSelected = selectedYear === yearStr && selectedMonth === monthStr && selectedDay === dayStr;
      const isToday = dateStr === todayDateStr;
      const isRangeStart = dateRangeStart === dateStr;
      const isRangeEnd = dateRangeEnd === dateStr;
      const isInRange = Boolean(dateRangeStart && dateRangeEnd && dateStr > dateRangeStart && dateStr < dateRangeEnd);

      cells.push({
        day: d,
        isCurrentMonth: true,
        dateStr,
        patientCount: patientCountsByDay[d] || 0,
        isToday,
        isSelected,
        isRangeStart,
        isRangeEnd,
        isInRange
      });
    }

    // Trailing days
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      cells.push({
        day: i,
        isCurrentMonth: false,
        dateStr: '',
        patientCount: 0,
        isToday: false,
        isSelected: false,
        isRangeStart: false,
        isRangeEnd: false,
        isInRange: false
      });
    }

    return { cells, totalForMonth: Object.values(patientCountsByDay).reduce((a, b) => a + b, 0) };
  }, [calendarViewYear, calendarViewMonth, patients, selectedYear, selectedMonth, selectedDay, dateRangeStart, dateRangeEnd]);

  const handlePrevMonth = () => {
    if (calendarViewMonth === 0) {
      setCalendarViewMonth(11);
      setCalendarViewYear(y => y - 1);
    } else {
      setCalendarViewMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calendarViewMonth === 11) {
      setCalendarViewMonth(0);
      setCalendarViewYear(y => y + 1);
    } else {
      setCalendarViewMonth(m => m + 1);
    }
  };

  const handleSelectCalendarDay = (day: number) => {
    const yearStr = String(calendarViewYear);
    const monthStr = String(calendarViewMonth + 1).padStart(2, '0');
    const dayStr = String(day).padStart(2, '0');
    const dateStr = `${yearStr}-${monthStr}-${dayStr}`;

    if (dateFilterMode === 'range') {
      if (!dateRangeStart || (dateRangeStart && dateRangeEnd)) {
        setDateRangeStart(dateStr);
        setDateRangeEnd('');
      } else {
        if (dateStr < dateRangeStart) {
          setDateRangeEnd(dateRangeStart);
          setDateRangeStart(dateStr);
        } else {
          setDateRangeEnd(dateStr);
        }
      }
      setSelectedYear('ALL');
      setSelectedMonth('ALL');
      setSelectedDay('ALL');
    } else {
      setSelectedYear(yearStr);
      setSelectedMonth(monthStr);
      setSelectedDay(dayStr);
      setDateRangeStart('');
      setDateRangeEnd('');
      setIsCalendarOpen(false);
    }
  };

  const handleApplyPresetRange = (preset: 'today' | 'last7Days' | 'last30Days' | 'thisMonth') => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    setDateFilterMode('range');
    setSelectedYear('ALL');
    setSelectedMonth('ALL');
    setSelectedDay('ALL');

    if (preset === 'today') {
      setDateRangeStart(todayStr);
      setDateRangeEnd(todayStr);
    } else if (preset === 'last7Days') {
      const past = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      setDateRangeStart(past.toISOString().slice(0, 10));
      setDateRangeEnd(todayStr);
    } else if (preset === 'last30Days') {
      const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      setDateRangeStart(past.toISOString().slice(0, 10));
      setDateRangeEnd(todayStr);
    } else if (preset === 'thisMonth') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
      setDateRangeStart(start);
      setDateRangeEnd(end);
    }
  };

  const handleSelectEntireMonth = () => {
    const yearStr = String(calendarViewYear);
    const monthStr = String(calendarViewMonth + 1).padStart(2, '0');

    setSelectedYear(yearStr);
    setSelectedMonth(monthStr);
    setSelectedDay('ALL');
    setDateRangeStart('');
    setDateRangeEnd('');
    setIsCalendarOpen(false);
  };

  const handleSelectToday = () => {
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    if (dateFilterMode === 'range') {
      setDateRangeStart(todayStr);
      setDateRangeEnd(todayStr);
    } else {
      setSelectedYear(String(today.getFullYear()));
      setSelectedMonth(String(today.getMonth() + 1).padStart(2, '0'));
      setSelectedDay(String(today.getDate()).padStart(2, '0'));
      setDateRangeStart('');
      setDateRangeEnd('');
    }
    setCalendarViewYear(today.getFullYear());
    setCalendarViewMonth(today.getMonth());
    setIsCalendarOpen(false);
  };

  const handleResetDateFilters = () => {
    setSelectedYear('ALL');
    setSelectedMonth('ALL');
    setSelectedDay('ALL');
    setDateRangeStart('');
    setDateRangeEnd('');
  };

  const isDateFilterActive = selectedYear !== 'ALL' || selectedMonth !== 'ALL' || selectedDay !== 'ALL' || Boolean(dateRangeStart);

  const activeDateFilterLabel = useMemo(() => {
    if (!isDateFilterActive) return null;
    if (dateRangeStart) {
      if (dateRangeEnd) {
        return `${dateRangeStart} → ${dateRangeEnd}`;
      }
      return `From ${dateRangeStart}`;
    }
    const parts: string[] = [];
    if (selectedDay !== 'ALL') parts.push(`Day ${selectedDay}`);
    if (selectedMonth !== 'ALL') parts.push(MONTH_NAMES[parseInt(selectedMonth) - 1]);
    if (selectedYear !== 'ALL') parts.push(`Year ${selectedYear}`);
    return parts.join(' ');
  }, [isDateFilterActive, selectedDay, selectedMonth, selectedYear, dateRangeStart, dateRangeEnd]);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [selectedRecordPatient, setSelectedRecordPatient] = useState<Patient | null>(null);
  const [dischargeModalPatient, setDischargeModalPatient] = useState<Patient | null>(null);
  const [dischargeSummaryText, setDischargeSummaryText] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(25);
  const [expandedPatientIds, setExpandedPatientIds] = useState<Record<string, boolean>>({});
  const togglePatientDropdown = (id: string) => {
    setExpandedPatientIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Receptionist Token Queue states
  const [isTokenBoardOpen, setIsTokenBoardOpen] = useState(false);
  const [servingToken, setServingToken] = useState(() => {
    return parseInt(localStorage.getItem('hospital_serving_token') || '101');
  });
  const [nextIssueToken, setNextIssueToken] = useState(() => {
    return parseInt(localStorage.getItem('hospital_next_token') || '105');
  });
  const [selectedVisitorPatient, setSelectedVisitorPatient] = useState<Patient | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Quick Update Bedside Vitals state
  const [vitalsModalPatient, setVitalsModalPatient] = useState<Patient | null>(null);
  const [tempInput, setTempInput] = useState('');
  const [bpInput, setBpInput] = useState('');
  const [pulseInput, setPulseInput] = useState('');
  const [spo2Input, setSpo2Input] = useState('');

  const openVitalsModal = (pt: Patient) => {
    setVitalsModalPatient(pt);
    setTempInput(pt.vitals.temperature || '98.6 °F');
    setBpInput(pt.vitals.bloodPressure || '120/80 mmHg');
    setPulseInput(String(pt.vitals.pulseRate ?? 75));
    setSpo2Input(String(pt.vitals.spO2 ?? 99));
  };

  const handleSaveVitalsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vitalsModalPatient) return;
    const newVitals = {
      ...vitalsModalPatient.vitals,
      temperature: tempInput.trim() || '98.6 °F',
      bloodPressure: bpInput.trim() || '120/80 mmHg',
      pulseRate: Number(pulseInput.trim()) || 75,
      spO2: Number(spo2Input.trim()) || 99,
      recordedAt: new Date().toISOString()
    };
    updatePatient(vitalsModalPatient.id, { vitals: newVitals });
    if (selectedRecordPatient && selectedRecordPatient.id === vitalsModalPatient.id) {
      setSelectedRecordPatient({ ...selectedRecordPatient, vitals: newVitals });
    }
    showToast(`Updated bedside vitals for ${vitalsModalPatient.name}.`);
    setVitalsModalPatient(null);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCallNextToken = () => {
    const next = servingToken + 1;
    setServingToken(next);
    localStorage.setItem('hospital_serving_token', String(next));
    showToast(`Called Token #${next} for OPD Chamber consultation.`);
  };

  const handleIssueNewToken = () => {
    const issued = nextIssueToken;
    setNextIssueToken(n => n + 1);
    localStorage.setItem('hospital_next_token', String(issued + 1));
    showToast(`Generated OPD Token #${issued} for arriving patient.`);
  };

  // Doctors list from staff
  const doctorList = staff.filter(s => s.role === 'doctor');
  const availableBeds = beds.filter(b => b.status === 'Available');

  // New Patient Form State
  const [formData, setFormData] = useState({
    name: '',
    age: '',
    gender: 'Male',
    bloodGroup: 'B+ Positive',
    phone: '',
    email: '',
    registrationDate: new Date().toISOString().slice(0, 10),
    allergies: '',
    chronicConditions: '',
    status: 'Outpatient' as Patient['status'],
    assignedDoctorName: doctorList[0]?.name || (currentUser.role === 'doctor' ? currentUser.name : 'Duty Doctor'),
    assignedBed: '',
    temperature: '98.6 °F',
    bloodPressure: '120/80 mmHg',
    pulseRate: '75',
    spO2: '99',
    abhaAddress: ''
  });

  const isAssignedToCurrentDoctor = (p: Patient) => {
    if (!currentUser || currentUser.role !== 'doctor') return true;
    const currentNameLower = currentUser.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const patientDoctorLower = (p.assignedDoctorName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return (
      p.assignedDoctorId === currentUser.id ||
      patientDoctorLower.includes(currentNameLower) ||
      currentNameLower.includes(patientDoctorLower)
    );
  };

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase();

    return patients.filter(p => {
      if (careFilter === 'MY' && !isAssignedToCurrentDoctor(p)) {
        return false;
      }
      const matchesSearch = !q ||
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.phone.includes(search) ||
        p.assignedDoctorName.toLowerCase().includes(q);
      const matchesStatus = selectedStatus === 'ALL' || p.status === selectedStatus;

      // Month, Date (Day), Year & Date Range Filtering
      let matchesTime = true;
      const pDateStr = p.admissionDate || p.registrationDate || p.dischargeDate || '';

      if (dateRangeStart) {
        if (!pDateStr) {
          matchesTime = false;
        } else {
          const rawDate = pDateStr.slice(0, 10);
          if (dateRangeEnd) {
            matchesTime = rawDate >= dateRangeStart && rawDate <= dateRangeEnd;
          } else {
            matchesTime = rawDate >= dateRangeStart;
          }
        }
      } else if (pDateStr) {
        const pYear = pDateStr.slice(0, 4);
        const pMonth = pDateStr.slice(5, 7);
        const pDay = pDateStr.slice(8, 10);

        if (selectedYear !== 'ALL' && pYear !== selectedYear) {
          matchesTime = false;
        }
        if (selectedMonth !== 'ALL' && pMonth !== selectedMonth) {
          matchesTime = false;
        }
        if (selectedDay !== 'ALL' && pDay !== selectedDay) {
          matchesTime = false;
        }
      } else if (selectedYear !== 'ALL' || selectedMonth !== 'ALL' || selectedDay !== 'ALL') {
        matchesTime = false;
      }

      return matchesSearch && matchesStatus && matchesTime;
    });
  }, [patients, careFilter, search, selectedStatus, selectedYear, selectedMonth, selectedDay, dateRangeStart, dateRangeEnd, currentUser.id, currentUser.name]);

  const visiblePatients = useMemo(
    () => filteredPatients.slice(0, visibleLimit),
    [filteredPatients, visibleLimit]
  );

  const wardAdmissionsMatrix = useMemo(() => {
    // Show admitted or emergency patients matching the current query / date filter
    const admittedList = filteredPatients.filter(p =>
      p.status === 'Admitted' || p.status === 'In Emergency' || Boolean(p.assignedBed)
    );

    const wardsConfig = [
      {
        id: 'ICU',
        name: 'ICU (Intensive Care Unit)',
        icon: '🫀',
        floor: 'Floor 2 • Critical Care Wing',
        tag: 'Critical Care',
        badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
        dotColor: 'bg-rose-600',
        filterFn: (w: string, b: string, s: string) => w.includes('icu') || b.includes('icu')
      },
      {
        id: 'Emergency',
        name: 'Emergency & Trauma Triage',
        icon: '🚨',
        floor: 'Ground Floor • Resuscitation Bay',
        tag: 'Acute Triage',
        badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
        dotColor: 'bg-amber-600',
        filterFn: (w: string, b: string, s: string) => w.includes('emergency') || w.includes('triage') || b.includes('emg') || s === 'In Emergency'
      },
      {
        id: 'General',
        name: 'General Inpatient Ward (Male / Female)',
        icon: '🛏️',
        floor: 'Floor 1 • Medical & Surgical',
        tag: 'Standard Inpatient',
        badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        dotColor: 'bg-emerald-600',
        filterFn: (w: string, b: string, s: string) => (w.includes('general') || b.includes('gen') || b.includes('ward')) && !w.includes('icu')
      },
      {
        id: 'Deluxe',
        name: 'Semi-Private & Private Deluxe Ward',
        icon: '⭐',
        floor: 'Floor 3 • Premium Suites',
        tag: 'Private Suite',
        badgeColor: 'bg-blue-50 text-blue-800 border-blue-200',
        dotColor: 'bg-blue-600',
        filterFn: (w: string, b: string, s: string) => w.includes('deluxe') || w.includes('private') || b.includes('del') || b.includes('pvt')
      },
      {
        id: 'Maternity',
        name: 'Pediatric & Maternity Ward',
        icon: '👶',
        floor: 'Floor 2 • Maternal & Child Health',
        tag: 'Maternal & Child',
        badgeColor: 'bg-purple-50 text-purple-800 border-purple-200',
        dotColor: 'bg-purple-600',
        filterFn: (w: string, b: string, s: string) => w.includes('pediatric') || w.includes('maternity') || b.includes('ped') || b.includes('mat')
      }
    ];

    return wardsConfig.map(ward => {
      const wardPatients = admittedList.filter(p => {
        const w = (p.ward || '').toLowerCase();
        const b = (p.assignedBed || '').toLowerCase();
        return ward.filterFn(w, b, p.status);
      });

      const totalBedsInWard = beds.filter(b => b.wardType.toLowerCase().includes(ward.id.toLowerCase())).length;

      return {
        ...ward,
        patients: wardPatients,
        totalBeds: totalBedsInWard
      };
    });
  }, [filteredPatients, beds]);

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    if (isFieldCompulsory('patient', 'phone') && !formData.phone.trim()) {
      alert('Phone Number is compulsory for this hospital facility.');
      return;
    }
    if (isFieldCompulsory('patient', 'age') && !formData.age) {
      alert('Patient Age is compulsory for this hospital facility.');
      return;
    }
    if (isFieldCompulsory('patient', 'email') && !formData.email.trim()) {
      alert('Email Address is compulsory for this hospital facility.');
      return;
    }

    addPatient({
      name: formData.name.trim(),
      age: parseInt(formData.age) || 0,
      gender: formData.gender as any,
      bloodGroup: formData.bloodGroup,
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      registrationDate: formData.registrationDate || new Date().toISOString().slice(0, 10),
      allergies: formData.allergies ? formData.allergies.split(',').map(s => s.trim()) : [],
      chronicConditions: formData.chronicConditions ? formData.chronicConditions.split(',').map(s => s.trim()) : [],
      status: formData.status,
      assignedDoctorName: formData.assignedDoctorName,
      assignedBed: formData.assignedBed || undefined,
      abhaAddress: formData.abhaAddress ? formData.abhaAddress.trim() : '',
      vitals: {
        temperature: formData.temperature || '',
        bloodPressure: formData.bloodPressure || '',
        pulseRate: parseInt(formData.pulseRate) || 0,
        spO2: parseInt(formData.spO2) || 0,
        respiratoryRate: 18,
        bmi: '22.8',
        recordedAt: 'Just Now'
      }
    });

    setIsRegisterModalOpen(false);
    setFormData({
      name: '',
      age: '',
      gender: 'Male',
      bloodGroup: 'B+ Positive',
      phone: '',
      email: '',
      registrationDate: new Date().toISOString().slice(0, 10),
      allergies: '',
      chronicConditions: '',
      status: 'Outpatient',
      assignedDoctorName: doctorList[0]?.name || (currentUser.role === 'doctor' ? currentUser.name : 'Duty Doctor'),
      assignedBed: '',
      temperature: '98.6 °F',
      bloodPressure: '120/80 mmHg',
      pulseRate: '75',
      spO2: '99',
      abhaAddress: ''
    });
  };

  const {
    totalPatients,
    admittedCount,
    outpatientCount,
    myPatientsCount
  } = useMemo(() => {
    let admitted = 0;
    let outpatient = 0;
    let mine = 0;
    for (const p of patients) {
      if (p.status === 'Admitted' || p.status === 'In Emergency') admitted++;
      else if (p.status === 'Outpatient') outpatient++;
      if (isAssignedToCurrentDoctor(p)) mine++;
    }
    return {
      totalPatients: patients.length,
      admittedCount: admitted,
      outpatientCount: outpatient,
      myPatientsCount: mine
    };
  }, [patients, currentUser.id, currentUser.name]);

  return (
    <div className="space-y-6">
      {/* Architectural Workspace Banner */}
      <div className="workspace-banner workspace-banner-patients p-6 sm:p-7 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="px-3 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/15  border border-hospital-300/30 text-hospital-100">
              Clinical Patients Directory &amp; Vitals
            </span>
            {currentRole === 'doctor' && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/10 text-hospital-50 border border-white/15">
                Logged in as {currentUser.name}
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl font-extrabold text-white flex items-center gap-2.5 tracking-tight">
            <Users className="w-6 h-6 text-hospital-300" />
            <span>Hospital Patients &amp; Bedside Care</span>
          </h2>
          <p className="text-xs sm:text-sm text-hospital-50 mt-0.5 max-w-2xl">
            Complete clinical directory showing bedside vitals, assigned clinicians, ward beds, and diagnostic records in one unified display.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsTokenBoardOpen(prev => !prev)}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 shadow-lg transition active:scale-[0.98] cursor-pointer ${isTokenBoardOpen ? 'bg-[#1D3B23] text-white border border-[#CBD6BA]' : 'bg-white hover:bg-hospital-50 text-[#10221F]'
              }`}
          >
            <Zap className="w-4 h-4 text-amber-500" />
            <span>OPD Token Queue (Serving #{servingToken})</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isTokenBoardOpen ? 'rotate-180' : ''}`} />
          </button>

          <button
            onClick={() => setIsRegisterModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-hospital-50 text-[#10221F] font-bold text-xs flex items-center gap-2 shadow-card transition active:scale-[0.98] flex-shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-[#39786B]" />
            <span>Register New Patient</span>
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

      {/* ================= RECEPTIONIST OPD TOKEN BOARD DRAWER ================= */}
      {isTokenBoardOpen && (
        <div className="p-5 sm:p-6 rounded-2xl border-2 border-[#CBD6BA] bg-white shadow-md space-y-4 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#CBD6BA]">
            <div>
              <h3 className="font-display font-extrabold text-base text-hospital-950 flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-500" />
                <span>Live Front-Desk OPD Token Queue &amp; Chamber Calling Board</span>
              </h3>
              <p className="text-xs text-hospital-700">Manage patient queue flow, issue sequential tokens, and announce next chamber visits</p>
            </div>
            <button
              onClick={() => setIsTokenBoardOpen(false)}
              className="text-xs text-[#2D4530] font-bold hover:underline self-end sm:self-auto cursor-pointer"
            >
              Close Queue ⌃
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#E5E8CE]/60 border border-[#CBD6BA] text-center space-y-1">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1D3B23] block">
                CURRENTLY SERVING IN CHAMBER
              </span>
              <span className="font-display font-black text-4xl text-[#111D12] font-mono block">
                #{servingToken}
              </span>
              <p className="text-[11px] text-[#2D4530] font-semibold">Dr. Arjun Mehta, MD • Chamber 3</p>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAF4] border border-[#CBD6BA] text-center space-y-1">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#2D4530] block">
                NEXT IN WAITING QUEUE
              </span>
              <span className="font-display font-black text-4xl text-[#39786B] font-mono block">
                #{servingToken + 1}
              </span>
              <p className="text-[11px] text-hospital-700 font-medium">Estimated wait: ~5 mins</p>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#CBD6BA] flex flex-col justify-center gap-2">
              <button
                onClick={handleCallNextToken}
                className="w-full py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#111D12] text-white font-extrabold text-xs shadow-sm transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Call Next Patient (#{servingToken + 1})</span>
              </button>
              <button
                onClick={handleIssueNewToken}
                className="w-full py-2.5 rounded-xl bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#1D3B23] font-extrabold text-xs transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 border border-[#CBD6BA]"
              >
                <span>+ Issue Token (#{nextIssueToken}) to Walk-In</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KPI Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="relative overflow-hidden lavish-card lavish-card-hover p-4">
          <span className="text-[11px] font-bold text-hospital-900 uppercase tracking-wide">Total Patients</span>
          <p className="font-display text-2xl font-bold text-hospital-950 mt-1 tabular-nums">{totalPatients}</p>
          <span className="text-[11px] font-medium text-hospital-800">Registered in hospital</span>
        </div>

        <div className="relative overflow-hidden lavish-card lavish-card-hover p-4">
          <span className="text-[11px] font-bold text-hospital-800 uppercase tracking-wide">Active Outpatients</span>
          <p className="font-display text-2xl font-bold text-hospital-700 mt-1 tabular-nums">{outpatientCount}</p>
          <span className="text-[11px] font-medium text-hospital-800">OPD consultations</span>
        </div>

        <div className="relative overflow-hidden lavish-card lavish-card-hover p-4">
          <span className="text-[11px] font-bold text-hospital-800 uppercase tracking-wide">Inpatient Admissions</span>
          <p className="font-display text-2xl font-bold text-hospital-700 mt-1 tabular-nums">{admittedCount}</p>
          <span className="text-[11px] font-medium text-hospital-800">IPD &amp; Emergency beds</span>
        </div>

        <div className="relative overflow-hidden lavish-card lavish-card-hover p-4">
          <span className="text-[11px] font-bold text-[#39786B] uppercase tracking-wide">
            {currentRole === 'doctor' ? 'My Care Queue' : 'Assigned to Doctors'}
          </span>
          <p className="font-display text-2xl font-bold text-[#39786B] mt-1 tabular-nums">
            {currentRole === 'doctor' ? myPatientsCount : totalPatients}
          </p>
          <span className="text-[11px] font-medium text-hospital-800">Active medical coverage</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="lavish-card p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 max-w-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-hospital-700 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by patient name, ID, phone, or doctor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-hospital-50/90 border border-hospital-300 rounded-xl pl-10 pr-9 py-2.5 text-xs font-medium text-hospital-950 placeholder-hospital-500 focus:outline-none focus:border-[#39786B] focus:ring-4 focus:ring-[#39786B]/10 focus:bg-white transition"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-hospital-700 hover:text-hospital-900 hover:bg-hospital-300/70 transition"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {currentRole === 'doctor' && (
            <div className="flex items-center bg-hospital-50 p-1 rounded-xl text-xs font-bold border border-hospital-300/80">
              <button
                onClick={() => setCareFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg transition ${careFilter === 'ALL' ? 'bg-white text-hospital-950 shadow-sm' : 'text-hospital-800 hover:text-hospital-950'
                  }`}
              >
                All ({totalPatients})
              </button>
              <button
                onClick={() => setCareFilter('MY')}
                className={`px-3 py-1.5 rounded-lg transition ${careFilter === 'MY' ? 'bg-white text-[#39786B] shadow-sm' : 'text-hospital-800 hover:text-hospital-950'
                  }`}
              >
                My Care ({myPatientsCount})
              </button>
            </div>
          )}
        </div>

        {/* Status & Calendar Date Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 md:pb-0">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Calendar Pop-up Trigger Button */}
            {!isDateFilterActive ? (
              <button
                type="button"
                onClick={() => setIsCalendarOpen(true)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 bg-white hover:bg-[#F5F7EC] text-[#111D12] border-2 border-[#CBD6BA] shadow-xs cursor-pointer active:scale-95"
                title="Open calendar to filter patients by admission or registration date"
              >
                <Calendar className="w-4 h-4 text-[#1D3B23]" />
                <span>Select Date / Calendar</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-[#E5E8CE] border-2 border-[#1D3B23] px-3 py-1.5 rounded-xl shadow-xs">
                <button
                  type="button"
                  onClick={() => setIsCalendarOpen(true)}
                  className="flex items-center gap-1.5 text-xs font-black text-[#1D3B23] cursor-pointer hover:underline"
                  title="Click to pick a different date"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{activeDateFilterLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetDateFilters}
                  title="Clear date filter and show all records"
                  className="text-[#1D3B23] hover:text-red-700 font-black text-sm ml-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}
          </div>

          {/* Status Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {['ALL', 'Admitted', 'Outpatient', 'In Emergency', 'Discharged'].map((status) => (
              <button
                key={status}
                onClick={() => setSelectedStatus(status)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${selectedStatus === status
                    ? 'btn-zoho-primary text-white shadow-sm'
                    : 'bg-white hover:bg-hospital-50 text-hospital-900 border border-hospital-300'
                  }`}
              >
                {status === 'ALL' ? 'All Status' : status}
              </button>
            ))}
          </div>
        </div>

        {/* ================= INTERACTIVE VISUAL CALENDAR POPUP MODAL ================= */}
        {isCalendarOpen && createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsCalendarOpen(false);
            }}
          >
            <div
              className="relative w-full max-w-md bg-white rounded-3xl border-2 border-[#1D3B23]/30 shadow-2xl p-5 sm:p-6 space-y-4 my-auto overflow-y-auto"
              style={{ maxHeight: 'calc(100dvh - 32px)' }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Calendar Header with Navigation */}
              <div className="flex items-center justify-between pb-3 border-b-2 border-[#CBD6BA]">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#1D3B23] text-white flex items-center justify-center shadow-xs">
                    <Calendar className="w-5 h-5 text-[#E5E8CE]" />
                  </div>
                  <div>
                    <h3 className="font-display font-black text-base text-[#111D12]">
                      {dateFilterMode === 'range' ? 'Select Date Range' : 'Select Patient Date'}
                    </h3>
                    <p className="text-[11px] text-[#2D4530] font-medium">
                      {dateFilterMode === 'range'
                        ? 'Pick start and end dates to filter patient admissions'
                        : 'Pick any date to view admitted & registered patients'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsCalendarOpen(false)}
                  className="w-8 h-8 rounded-xl bg-[#F5F7EC] hover:bg-[#E5E8CE] text-[#111D12] flex items-center justify-center font-bold text-sm cursor-pointer transition"
                >
                  ✕
                </button>
              </div>

              {/* Mode Switcher: Single Day vs Date Range (From → To) */}
              <div className="flex items-center justify-center p-1 rounded-2xl bg-[#F5F7EC] border border-[#CBD6BA] text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setDateFilterMode('single');
                    setDateRangeStart('');
                    setDateRangeEnd('');
                  }}
                  className={`flex-1 py-1.5 px-3 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    dateFilterMode === 'single'
                      ? 'bg-[#1D3B23] text-white shadow-xs font-black'
                      : 'text-[#2D4530] hover:text-[#111D12]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Single Day</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDateFilterMode('range');
                    setSelectedYear('ALL');
                    setSelectedMonth('ALL');
                    setSelectedDay('ALL');
                  }}
                  className={`flex-1 py-1.5 px-3 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    dateFilterMode === 'range'
                      ? 'bg-[#1D3B23] text-white shadow-xs font-black'
                      : 'text-[#2D4530] hover:text-[#111D12]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Date Range (From → To)</span>
                </button>
              </div>

              {/* Date Range Direct Inputs & Quick Presets */}
              {dateFilterMode === 'range' && (
                <div className="p-3 rounded-2xl bg-[#FDFEFB] border-2 border-[#CBD6BA] space-y-2.5 animate-in fade-in">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="text-[10px] font-extrabold text-[#2D4530] uppercase tracking-wider block mb-1">
                        From Date (Start)
                      </label>
                      <input
                        type="date"
                        value={dateRangeStart}
                        onChange={e => setDateRangeStart(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-[#CBD6BA] bg-white text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-extrabold text-[#2D4530] uppercase tracking-wider block mb-1">
                        To Date (End)
                      </label>
                      <input
                        type="date"
                        value={dateRangeEnd}
                        onChange={e => setDateRangeEnd(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-[#CBD6BA] bg-white text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                      />
                    </div>
                  </div>

                  {/* Range Presets */}
                  <div className="flex items-center gap-1.5 flex-wrap text-[11px] pt-1 border-t border-[#CBD6BA]/50">
                    <span className="text-[10px] font-bold text-[#2D4530]">Quick:</span>
                    <button
                      type="button"
                      onClick={() => handleApplyPresetRange('today')}
                      className="px-2 py-0.5 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] font-bold cursor-pointer transition border border-[#CBD6BA]"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPresetRange('last7Days')}
                      className="px-2 py-0.5 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] font-bold cursor-pointer transition border border-[#CBD6BA]"
                    >
                      Last 7 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPresetRange('last30Days')}
                      className="px-2 py-0.5 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] font-bold cursor-pointer transition border border-[#CBD6BA]"
                    >
                      Last 30 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPresetRange('thisMonth')}
                      className="px-2 py-0.5 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] font-bold cursor-pointer transition border border-[#CBD6BA]"
                    >
                      This Month
                    </button>
                  </div>
                </div>
              )}

              {/* Month & Year Navigation Row */}
              <div className="flex items-center justify-between gap-2 bg-[#F5F7EC] p-2 rounded-2xl border border-[#CBD6BA]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    className="p-1.5 rounded-lg bg-white hover:bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] transition cursor-pointer shadow-xs"
                    title="Previous Month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    className="p-1.5 rounded-lg bg-white hover:bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] transition cursor-pointer shadow-xs"
                    title="Next Month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={calendarViewMonth}
                    onChange={e => {
                      const m = parseInt(e.target.value);
                      setCalendarViewMonth(m);
                      setSelectedMonth(String(m + 1).padStart(2, '0'));
                    }}
                    className="px-2.5 py-1 rounded-xl border border-[#CBD6BA] text-xs font-bold bg-white text-[#111D12] cursor-pointer"
                  >
                    {MONTH_NAMES.map((name, idx) => (
                      <option key={name} value={idx}>{name}</option>
                    ))}
                  </select>

                  <select
                    value={calendarViewYear}
                    onChange={e => {
                      const yr = parseInt(e.target.value);
                      setCalendarViewYear(yr);
                      setSelectedYear(String(yr));
                    }}
                    className="px-2.5 py-1 rounded-xl border border-[#CBD6BA] text-xs font-bold bg-white text-[#111D12] cursor-pointer"
                  >
                    {availableYears.map(yr => (
                      <option key={yr} value={yr}>Year {yr}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Weekdays Header */}
              <div className="grid grid-cols-7 gap-1 text-center font-extrabold text-[11px] text-[#1D3B23] uppercase tracking-wider py-1 border-b border-[#CBD6BA]/50">
                <span className="text-rose-700">Sun</span>
                <span>Mon</span>
                <span>Tue</span>
                <span>Wed</span>
                <span>Thu</span>
                <span>Fri</span>
                <span>Sat</span>
              </div>

              {/* Calendar Days Grid */}
              <div className="grid grid-cols-7 gap-1.5">
                {calendarGrid.cells.map((cell, idx) => {
                  if (!cell.isCurrentMonth) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="h-10 sm:h-11 rounded-xl border border-transparent bg-gray-50/50 flex items-center justify-center text-gray-300 text-xs font-medium"
                      >
                        <span>{cell.day}</span>
                      </div>
                    );
                  }

                  const isRangeActive = cell.isRangeStart || cell.isRangeEnd;
                  const isInBetween = cell.isInRange;

                  return (
                    <button
                      key={`day-${cell.day}`}
                      type="button"
                      onClick={() => handleSelectCalendarDay(cell.day)}
                      className={`h-11 sm:h-12 rounded-xl border transition flex flex-col items-center justify-between p-1 cursor-pointer text-left relative ${
                        isRangeActive
                          ? 'bg-[#1D3B23] text-white border-[#1D3B23] shadow-md ring-2 ring-[#1D3B23]/30 scale-[1.03]'
                          : isInBetween
                          ? 'bg-[#E5E8CE] text-[#111D12] border-y-2 border-[#1D3B23]/50 font-black'
                          : cell.isSelected
                          ? 'bg-[#1D3B23] text-white border-[#1D3B23] shadow-md ring-2 ring-[#1D3B23]/30 scale-[1.03]'
                          : cell.isToday
                          ? 'bg-[#E5E8CE] text-[#111D12] border-2 border-[#1D3B23] font-black'
                          : 'bg-[#FDFEFB] hover:bg-[#E5E8CE]/60 text-[#111D12] border-[#CBD6BA]'
                      }`}
                      title={
                        dateFilterMode === 'range'
                          ? `Click to set ${!dateRangeStart || (dateRangeStart && dateRangeEnd) ? 'start date' : 'end date'}`
                          : cell.patientCount > 0 ? `${cell.patientCount} patients on this day` : 'Select date'
                      }
                    >
                      <div className="w-full flex items-center justify-between">
                        <span className={`text-xs font-black ${isRangeActive || cell.isSelected ? 'text-white' : 'text-[#111D12]'}`}>
                          {cell.day}
                        </span>
                        {cell.isToday && (
                          <span className={`text-[8px] font-bold px-1 rounded ${isRangeActive || cell.isSelected ? 'bg-white/20 text-white' : 'bg-[#1D3B23] text-white'}`}>
                            Today
                          </span>
                        )}
                      </div>

                      {/* Patient count badge if records exist on this day */}
                      {cell.patientCount > 0 ? (
                        <span className={`text-[9px] font-black px-1.5 py-0.2 rounded-full flex items-center gap-1 ${
                          isRangeActive || cell.isSelected
                            ? 'bg-emerald-300 text-[#111D12]'
                            : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        }`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                          <span>{cell.patientCount} {cell.patientCount === 1 ? 'pt' : 'pts'}</span>
                        </span>
                      ) : (
                        <span className="text-[9px] text-gray-300 font-normal opacity-0 group-hover:opacity-100">&bull;</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Calendar Footer Actions */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-[#CBD6BA] text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectToday}
                    className="px-2.5 py-1 rounded-xl bg-white hover:bg-[#E5E8CE] text-[#111D12] font-black transition cursor-pointer border border-[#CBD6BA]"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectEntireMonth}
                    className="px-2.5 py-1 rounded-xl bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] font-black transition cursor-pointer border border-[#CBD6BA]"
                  >
                    Entire Month ({MONTH_NAMES[calendarViewMonth].slice(0, 3)})
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleResetDateFilters();
                      setIsCalendarOpen(false);
                    }}
                    className="text-xs text-[#2D4530] hover:text-[#111D12] font-bold underline cursor-pointer"
                  >
                    Clear Filter
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCalendarOpen(false)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-black transition cursor-pointer shadow-xs"
                  >
                    {dateFilterMode === 'range' && dateRangeStart ? 'Apply Range' : 'Done'}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* Active Date / Month / Year Filter Banner */}
        {isDateFilterActive && (
          <div className="flex items-center justify-between bg-[#E5E8CE]/80 border-2 border-[#CBD6BA] rounded-xl px-4 py-2 text-xs text-[#1D3B23] animate-in fade-in">
            <div className="flex items-center gap-2 flex-wrap">
              <Calendar className="w-4 h-4 text-[#1D3B23]" />
              <span className="font-bold">
                Filtered by: <span className="underline font-black">{activeDateFilterLabel}</span>
              </span>
              <span className="text-[11px] text-[#2D4530] font-semibold bg-white/70 px-2 py-0.5 rounded-md border border-[#CBD6BA]">
                {filteredPatients.length} {filteredPatients.length === 1 ? 'patient record found' : 'patient records found'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleResetDateFilters}
              className="text-[11px] font-bold text-[#1D3B23] hover:underline cursor-pointer"
            >
              Show All Records ✕
            </button>
          </div>
        )}

        {/* View Toggle: Standard Directory vs Ward-Aligned Admissions Matrix */}
        <div className="flex items-center justify-between gap-3 flex-wrap pt-1 border-t border-[#CBD6BA]/50">
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-2xl border-2 border-[#CBD6BA] shadow-xs text-xs font-bold">
            <button
              type="button"
              onClick={() => setPatientViewMode('list')}
              className={`px-3.5 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
                patientViewMode === 'list'
                  ? 'bg-[#1D3B23] text-white shadow-xs font-black'
                  : 'text-[#2D4530] hover:text-[#111D12]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>All Patients Directory ({filteredPatients.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setPatientViewMode('wardMatrix')}
              className={`px-3.5 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
                patientViewMode === 'wardMatrix'
                  ? 'bg-[#1D3B23] text-white shadow-xs font-black'
                  : 'text-[#2D4530] hover:text-[#111D12]'
              }`}
            >
              <BedDouble className="w-3.5 h-3.5" />
              <span>Ward-Aligned Admissions Matrix ({admittedCount})</span>
            </button>
          </div>

          {patientViewMode === 'wardMatrix' && (
            <p className="text-xs text-[#2D4530] font-bold">
              Showing inpatients admitted by ward for selected calendar period
            </p>
          )}
        </div>
      </div>

      {/* WARD-ALIGNED ADMISSIONS MATRIX VIEW */}
      {patientViewMode === 'wardMatrix' ? (
        <div className="space-y-6 animate-in fade-in duration-200">
          {wardAdmissionsMatrix.map(ward => (
            <div
              key={ward.id}
              className="rounded-3xl border-2 border-[#CBD6BA] bg-white overflow-hidden shadow-sm"
            >
              {/* Ward Header Banner */}
              <div className="p-4 sm:p-5 bg-[#F5F7EC] border-b-2 border-[#CBD6BA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-white border-2 border-[#CBD6BA] flex items-center justify-center text-lg shadow-xs">
                    {ward.icon}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-extrabold text-base text-[#111D12]">
                        {ward.name}
                      </h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${ward.badgeColor}`}>
                        <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 ${ward.dotColor}`} />
                        {ward.tag}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-[#2D4530]">
                      {ward.floor} &bull; {ward.totalBeds > 0 ? `${ward.totalBeds} Total Beds in Ward` : 'Multi-bed ward'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-[#111D12] bg-white px-3 py-1.5 rounded-xl border border-[#CBD6BA] shadow-xs">
                    {ward.patients.length} {ward.patients.length === 1 ? 'Patient Admitted' : 'Patients Admitted'}
                  </span>
                </div>
              </div>

              {/* Ward Patients Aligned Table / Grid */}
              {ward.patients.length === 0 ? (
                <div className="p-8 text-center bg-white space-y-1">
                  <p className="text-xs font-bold text-[#2D4530]">
                    No patients currently admitted in {ward.name} for this period.
                  </p>
                  <p className="text-[11px] text-gray-400">
                    Beds are clean, sanitized, and ready for immediate patient allocation.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAFBF7] border-b border-[#CBD6BA] text-[11px] font-extrabold text-[#2D4530] uppercase tracking-wider">
                        <th className="py-3 px-4">Bed Number</th>
                        <th className="py-3 px-4">Patient Details</th>
                        <th className="py-3 px-4">Admission Date &amp; Time</th>
                        <th className="py-3 px-4">Attending Doctor</th>
                        <th className="py-3 px-4">Recent Diagnosis</th>
                        <th className="py-3 px-4">NEWS2 Vitals</th>
                        <th className="py-3 px-4 text-right">Ward Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#CBD6BA]/40">
                      {ward.patients.map(p => {
                        const news = computeNEWS2(p.vitals);
                        return (
                          <tr key={p.id} className="hover:bg-[#F8FAF4] transition">
                            <td className="py-3 px-4 font-mono font-black text-sm text-[#1D3B23]">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#E5E8CE] border border-[#CBD6BA]">
                                <BedDouble className="w-3.5 h-3.5 text-[#1D3B23]" />
                                {p.assignedBed || 'Bed Assigned'}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <span className="font-extrabold text-hospital-950 text-sm block">{p.name}</span>
                              <span className="text-[11px] text-hospital-800 font-medium">
                                {p.gender}, {p.age}y &bull; Blood: <strong className="text-hospital-950">{p.bloodGroup}</strong> &bull; {p.phone}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] font-bold text-[#111D12]">
                              <div className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-[#39786B]" />
                                <span>{p.admissionDate || p.registrationDate || 'Recently Admitted'}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4 font-semibold text-hospital-950">
                              <div className="flex items-center gap-1">
                                <Stethoscope className="w-3.5 h-3.5 text-[#39786B]" />
                                <span>{p.assignedDoctorName}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4 max-w-xs truncate text-[11px] text-hospital-900 font-medium">
                              {p.recentDiagnosis || p.chronicConditions?.join(', ') || 'Inpatient Observation'}
                            </td>
                            <td className="py-3 px-4">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${news.color}`}>
                                NEWS2: {news.score} ({news.level})
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTransferModalPatient(p);
                                    setTransferTargetBedId('');
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#1D3B23] text-[11px] font-extrabold border border-[#CBD6BA] cursor-pointer transition"
                                  title="Transfer patient to another bed / ward"
                                >
                                  Shift Bed
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openVitalsModal(p)}
                                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-hospital-50 text-hospital-900 text-[11px] font-extrabold border border-hospital-300 cursor-pointer transition"
                                  title="Update bedside vitals"
                                >
                                  Vitals
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedRecordPatient(p)}
                                  className="px-2.5 py-1 rounded-lg bg-[#1D3B23] hover:bg-[#122617] text-white text-[11px] font-extrabold cursor-pointer transition shadow-xs"
                                  title="View full patient record"
                                >
                                  Profile
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        /* ALL IN ONE UNIFIED PATIENTS DISPLAY */
        filteredPatients.length === 0 ? (
        <div className="lavish-card p-12 rounded-3xl text-center space-y-3 bg-white border-2 border-[#CBD6BA] shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] flex items-center justify-center mx-auto shadow-xs">
            {isDateFilterActive ? <Calendar className="w-7 h-7" /> : <Users className="w-7 h-7" />}
          </div>
          <h3 className="font-extrabold font-display text-hospital-950 text-lg">
            {isDateFilterActive
              ? `No Patient Records Found for ${activeDateFilterLabel}`
              : 'No Patients Matching Query'}
          </h3>
          <p className="text-xs text-hospital-800 max-w-md mx-auto leading-relaxed">
            {isDateFilterActive
              ? `No inpatient admissions, registrations, or discharge events were recorded on this date. Click below to pick another date or view all patient records.`
              : (search || selectedStatus !== 'ALL'
                ? 'Try resetting the search filters or status selection above.'
                : 'Click "+ Register New Patient" to admit or register a patient.')}
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-2 flex-wrap">
            {isDateFilterActive && (
              <>
                <button
                  type="button"
                  onClick={handleResetDateFilters}
                  className="px-4 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-bold text-xs transition cursor-pointer shadow-xs"
                >
                  Show All Patients
                </button>
                <button
                  type="button"
                  onClick={() => setIsCalendarOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] font-bold text-xs transition cursor-pointer border border-[#CBD6BA]"
                >
                  Pick Another Date
                </button>
              </>
            )}

            {!isDateFilterActive && (search || selectedStatus !== 'ALL' || careFilter !== 'ALL') && (
              <button
                onClick={() => {
                  setSearch('');
                  setSelectedStatus('ALL');
                  setCareFilter('ALL');
                  setSelectedYear('ALL');
                  setSelectedMonth('ALL');
                  setSelectedDay('ALL');
                }}
                className="px-4 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-bold text-xs transition cursor-pointer shadow-xs"
              >
                Reset All Filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visiblePatients.map((pt) => {
            const statusColor =
              pt.status === 'In Emergency' ? 'bg-hospital-50 text-hospital-700 border-hospital-200' :
                pt.status === 'Admitted' ? 'bg-hospital-50 text-hospital-700 border-hospital-200' :
                  pt.status === 'Consulting' ? 'bg-hospital-50 text-hospital-800 border-hospital-200' :
                    pt.status === 'Discharged' ? 'bg-hospital-50 text-hospital-900 border-hospital-300' :
                      'bg-hospital-50 text-hospital-700 border-hospital-200';

            const initials = pt.name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map(part => part[0]?.toUpperCase() || '')
              .join('') || 'PT';

            const lowOxygen = Number(pt.vitals.spO2) > 0 && Number(pt.vitals.spO2) < 94;

            const isExpanded = !!expandedPatientIds[pt.id];

            return (
              <div
                key={pt.id}
                className="rounded-2xl border-2 border-[#CBD6BA] bg-white overflow-hidden shadow-2xs hover:border-[#1D3B23]/40 transition duration-150 stagger-item"
              >
                {/* Single Box Main Row */}
                <div
                  onClick={() => togglePatientDropdown(pt.id)}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer hover:bg-[#F8FAF4] transition"
                >
                  {/* Left: Avatar & Patient Demographics */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#1D4840] text-white flex items-center justify-center font-display font-bold text-sm shadow-card flex-shrink-0">
                      {initials}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold font-display text-base text-hospital-950 capitalize truncate">{pt.name}</h4>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusColor}`}>
                          {pt.status}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-hospital-800 bg-[#E5E8CE]/60 px-2 py-0.5 rounded-md border border-[#CBD6BA]">
                          {pt.id}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-hospital-800 mt-1 flex-wrap font-medium">
                        <span>{pt.gender}, {pt.age} yrs</span>
                        <span className="text-hospital-300">•</span>
                        <span>Blood: <strong className="text-hospital-900 font-bold">{pt.bloodGroup}</strong></span>
                        <span className="text-hospital-300">•</span>
                        <span className="flex items-center gap-1 font-mono text-hospital-900">
                          <Phone className="w-3 h-3 text-[#39786B]" />
                          {pt.phone}
                        </span>
                        <span className="text-hospital-300">•</span>
                        <span className="flex items-center gap-1 text-hospital-900 font-semibold truncate">
                          <Stethoscope className="w-3.5 h-3.5 text-[#39786B]" />
                          {pt.assignedDoctorName}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-2 flex-shrink-0 self-end lg:self-auto" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        if (window.confirm(`Permanently purge test record for ${pt.name}? Note: For discharged patients, use "Discharge" to keep full history.`)) {
                          removePatient(pt.id);
                        }
                      }}
                      className="p-2 rounded-xl text-hospital-700 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition cursor-pointer"
                      title="Purge Test Record"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setSelectedVisitorPatient(pt)}
                      className="px-3 py-2 rounded-xl bg-white hover:bg-[#E5E8CE] border border-[#CBD6BA] text-[#1D3B23] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
                      title="Generate Hospital Attendant / Visitor Pass"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[#1D3B23]" />
                      <span className="hidden sm:inline">Visitor Pass</span>
                    </button>

                    <button
                      onClick={() => setSelectedRecordPatient(pt)}
                      className="btn-zoho-primary px-3.5 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                      title="View Patient Medical Records & Details"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Medical Records</span>
                    </button>

                    <button
                      onClick={() => togglePatientDropdown(pt.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#111D12] text-white text-xs font-extrabold shadow-sm transition active:scale-95 cursor-pointer"
                    >
                      <span>{isExpanded ? 'Close' : 'View Dropdown'}</span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Expanded Dropdown Drawer */}
                {isExpanded && (
                  <div className="p-5 sm:p-6 border-t-2 border-[#CBD6BA] bg-[#FDFEFB] space-y-4 animate-in fade-in duration-200">
                    <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4 p-4 rounded-xl bg-[#F8FAF4] border border-[#CBD6BA]">
                      {/* Bedside Vitals Monitor */}
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase tracking-wider text-[#2D4530] font-extrabold block">
                            Bedside Clinical Vitals Monitor
                          </span>
                          <button
                            type="button"
                            onClick={() => openVitalsModal(pt)}
                            className="text-[10px] font-bold text-[#1D3B23] hover:underline flex items-center gap-1 cursor-pointer bg-[#E5E8CE] px-2 py-0.5 rounded-md border border-[#CBD6BA] transition"
                            title="Update patient bedside vitals"
                          >
                            <Activity className="w-3 h-3 text-[#1D3B23]" />
                            <span>Update Vitals</span>
                          </button>
                        </div>
                        <div className="bg-[#E5E8CE]/60 p-2 rounded-2xl border-2 border-[#CBD6BA] grid grid-cols-2 sm:grid-cols-4 gap-2 flex-shrink-0 min-w-[320px] max-w-xl">
                          <div className="p-2 px-2.5 rounded-xl bg-white border border-[#CBD6BA] flex flex-col items-center justify-center text-center shadow-xs min-w-[72px]">
                            <span className="text-[9px] uppercase tracking-wider text-[#2D4530] font-bold flex items-center justify-center gap-1">
                              <Thermometer className="w-3 h-3 text-[#1D3B23] flex-shrink-0" />
                              <span>TEMP</span>
                            </span>
                            <span className="text-xs font-black text-[#111D12] font-mono whitespace-nowrap mt-0.5">
                              {pt.vitals.temperature}
                            </span>
                          </div>

                          <div className="p-2 px-2.5 rounded-xl bg-white border border-[#CBD6BA] flex flex-col items-center justify-center text-center shadow-xs min-w-[72px]">
                            <span className="text-[9px] uppercase tracking-wider text-[#2D4530] font-bold flex items-center justify-center gap-1">
                              <Heart className="w-3 h-3 text-rose-600 flex-shrink-0" />
                              <span>BP</span>
                            </span>
                            <span className="text-xs font-black text-[#111D12] font-mono whitespace-nowrap mt-0.5">
                              {pt.vitals.bloodPressure}
                            </span>
                          </div>

                          <div className="p-2 px-2.5 rounded-xl bg-white border border-[#CBD6BA] flex flex-col items-center justify-center text-center shadow-xs min-w-[72px]">
                            <span className="text-[9px] uppercase tracking-wider text-[#2D4530] font-bold flex items-center justify-center gap-1">
                              <Activity className="w-3 h-3 text-[#39786B] flex-shrink-0" />
                              <span>PULSE</span>
                            </span>
                            <span className="text-xs font-black text-[#111D12] font-mono whitespace-nowrap mt-0.5">
                              {pt.vitals.pulseRate} bpm
                            </span>
                          </div>

                          <div className={`p-2 px-2.5 rounded-xl border flex flex-col items-center justify-center text-center shadow-xs min-w-[72px] ${lowOxygen ? 'bg-amber-50 border-amber-300' : 'bg-white border-[#CBD6BA]'
                            }`}>
                            <span className="text-[9px] uppercase tracking-wider text-[#2D4530] font-bold flex items-center justify-center gap-1">
                              <Wind className={`w-3 h-3 flex-shrink-0 ${lowOxygen ? 'text-amber-600' : 'text-teal-600'}`} />
                              <span>SPO2</span>
                            </span>
                            <span className={`text-xs font-black font-mono whitespace-nowrap mt-0.5 ${lowOxygen ? 'text-amber-700' : 'text-[#111D12]'}`}>
                              {pt.vitals.spO2}%
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Clinical Assignment, Bed, Stay & Transfer History */}
                      <div className="flex flex-col sm:flex-row xl:flex-col justify-center text-xs space-y-2 min-w-[240px] xl:border-l xl:border-[#CBD6BA] xl:pl-4">
                        <div className="flex items-center gap-1.5 text-hospital-900">
                          <Stethoscope className="w-3.5 h-3.5 text-[#39786B] flex-shrink-0" />
                          <span className="text-hospital-800">Doctor:</span>
                          <strong className="text-hospital-950 truncate">{pt.assignedDoctorName}</strong>
                        </div>

                        {/* Bed Allocation Display */}
                        <div className="flex items-center gap-1.5 text-hospital-900">
                          <BedDouble className="w-3.5 h-3.5 text-hospital-600 flex-shrink-0" />
                          <span className="text-hospital-800">Bed:</span>
                          {pt.status === 'Discharged' ? (
                            <span className="font-bold text-[#1D3B23] bg-[#E5E8CE] px-2 py-0.5 rounded text-[11px] border border-[#CBD6BA]">
                              {pt.lastBed || pt.assignedBed || 'Bed'} ({pt.lastWard || pt.ward || 'General'}) &bull; Released
                            </span>
                          ) : (
                            <span className="font-bold text-hospital-700">
                              {pt.assignedBed ? `${pt.assignedBed} (${pt.ward || 'Ward'})` : 'None (Outpatient)'}
                            </span>
                          )}
                        </div>

                        {/* Admission Date & Stay Duration */}
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] text-hospital-800 font-mono">
                            <Clock className="w-3 h-3 text-[#1D3B23] flex-shrink-0" />
                            <span>
                              <strong>Admitted:</strong> {pt.admissionDate || pt.registrationDate}
                            </span>
                          </div>

                          {pt.status === 'Discharged' && (
                            <div className="flex items-center gap-1.5 text-[11px] text-emerald-800 font-mono bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600 flex-shrink-0" />
                              <span>
                                <strong>Discharged:</strong> {pt.dischargeDate || 'Recorded'}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Actions: Transfer Bed / Discharge / Re-Admit */}
                        <div className="pt-1 flex items-center gap-2 flex-wrap">
                          {(pt.status === 'Admitted' || pt.status === 'In Emergency') && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setTransferModalPatient(pt);
                                  setTransferTargetBedId('');
                                  setTransferReason('Condition improved / Step-down from ICU to General Ward');
                                }}
                                className="px-2.5 py-1.5 rounded-xl bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#1D3B23] text-xs font-bold flex items-center gap-1 transition active:scale-95 border border-[#CBD6BA] cursor-pointer"
                                title="Transfer patient to another bed or ward"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                                <span>Transfer Ward</span>
                              </button>

                              <button
                                onClick={() => {
                                  setDischargeModalPatient(pt);
                                  setDischargeSummaryText(`Patient ${pt.name} clinically recovered and stable. Admitted on ${pt.admissionDate || pt.registrationDate}. Discharged on ${new Date().toISOString().slice(0, 10)}. Inpatient records archived.`);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-hospital-50 hover:bg-hospital-100 text-hospital-800 text-xs font-bold flex items-center gap-1 transition active:scale-95 border border-hospital-200 cursor-pointer"
                                title="Discharge patient: bed released, full medical records permanently preserved"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-hospital-600" />
                                <span>Discharge</span>
                              </button>
                            </>
                          )}

                          {pt.status === 'Discharged' && (
                            <button
                              onClick={() => {
                                updatePatient(pt.id, { 
                                  status: 'Admitted',
                                  admissionDate: new Date().toISOString().replace('T', ' ').slice(0, 16)
                                });
                              }}
                              className="px-3 py-1.5 rounded-xl bg-hospital-50 hover:bg-hospital-300 text-hospital-900 text-xs font-bold transition border border-hospital-300 cursor-pointer"
                              title="Re-Admit patient for clinical follow-up"
                            >
                              <span>Re-Admit</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Ward & Bed Transfer History Timeline */}
                    {pt.transferHistory && pt.transferHistory.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-white border border-[#CBD6BA] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black uppercase text-[#1D3B23] flex items-center gap-1.5 tracking-wider">
                            <ArrowRight className="w-3.5 h-3.5 text-[#1D3B23]" />
                            <span>Ward &amp; Bed Transfer History ({pt.transferHistory.length} {pt.transferHistory.length === 1 ? 'Transfer' : 'Transfers'} Recorded)</span>
                          </span>
                          <span className="text-[10px] text-[#2D4530] font-semibold">Audit Preserved</span>
                        </div>
                        <div className="space-y-1.5">
                          {pt.transferHistory.map((tr, idx) => (
                            <div key={tr.id || idx} className="p-2.5 rounded-lg bg-[#F8FAF4] border border-[#CBD6BA]/80 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-[10px] font-bold text-[#2D4530] bg-[#E5E8CE] px-2 py-0.5 rounded">
                                  {tr.transferredAt}
                                </span>
                                <div className="flex items-center gap-1.5 font-bold text-[#111D12]">
                                  <span>Bed {tr.fromBedNumber}</span>
                                  <span className="text-[10px] text-[#2D4530]">({tr.fromWard})</span>
                                  <ArrowRight className="w-3 h-3 text-[#1D3B23]" />
                                  <span className="text-[#1D3B23]">Bed {tr.toBedNumber}</span>
                                  <span className="text-[10px] text-[#2D4530]">({tr.toWard})</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 text-[11px] text-[#2D4530]">
                                {tr.reason && <span className="italic font-medium">"{tr.reason}"</span>}
                                {tr.transferredBy && <span className="font-semibold text-[#111D12]">&bull; By {tr.transferredBy}</span>}
                              </div>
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

          {filteredPatients.length > visiblePatients.length && (
            <div className="flex justify-center pt-2">
              <button
                onClick={() => setVisibleLimit(v => v + 25)}
                className="px-6 py-2.5 rounded-xl bg-white hover:bg-hospital-50 border border-hospital-300 text-xs font-bold text-hospital-900 shadow-sm transition active:scale-95"
              >
                Show More Patients ({filteredPatients.length - visiblePatients.length} remaining)
              </button>
            </div>
          )}
        </div>
      )
    )}

      {/* Patient Detailed Medical Records Modal */}
      {selectedRecordPatient && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedRecordPatient(null);
          }}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white border border-[#CBD6BA] shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-150 flex flex-col"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between pb-3.5 border-b border-hospital-100">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-[#1D4840] text-white flex items-center justify-center font-display font-bold text-sm shadow-card">
                    {selectedRecordPatient.name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase() || '').join('') || 'PT'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-extrabold font-display text-hospital-950 text-lg">{selectedRecordPatient.name}</h3>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-hospital-50 text-[#39786B] border border-hospital-200">
                        {selectedRecordPatient.status}
                      </span>
                    </div>
                    <p className="text-xs text-hospital-800 mt-0.5 font-medium">
                      ID: <span className="font-mono font-bold text-hospital-900">{selectedRecordPatient.id}</span> • {selectedRecordPatient.gender}, {selectedRecordPatient.age} yrs • Blood: <strong className="text-hospital-700">{selectedRecordPatient.bloodGroup}</strong>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedRecordPatient(null)}
                  className="text-hospital-700 hover:text-hospital-900 p-1.5 rounded-xl hover:bg-hospital-50 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Bedside Vitals */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-extrabold font-display text-hospital-900 uppercase tracking-wider block">
                    Recorded Bedside Vitals
                  </span>
                  <button
                    type="button"
                    onClick={() => openVitalsModal(selectedRecordPatient)}
                    className="text-[11px] font-bold text-[#1D3B23] hover:underline flex items-center gap-1 cursor-pointer bg-[#E5E8CE] px-2.5 py-1 rounded-lg border border-[#CBD6BA] transition"
                    title="Update patient bedside vitals"
                  >
                    <Activity className="w-3.5 h-3.5 text-[#1D3B23]" />
                    <span>Update Vitals</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-hospital-50 border border-hospital-300">
                    <span className="text-[10px] text-hospital-800 flex items-center gap-1 font-bold uppercase">
                      <Thermometer className="w-3.5 h-3.5 text-hospital-500" /> Temperature
                    </span>
                    <p className="text-base font-extrabold text-hospital-950 mt-1 font-mono">{selectedRecordPatient.vitals.temperature}</p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-hospital-50 border border-hospital-300">
                    <span className="text-[10px] text-hospital-800 flex items-center gap-1 font-bold uppercase">
                      <Heart className="w-3.5 h-3.5 text-hospital-500" /> Blood Pressure
                    </span>
                    <p className="text-base font-extrabold text-hospital-950 mt-1 font-mono">{selectedRecordPatient.vitals.bloodPressure}</p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-hospital-50 border border-hospital-300">
                    <span className="text-[10px] text-hospital-800 flex items-center gap-1 font-bold uppercase">
                      <Activity className="w-3.5 h-3.5 text-[#39786B]" /> Pulse Rate
                    </span>
                    <p className="text-base font-extrabold text-hospital-950 mt-1 font-mono">{selectedRecordPatient.vitals.pulseRate} bpm</p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-hospital-50 border border-hospital-300">
                    <span className="text-[10px] text-hospital-800 flex items-center gap-1 font-bold uppercase">
                      <Wind className="w-3.5 h-3.5 text-hospital-600" /> SpO2 Oxygen
                    </span>
                    <p className="text-base font-extrabold text-hospital-950 mt-1 font-mono">{selectedRecordPatient.vitals.spO2}%</p>
                  </div>
                </div>
              </div>

              {/* Clinical Assignment & Contacts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-hospital-50 border border-hospital-300 space-y-1.5">
                  <span className="text-[10px] text-hospital-800 uppercase font-extrabold tracking-wider">Inpatient Stay &amp; Bed Allocation</span>
                  <p className="text-hospital-900">Doctor: <strong className="text-hospital-950">{selectedRecordPatient.assignedDoctorName}</strong></p>
                  <p className="text-hospital-900">
                    {selectedRecordPatient.status === 'Discharged' ? (
                      <>Bed: <strong className="text-[#1D3B23]">{selectedRecordPatient.lastBed || selectedRecordPatient.assignedBed || 'Bed'} ({selectedRecordPatient.lastWard || selectedRecordPatient.ward || 'General'}) [Released on Discharge]</strong></>
                    ) : (
                      <>Bed: <strong className="text-hospital-700">{selectedRecordPatient.assignedBed ? `${selectedRecordPatient.assignedBed} (${selectedRecordPatient.ward || 'Ward'})` : 'None (Outpatient)'}</strong></>
                    )}
                  </p>
                  <p className="text-hospital-900">
                    Admitted: <strong className="font-mono text-[#1D3B23]">{selectedRecordPatient.admissionDate || selectedRecordPatient.registrationDate}</strong>
                  </p>
                  {selectedRecordPatient.status === 'Discharged' && (
                    <p className="text-emerald-800">
                      Discharged: <strong className="font-mono">{selectedRecordPatient.dischargeDate || 'Recorded'}</strong>
                    </p>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-hospital-50 border border-hospital-300 space-y-1.5">
                  <span className="text-[10px] text-hospital-800 uppercase font-extrabold tracking-wider">Contact &amp; Registration</span>
                  <p className="text-hospital-900">Phone: <strong className="font-mono text-hospital-950">{selectedRecordPatient.phone}</strong></p>
                  <p className="text-hospital-900">Email: <strong>{selectedRecordPatient.email}</strong></p>
                  <p className="text-hospital-900">Registered: <strong className="font-mono">{selectedRecordPatient.registrationDate}</strong></p>
                  <p className="text-hospital-900">Care Status: <strong className="text-hospital-950">{selectedRecordPatient.status}</strong></p>
                </div>
              </div>

              {/* Ward & Bed Transfer History */}
              {selectedRecordPatient.transferHistory && selectedRecordPatient.transferHistory.length > 0 && (
                <div className="p-4 rounded-xl bg-[#F8FAF4] border-2 border-[#CBD6BA] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase text-[#1D3B23] flex items-center gap-1.5 tracking-wider">
                      <ArrowRight className="w-4 h-4 text-[#1D3B23]" />
                      <span>Ward &amp; Bed Transfer History ({selectedRecordPatient.transferHistory.length} Recorded)</span>
                    </span>
                    <span className="text-[10px] text-[#2D4530] font-bold bg-[#E5E8CE] px-2 py-0.5 rounded">
                      Permanent Audit Trail
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {selectedRecordPatient.transferHistory.map((tr, idx) => (
                      <div key={tr.id || idx} className="p-2.5 rounded-lg bg-white border border-[#CBD6BA] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[10px] font-bold text-[#1D3B23] bg-[#E5E8CE] px-2 py-0.5 rounded">
                            {tr.transferredAt}
                          </span>
                          <div className="flex items-center gap-1.5 font-bold text-[#111D12]">
                            <span>Bed {tr.fromBedNumber}</span>
                            <span className="text-[10px] text-[#2D4530]">({tr.fromWard})</span>
                            <ArrowRight className="w-3 h-3 text-[#1D3B23]" />
                            <span className="text-[#1D3B23]">Bed {tr.toBedNumber}</span>
                            <span className="text-[10px] text-[#2D4530]">({tr.toWard})</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-[#2D4530]">
                          {tr.reason && <span className="italic font-medium">"{tr.reason}"</span>}
                          {tr.transferredBy && <span className="font-semibold text-[#111D12]">&bull; By {tr.transferredBy}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Care Status Transition */}
              <div className="p-3.5 rounded-xl bg-hospital-50/50 border border-hospital-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-hospital-950 uppercase tracking-wider text-[10px]">Quick Care Stage Switch</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['Outpatient', 'Consulting', 'Admitted', 'In Emergency'] as const).map(st => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        updatePatient(selectedRecordPatient.id, { status: st });
                        setSelectedRecordPatient({ ...selectedRecordPatient, status: st });
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition border ${selectedRecordPatient.status === st
                          ? 'btn-zoho-primary text-white border-transparent shadow-xs'
                          : 'bg-white text-hospital-900 border-hospital-300 hover:border-hospital-300'
                        }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Allergies & Chronic Conditions */}
              <div className="p-3.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs space-y-2">
                <div>
                  <span className="font-bold text-hospital-700 block mb-0.5">Known Allergies:</span>
                  <p className="text-hospital-900 font-medium">{selectedRecordPatient.allergies.join(', ') || 'None Reported'}</p>
                </div>
                <div>
                  <span className="font-bold text-hospital-950 block mb-0.5">Chronic Medical Conditions:</span>
                  <p className="text-hospital-900 font-medium">{selectedRecordPatient.chronicConditions.join(', ') || 'None'}</p>
                </div>
              </div>

              {/* If Discharged -> Display Discharge Summary Protocol */}
              {selectedRecordPatient.status === 'Discharged' && (
                <div className="p-4 rounded-xl bg-hospital-50/70 border border-hospital-200 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-extrabold text-hospital-900 tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-hospital-600" />
                      <span>Discharge Protocol & Medical Summary</span>
                    </span>
                    <span className="text-[11px] font-mono font-bold text-hospital-800">
                      Discharged: {selectedRecordPatient.dischargeDate || 'Recorded'}
                    </span>
                  </div>
                  <p className="text-hospital-900 leading-relaxed font-medium mt-1">
                    {selectedRecordPatient.dischargeSummary || 'Patient clinically stable. Discharged with home medication advice and 7-day OPD follow-up.'}
                  </p>
                </div>
              )}

              <div className="pt-2 flex justify-end border-t border-hospital-50">
                <button
                  type="button"
                  onClick={() => setSelectedRecordPatient(null)}
                  className="px-5 py-2 rounded-xl bg-hospital-50 hover:bg-hospital-300 text-hospital-900 text-xs font-bold transition"
                >
                  Close Records
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Hospital Attendant / Visitor Pass Modal */}
      {selectedVisitorPatient && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedVisitorPatient(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-150" onClick={e => e.stopPropagation()}>
            <div className="text-center pb-3 border-b border-[#CBD6BA]">
              <span className="text-[9px] font-black uppercase tracking-widest text-[#1D3B23] bg-[#E5E8CE] px-3 py-1 rounded-full border border-[#CBD6BA]">
                SECURITY PASS &bull; INPATIENT WARD ACCESS
              </span>
              <h3 className="font-display font-extrabold text-lg text-[#111D12] pt-1.5">Official Attendant &amp; Visitor Pass</h3>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAF4] border border-[#CBD6BA] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#2D4530] font-bold">Patient Visiting:</span>
                <span className="font-extrabold text-[#111D12]">{selectedVisitorPatient.name} ({selectedVisitorPatient.id})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#2D4530] font-bold">Allocated Bed / Ward:</span>
                <span className="font-mono font-bold text-hospital-900">{selectedVisitorPatient.assignedBed || 'Daycare / Ward Bed'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#2D4530] font-bold">Visiting Hours:</span>
                <span className="font-mono font-bold text-hospital-800">10:00 AM - 12:00 PM &amp; 05:00 PM - 07:00 PM</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#2D4530] font-bold">Pass Validity:</span>
                <span className="font-mono font-bold text-emerald-800">Valid for Current Admission</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedVisitorPatient(null)}
                className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold hover:bg-gray-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-[#1D3B23] text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Pass Slip</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Quick Update Bedside Vitals Modal */}
      {vitalsModalPatient && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setVitalsModalPatient(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-150"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] flex items-center justify-center">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold font-display text-[#111D12] text-sm">Update Bedside Vitals</h3>
                    <p className="text-[11px] text-[#2D4530] font-medium">{vitalsModalPatient.name} ({vitalsModalPatient.id})</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setVitalsModalPatient(null)}
                  className="text-hospital-700 hover:text-hospital-900 p-1.5 rounded-lg hover:bg-hospital-50 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveVitalsSubmit} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] font-bold text-[#111D12] block mb-1 uppercase tracking-wider">
                      Body Temperature
                    </label>
                    <input
                      type="text"
                      required
                      
                      value={tempInput}
                      onChange={e => setTempInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-mono font-bold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-[#111D12] block mb-1 uppercase tracking-wider">
                      Blood Pressure
                    </label>
                    <input
                      type="text"
                      required
                      
                      value={bpInput}
                      onChange={e => setBpInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-mono font-bold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-[#111D12] block mb-1 uppercase tracking-wider">
                      Pulse Rate (BPM)
                    </label>
                    <input
                      type="text"
                      required
                      
                      value={pulseInput}
                      onChange={e => setPulseInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-mono font-bold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-[#111D12] block mb-1 uppercase tracking-wider">
                      SpO2 Oxygen (%)
                    </label>
                    <input
                      type="text"
                      required
                      
                      value={spo2Input}
                      onChange={e => setSpo2Input(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-hospital-50 border border-[#CBD6BA] text-xs font-mono font-bold text-hospital-950 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-[#CBD6BA]">
                  <button
                    type="button"
                    onClick={() => setVitalsModalPatient(null)}
                    className="px-4 py-2 rounded-xl border border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-gray-50 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Save Vitals</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Discharge Patient Modal */}
      {dischargeModalPatient && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDischargeModalPatient(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#CBD6BA] shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-150"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-hospital-50">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-hospital-50 text-hospital-600 border border-hospital-200 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold font-display text-hospital-950 text-sm">Discharge Inpatient</h3>
                    <p className="text-[11px] text-hospital-800 font-medium">{dischargeModalPatient.name} ({dischargeModalPatient.id})</p>
                  </div>
                </div>
                <button onClick={() => setDischargeModalPatient(null)} className="text-hospital-700 hover:text-hospital-900 p-1 rounded-lg hover:bg-hospital-50">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-hospital-50/60 border border-hospital-200 text-xs text-hospital-900 space-y-1.5">
                <p>✓ Patient's bed (<strong>{dischargeModalPatient.assignedBed || 'Ward'}</strong>) will be released and marked for sanitization.</p>
                <p>✓ Admission date (<strong>{dischargeModalPatient.admissionDate || dischargeModalPatient.registrationDate}</strong>) and stay history permanently archived.</p>
                <p>✓ Complete ward and bed transfer history ({dischargeModalPatient.transferHistory?.length || 0} transfers) safely retained.</p>
              </div>

              <div>
                <label className="text-xs font-bold text-hospital-900 block mb-1.5">Clinical Discharge Summary &amp; Advice</label>
                <textarea
                  rows={3}
                  value={dischargeSummaryText}
                  onChange={(e) => setDischargeSummaryText(e.target.value)}
                  className="w-full p-3 rounded-xl bg-hospital-50 border border-hospital-300 text-xs text-hospital-950 focus:outline-none focus:border-hospital-500 focus:ring-4 focus:ring-hospital-500/10 focus:bg-white transition"
                  placeholder="Enter clinical notes, home prescription advice, follow-up schedule..."
                />
              </div>

              <div className="flex justify-end pt-2 border-t border-hospital-50">
                <button
                  type="button"
                  onClick={() => {
                    dischargePatient(dischargeModalPatient.id, dischargeSummaryText);
                    setDischargeModalPatient(null);
                  }}
                  className="px-5 py-2.5 rounded-lg bg-hospital-600 hover:bg-hospital-700 text-white font-semibold text-xs shadow-button transition"
                >
                  Confirm Discharge &amp; Retain Records
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Patient Ward & Bed Transfer Modal */}
      {transferModalPatient && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto animate-in fade-in"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setTransferModalPatient(null);
          }}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-3xl border-2 border-[#1D3B23]/25 shadow-2xl p-6 sm:p-7 space-y-4 my-auto overflow-y-auto"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b-2 border-[#CBD6BA]">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#1D3B23] text-white flex items-center justify-center shadow-xs">
                  <ArrowRight className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h3 className="font-display font-black text-[#111D12] text-base">
                    Transfer Patient Ward / Bed
                  </h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">
                    Shift patient to another bed and log transfer history
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTransferModalPatient(null)}
                className="text-[#2D4530] hover:text-[#111D12] font-black p-1 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAF4] border border-[#CBD6BA] text-xs space-y-1">
              <p><strong className="text-[#1D3B23]">Patient:</strong> {transferModalPatient.name} ({transferModalPatient.id})</p>
              <p><strong className="text-[#1D3B23]">Current Bed:</strong> {transferModalPatient.assignedBed || 'Ward Bed'} ({transferModalPatient.ward || 'General'})</p>
              <p><strong className="text-[#1D3B23]">Admitted Since:</strong> {transferModalPatient.admissionDate || transferModalPatient.registrationDate}</p>
            </div>

            <form onSubmit={handlePatientTransferSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-[#111D12] block mb-1">Select Available Destination Bed *</label>
                <select
                  required
                  value={transferTargetBedId}
                  onChange={e => setTransferTargetBedId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#CBD6BA] text-xs font-semibold focus:outline-none focus:border-[#1D3B23] cursor-pointer"
                >
                  <option value="">-- Choose destination bed --</option>
                  {beds.filter(b => b.status === 'Available' && b.bedNumber !== transferModalPatient.assignedBed).map(b => (
                    <option key={b.id} value={b.id}>
                      {b.bedNumber} &bull; {b.wardType} &bull; {b.floor} (₹{b.dailyRate}/day)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-[#111D12] block mb-1">Reason for Transfer *</label>
                <input
                  type="text"
                  required
                  value={transferReason}
                  onChange={e => setTransferReason(e.target.value)}
                  
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#CBD6BA] text-xs font-bold text-[#1D3B23] focus:outline-none focus:border-[#1D3B23]"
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

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setTransferModalPatient(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#2D4530] hover:text-[#111D12] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!transferTargetBedId}
                  className="px-4 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black shadow-md transition disabled:opacity-50 cursor-pointer"
                >
                  Confirm Transfer &amp; Save Details
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Register New Patient Modal */}
      {isRegisterModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsRegisterModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-[#CBD6BA] shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-150 flex flex-col"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-hospital-50">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 rounded-xl bg-hospital-50 text-[#39786B] border border-hospital-200">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold font-display text-hospital-950 text-base">Register New Patient</h3>
                    <p className="text-xs text-hospital-800">Enter patient demographic and admission details</p>
                  </div>
                </div>
                <button onClick={() => setIsRegisterModalOpen(false)} className="text-hospital-700 hover:text-hospital-900 p-1.5 rounded-lg hover:bg-hospital-50">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleRegisterSubmit} className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">Patient Full Name</label>
                  <input
                    type="text"
                    required
                    
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:ring-4 focus:ring-[#39786B]/10 focus:bg-white transition"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-hospital-900 block mb-1">Age</label>
                    <input
                      type="number"
                      required
                      
                      value={formData.age}
                      onChange={e => setFormData({ ...formData, age: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-hospital-900 block mb-1">Gender</label>
                    <select
                      value={formData.gender}
                      onChange={e => setFormData({ ...formData, gender: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-hospital-900 block mb-1">Blood Group</label>
                    <select
                      value={formData.bloodGroup}
                      onChange={e => setFormData({ ...formData, bloodGroup: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                    >
                      {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-hospital-900 block mb-1">Registration Date (Backdate Support)</label>
                    <input
                      type="date"
                      value={formData.registrationDate}
                      onChange={e => setFormData({ ...formData, registrationDate: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-hospital-900 block mb-1">Phone Number</label>
                    <input
                      type="text"
                      
                      value={formData.phone}
                      onChange={e => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-hospital-900 block mb-1">Admission Status</label>
                    <select
                      value={formData.status}
                      onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                    >
                      <option value="Outpatient">Outpatient (OPD)</option>
                      <option value="Admitted">Admitted (IPD)</option>
                      <option value="In Emergency">In Emergency</option>
                      <option value="Consulting">Consulting</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-hospital-900 block mb-1">Assign Doctor</label>
                    <select
                      value={formData.assignedDoctorName}
                      onChange={e => setFormData({ ...formData, assignedDoctorName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                    >
                      {doctorList.length > 0 ? (
                        doctorList.map(d => (
                          <option key={d.id} value={d.name}>{d.name} ({d.department})</option>
                        ))
                      ) : (
                        <option value="Duty Doctor">Duty Doctor (Add doctor in Staff Portal)</option>
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">Assign Bed</label>
                  <select
                    value={formData.assignedBed}
                    onChange={e => setFormData({ ...formData, assignedBed: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  >
                    <option value="">None / Outpatient</option>
                    {availableBeds.map(b => (
                      <option key={b.id} value={b.bedNumber}>{b.bedNumber} ({b.wardType})</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-1">
                  <div>
                    <label className="text-[10px] font-bold text-hospital-800 block mb-1 uppercase">Temp</label>
                    <input
                      type="text"
                      value={formData.temperature}
                      onChange={e => setFormData({ ...formData, temperature: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300 text-xs text-hospital-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-hospital-800 block mb-1 uppercase">BP</label>
                    <input
                      type="text"
                      value={formData.bloodPressure}
                      onChange={e => setFormData({ ...formData, bloodPressure: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300 text-xs text-hospital-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-hospital-800 block mb-1 uppercase">Pulse</label>
                    <input
                      type="text"
                      value={formData.pulseRate}
                      onChange={e => setFormData({ ...formData, pulseRate: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300 text-xs text-hospital-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-hospital-800 block mb-1 uppercase">SpO2 %</label>
                    <input
                      type="text"
                      value={formData.spO2}
                      onChange={e => setFormData({ ...formData, spO2: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300 text-xs text-hospital-950 font-mono"
                    />
                  </div>
                </div>

                <div className="pt-3 flex justify-end border-t border-hospital-50">
                  <button
                    type="submit"
                    className="btn-zoho-primary px-5 py-2.5 rounded-xl text-white font-bold text-xs shadow-sm transition"
                  >
                    Register Patient Record
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
