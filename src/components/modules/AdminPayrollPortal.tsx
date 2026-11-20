import React, { useState, useMemo } from 'react';
import {
  Search,
  Building2,
  Trash2,
  CheckCircle2,
  X,
  UserPlus,
  Users,
  Clock,
  ShieldCheck,
  RotateCcw,
  Sparkles,
  ChevronDown
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { StaffEmployee, UserRole } from '../../types';
import { STANDARD_DEPARTMENTS, STANDARD_STAFF_ROLES } from '../../data/hospitalConstants';

const STAFF_AVATAR_THEMES = [
  'bg-[#1D4840]',
  'bg-[#39786B]',
  'bg-hospital-700',
  'bg-hospital-800'
];

function getStaffInitials(name: string): string {
  const words = name.replace(/^(Dr\.|Mr\.|Ms\.|Mrs\.)\s+/i, '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'ST';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

const NON_DOCTOR_STAFF_ROLES = STANDARD_STAFF_ROLES.filter(r => r.role !== 'doctor');

export const AdminPayrollPortal: React.FC = () => {
  const {
    staff,
    addStaffMember,
    removeStaffMember,
    registerLocalCredential,
    currentTenant
  } = useHospitalOS();

  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Modal states
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);
  const [newStaffForm, setNewStaffForm] = useState({
    name: '',
    role: 'nurse' as UserRole,
    designation: 'Staff Nurse (Ward Care)',
    department: 'Nursing Administration',
    baseSalary: '42000',
    shift: 'General (09:00 - 18:00)' as StaffEmployee['shift'],
    phone: '',
    email: '',
    password: ''
  });

  // Non-doctor staff (Doctors are added & managed in Doctor OPD Desk)
  const nonDoctorStaff = useMemo(
    () => staff.filter(s => s.role !== 'doctor'),
    [staff]
  );

  // Filter staff
  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    const deptLower = selectedDept.toLowerCase();
    return nonDoctorStaff.filter(s => {
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.designation.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q);
      const matchesDept = selectedDept === 'ALL' || s.department.toLowerCase().includes(deptLower);
      return matchesSearch && matchesDept;
    });
  }, [nonDoctorStaff, search, selectedDept]);

  // Unique departments for filter chips
  const activeDepartments = useMemo(
    () => ['ALL', ...Array.from(new Set(nonDoctorStaff.map(s => s.department)))],
    [nonDoctorStaff]
  );

  const handleAddStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffForm.name.trim()) return;

    addStaffMember({
      name: newStaffForm.name.trim(),
      role: newStaffForm.role,
      designation: newStaffForm.designation.trim() || 'Hospital Staff Member',
      department: newStaffForm.department,
      baseSalary: parseFloat(newStaffForm.baseSalary) || 40000,
      incentives: 0,
      shift: newStaffForm.shift,
      phone: newStaffForm.phone.trim(),
      email: newStaffForm.email.trim()
    });

    // Create staff login credential tied to this hospital
    if (newStaffForm.email.trim() && newStaffForm.password.trim() && currentTenant.id) {
      registerLocalCredential({
        email: newStaffForm.email.trim(),
        pass: newStaffForm.password.trim(),
        role: newStaffForm.role,
        tenantId: currentTenant.id,
        name: newStaffForm.name.trim()
      });
    }

    showToast(`Staff member "${newStaffForm.name.trim()}" added with login credentials.`);

    setNewStaffForm({
      name: '',
      role: 'nurse',
      designation: 'Staff Nurse (Ward Care)',
      department: 'Nursing Administration',
      baseSalary: '42000',
      shift: 'General (09:00 - 18:00)',
      phone: '',
      email: '',
      password: ''
    });
    setIsAddStaffModalOpen(false);
  };

  const handleRoleChange = (role: UserRole) => {
    let defaultTitle = 'Staff Member';
    let defaultDept = 'Hospital Administration & HR';
    let defaultSalary = '42000';

    if (role === 'nurse') {
      defaultTitle = 'Staff Nurse (Ward Care)';
      defaultDept = 'Nursing Administration';
      defaultSalary = '42000';
    } else if (role === 'pharmacist') {
      defaultTitle = 'Hospital Pharmacist';
      defaultDept = 'Hospital Pharmacy';
      defaultSalary = '45000';
    } else if (role === 'lab_tech') {
      defaultTitle = 'Medical Lab Technologist';
      defaultDept = 'Pathology & Laboratory';
      defaultSalary = '44000';
    } else if (role === 'admin') {
      defaultTitle = 'Hospital Administrator';
      defaultDept = 'Hospital Administration & HR';
      defaultSalary = '80000';
    } else if (role === 'accountant') {
      defaultTitle = 'Billing & Accounts Officer';
      defaultDept = 'Billing & Accounts';
      defaultSalary = '50000';
    } else if (role === 'receptionist') {
      defaultTitle = 'Frontdesk Patient Coordinator';
      defaultDept = 'Hospital Administration & HR';
      defaultSalary = '32000';
    } else if (role === 'hr_manager') {
      defaultTitle = 'HR & Staff Coordinator';
      defaultDept = 'Hospital Administration & HR';
      defaultSalary = '48000';
    }

    setNewStaffForm({
      ...newStaffForm,
      role,
      designation: defaultTitle,
      department: defaultDept,
      baseSalary: defaultSalary
    });
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-hospital-950 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 border border-hospital-900 animate-in fade-in slide-in-from-top-4 duration-200">
          <CheckCircle2 className="w-5 h-5 text-hospital-400 flex-shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-hospital-700 hover:text-white ml-2">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Architectural Workspace Banner */}
      <div className="workspace-banner workspace-banner-payroll p-6 sm:p-7 text-white flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-0.5 rounded-full text-[11px] font-bold uppercase bg-white/15  border border-hospital-300/30 text-hospital-100 tracking-wider">
              Admin Exclusive Portal
            </span>
            <span className="text-xs text-hospital-50 font-semibold">{currentTenant.name}</span>
          </div>
          <h2 className="font-display text-2xl sm:text-[1.65rem] font-extrabold text-white flex items-center gap-2.5 tracking-tight">
            <span className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center flex-shrink-0">
              <Users className="w-5 h-5 text-hospital-300" />
            </span>
            <span>Hospital Staff Directory &amp; Onboarding</span>
          </h2>
          <p className="text-xs sm:text-sm text-hospital-50 max-w-2xl leading-relaxed">
            Add and manage nurses, pharmacists, lab technologists, front desk coordinators, and support staff. Salary disbursements, bonuses, and decrements are managed in the Accountant role.
          </p>
        </div>

        <button
          onClick={() => setIsAddStaffModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-white hover:bg-hospital-50 text-[#10221F] font-bold text-xs flex items-center gap-1.5 shadow-lg whitespace-nowrap transition active:scale-[0.98] flex-shrink-0"
        >
          <UserPlus className="w-4 h-4 text-[#39786B]" />
          <span>Add Staff</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="lavish-card lavish-card-hover p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-hospital-900">Active Support Staff</span>
            <span className="w-8 h-8 rounded-lg bg-[#1D4840] text-white flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-2xl font-extrabold text-hospital-950 font-mono">
            {nonDoctorStaff.length}
          </div>
          <p className="mt-1 text-xs font-medium text-hospital-800">Nurses, technicians &amp; operations staff</p>
        </div>

        <div className="lavish-card lavish-card-hover p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-hospital-800">Departments Active</span>
            <span className="w-8 h-8 rounded-lg bg-[#39786B] text-white flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-2xl font-extrabold text-hospital-950 font-mono">
            {Math.max(0, activeDepartments.length - 1)}
          </div>
          <p className="mt-1 text-xs font-medium text-hospital-800">Assigned hospital units</p>
        </div>

        <div className="lavish-card lavish-card-hover p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-hospital-800">Shift Coverage</span>
            <span className="w-8 h-8 rounded-lg bg-hospital-600 text-white flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-2xl font-extrabold text-hospital-950 font-mono">
            {nonDoctorStaff.filter(s => s.attendanceStatus === 'Present' || s.attendanceStatus === 'On Duty').length}
          </div>
          <p className="mt-1 text-xs font-medium text-hospital-800">On-duty rostered staff</p>
        </div>
      </div>

      {/* Search & Department Filter Card */}
      <div className="lavish-card p-4 space-y-3.5">
        <div className="relative w-full sm:max-w-md">
          <Search className="w-4 h-4 text-hospital-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search staff by name, title, department, or ID..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-8 py-2 rounded-xl bg-hospital-50/90 border border-hospital-300/80 text-xs font-medium text-hospital-950 placeholder-hospital-500 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-hospital-700 hover:text-hospital-950 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {activeDepartments.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-hospital-50">
            {activeDepartments.map(dept => (
              <button
                key={dept}
                onClick={() => setSelectedDept(dept)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all duration-150 ${
                  selectedDept === dept
                    ? 'btn-zoho-primary text-white shadow-xs'
                    : 'bg-hospital-50 border border-hospital-300/90 text-hospital-900 hover:text-[#39786B]'
                }`}
              >
                {dept === 'ALL' ? 'All Departments' : dept}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Staff Roster Table */}
      {filteredStaff.length === 0 ? (
        <div className="p-12 lavish-card text-center space-y-2.5">
          <div className="w-12 h-12 rounded-xl bg-hospital-50 text-[#39786B] border border-hospital-200/80 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="font-display font-bold text-hospital-950 text-base">No Staff Members Found</h3>
          <p className="text-xs text-hospital-900 max-w-sm mx-auto">
            {search || selectedDept !== 'ALL'
              ? 'No staff members match your active search or department filter.'
              : 'Use "Add Staff" in the banner above to onboard nurses, lab technologists, pharmacists, and front desk staff.'}
          </p>
        </div>
      ) : (
        <div className="lavish-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="corporate-table-head">
                <tr>
                  <th className="py-3.5 px-4 whitespace-nowrap">Staff Member &amp; License</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Department</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Duty Shift</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Attendance &amp; Biometrics</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Contact</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Base Salary</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hospital-50">
                {filteredStaff.map((emp, idx) => {
                  const avatarTheme = STAFF_AVATAR_THEMES[idx % STAFF_AVATAR_THEMES.length];

                  return (
                    <tr key={emp.id} className="hover:bg-hospital-50/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-lg ${avatarTheme} text-white font-display font-bold flex items-center justify-center text-xs flex-shrink-0 shadow-xs`}>
                            {getStaffInitials(emp.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-display font-bold text-hospital-950 text-[13px] truncate">{emp.name}</p>
                            <p className="text-[11px] text-hospital-900 font-medium mt-0.5 truncate">
                              <span className="font-mono text-[#39786B] font-semibold">{emp.id}</span> &bull; {emp.designation}
                            </p>
                            <span className="text-[10px] font-mono text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                              NMC/NC-{(emp.id.replace(/\D/g, '') + '482').slice(0, 5)} &bull; Valid: 2028
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="whitespace-nowrap inline-block px-2.5 py-1 rounded-lg bg-hospital-50 border border-hospital-300/90 text-[11px] font-bold text-hospital-900">
                          {emp.department}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-hospital-900 font-medium whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-800 text-[11px] font-semibold">
                          {emp.shift}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>{emp.attendanceStatus || 'On Duty'}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-hospital-900 whitespace-nowrap">
                        {emp.phone || 'Not provided'}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-hospital-950 tabular-nums whitespace-nowrap">
                        ₹{emp.baseSalary.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          title="Remove Staff Member"
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to remove ${emp.name}?`)) {
                              removeStaffMember(emp.id);
                              showToast(`Removed ${emp.name} from hospital staff.`);
                            }
                          }}
                          className="p-1.5 rounded-lg border border-transparent text-red-600 hover:bg-red-50 hover:border-red-200 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 bg-hospital-50/75 border-t border-hospital-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-hospital-900">
              Displaying <strong className="text-hospital-950">{filteredStaff.length}</strong> of <strong className="text-hospital-950">{nonDoctorStaff.length}</strong> staff members
            </span>
            <span className="font-semibold text-hospital-900">
              Directory Sync: <span className="font-mono font-bold text-[#39786B]">{currentTenant.name}</span>
            </span>
          </div>
        </div>
      )}

      {/* Add Staff Member Modal */}
      {isAddStaffModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/15 p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="w-full max-w-lg rounded-xl bg-white border border-hospital-200 shadow-modal overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-hospital-50">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-hospital-50 text-[#39786B] border border-hospital-200/80">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-hospital-950 text-base">Add Hospital Staff Member</h3>
                  <p className="text-xs font-medium text-hospital-900">Register nurses, technicians, pharmacists, or operations personnel</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddStaffModalOpen(false)}
                className="text-hospital-800 hover:text-hospital-950 hover:bg-hospital-50 rounded-lg p-1.5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddStaffSubmit} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-hospital-900 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="Enter staff full name"
                  value={newStaffForm.name}
                  onChange={e => setNewStaffForm({ ...newStaffForm, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">Role Category *</label>
                  <select
                    value={newStaffForm.role}
                    onChange={e => handleRoleChange(e.target.value as UserRole)}
                    className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  >
                    {NON_DOCTOR_STAFF_ROLES.map(r => (
                      <option key={r.role} value={r.role}>{r.title}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">Designation / Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Head Nurse"
                    value={newStaffForm.designation}
                    onChange={e => setNewStaffForm({ ...newStaffForm, designation: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">Department *</label>
                  <select
                    value={newStaffForm.department}
                    onChange={e => setNewStaffForm({ ...newStaffForm, department: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  >
                    {STANDARD_DEPARTMENTS.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">Base Salary (₹/Month) *</label>
                  <input
                    type="number"
                    required
                    min="1000"
                    step="1000"
                    value={newStaffForm.baseSalary}
                    onChange={e => setNewStaffForm({ ...newStaffForm, baseSalary: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-mono font-bold text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">Official Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="nurse@hospital.com"
                    value={newStaffForm.email}
                    onChange={e => setNewStaffForm({ ...newStaffForm, email: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">Login Password *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={newStaffForm.password}
                    onChange={e => setNewStaffForm({ ...newStaffForm, password: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">Duty Shift</label>
                  <select
                    value={newStaffForm.shift}
                    onChange={e => setNewStaffForm({ ...newStaffForm, shift: e.target.value as StaffEmployee['shift'] })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  >
                    <option value="General (09:00 - 18:00)">General (09:00 - 18:00)</option>
                    <option value="Morning (08:00 - 16:00)">Morning (08:00 - 16:00)</option>
                    <option value="Evening (16:00 - 00:00)">Evening (16:00 - 00:00)</option>
                    <option value="Night (00:00 - 08:00)">Night (00:00 - 08:00)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">Contact Phone</label>
                  <input
                    type="text"
                    placeholder="Optional contact number"
                    value={newStaffForm.phone}
                    onChange={e => setNewStaffForm({ ...newStaffForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl btn-zoho-primary text-white font-bold text-xs transition active:scale-[0.98]"
                >
                  Save &amp; Add Staff Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
