import React, { useState, useEffect } from 'react';
import {
  Clock,
  Search,
  Plus,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Check,
  RotateCcw,
  Pill,
  User,
  BedDouble,
  Filter,
  FileText,
  Calendar,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  X,
  Printer,
  Sparkles,
  Sliders
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { fetchMedicationSchedulesFromDb, upsertMedicationScheduleInDb } from '../../lib/supabase';
import { InlineFormCustomizer } from '../common/InlineFormCustomizer';
import { printTabularReport } from '../../lib/printTabular';

export interface MedicationScheduleItem {
  id: string;
  patientId: string;
  patientName: string;
  bedNumber: string;
  medicineName: string;
  dosage: string;
  route?: string;
  timeSlot: string;
  status: 'Scheduled' | 'Given' | 'Delayed' | 'Refused';
  administeredBy?: string;
  administeredAt?: string;
  notes?: string;
  customFields?: Record<string, any>;
}

const DEFAULT_SCHEDULE_ITEMS: MedicationScheduleItem[] = [
  {
    id: 'mar-1',
    patientId: 'PT-0634',
    patientName: 'Uday',
    bedNumber: 'ICU-102',
    medicineName: 'Inj. Ceftriaxone 1g IV',
    dosage: '1 vial IV infusion',
    route: 'IV Infusion',
    timeSlot: '08:00 AM',
    status: 'Given',
    administeredBy: 'Sister Anita Roy, RN',
    administeredAt: '08:15 AM',
    notes: 'Injected slowly over 15 mins. Patient tolerated well.'
  },
  {
    id: 'mar-2',
    patientId: 'PT-0634',
    patientName: 'Uday',
    bedNumber: 'ICU-102',
    medicineName: 'Tab. Pantoprazole 40mg',
    dosage: '1 Tablet Oral',
    route: 'Oral Tablet',
    timeSlot: '02:00 PM',
    status: 'Scheduled',
    notes: 'Give 30 minutes before lunch.'
  },
  {
    id: 'mar-3',
    patientId: 'PT-0634',
    patientName: 'Uday',
    bedNumber: 'ICU-102',
    medicineName: 'Inj. Paracetamol 100ml IV',
    dosage: '100ml IV drip',
    route: 'IV Infusion',
    timeSlot: '08:00 PM',
    status: 'Scheduled',
    notes: 'Check body temperature before starting IV.'
  },
  {
    id: 'mar-4',
    patientId: 'PT-1042',
    patientName: 'Priya Sharma',
    bedNumber: 'WAR-204',
    medicineName: 'Tab. Amoxicillin 500mg',
    dosage: '1 Tablet Oral',
    route: 'Oral Tablet',
    timeSlot: '08:00 AM',
    status: 'Given',
    administeredBy: 'Staff Nurse Geeta',
    administeredAt: '08:25 AM',
    notes: 'Taken with breakfast.'
  },
  {
    id: 'mar-5',
    patientId: 'PT-2289',
    patientName: 'Rajesh Kumar',
    bedNumber: 'HDU-105',
    medicineName: 'Inj. Ondansetron 4mg IV',
    dosage: '1 Ampoule IV',
    route: 'IV Push',
    timeSlot: '02:00 PM',
    status: 'Scheduled',
    notes: 'Post-chemotherapy anti-nausea medication.'
  },
  {
    id: 'mar-6',
    patientId: 'PT-3104',
    patientName: 'Anita Verma',
    bedNumber: 'REC-301',
    medicineName: 'Tab. Metformin 500mg',
    dosage: '1 Tablet Oral',
    route: 'Oral Tablet',
    timeSlot: '08:00 PM',
    status: 'Scheduled',
    notes: 'Administer with evening meal.'
  }
];

export const NurseMedicationSchedule: React.FC = () => {
  const {
    currentRole,
    currentUser,
    patients,
    beds,
    currentTenant,
    getFieldsForForm,
    dynamicFormFields
  } = useHospitalOS();
  const currentTenantId = currentTenant?.id || 'hosp-default';
  const tenantMarKey = `hospital_nursing_mar_records__${currentTenantId}`;

  // Load schedule records from localStorage (scoped per tenant, zero mock data)
  const [scheduleItems, setScheduleItems] = useState<MedicationScheduleItem[]>(() => {
    try {
      const saved = localStorage.getItem(tenantMarKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error('Error loading medication schedule:', e);
    }
    return [];
  });

  // Reload tenant-scoped MAR records when active hospital switches
  useEffect(() => {
    try {
      const saved = localStorage.getItem(tenantMarKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setScheduleItems(parsed);
          return;
        }
      }
    } catch (e) {
      console.error('Error reloading medication schedule:', e);
    }
    setScheduleItems([]);
  }, [tenantMarKey]);

  // Multi-Computer Cloud Hydration
  useEffect(() => {
    if (!currentTenantId) return;
    fetchMedicationSchedulesFromDb(currentTenantId).then(cloudItems => {
      if (cloudItems && cloudItems.length > 0) {
        setScheduleItems(prev => {
          const map = new Map(prev.map(i => [i.id, i]));
          cloudItems.forEach(ci => map.set(ci.id, ci as any));
          return Array.from(map.values());
        });
      }
    }).catch(() => {});
  }, [currentTenantId]);

  // Track expanded accordion/dropdown item IDs
  const [expandedItemIds, setExpandedItemIds] = useState<Record<string, boolean>>({
    'mar-1': true // First dose expanded by default
  });

  const toggleExpand = (id: string) => {
    setExpandedItemIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Sync across tabs/windows
  useEffect(() => {
    const handleStorageChange = () => {
      try {
        const saved = localStorage.getItem(tenantMarKey);
        if (saved) setScheduleItems(JSON.parse(saved));
      } catch (e) {}
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('mar_schedule_updated', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('mar_schedule_updated', handleStorageChange);
    };
  }, [tenantMarKey]);

  // Save changes
  const saveSchedule = (items: MedicationScheduleItem[]) => {
    setScheduleItems(items);
    try {
      localStorage.setItem(tenantMarKey, JSON.stringify(items));
      window.dispatchEvent(new Event('mar_schedule_updated'));
      if (currentTenantId && items.length > 0) {
        items.slice(0, 5).forEach(item => upsertMedicationScheduleInDb(item, currentTenantId));
      }
    } catch (e) {
      console.error('Error saving medication schedule:', e);
    }
  };

  // Toast feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Scheduled' | 'Given' | 'Delayed' | 'Refused'>('ALL');
  const [timeFilter, setTimeFilter] = useState<string>('ALL');

  // Inline Add Dose Form State (No modal, no blur, natural scrolling)
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);

  // Dynamic Custom Form Fields
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const activeCustomFields = React.useMemo(() => {
    return getFieldsForForm ? getFieldsForForm('nurse_medication_schedule').filter(f => !f.isSystemDefault && f.isVisible) : [];
  }, [getFieldsForForm, dynamicFormFields]);

  // Synchronized field policy helpers from Admin Dynamic Form Studio
  const isScheduleFieldMandatory = (fieldName: string): boolean => {
    const f = dynamicFormFields.find(
      field => field.formId === 'nurse_medication_schedule' && (field.fieldName === fieldName || field.id === fieldName)
    );
    return f ? f.isCompulsory : false;
  };
  const [newPatientId, setNewPatientId] = useState('');
  const [newPatientName, setNewPatientName] = useState('');
  const [newBedNumber, setNewBedNumber] = useState('');
  const [newMedicineName, setNewMedicineName] = useState('');
  const [newDosage, setNewDosage] = useState('');
  const [newRoute, setNewRoute] = useState('Oral Tablet');
  const [newTimeSlot, setNewTimeSlot] = useState('08:00 AM');
  const [newNotes, setNewNotes] = useState('');

  // Handle Mark Given / Status Change
  const handleUpdateStatus = (id: string, newStatus: MedicationScheduleItem['status'], refusalReason?: string) => {
    const nurseName = currentUser?.name || (currentRole === 'doctor' ? 'Attending Doctor' : 'On-Duty Ward Nurse');
    const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const updated = scheduleItems.map(item => {
      if (item.id === id) {
        return {
          ...item,
          status: newStatus,
          administeredBy: newStatus === 'Given' ? nurseName : item.administeredBy,
          administeredAt: newStatus === 'Given' ? currentTime : item.administeredAt,
          notes: refusalReason ? `${item.notes ? `${item.notes} | ` : ''}Reason: ${refusalReason}` : item.notes
        };
      }
      return item;
    });

    saveSchedule(updated);

    if (newStatus === 'Given') {
      showToast(`✓ Dose marked as GIVEN at ${currentTime}`);
    } else if (newStatus === 'Delayed') {
      showToast(`⚠ Dose marked as DELAYED`);
    } else if (newStatus === 'Refused') {
      showToast(`✕ Dose marked as SKIPPED / REFUSED`);
    } else {
      showToast(`↺ Dose reset to SCHEDULED`);
    }
  };

  // Handle Create New Dose
  const handleCreateDose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMedicineName.trim()) {
      alert('Please enter medicine name');
      return;
    }

    // Validate any custom compulsory fields
    for (const cf of activeCustomFields) {
      if (cf.isCompulsory && (!customFieldValues[cf.fieldName] || String(customFieldValues[cf.fieldName]).trim() === '')) {
        alert(`"${cf.label}" is required by institutional medication policy.`);
        return;
      }
    }

    const patientName = newPatientName.trim() || 'Inpatient';
    const bed = newBedNumber.trim() || 'Bed Ward';
    const patientId = newPatientId.trim() || `PT-${Math.floor(1000 + Math.random() * 9000)}`;

    const newItem: MedicationScheduleItem = {
      id: `mar-${Date.now()}`,
      patientId,
      patientName,
      bedNumber: bed,
      medicineName: newMedicineName.trim(),
      dosage: newDosage.trim() || '1 Dose',
      route: newRoute,
      timeSlot: newTimeSlot,
      status: 'Scheduled',
      notes: newNotes.trim() || undefined,
      customFields: Object.keys(customFieldValues).length > 0 ? { ...customFieldValues } : undefined
    };

    saveSchedule([...scheduleItems, newItem]);
    showToast(`✓ Scheduled dose added for ${patientName} (${newMedicineName})`);

    // Reset form
    setNewPatientId('');
    setNewPatientName('');
    setNewBedNumber('');
    setNewMedicineName('');
    setNewDosage('');
    setNewNotes('');
    setCustomFieldValues({});
    setIsAddFormOpen(false);
  };

  // Filter items
  const filteredItems = scheduleItems.filter(item => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      item.patientName.toLowerCase().includes(q) ||
      item.bedNumber.toLowerCase().includes(q) ||
      item.medicineName.toLowerCase().includes(q) ||
      item.patientId.toLowerCase().includes(q);

    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    const matchesTime = timeFilter === 'ALL' || item.timeSlot === timeFilter;

    return matchesSearch && matchesStatus && matchesTime;
  });

  // Calculate Metrics
  const totalCount = scheduleItems.length;
  const givenCount = scheduleItems.filter(i => i.status === 'Given').length;
  const scheduledCount = scheduleItems.filter(i => i.status === 'Scheduled').length;
  const delayedOrSkippedCount = scheduleItems.filter(i => i.status === 'Delayed' || i.status === 'Refused').length;
  const completionPercentage = totalCount > 0 ? Math.round((givenCount / totalCount) * 100) : 0;

  // Inpatient Bed options from HospitalOS context
  const occupiedBeds = beds?.filter(b => b.status === 'Occupied') || [];

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 bg-[#1D3B23] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 border-2 border-[#CBD6BA] animate-in fade-in slide-in-from-top-4 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span className="text-xs font-bold">{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#CBD6BA]">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-[#E5E8CE] border border-[#CBD6BA] text-[10px] font-black uppercase tracking-wider text-[#1D3B23] mb-1.5">
            <Pill className="w-3.5 h-3.5 text-[#1D3B23]" />
            <span>Nurse Medicine Timetable &bull; Daily Ward Protocol</span>
          </div>
          <h2 className="font-display text-2xl font-black text-[#111D12] tracking-tight">
            Daily Medicine Schedule
          </h2>
          <p className="text-xs text-[#2D4530]">
            Track when medicines are given to admitted patients with 1-click status updates and notes.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setIsAddFormOpen(!isAddFormOpen)}
            className="px-4 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black transition flex items-center gap-2 shadow-sm cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4 text-emerald-300" />
            <span>{isAddFormOpen ? 'Close Form' : '+ Schedule Medicine Dose'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              printTabularReport({
                hospitalName: currentTenant?.name || 'HospitalOS',
                title: 'Nurse Medication Schedule',
                subtitle: `Time Slot: ${timeFilter} | Status: ${statusFilter}`,
                columns: [
                  { label: 'Patient', width: '20%' },
                  { label: 'Bed', width: '10%' },
                  { label: 'Medicine', width: '22%' },
                  { label: 'Dosage', width: '12%' },
                  { label: 'Time Slot', width: '14%' },
                  { label: 'Route', width: '10%' },
                  { label: 'Status', width: '12%' }
                ],
                rows: filteredItems.map(i => [
                  i.patientName,
                  i.bedNumber,
                  i.medicineName,
                  i.dosage,
                  i.timeSlot,
                  i.route || 'Oral',
                  i.status
                ])
              });
            }}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F5F7EC] text-[#1D3B23] border border-[#CBD6BA] text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Timetable</span>
          </button>
        </div>
      </div>

      {/* Simple Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border-2 border-[#CBD6BA] shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#2D4530] block">Total Doses Today</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-display font-black text-2xl text-[#111D12]">{totalCount}</span>
            <span className="text-[11px] font-bold text-[#2D4530]">doses scheduled</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border-2 border-emerald-500/40 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block">Given to Patients</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-display font-black text-2xl text-emerald-900">{givenCount}</span>
            <span className="text-[11px] font-bold text-emerald-700">({completionPercentage}%)</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border-2 border-amber-500/40 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 block">Due / Pending</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-display font-black text-2xl text-amber-900">{scheduledCount}</span>
            <span className="text-[11px] font-bold text-amber-700">remaining</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border-2 border-rose-500/40 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800 block">Delayed or Skipped</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-display font-black text-2xl text-rose-900">{delayedOrSkippedCount}</span>
            <span className="text-[11px] font-bold text-rose-700">on hold</span>
          </div>
        </div>
      </div>

      {/* INLINE ADD FORM: 100% natural scrolling, zero backdrop, zero screen dimming */}
      {isAddFormOpen && (
        <div className="bg-white rounded-3xl border-2 border-[#1D3B23] shadow-md p-5 sm:p-6 space-y-4 animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="flex items-center justify-between pb-3 border-b-2 border-[#CBD6BA]">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#1D3B23] text-white flex items-center justify-center shadow-xs">
                <Plus className="w-5 h-5 text-emerald-300" />
              </div>
              <div>
                <h3 className="font-display font-black text-base text-[#111D12]">
                  Schedule Medicine Dose
                </h3>
                <p className="text-[11px] text-[#2D4530] font-medium">
                  Add a medication dose to an admitted patient's timetable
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
                onClick={() => setIsAddFormOpen(false)}
                className="w-8 h-8 rounded-xl bg-[#F5F7EC] hover:bg-[#E5E8CE] text-[#111D12] flex items-center justify-center font-bold text-sm cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Inline Form Customizer: Only accessible in Admin portal */}
          {currentRole === 'admin' && (
            <InlineFormCustomizer
              formId="nurse_medication_schedule"
              isOpen={isCustomizerOpen}
              onClose={() => setIsCustomizerOpen(false)}
              accentTitle="Medication Schedule Form Format"
            />
          )}

          <form onSubmit={handleCreateDose} className="space-y-4 text-xs">
            {/* Select Inpatient Dropdown */}
            <div className="space-y-1">
              <label className="font-bold text-[#111D12] block">Select Admitted Inpatient *</label>
              <select
                value={`${newPatientName}|${newBedNumber}|${newPatientId}`}
                onChange={e => {
                  const [name, bed, pid] = e.target.value.split('|');
                  setNewPatientName(name || '');
                  setNewBedNumber(bed || '');
                  setNewPatientId(pid || '');
                }}
                className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] cursor-pointer"
              >
                <option value="Uday|ICU-102|PT-0634">Uday (Bed ICU-102 &bull; PT-0634)</option>
                <option value="Priya Sharma|WAR-204|PT-1042">Priya Sharma (Bed WAR-204 &bull; PT-1042)</option>
                <option value="Rajesh Kumar|HDU-105|PT-2289">Rajesh Kumar (Bed HDU-105 &bull; PT-2289)</option>
                <option value="Anita Verma|REC-301|PT-3104">Anita Verma (Bed REC-301 &bull; PT-3104)</option>
                {occupiedBeds.map(b => (
                  <option key={b.id} value={`${b.patientName || 'Patient'}|${b.bedNumber}|${b.patientId || ''}`}>
                    {b.patientName || 'Inpatient'} (Bed {b.bedNumber} &bull; {b.wardType})
                  </option>
                ))}
              </select>
            </div>

            {/* Patient Name & Bed */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Patient Name</label>
                <input
                  type="text"
                  required
                  value={newPatientName}
                  onChange={e => setNewPatientName(e.target.value)}
                  className="w-full h-10 bg-[#F5F7EC] border border-[#CBD6BA] rounded-xl px-3 font-bold text-[#111D12]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Bed Number</label>
                <input
                  type="text"
                  required
                  value={newBedNumber}
                  onChange={e => setNewBedNumber(e.target.value)}
                  className="w-full h-10 bg-[#F5F7EC] border border-[#CBD6BA] rounded-xl px-3 font-mono font-bold text-[#1D3B23]"
                />
              </div>
            </div>

            {/* Medicine Name with Fast Chips */}
            <div className="space-y-1.5">
              <label className="font-bold text-[#111D12] block">Medicine Name *</label>
              <input
                type="text"
                required
                value={newMedicineName}
                onChange={e => setNewMedicineName(e.target.value)}
                className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 font-bold text-[#1D3B23] focus:outline-none focus:border-[#1D3B23]"
              />
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                <span className="text-[10px] text-[#2D4530] font-bold">Quick Select:</span>
                {[
                  'Inj. Ceftriaxone 1g IV',
                  'Tab. Pantoprazole 40mg',
                  'Inj. Paracetamol 100ml',
                  'Tab. Amoxicillin 500mg',
                  'Inj. Ondansetron 4mg'
                ].map(med => (
                  <button
                    key={med}
                    type="button"
                    onClick={() => {
                      setNewMedicineName(med);
                      if (med.includes('Inj.')) {
                        setNewDosage('1 vial IV infusion');
                        setNewRoute('IV Infusion');
                      } else {
                        setNewDosage('1 Tablet Oral');
                        setNewRoute('Oral Tablet');
                      }
                    }}
                    className="text-[10px] bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] font-bold px-2 py-0.5 rounded-lg border border-[#CBD6BA] transition cursor-pointer"
                  >
                    {med.split(' ')[1] || med}
                  </button>
                ))}
              </div>
            </div>

            {/* Dosage, Route & Time Slot */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Dosage</label>
                <input
                  type="text"
                  value={newDosage}
                  onChange={e => setNewDosage(e.target.value)}
                  className="w-full h-10 bg-white border border-[#CBD6BA] rounded-xl px-3 font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Route</label>
                <select
                  value={newRoute}
                  onChange={e => setNewRoute(e.target.value)}
                  className="w-full h-10 bg-white border border-[#CBD6BA] rounded-xl px-3 font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] cursor-pointer"
                >
                  <option value="Oral Tablet">Oral (Tablet / Syrup)</option>
                  <option value="IV Infusion">IV Infusion (Drip / Saline)</option>
                  <option value="IV Push">IV Push / Injection</option>
                  <option value="IM Injection">IM Muscle Injection</option>
                  <option value="Subcutaneous">Subcutaneous (Insulin)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Scheduled Time</label>
                <select
                  value={newTimeSlot}
                  onChange={e => setNewTimeSlot(e.target.value)}
                  className="w-full h-10 bg-white border border-[#CBD6BA] rounded-xl px-3 font-bold text-[#1D3B23] focus:outline-none focus:border-[#1D3B23] cursor-pointer"
                >
                  <option value="08:00 AM">08:00 AM (Morning Dose)</option>
                  <option value="12:00 PM">12:00 PM (Noon Dose)</option>
                  <option value="02:00 PM">02:00 PM (Afternoon Dose)</option>
                  <option value="06:00 PM">06:00 PM (Evening Dose)</option>
                  <option value="08:00 PM">08:00 PM (Night Dose)</option>
                  <option value="10:00 PM">10:00 PM (Bedtime Dose)</option>
                </select>
              </div>
            </div>

            {/* Special Instructions */}
            <div className="space-y-1">
              <label className="font-bold text-[#111D12] block">Special Instructions / Doctor Notes</label>
              <input
                type="text"
                value={newNotes}
                onChange={e => setNewNotes(e.target.value)}
                className="w-full h-10 bg-white border border-[#CBD6BA] rounded-xl px-3 font-medium text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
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

            {/* Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#CBD6BA]">
              <button
                type="button"
                onClick={() => setIsAddFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-white border border-[#CBD6BA] text-[#111D12] hover:bg-[#F5F7EC] font-bold text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-black text-xs transition flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <Check className="w-4 h-4 text-emerald-300" />
                <span>Save Medicine Dose</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border-2 border-[#CBD6BA] p-3 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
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

        {/* Filters */}
        <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
          {/* Status Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-[#111D12] whitespace-nowrap">Status:</span>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as any)}
              className="h-9 bg-white border-2 border-[#CBD6BA] rounded-xl px-2.5 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] cursor-pointer shadow-xs"
            >
              <option value="ALL">All Doses ({totalCount})</option>
              <option value="Scheduled">Due / Pending ({scheduledCount})</option>
              <option value="Given">Given ({givenCount})</option>
              <option value="Delayed">Delayed</option>
              <option value="Refused">Skipped / Refused</option>
            </select>
          </div>

          {/* Time Slot Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-[#111D12] whitespace-nowrap">Time:</span>
            <select
              value={timeFilter}
              onChange={e => setTimeFilter(e.target.value)}
              className="h-9 bg-white border-2 border-[#CBD6BA] rounded-xl px-2.5 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] cursor-pointer shadow-xs"
            >
              <option value="ALL">All Times</option>
              <option value="08:00 AM">08:00 AM (Morning)</option>
              <option value="12:00 PM">12:00 PM (Noon)</option>
              <option value="02:00 PM">02:00 PM (Afternoon)</option>
              <option value="06:00 PM">06:00 PM (Evening)</option>
              <option value="08:00 PM">08:00 PM (Night)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('Clear all medication schedule entries for this hospital?')) {
                saveSchedule([]);
                showToast('Medication schedule cleared.');
              }
            }}
            className="h-9 px-2.5 rounded-xl bg-[#F5F7EC] hover:bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] text-xs font-bold flex items-center gap-1 transition cursor-pointer"
            title="Clear schedule"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      {/* ================= DROPDOWN / ACCORDION MEDICINE DOSES LIST ================= */}
      {/* Short, compact, clean alignment, simple everyday terms */}
      <div className="space-y-2.5">
        {filteredItems.length === 0 ? (
          <div className="bg-white rounded-3xl border-2 border-[#CBD6BA] p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E5E8CE] text-[#1D3B23] flex items-center justify-center mx-auto">
              <Pill className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-display font-black text-base text-[#111D12]">
                No Medicine Doses Match Your Filters
              </h4>
              <p className="text-xs text-[#2D4530] font-medium mt-1">
                Try searching for another patient or selecting "All Doses" from the status filter.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
                setTimeFilter('ALL');
              }}
              className="px-4 py-2 rounded-xl bg-[#1D3B23] text-white text-xs font-bold cursor-pointer hover:bg-[#122617] transition"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          filteredItems.map(item => {
            const isGiven = item.status === 'Given';
            const isDelayed = item.status === 'Delayed';
            const isRefused = item.status === 'Refused';
            const isScheduled = item.status === 'Scheduled';
            const isExpanded = !!expandedItemIds[item.id];

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border-2 border-[#CBD6BA] shadow-xs overflow-hidden transition hover:border-[#1D3B23]/40"
              >
                {/* Header Row: Clean, Short, Aligned */}
                <div
                  onClick={() => toggleExpand(item.id)}
                  className="p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer hover:bg-[#F8FAF4] transition"
                >
                  {/* Left: Patient, Bed, Medicine, Time */}
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Time Badge */}
                    <div className="flex-shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#E5E8CE] border border-[#CBD6BA] font-mono font-black text-xs text-[#1D3B23]">
                      <Clock className="w-3.5 h-3.5 text-[#1D3B23]" />
                      <span>{item.timeSlot}</span>
                    </div>

                    {/* Patient & Bed */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-black text-sm text-[#111D12]">
                          {item.patientName}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#F5F7EC] text-[#1D3B23] border border-[#CBD6BA]">
                          Bed {item.bedNumber}
                        </span>
                        <span className="text-[10px] font-mono text-[#2D4530]/70">
                          {item.patientId}
                        </span>
                      </div>
                      <p className="font-bold text-xs text-[#1D3B23] truncate mt-0.5">
                        {item.medicineName} <span className="font-medium text-[#2D4530]">&bull; {item.dosage}</span>
                      </p>
                    </div>
                  </div>

                  {/* Right: Status Badge, Quick Nurse Actions, Expand Chevron */}
                  <div className="flex items-center gap-2 flex-wrap self-end md:self-auto" onClick={e => e.stopPropagation()}>
                    {/* Status Badge */}
                    {isGiven && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-950 border border-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Given ({item.administeredAt || 'Today'})</span>
                      </span>
                    )}

                    {isScheduled && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-950 border border-amber-300">
                        <span className="w-2 h-2 rounded-full bg-amber-600 animate-pulse" />
                        <span>Due Now</span>
                      </span>
                    )}

                    {isDelayed && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-950 border border-amber-300">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-700" />
                        <span>Delayed</span>
                      </span>
                    )}

                    {isRefused && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-100 text-rose-950 border border-rose-300">
                        <XCircle className="w-3.5 h-3.5 text-rose-700" />
                        <span>Skipped</span>
                      </span>
                    )}

                    {/* Quick 1-Click Action Buttons */}
                    <button
                      type="button"
                      onClick={() => handleUpdateStatus(item.id, 'Given')}
                      className={`px-3 py-1.5 rounded-xl font-black text-xs transition cursor-pointer active:scale-95 flex items-center gap-1.5 ${
                        isGiven
                          ? 'bg-emerald-800 text-white shadow-xs'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                      }`}
                      title="Mark medicine dose as given to patient"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{isGiven ? 'Given' : 'Administer'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleUpdateStatus(item.id, 'Delayed')}
                      className={`px-2.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer active:scale-95 ${
                        isDelayed
                          ? 'bg-amber-600 text-white'
                          : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300'
                      }`}
                      title="Patient sleeping or delayed by doctor"
                    >
                      Delayed
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const reason = prompt('Reason for skipping dose / patient refusal:', 'Patient refused dose');
                        if (reason !== null) {
                          handleUpdateStatus(item.id, 'Refused', reason);
                        }
                      }}
                      className={`px-2.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer active:scale-95 ${
                        isRefused
                          ? 'bg-rose-700 text-white'
                          : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300'
                      }`}
                      title="Patient refused medicine or doctor placed on hold"
                    >
                      Refused
                    </button>

                    {!isScheduled && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(item.id, 'Scheduled')}
                        className="p-1.5 text-[#2D4530] hover:text-[#111D12] hover:bg-[#E5E8CE] rounded-lg transition cursor-pointer"
                        title="Reset status back to Due / Scheduled"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* Dropdown Chevron Toggle Button */}
                    <button
                      type="button"
                      onClick={() => toggleExpand(item.id)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#F5F7EC] hover:bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                      title={isExpanded ? 'Hide details' : 'View full details'}
                    >
                      <span className="hidden sm:inline">{isExpanded ? 'Hide' : 'Details'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Dropdown Details: Smooth expanded section with simple terms */}
                {isExpanded && (
                  <div className="px-4 py-3.5 bg-[#F5F7EC]/60 border-t border-[#CBD6BA] text-xs space-y-3 animate-in fade-in duration-150">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-white p-3 rounded-xl border border-[#CBD6BA]">
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530] block mb-1">
                          Medicine Route &amp; Form
                        </span>
                        <p className="font-bold text-[#111D12]">
                          {item.route || 'Oral Tablet'}
                        </p>
                        <p className="text-[11px] text-[#2D4530] mt-0.5">Strength: {item.dosage}</p>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-[#CBD6BA]">
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530] block mb-1">
                          Doctor / Nurse Instructions
                        </span>
                        <p className="font-medium text-[#111D12]">
                          {item.notes || 'Routine daily dose as prescribed.'}
                        </p>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-[#CBD6BA]">
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530] block mb-1">
                          Administration Record
                        </span>
                        {isGiven ? (
                          <div>
                            <p className="font-bold text-emerald-800">
                              ✓ Given at {item.administeredAt}
                            </p>
                            <p className="text-[11px] text-[#2D4530] mt-0.5">
                              by {item.administeredBy || 'Ward Nurse'}
                            </p>
                          </div>
                        ) : isDelayed ? (
                          <p className="font-bold text-amber-800">
                            ⚠ Dose temporarily delayed
                          </p>
                        ) : isRefused ? (
                          <p className="font-bold text-rose-800">
                            ✕ Dose skipped / patient refused
                          </p>
                        ) : (
                          <p className="font-bold text-[#2D4530]">
                            ⏰ Awaiting administration by ward nurse
                          </p>
                        )}
                      </div>

                      {/* Custom Medication Administration Fields (Form Studio) */}
                      {item.customFields && Object.keys(item.customFields).length > 0 && (
                        <div className="bg-white p-3 rounded-xl border border-[#CBD6BA] sm:col-span-3">
                          <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530] block mb-1.5">
                            Additional Medication Fields (Form Studio)
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {Object.entries(item.customFields).map(([k, v]) => (
                              <div key={k} className="bg-[#F8FAF4] p-2 rounded-lg border border-[#CBD6BA]/50">
                                <span className="text-[10px] text-[#2D4530] block uppercase font-bold">{k.replace(/_/g, ' ')}</span>
                                <span className="font-bold text-[#111D12] text-xs">{String(v)}</span>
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
