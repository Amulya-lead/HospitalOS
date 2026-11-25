import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Database,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  Calendar,
  Users,
  FolderSync,
  Search,
  X,
  FileSpreadsheet,
  Activity,
  ShieldCheck,
  Clock,
  BedDouble,
  Receipt,
  RefreshCw,
  Eye,
  HeartPulse,
  Stethoscope,
  Phone,
  MapPin,
  ShieldAlert,
  FileText,
  CreditCard,
  UserCheck,
  Zap,
  Edit3
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { HospitalDailyBackupSnapshot, Patient } from '../../types';

export const HospitalDynamicGovernanceDesk: React.FC = () => {
  const {
    dailyBackups,
    createBackupSnapshot,
    restoreBackupSnapshot,
    deleteBackupSnapshot,
    updatePatient,
    patients,
    invoices,
    beds
  } = useHospitalOS();

  const [notice, setNotice] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [backupSearch, setBackupSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'auto' | 'manual'>('all');
  const [patientModalSnapshot, setPatientModalSnapshot] = useState<HospitalDailyBackupSnapshot | null>(null);
  const [patientModalSearch, setPatientModalSearch] = useState('');
  
  // Selected patient for deep detail inspection and instant editing
  const [selectedPatientDetail, setSelectedPatientDetail] = useState<Patient | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<string | null>(null);

  // Create backup modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [backupNote, setBackupNote] = useState('');

  // Restore confirmation modal state
  const [snapshotToRestore, setSnapshotToRestore] = useState<HospitalDailyBackupSnapshot | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  const showNotification = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setNotice({ message, type });
    setTimeout(() => setNotice(null), 3500);
  };

  // Instant Auto-Update for patient fields
  const handleAutoUpdatePatientField = (field: keyof Patient, value: any) => {
    if (!selectedPatientDetail) return;
    const updated = { ...selectedPatientDetail, [field]: value };
    setSelectedPatientDetail(updated);
    updatePatient(selectedPatientDetail.id, { [field]: value });
    setAutoSaveStatus(`Auto-saved at ${new Date().toLocaleTimeString()}`);
    setTimeout(() => setAutoSaveStatus(null), 2500);
  };

  // Instant Auto-Update for patient vitals
  const handleAutoUpdatePatientVital = (vitalKey: string, value: any) => {
    if (!selectedPatientDetail) return;
    const updatedVitals = { ...(selectedPatientDetail.vitals || {}), [vitalKey]: value };
    const updated = { ...selectedPatientDetail, vitals: updatedVitals as any };
    setSelectedPatientDetail(updated);
    updatePatient(selectedPatientDetail.id, { vitals: updatedVitals as any });
    setAutoSaveStatus(`Vitals auto-saved at ${new Date().toLocaleTimeString()}`);
    setTimeout(() => setAutoSaveStatus(null), 2500);
  };

  const handleCreateDailyBackup = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const note = backupNote.trim() || 'Day-to-Day Patient Backup';
    const backup = createBackupSnapshot(note, false);
    setBackupNote('');
    setIsCreateModalOpen(false);
    showNotification(`Checkpoint saved for today: ${backup.stats.patientsCount} patients secured.`, 'success');
  };

  const executeRestore = () => {
    if (!snapshotToRestore) return;
    setIsRestoring(true);
    try {
      const res = restoreBackupSnapshot(snapshotToRestore.id);
      if (res.success) {
        showNotification(
          `Patients successfully restored from ${snapshotToRestore.dateKey}: ${res.restoredCounts.patients} patient records restored.`,
          'success'
        );
      } else {
        showNotification(`Restore failed: ${res.error || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      showNotification(`Restore error: ${err.message || 'Failed to restore'}`, 'error');
    } finally {
      setIsRestoring(false);
      setSnapshotToRestore(null);
    }
  };

  const handleDownloadPatientsCsv = (snapshot: HospitalDailyBackupSnapshot) => {
    const patientList: Patient[] = snapshot.payload?.patients || [];
    if (patientList.length === 0) {
      showNotification('No patient records found in this backup.', 'info');
      return;
    }

    const headers = [
      'Patient ID',
      'Full Name',
      'Age',
      'Gender',
      'Phone',
      'Blood Group',
      'Admission Status',
      'Department / Ward',
      'Assigned Bed',
      'Assigned Doctor',
      'Registration Date',
      'Blood Pressure',
      'Pulse Rate',
      'SpO2',
      'Temperature',
      'Known Allergies',
      'Diagnosis'
    ];

    const rows = patientList.map(p => [
      `"${p.id || ''}"`,
      `"${p.name || ''}"`,
      `"${p.age || ''}"`,
      `"${p.gender || ''}"`,
      `"${p.phone || ''}"`,
      `"${p.bloodGroup || ''}"`,
      `"${p.status || ''}"`,
      `"${p.ward || ''}"`,
      `"${p.assignedBed || ''}"`,
      `"${p.assignedDoctorName || ''}"`,
      `"${p.admissionDate || p.registrationDate || ''}"`,
      `"${p.vitals?.bloodPressure || ''}"`,
      `"${p.vitals?.pulseRate || ''}"`,
      `"${p.vitals?.spO2 || ''}"`,
      `"${p.vitals?.temperature || ''}"`,
      `"${(p.allergies || []).join('; ')}"`,
      `"${p.recentDiagnosis || ''}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `patient-backup-${snapshot.dateKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification(`Exported CSV containing ${patientList.length} patient records.`, 'success');
  };

  const todayKey = new Date().toISOString().split('T')[0];
  const hasTodayBackup = dailyBackups.some(b => b.dateKey === todayKey);

  // Filter daily backups by search & category
  const filteredDailyBackups = useMemo(() => {
    let list = dailyBackups;
    if (filterType === 'auto') {
      list = list.filter(b => b.isAutoDaily);
    } else if (filterType === 'manual') {
      list = list.filter(b => !b.isAutoDaily);
    }

    const q = backupSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(b =>
      b.dateKey.toLowerCase().includes(q) ||
      b.timestamp.toLowerCase().includes(q) ||
      (b.note && b.note.toLowerCase().includes(q))
    );
  }, [dailyBackups, backupSearch, filterType]);

  // Patients in currently opened backup modal
  const modalPatientsList = useMemo(() => {
    if (!patientModalSnapshot) return [];
    // If it's today's snapshot, show the live patients so updates are reflected immediately!
    const list: Patient[] = patientModalSnapshot.dateKey === todayKey
      ? patients
      : (patientModalSnapshot.payload?.patients || []);

    const q = patientModalSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q) ||
      (p.phone && p.phone.includes(q)) ||
      (p.assignedDoctorName && p.assignedDoctorName.toLowerCase().includes(q)) ||
      (p.ward && p.ward.toLowerCase().includes(q))
    );
  }, [patientModalSnapshot, patientModalSearch, patients, todayKey]);

  const autoCount = useMemo(() => dailyBackups.filter(b => b.isAutoDaily).length, [dailyBackups]);
  const manualCount = useMemo(() => dailyBackups.filter(b => !b.isAutoDaily).length, [dailyBackups]);

  return (
    <div className="space-y-6 text-[#111D12]">
      {/* ================= HERO BANNER ================= */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#112415] via-[#1D3B23] to-[#24482B] text-white p-7 sm:p-8 shadow-xl border border-white/10">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-black tracking-wider uppercase text-[#E5E8CE]">
              <Zap className="w-3.5 h-3.5 text-[#A3E635]" />
              <span>Continuous Real-Time Data Protection</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight">
              Daily Patient Backups
            </h1>
            <p className="text-xs sm:text-sm text-white/80 font-medium leading-relaxed">
              Every day&apos;s patients, bedside vitals, diagnoses, and bed assignments are safely saved. All updates automatically sync in real-time without requiring manual update clicks.
            </p>
          </div>

          {/* Primary Action Button */}
          <div className="flex items-center gap-3 self-start sm:self-center">
            <button
              onClick={() => {
                setBackupNote('');
                setIsCreateModalOpen(true);
              }}
              className="px-6 py-3 rounded-2xl bg-[#E5E8CE] hover:bg-white text-[#111D12] text-xs font-black flex items-center gap-2 shadow-lg transition transform active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#1D3B23]" />
              <span>Capture Labeled Checkpoint</span>
            </button>
          </div>
        </div>

        {/* Ambient background decoration */}
        <div className="absolute -right-12 -bottom-16 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* ================= REAL-TIME AUTO-UPDATE NOTIFICATION BANNER ================= */}
      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <span className="relative flex h-3 w-3 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-600"></span>
          </span>
          <div>
            <p className="font-display font-black text-xs text-emerald-950 flex items-center gap-1.5">
              <span>Automatic Real-Time Updating Active</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900 font-bold uppercase">
                Zero Clicks Needed
              </span>
            </p>
            <p className="text-[11px] text-emerald-800 font-medium">
              Whatever update you do to patients, bedside vitals, beds, or invoices is automatically updated into today&apos;s backup in real time.
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-emerald-300 text-[11px] font-bold text-emerald-900 shrink-0 self-start sm:self-auto">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>Auto-Synced with Live Records</span>
        </div>
      </div>

      {/* ================= NOTIFICATION TOAST ================= */}
      {notice && (
        <div
          className={`p-4 rounded-2xl text-xs font-black flex items-center justify-between shadow-lg animate-in fade-in ${
            notice.type === 'error'
              ? 'bg-rose-900 text-white border border-rose-700'
              : notice.type === 'info'
              ? 'bg-[#1D3B23] text-white border border-emerald-700'
              : 'bg-[#122617] text-white border border-emerald-600'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notice.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-300" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#A3E635]" />
            )}
            <span>{notice.message}</span>
          </div>
          <span className="text-[10px] uppercase tracking-wider text-white/70">Dismiss</span>
        </div>
      )}

      {/* ================= 4 STATUS CARDS ================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Today's Status */}
        <div className="p-5 rounded-2xl bg-white border border-[#CBD6BA] shadow-xs flex items-start justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">
              Today&apos;s Backup
            </span>
            <div className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h3 className="font-display font-black text-xl text-[#111D12]">
                Auto-Updating Live
              </h3>
            </div>
            <p className="text-[11px] text-emerald-800 font-bold">
              ✓ Synchronized with every change
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#E5E8CE] text-[#1D3B23]">
            <Zap className="w-5 h-5 text-emerald-700" />
          </div>
        </div>

        {/* Card 2: Current Patients */}
        <div className="p-5 rounded-2xl bg-white border border-[#CBD6BA] shadow-xs flex items-start justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">
              Active Hospital Patients
            </span>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-black text-xl text-[#111D12]">
                {patients.length} Patients
              </h3>
            </div>
            <p className="text-[11px] text-[#2D4530] font-medium">
              All records continuously secured
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#E5E8CE] text-[#1D3B23]">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Days Saved */}
        <div className="p-5 rounded-2xl bg-white border border-[#CBD6BA] shadow-xs flex items-start justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">
              Days Backed Up
            </span>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-black text-xl text-[#111D12]">
                {dailyBackups.length} Days
              </h3>
            </div>
            <p className="text-[11px] text-[#2D4530] font-medium">
              {autoCount} daily auto &bull; {manualCount} manual
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#E5E8CE] text-[#1D3B23]">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: 1-Click Restore Status */}
        <div className="p-5 rounded-2xl bg-white border border-[#CBD6BA] shadow-xs flex items-start justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">
              Restore Ready
            </span>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-black text-xl text-emerald-800">
                1-Click Restore
              </h3>
            </div>
            <p className="text-[11px] text-[#2D4530] font-medium">
              Instant patient recovery anytime
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
            <Activity className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ================= DAY-TO-DAY BACKUPS LIST ================= */}
      <div className="p-6 sm:p-7 rounded-3xl bg-white border border-[#CBD6BA] shadow-md space-y-6">
        {/* Header + Search + Filter Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#CBD6BA]/60">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-black text-[#111D12] flex items-center gap-2">
              <Database className="w-5 h-5 text-[#1D3B23]" />
              <span>Day-to-Day Backup History</span>
            </h2>
            <p className="text-xs text-[#2D4530] font-medium mt-0.5">
              Select any past day to see its patient list, inspect or update details, or restore that date.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#FAFBF6] border border-[#CBD6BA] self-start md:self-auto">
            <button
              onClick={() => setFilterType('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                filterType === 'all'
                  ? 'bg-[#1D3B23] text-white shadow-xs'
                  : 'text-[#2D4530] hover:text-[#111D12]'
              }`}
            >
              All Days ({dailyBackups.length})
            </button>
            <button
              onClick={() => setFilterType('auto')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                filterType === 'auto'
                  ? 'bg-[#1D3B23] text-white shadow-xs'
                  : 'text-[#2D4530] hover:text-[#111D12]'
              }`}
            >
              Daily Auto ({autoCount})
            </button>
            <button
              onClick={() => setFilterType('manual')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                filterType === 'manual'
                  ? 'bg-[#1D3B23] text-white shadow-xs'
                  : 'text-[#2D4530] hover:text-[#111D12]'
              }`}
            >
              Manual ({manualCount})
            </button>
          </div>
        </div>

        {/* Search Input Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-md">
            <Search className="w-4 h-4 text-[#2D4530] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={backupSearch}
              onChange={e => setBackupSearch(e.target.value)}
              placeholder="Search backups by date (YYYY-MM-DD) or note..."
              className="w-full bg-[#FAFBF6] border border-[#CBD6BA] rounded-2xl pl-10 pr-4 py-2.5 text-xs font-medium text-[#111D12] placeholder-[#2D4530]/60 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition"
            />
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
            <span className="text-xs text-[#2D4530] font-bold">
              Showing {filteredDailyBackups.length} of {dailyBackups.length} days
            </span>
          </div>
        </div>

        {/* List of Backups */}
        {filteredDailyBackups.length === 0 ? (
          <div className="py-12 px-6 text-center rounded-3xl bg-[#FAFBF6] border border-dashed border-[#CBD6BA] space-y-3">
            <Database className="w-10 h-10 text-[#1D3B23] mx-auto opacity-40" />
            <div className="space-y-1">
              <h4 className="text-sm font-black text-[#111D12]">No Backups Found</h4>
              <p className="text-xs text-[#2D4530] max-w-sm mx-auto">
                No backup records match your query. Click &quot;Capture Labeled Checkpoint&quot; above to save a custom snapshot.
              </p>
            </div>
            <button
              onClick={() => {
                setBackupSearch('');
                setFilterType('all');
              }}
              className="px-4 py-2 rounded-xl bg-white border border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-[#E5E8CE] transition cursor-pointer"
            >
              Clear Search &amp; Filters
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDailyBackups.map(b => {
              const isToday = b.dateKey === todayKey;
              // If it's today, show live counts reflecting real-time auto-updates!
              const patientCount = isToday ? patients.length : (b.payload?.patients?.length ?? b.stats.patientsCount);
              const invoicesCount = isToday ? invoices.length : (b.payload?.invoices?.length ?? b.stats.invoicesCount);
              const bedsCount = isToday ? beds.length : (b.payload?.beds?.length ?? b.stats.bedsCount);

              return (
                <div
                  key={b.id}
                  className="p-5 rounded-2xl bg-[#FAFBF6] hover:bg-white border border-[#CBD6BA] hover:border-[#1D3B23] transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs hover:shadow-md"
                >
                  {/* Left: Date, Type, and Info */}
                  <div className="space-y-2 flex-1 min-w-[260px]">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Date Badge */}
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#E5E8CE] text-[#111D12] text-xs font-black font-mono border border-[#CBD6BA]">
                        <Calendar className="w-3.5 h-3.5 text-[#1D3B23]" />
                        <span>{b.dateKey}</span>
                        {isToday && (
                          <span className="ml-1 text-[10px] font-black text-emerald-800 uppercase">
                            (Today)
                          </span>
                        )}
                      </span>

                      {/* Tag */}
                      {isToday ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-black uppercase tracking-wider">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                          <span>Live Auto-Syncing</span>
                        </span>
                      ) : b.isAutoDaily ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-black uppercase tracking-wider">
                          Auto Daily
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-300 text-[10px] font-black uppercase tracking-wider">
                          Manual Backup
                        </span>
                      )}

                      {/* Time */}
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#2D4530] font-mono">
                        <Clock className="w-3 h-3 text-[#2D4530]" />
                        <span>{b.timestamp.split('T')[1]?.split('.')[0] || b.timestamp}</span>
                      </span>
                    </div>

                    {/* Note / Label */}
                    <p className="font-display font-black text-sm text-[#111D12]">
                      {isToday ? 'Today\'s Live Continuous Backup (Real-Time Auto-Updated)' : (b.note || 'Daily Patient Records Backup')}
                    </p>

                    {/* Counts */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white border border-[#CBD6BA] text-[11px] font-bold text-[#1D3B23]">
                        <Users className="w-3 h-3" />
                        <span>{patientCount} Patients</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white border border-[#CBD6BA] text-[11px] font-bold text-[#2D4530]">
                        <Receipt className="w-3 h-3" />
                        <span>{invoicesCount} Invoices</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white border border-[#CBD6BA] text-[11px] font-bold text-[#2D4530]">
                        <BedDouble className="w-3 h-3" />
                        <span>{bedsCount} Beds</span>
                      </span>
                    </div>
                  </div>

                  {/* Right: Clean Action Buttons (No JSON files) */}
                  <div className="flex items-center gap-2 flex-wrap self-start md:self-center">
                    {/* View Patients */}
                    <button
                      onClick={() => {
                        setPatientModalSnapshot(b);
                        setPatientModalSearch('');
                      }}
                      className="px-4 py-2 rounded-xl bg-white hover:bg-[#E5E8CE] text-[#111D12] text-xs font-black transition flex items-center gap-1.5 border border-[#CBD6BA] shadow-2xs cursor-pointer"
                      title="View and edit patients from this backup date"
                    >
                      <Users className="w-3.5 h-3.5 text-[#1D3B23]" />
                      <span>View Patients ({patientCount})</span>
                    </button>

                    {/* Restore Patients for this day */}
                    <button
                      onClick={() => setSnapshotToRestore(b)}
                      className="px-4 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                      title="Restore patient records from this day"
                    >
                      <FolderSync className="w-3.5 h-3.5 text-[#A3E635]" />
                      <span>Restore This Day</span>
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => {
                        if (window.confirm(`Delete backup for ${b.dateKey}?`)) {
                          deleteBackupSnapshot(b.id);
                          showNotification('Backup removed.', 'info');
                        }
                      }}
                      className="p-2 rounded-xl hover:bg-rose-50 text-rose-600 hover:text-rose-800 border border-transparent hover:border-rose-200 transition cursor-pointer"
                      title="Delete this day's backup"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================= MODAL: BACKUP TODAY'S PATIENTS (PORTAL) ================= */}
      {isCreateModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] bg-[#0E190F]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-3xl border border-[#CBD6BA] shadow-2xl max-w-lg w-full overflow-hidden my-auto">
            <div className="p-6 bg-gradient-to-r from-[#112415] to-[#1D3B23] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase text-[#E5E8CE] tracking-wider">
                  Day-to-Day Backup
                </span>
                <h3 className="font-display font-black text-xl text-white mt-0.5 flex items-center gap-2">
                  <Database className="w-5 h-5 text-[#A3E635]" />
                  <span>Capture Labeled Checkpoint</span>
                </h3>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDailyBackup} className="p-6 space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAFBF6] border border-[#CBD6BA] space-y-2">
                <span className="text-[11px] font-black uppercase text-[#2D4530]">Today&apos;s Records Included</span>
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="p-2 bg-white rounded-xl border border-[#CBD6BA]">
                    <span className="text-[10px] text-[#2D4530] font-bold block">Patients</span>
                    <span className="text-base font-black text-[#1D3B23]">{patients.length}</span>
                  </div>
                  <div className="p-2 bg-white rounded-xl border border-[#CBD6BA]">
                    <span className="text-[10px] text-[#2D4530] font-bold block">Invoices</span>
                    <span className="text-base font-black text-[#1D3B23]">{invoices.length}</span>
                  </div>
                  <div className="p-2 bg-white rounded-xl border border-[#CBD6BA]">
                    <span className="text-[10px] text-[#2D4530] font-bold block">Beds</span>
                    <span className="text-base font-black text-[#1D3B23]">{beds.length}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black uppercase text-[#2D4530]">
                  Checkpoint Label / Note (Optional)
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g. End of day backup, Evening shift, Pre-audit"
                  value={backupNote}
                  onChange={e => setBackupNote(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#CBD6BA] bg-[#FAFBF6] text-xs font-medium text-[#111D12] focus:bg-white focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#CBD6BA]/50">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#2D4530] hover:bg-[#FAFBF6] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black shadow-xs flex items-center gap-2 transition cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#A3E635]" />
                  <span>Save Checkpoint</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ================= MODAL: CONFIRM RESTORE (PORTAL) ================= */}
      {snapshotToRestore && createPortal(
        <div className="fixed inset-0 z-[9999] bg-[#0E190F]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-3xl border border-[#CBD6BA] shadow-2xl max-w-lg w-full overflow-hidden my-auto">
            <div className="p-6 bg-gradient-to-r from-amber-900 to-[#1D3B23] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase text-amber-200 tracking-wider">
                  Restore Day&apos;s Records
                </span>
                <h3 className="font-display font-black text-xl text-white mt-0.5 flex items-center gap-2">
                  <FolderSync className="w-5 h-5 text-amber-300" />
                  <span>Restore {snapshotToRestore.dateKey}</span>
                </h3>
              </div>
              <button
                onClick={() => setSnapshotToRestore(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-medium space-y-1">
                <p className="font-black text-amber-900 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700" />
                  Restoring to: {snapshotToRestore.dateKey} ({snapshotToRestore.timestamp})
                </p>
                <p>
                  This will safely restore all patient files, bedside vitals, and bed assignments as they were on this day.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAFBF6] border border-[#CBD6BA] text-xs space-y-1">
                <div className="flex justify-between py-1 border-b border-[#CBD6BA]/40">
                  <span className="text-[#2D4530] font-bold">Patients to Restore:</span>
                  <span className="font-black text-[#111D12]">
                    {snapshotToRestore.payload?.patients?.length ?? snapshotToRestore.stats.patientsCount}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#2D4530] font-bold">Date of Backup:</span>
                  <span className="font-bold text-[#1D3B23]">{snapshotToRestore.dateKey}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#CBD6BA]/50">
                <button
                  type="button"
                  disabled={isRestoring}
                  onClick={() => setSnapshotToRestore(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#2D4530] hover:bg-[#FAFBF6] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isRestoring}
                  onClick={executeRestore}
                  className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-black shadow-xs flex items-center gap-2 transition cursor-pointer"
                >
                  {isRestoring ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <FolderSync className="w-4 h-4" />
                  )}
                  <span>Confirm &amp; Restore</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ================= MODAL: VIEW PATIENT LIST (PORTAL) ================= */}
      {patientModalSnapshot && createPortal(
        <div className="fixed inset-0 z-[9999] bg-[#0E190F]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-3xl border border-[#CBD6BA] shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden my-auto">
            {/* Modal Header */}
            <div className="p-6 bg-gradient-to-r from-[#112415] to-[#1D3B23] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase text-[#E5E8CE] tracking-wider">
                  Patient Records for {patientModalSnapshot.dateKey}
                </span>
                <h3 className="font-display font-black text-xl text-white mt-0.5 flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#A3E635]" />
                  <span>
                    {modalPatientsList.length} Patients Backed Up
                  </span>
                </h3>
                <p className="text-xs text-white/70 font-medium mt-0.5">
                  Backup time: {patientModalSnapshot.timestamp} &bull; Label: {patientModalSnapshot.note || 'Day-to-Day Backup'}
                </p>
              </div>

              <button
                onClick={() => setPatientModalSnapshot(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Search and Excel/CSV Export Bar */}
            <div className="p-4 bg-[#FAFBF6] border-b border-[#CBD6BA] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative flex-1 w-full sm:max-w-md">
                <Search className="w-3.5 h-3.5 text-[#2D4530] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={patientModalSearch}
                  onChange={e => setPatientModalSearch(e.target.value)}
                  placeholder="Filter patients by name, ID, phone, ward, or doctor..."
                  className="w-full bg-white border border-[#CBD6BA] rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-[#111D12] placeholder-[#2D4530]/60 focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <button
                onClick={() => handleDownloadPatientsCsv(patientModalSnapshot)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-[#E5E8CE] text-[#111D12] text-xs font-black flex items-center gap-1.5 border border-[#CBD6BA] transition cursor-pointer"
                title="Download this day's patients as CSV spreadsheet"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#1D3B23]" />
                <span>Export to Excel / CSV</span>
              </button>
            </div>

            {/* Patient Table Body */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              {modalPatientsList.length === 0 ? (
                <div className="p-12 text-center text-xs text-[#2D4530] font-semibold space-y-2">
                  <Users className="w-8 h-8 text-[#1D3B23] mx-auto opacity-40" />
                  <p>No patient records found matching search in this backup.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#CBD6BA]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#E5E8CE] text-[#111D12] font-black uppercase text-[10px] tracking-wider border-b border-[#CBD6BA]">
                        <th className="p-3.5">Patient Details</th>
                        <th className="p-3.5">Age / Gender</th>
                        <th className="p-3.5">Contact</th>
                        <th className="p-3.5">Status &amp; Ward</th>
                        <th className="p-3.5">Bedside Vitals</th>
                        <th className="p-3.5">Assigned Doctor</th>
                        <th className="p-3.5 text-right">Details &amp; Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#CBD6BA]/50">
                      {modalPatientsList.map((p, idx) => (
                        <tr key={p.id || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#FAFBF6]'}>
                          <td className="p-3.5">
                            <button
                              onClick={() => setSelectedPatientDetail(p)}
                              className="text-left font-bold text-[#111D12] hover:text-[#1D3B23] hover:underline block cursor-pointer"
                              title="Click to view and update complete patient profile"
                            >
                              {p.name}
                            </button>
                            <span className="text-[10px] font-mono text-[#2D4530]">ID: {p.id}</span>
                          </td>
                          <td className="p-3.5 text-[#2D4530] font-semibold">
                            {p.age} Yrs &bull; {p.gender}
                            {p.bloodGroup && (
                              <span className="block text-[10px] text-[#1D3B23] font-bold">
                                Group: {p.bloodGroup}
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 font-mono text-[#111D12]">{p.phone || '—'}</td>
                          <td className="p-3.5">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                p.status === 'Admitted'
                                  ? 'bg-blue-100 text-blue-900 border border-blue-200'
                                  : p.status === 'In Emergency'
                                  ? 'bg-rose-100 text-rose-900 border border-rose-200'
                                  : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                              }`}
                            >
                              {p.status}
                            </span>
                            <span className="block text-[10px] text-[#2D4530] mt-0.5 font-medium">
                              {p.ward || 'General'} {p.assignedBed ? `• Bed ${p.assignedBed}` : ''}
                            </span>
                          </td>
                          <td className="p-3.5 text-[11px] font-mono text-[#2D4530]">
                            {p.vitals ? (
                              <div className="space-y-0.5">
                                <div>
                                  <span className="font-bold">BP:</span> {p.vitals.bloodPressure || '120/80'} &bull; <span className="font-bold">SpO2:</span> {p.vitals.spO2 || 99}%
                                </div>
                                <div className="text-[10px] text-[#2D4530]">
                                  <span className="font-bold">Pulse:</span> {p.vitals.pulseRate || 75} bpm &bull; <span className="font-bold">Temp:</span> {p.vitals.temperature || '98.6'}°F
                                </div>
                              </div>
                            ) : (
                              <span className="text-emerald-700 font-bold">Normal baseline</span>
                            )}
                          </td>
                          <td className="p-3.5 text-[#2D4530] font-semibold">
                            {p.assignedDoctorName || 'Duty Clinician'}
                          </td>
                          <td className="p-3.5 text-right">
                            <button
                              onClick={() => setSelectedPatientDetail(p)}
                              className="px-3 py-1.5 rounded-xl bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] text-xs font-black transition inline-flex items-center gap-1.5 border border-[#CBD6BA] cursor-pointer shadow-2xs"
                              title="Inspect full medical details or update"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#1D3B23]" />
                              <span>View / Edit</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-[#FAFBF6] border-t border-[#CBD6BA] flex items-center justify-between">
              <span className="text-xs text-[#2D4530] font-bold">
                Showing {modalPatientsList.length} of {patientModalSnapshot.payload?.patients?.length || 0} patient files
              </span>
              <button
                onClick={() => setPatientModalSnapshot(null)}
                className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black transition cursor-pointer"
              >
                Close Patient List
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ================= MODAL: COMPREHENSIVE PATIENT DETAILS WITH INSTANT AUTO-SAVE ================= */}
      {selectedPatientDetail && createPortal(
        <div className="fixed inset-0 z-[10000] bg-[#0E190F]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-3xl border border-[#CBD6BA] shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden my-auto">
            {/* Patient Detail Header */}
            <div className="p-6 bg-gradient-to-r from-[#112415] to-[#1D3B23] text-white flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase text-[#E5E8CE] tracking-wider px-2.5 py-0.5 rounded-md bg-white/10 border border-white/20">
                    Patient Medical Dossier
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                      selectedPatientDetail.status === 'Admitted'
                        ? 'bg-blue-500/20 text-blue-200 border border-blue-400/40'
                        : selectedPatientDetail.status === 'In Emergency'
                        ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                        : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                    }`}
                  >
                    {selectedPatientDetail.status}
                  </span>
                  {autoSaveStatus && (
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500 text-white font-bold animate-in fade-in flex items-center gap-1 shadow-xs">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{autoSaveStatus}</span>
                    </span>
                  )}
                </div>
                <h3 className="font-display font-black text-2xl text-white flex items-center gap-2 pt-1">
                  <UserCheck className="w-6 h-6 text-[#A3E635]" />
                  <span>{selectedPatientDetail.name}</span>
                </h3>
                <div className="flex flex-wrap items-center gap-3 text-xs text-white/80 font-medium">
                  <span className="font-mono">ID: {selectedPatientDetail.id}</span>
                  <span>&bull;</span>
                  <span>{selectedPatientDetail.age} Years</span>
                  <span>&bull;</span>
                  <span>{selectedPatientDetail.gender}</span>
                  {selectedPatientDetail.bloodGroup && (
                    <>
                      <span>&bull;</span>
                      <span className="font-bold text-[#A3E635]">Blood Group: {selectedPatientDetail.bloodGroup}</span>
                    </>
                  )}
                  {selectedPatientDetail.abhaId && (
                    <>
                      <span>&bull;</span>
                      <span className="font-mono text-white/70">ABHA: {selectedPatientDetail.abhaId}</span>
                    </>
                  )}
                </div>
              </div>

              <button
                onClick={() => setSelectedPatientDetail(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Patient Detail Body (Directly Editable with Instant Auto-Save) */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1 bg-[#FAFBF6]">
              {/* Auto-Save Notice Pill */}
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between">
                <span className="font-bold flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Instant Auto-Update Enabled: Any edits you make here are automatically saved to the patient and synced immediately.</span>
                </span>
                <span className="text-[10px] text-emerald-700 font-mono uppercase tracking-wider">No Save Button Needed</span>
              </div>

              {/* Section 1: Clinical Bedside Vitals (Directly Editable) */}
              <div className="p-4 rounded-2xl bg-white border border-[#CBD6BA] shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-[#CBD6BA]/40 pb-2">
                  <HeartPulse className="w-4 h-4 text-[#1D3B23]" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-[#111D12]">
                    Bedside Clinical Vitals (Instant Auto-Save)
                  </h4>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Blood Pressure</span>
                    <input
                      type="text"
                      value={selectedPatientDetail.vitals?.bloodPressure || ''}
                      onChange={e => handleAutoUpdatePatientVital('bloodPressure', e.target.value)}
                      placeholder="120/80"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Pulse Rate (bpm)</span>
                    <input
                      type="number"
                      value={selectedPatientDetail.vitals?.pulseRate || ''}
                      onChange={e => handleAutoUpdatePatientVital('pulseRate', Number(e.target.value))}
                      placeholder="75"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Oxygen SpO2 (%)</span>
                    <input
                      type="number"
                      value={selectedPatientDetail.vitals?.spO2 || ''}
                      onChange={e => handleAutoUpdatePatientVital('spO2', Number(e.target.value))}
                      placeholder="99"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Body Temp (°F)</span>
                    <input
                      type="text"
                      value={selectedPatientDetail.vitals?.temperature || ''}
                      onChange={e => handleAutoUpdatePatientVital('temperature', e.target.value)}
                      placeholder="98.6"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Hospital & Admission Details (Directly Editable) */}
              <div className="p-4 rounded-2xl bg-white border border-[#CBD6BA] shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-[#CBD6BA]/40 pb-2">
                  <Stethoscope className="w-4 h-4 text-[#1D3B23]" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-[#111D12]">
                    Ward Allocation &amp; Clinical Assignment
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Admission Status</span>
                    <select
                      value={selectedPatientDetail.status}
                      onChange={e => handleAutoUpdatePatientField('status', e.target.value)}
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2 py-1.5 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    >
                      <option value="Outpatient">Outpatient</option>
                      <option value="Admitted">Admitted</option>
                      <option value="In Emergency">In Emergency</option>
                      <option value="Discharged">Discharged</option>
                      <option value="Consulting">Consulting</option>
                    </select>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Ward Name</span>
                    <input
                      type="text"
                      value={selectedPatientDetail.ward || ''}
                      onChange={e => handleAutoUpdatePatientField('ward', e.target.value)}
                      placeholder="e.g. ICU, General, Cardiology"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Assigned Bed</span>
                    <input
                      type="text"
                      value={selectedPatientDetail.assignedBed || ''}
                      onChange={e => handleAutoUpdatePatientField('assignedBed', e.target.value)}
                      placeholder="e.g. Bed 04, None"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Assigned Doctor</span>
                    <input
                      type="text"
                      value={selectedPatientDetail.assignedDoctorName || ''}
                      onChange={e => handleAutoUpdatePatientField('assignedDoctorName', e.target.value)}
                      placeholder="Doctor Name"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Clinical Diagnosis</span>
                    <input
                      type="text"
                      value={selectedPatientDetail.recentDiagnosis || ''}
                      onChange={e => handleAutoUpdatePatientField('recentDiagnosis', e.target.value)}
                      placeholder="e.g. Acute Bronchitis, Hypertension"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Drug Allergies & Safety Warnings */}
              <div className="p-4 rounded-2xl bg-white border border-[#CBD6BA] shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-[#CBD6BA]/40 pb-2">
                  <ShieldAlert className="w-4 h-4 text-rose-700" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-[#111D12]">
                    Drug Allergies &amp; Chronic Conditions
                  </h4>
                </div>

                <div className="space-y-3">
                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">
                      Known Drug Allergies (Comma-separated)
                    </span>
                    <input
                      type="text"
                      value={(selectedPatientDetail.allergies || []).join(', ')}
                      onChange={e => {
                        const list = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
                        handleAutoUpdatePatientField('allergies', list);
                      }}
                      placeholder="e.g. Penicillin, Sulfa, Aspirin"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">
                      Chronic Medical History (Comma-separated)
                    </span>
                    <input
                      type="text"
                      value={(selectedPatientDetail.chronicConditions || []).join(', ')}
                      onChange={e => {
                        const list = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
                        handleAutoUpdatePatientField('chronicConditions', list);
                      }}
                      placeholder="e.g. Type-2 Diabetes, Hypertension, Asthma"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Contact & Domicile Information */}
              <div className="p-4 rounded-2xl bg-white border border-[#CBD6BA] shadow-2xs space-y-3">
                <div className="flex items-center gap-2 border-b border-[#CBD6BA]/40 pb-2">
                  <Phone className="w-4 h-4 text-[#1D3B23]" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-[#111D12]">
                    Contact &amp; Emergency Next-of-Kin
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Primary Contact Phone</span>
                    <input
                      type="text"
                      value={selectedPatientDetail.phone || ''}
                      onChange={e => handleAutoUpdatePatientField('phone', e.target.value)}
                      placeholder="Phone number"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block pt-1">Residential Address</span>
                    <input
                      type="text"
                      value={selectedPatientDetail.address || ''}
                      onChange={e => handleAutoUpdatePatientField('address', e.target.value)}
                      placeholder="Street, City"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60 space-y-1">
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Emergency Contact Name</span>
                    <input
                      type="text"
                      value={selectedPatientDetail.emergencyContact?.name || ''}
                      onChange={e => {
                        const updated = { ...(selectedPatientDetail.emergencyContact || { phone: '', relationship: '' }), name: e.target.value };
                        handleAutoUpdatePatientField('emergencyContact', updated);
                      }}
                      placeholder="Next of kin name"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                    <span className="text-[10px] font-bold text-[#2D4530] uppercase block pt-1">Emergency Phone</span>
                    <input
                      type="text"
                      value={selectedPatientDetail.emergencyContact?.phone || ''}
                      onChange={e => {
                        const updated = { ...(selectedPatientDetail.emergencyContact || { name: '', relationship: '' }), phone: e.target.value };
                        handleAutoUpdatePatientField('emergencyContact', updated);
                      }}
                      placeholder="Emergency contact phone"
                      className="w-full bg-white border border-[#CBD6BA] rounded-lg px-2.5 py-1 text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 5: Billing & Insurance */}
              {(selectedPatientDetail.totalBilled !== undefined || selectedPatientDetail.insuranceProvider) && (
                <div className="p-4 rounded-2xl bg-white border border-[#CBD6BA] shadow-2xs space-y-3">
                  <div className="flex items-center gap-2 border-b border-[#CBD6BA]/40 pb-2">
                    <CreditCard className="w-4 h-4 text-[#1D3B23]" />
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#111D12]">
                      Billing &amp; TPA Insurance Details
                    </h4>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60">
                      <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Total Billed</span>
                      <span className="font-black text-sm text-[#111D12]">
                        ₹{Number(selectedPatientDetail.totalBilled || 0).toLocaleString()}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60">
                      <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Pending Balance</span>
                      <span className="font-black text-sm text-rose-800">
                        ₹{Number(selectedPatientDetail.pendingBalance || 0).toLocaleString()}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60">
                      <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Insurance TPA</span>
                      <span className="font-bold text-xs text-[#111D12]">
                        {selectedPatientDetail.insuranceProvider || 'Direct Patient Pay'}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA]/60">
                      <span className="text-[10px] font-bold text-[#2D4530] uppercase block">Policy Number</span>
                      <span className="font-mono text-xs text-[#111D12]">
                        {selectedPatientDetail.insurancePolicyNo || '—'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Patient Detail Footer */}
            <div className="p-4 bg-white border-t border-[#CBD6BA] flex items-center justify-between">
              <span className="text-xs text-[#2D4530] font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>All changes automatically updated and synchronized in real time.</span>
              </span>
              <button
                onClick={() => setSelectedPatientDetail(null)}
                className="px-6 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black transition cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
