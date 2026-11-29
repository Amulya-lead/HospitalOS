import React, { useState, useMemo, useEffect } from 'react';
import {
  Wallet,
  Users,
  Stethoscope,
  PlusCircle,
  Send,
  Search,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  X,
  RotateCcw,
  Plus,
  Trash2,
  Check,
  Calendar,
  Gift,
  ArrowDownRight,
  Printer,
  Download,
  BadgeCheck,
  Building2,
  BedDouble,
  Pill,
  FlaskConical,
  CreditCard,
  ShieldCheck,
  UserCheck,
  Clock
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { printTabularReport } from '../../lib/printTabular';
import { StaffEmployee, UserRole } from '../../types';
import { getLocalCredentials, updateLocalCredential, LocalCredential, pushSharedDb } from '../../lib/localAuth';

export const ROLE_DEFAULT_SALARIES: Record<string, number> = {
  doctor: 110000,
  nurse: 42000,
  receptionist: 28000,
  pharmacist: 38000,
  lab_tech: 36000,
  accountant: 42000,
  admin: 75000,
  hr_manager: 55000,
  super_admin: 95000,
  patient: 0
};

function getInitials(name: string): string {
  const words = name.replace(/^(Dr\.|Mr\.|Ms\.|Mrs\.)\s+/i, '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'ST';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function computeEmployeeNetSalary(emp: StaffEmployee): number {
  const base = emp.baseSalary || 40000;
  const inc = emp.incentives || 0;
  const bon = emp.bonuses || 0;
  const ded = emp.deductions || 0;
  const pf = Math.round(base * 0.12);
  const pt = 200;
  const net = base + inc + bon - ded - pf - pt;
  return Math.max(0, Math.round(net));
}

export const AccountantPayrollDesk: React.FC = () => {
  const {
    staff,
    addStaffMember,
    updateStaffMember,
    giveBonus,
    deductSalary,
    disburseSalary,
    disburseAllSalaries,
    resetPayrollCycle,
    currentTenant,
    currentRole,
    currentUser
  } = useHospitalOS();

  // Navigation & Filter States
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Paid' | 'Pending'>('ALL');
  const [attendanceFilter, setAttendanceFilter] = useState<string>('ALL');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Bonus Modal State
  const [bonusModalEmp, setBonusModalEmp] = useState<StaffEmployee | null>(null);
  const [bonusAmount, setBonusAmount] = useState('');
  const [bonusReason, setBonusReason] = useState('');

  // Deduction Modal State
  const [deductModalEmp, setDeductModalEmp] = useState<StaffEmployee | null>(null);
  const [deductAmount, setDeductAmount] = useState('');
  const [deductReason, setDeductReason] = useState('');

  // Leave Management Modal State
  const [leaveModalEmp, setLeaveModalEmp] = useState<StaffEmployee | null>(null);
  const [leaveDaysInput, setLeaveDaysInput] = useState('');
  const [leaveAllowanceInput, setLeaveAllowanceInput] = useState('18');
  const [leaveType, setLeaveType] = useState<'Casual Leave' | 'Sick Leave' | 'Earned Leave' | 'Emergency Leave'>('Casual Leave');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveAttendanceStatus, setLeaveAttendanceStatus] = useState<StaffEmployee['attendanceStatus']>('On Leave');

  // Payslip Voucher Modal State
  const [payslipEmp, setPayslipEmp] = useState<StaffEmployee | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Synchronize: Merge staff from HospitalOSContext with any credentials registered in localAuth
  const allPersonnel: StaffEmployee[] = useMemo(() => {
    const list: StaffEmployee[] = [...staff];
    const existingEmails = new Set(list.map(s => s.email.toLowerCase()));

    const creds = getLocalCredentials();
    for (const c of creds) {
      if (c.email && !existingEmails.has(c.email.toLowerCase())) {
        list.push({
          id: `EMP-${Math.abs(c.email.split('').reduce((a, b) => ((a << 5) - a + b.charCodeAt(0)) | 0, 0)).toString().slice(-4)}`,
          name: c.name,
          designation: `${c.role.toUpperCase()} Specialist`,
          department: c.department || `${c.role.toUpperCase()} Department`,
          role: c.role,
          phone: '',
          email: c.email,
          joiningDate: new Date().toISOString().slice(0, 10),
          shift: 'General (09:00 - 18:00)',
          attendanceStatus: 'Present',
          baseSalary: c.baseSalary || ROLE_DEFAULT_SALARIES[c.role] || 45000,
          incentives: 0,
          bonuses: c.bonuses || 0,
          deductions: c.deductions || 0,
          bonusReason: c.bonusReason,
          deductionReason: c.deductionReason,
          leavesTaken: typeof c.leavesTaken === 'number' ? c.leavesTaken : 2,
          leaveAllowance: typeof c.leaveAllowance === 'number' ? c.leaveAllowance : 18,
          salaryStatus: c.salaryStatus || 'Pending'
        });
        existingEmails.add(c.email.toLowerCase());
      }
    }

    return list;
  }, [staff]);

  // Aggregate KPI metrics across ALL roles
  const stats = useMemo(() => {
    let totalPayroll = 0;
    let totalBonuses = 0;
    let totalDeductions = 0;
    let totalLeaves = 0;
    let paidCount = 0;

    for (const emp of allPersonnel) {
      totalPayroll += computeEmployeeNetSalary(emp);
      totalBonuses += emp.bonuses || 0;
      totalDeductions += emp.deductions || 0;
      totalLeaves += emp.leavesTaken || 0;
      if (emp.salaryStatus === 'Paid') paidCount++;
    }

    return {
      totalStaff: allPersonnel.length,
      totalPayroll,
      totalBonuses,
      totalDeductions,
      totalLeaves,
      paidCount,
      pendingCount: allPersonnel.length - paidCount
    };
  }, [allPersonnel]);

  // Filtered personnel by role, search, status, and attendance
  const filteredPersonnel = useMemo(() => {
    const q = search.trim().toLowerCase();

    return allPersonnel.filter(emp => {
      const matchesSearch =
        !q ||
        emp.name.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.id.toLowerCase().includes(q);

      const matchesRole =
        selectedRoleFilter === 'ALL' ||
        emp.role === selectedRoleFilter;

      const matchesStatus =
        statusFilter === 'ALL' ||
        (emp.salaryStatus || 'Pending') === statusFilter;

      const matchesAttendance =
        attendanceFilter === 'ALL' ||
        emp.attendanceStatus === attendanceFilter;

      return matchesSearch && matchesRole && matchesStatus && matchesAttendance;
    });
  }, [allPersonnel, search, selectedRoleFilter, statusFilter, attendanceFilter]);

  // Role Meta Helper
  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'doctor':
        return { label: 'Doctor OPD/IPD', code: 'DR', icon: Stethoscope, color: 'bg-[#1D3B23] text-white' };
      case 'nurse':
        return { label: 'Ward Nurse', code: 'NR', icon: BedDouble, color: 'bg-[#2D5436] text-white' };
      case 'receptionist':
        return { label: 'Front Desk', code: 'FD', icon: Users, color: 'bg-[#3A6B45] text-white' };
      case 'pharmacist':
        return { label: 'Pharmacy', code: 'PH', icon: Pill, color: 'bg-[#1D3B23] text-white' };
      case 'lab_tech':
        return { label: 'Lab LIMS', code: 'LB', icon: FlaskConical, color: 'bg-[#2D5436] text-white' };
      case 'accountant':
        return { label: 'Accounts & Billing', code: 'AC', icon: CreditCard, color: 'bg-[#111D12] text-white' };
      case 'admin':
        return { label: 'Director', code: 'DR', icon: ShieldCheck, color: 'bg-[#111D12] text-white' };
      default:
        return { label: 'Hospital Staff', code: 'ST', icon: UserCheck, color: 'bg-[#1D3B23] text-white' };
    }
  };

  // Salary Handlers
  const handleDisburseSingle = (emp: StaffEmployee) => {
    disburseSalary(emp.id);
    updateLocalCredential(emp.email, { salaryStatus: 'Paid' });
    pushSharedDb();
    showToast(`Salary disbursed to ${emp.name} (Net: ₹${computeEmployeeNetSalary(emp).toLocaleString('en-IN')})`);
  };

  const handleDisburseAll = () => {
    disburseAllSalaries();
    for (const emp of allPersonnel) {
      updateLocalCredential(emp.email, { salaryStatus: 'Paid' });
    }
    pushSharedDb();
    showToast(`All ${allPersonnel.length} monthly staff salaries have been disbursed!`);
  };

  const handleResetCycle = () => {
    resetPayrollCycle();
    for (const emp of allPersonnel) {
      updateLocalCredential(emp.email, { salaryStatus: 'Pending' });
    }
    pushSharedDb();
    showToast('Monthly payroll cycle reset to Pending status for the new pay period.');
  };

  // Bonus Handler
  const handleApplyBonus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bonusModalEmp) return;
    const amt = parseFloat(bonusAmount) || 0;
    if (amt <= 0) return;

    giveBonus(bonusModalEmp.id, amt, bonusReason.trim());
    const currentBonus = bonusModalEmp.bonuses || 0;
    updateLocalCredential(bonusModalEmp.email, {
      bonuses: currentBonus + amt,
      bonusReason: bonusReason.trim()
    });
    pushSharedDb();
    setBonusModalEmp(null);
    showToast(`Awarded +₹${amt.toLocaleString('en-IN')} bonus to ${bonusModalEmp.name}`);
  };

  // Deduction Handler
  const handleApplyDeduction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deductModalEmp) return;
    const amt = parseFloat(deductAmount) || 0;
    if (amt <= 0) return;

    deductSalary(deductModalEmp.id, amt, deductReason.trim());
    const currentDed = deductModalEmp.deductions || 0;
    updateLocalCredential(deductModalEmp.email, {
      deductions: currentDed + amt,
      deductionReason: deductReason.trim()
    });
    pushSharedDb();
    setDeductModalEmp(null);
    showToast(`Applied -₹${amt.toLocaleString('en-IN')} deduction to ${deductModalEmp.name}`);
  };

  // Leaves Handler
  const openLeaveModal = (emp: StaffEmployee) => {
    setLeaveModalEmp(emp);
    setLeaveDaysInput(String(emp.leavesTaken || 0));
    setLeaveAllowanceInput(String(emp.leaveAllowance || 18));
    setLeaveAttendanceStatus(emp.attendanceStatus || 'Present');
    setLeaveType('Casual Leave');
    setLeaveReason('Leave recorded in HR payroll ledger');
  };

  const handleSaveLeaves = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveModalEmp) return;

    const daysTaken = Math.max(0, parseInt(leaveDaysInput, 10) || 0);
    const allowance = Math.max(1, parseInt(leaveAllowanceInput, 10) || 18);

    updateStaffMember(leaveModalEmp.id, {
      leavesTaken: daysTaken,
      leaveAllowance: allowance,
      attendanceStatus: leaveAttendanceStatus
    });

    updateLocalCredential(leaveModalEmp.email, {
      leavesTaken: daysTaken,
      leaveAllowance: allowance
    });

    pushSharedDb();
    setLeaveModalEmp(null);
    showToast(`Updated leaves for ${leaveModalEmp.name}: ${daysTaken} of ${allowance} days taken (${leaveAttendanceStatus})`);
  };

  const isPayrollManager = currentRole === 'accountant' || currentRole === 'owner' || currentRole === 'hr_manager';

  const myPayrollRecord: StaffEmployee = useMemo(() => {
    const emailLower = (currentUser?.email || '').toLowerCase();
    const nameLower = (currentUser?.name || '').toLowerCase();
    const match = allPersonnel.find(
      p =>
        (emailLower && p.email.toLowerCase() === emailLower) ||
        (nameLower && p.name.toLowerCase() === nameLower) ||
        p.role === currentRole
    );
    if (match) return match;
    return {
      id: currentUser?.id || 'SELF-001',
      name: currentUser?.name || 'Staff Member',
      designation: currentRole === 'admin' ? 'Director' : `${currentRole.toUpperCase()} Specialist`,
      department: currentRole === 'admin' ? 'Director Office' : `${currentRole.toUpperCase()} Department`,
      role: currentRole,
      phone: '',
      email: currentUser?.email || '',
      joiningDate: new Date().toISOString().slice(0, 10),
      shift: 'General (09:00 - 18:00)',
      attendanceStatus: 'Present',
      baseSalary: ROLE_DEFAULT_SALARIES[currentRole] || 45000,
      incentives: 0,
      bonuses: 0,
      deductions: 0,
      leavesTaken: 0,
      leaveAllowance: 18,
      salaryStatus: 'Pending'
    };
  }, [allPersonnel, currentUser, currentRole]);

  if (!isPayrollManager) {
    const netPay = computeEmployeeNetSalary(myPayrollRecord);
    const leavesTaken = myPayrollRecord.leavesTaken || 0;
    const leaveAllowance = myPayrollRecord.leaveAllowance ?? 18;
    const leavesRemaining = Math.max(0, leaveAllowance - leavesTaken);
    const roleBadge = getRoleBadge(myPayrollRecord.role);
    const RoleIcon = roleBadge.icon;

    return (
      <div className="space-y-6 glide-enter text-[#111D12] font-sans">
        {/* Header Banner */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white border-2 border-[#CBD6BA] shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#E5E8CE] border border-[#CBD6BA] text-[#111D12] text-[11px] font-black uppercase tracking-wider">
              <Wallet className="w-3.5 h-3.5 text-[#1D3B23]" />
              <span>Personal Payroll &amp; Leave Status</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-black text-[#111D12] tracking-tight">
              My Salary, Leaves, Bonuses &amp; Deductions
            </h1>
            <p className="text-xs sm:text-sm text-[#2D4530] font-medium">
              {currentTenant?.name || 'HospitalOS'} &bull; Confidential compensation &amp; leave summary for <span className="font-bold text-[#111D12]">{myPayrollRecord.name}</span>.
            </p>
          </div>
          <button
            onClick={() => {
              printTabularReport({
                hospitalName: currentTenant?.name || 'HospitalOS',
                title: 'Personal Payslip & Leave Statement',
                subtitle: `${myPayrollRecord.name} (${roleBadge.label}) | Status: ${myPayrollRecord.salaryStatus} | Leaves: ${leavesTaken}/${leaveAllowance} (${leavesRemaining} left)`,
                columns: [
                  { label: 'Component', width: '45%' },
                  { label: 'Remarks', width: '35%' },
                  { label: 'Amount (₹)', align: 'right', width: '20%' }
                ],
                rows: [
                  ['Basic Monthly Salary', myPayrollRecord.department || '—', `₹${(myPayrollRecord.baseSalary || 0).toLocaleString('en-IN')}`],
                  ['Clinical / Shift Incentives', myPayrollRecord.shift || '—', `+₹${(myPayrollRecord.incentives || 0).toLocaleString('en-IN')}`],
                  ['Performance Bonus', myPayrollRecord.bonusReason || '—', `+₹${(myPayrollRecord.bonuses || 0).toLocaleString('en-IN')}`],
                  ['Deductions', myPayrollRecord.deductionReason || '—', `-₹${(myPayrollRecord.deductions || 0).toLocaleString('en-IN')}`]
                ],
                footerRow: ['Net Take-Home Salary', `Salary Status: ${myPayrollRecord.salaryStatus}`, `₹${netPay.toLocaleString('en-IN')}`]
              });
            }}
            className="px-4 py-2.5 rounded-full bg-[#1D3B23] hover:bg-[#132817] text-white text-xs font-black flex items-center gap-2 shadow-sm transition cursor-pointer self-start sm:self-auto"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print My Payslip</span>
          </button>
        </div>

        {/* Profile & Status Summary */}
        <div className="p-5 sm:p-6 rounded-3xl bg-white border-2 border-[#CBD6BA] shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm ${roleBadge.color}`}>
              <RoleIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-black text-lg text-[#111D12]">{myPayrollRecord.name}</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#E5E8CE] border border-[#CBD6BA] text-[10px] font-black uppercase text-[#1D3B23]">
                  {roleBadge.label}
                </span>
              </div>
              <p className="text-xs text-[#2D4530] font-medium mt-0.5">
                {myPayrollRecord.designation} &bull; {myPayrollRecord.department} &bull; Shift: {myPayrollRecord.shift}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <span className={`px-3.5 py-1.5 rounded-full text-xs font-black border ${
              myPayrollRecord.attendanceStatus === 'Present'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                : myPayrollRecord.attendanceStatus === 'On Leave'
                ? 'bg-amber-50 text-amber-900 border-amber-300'
                : 'bg-rose-50 text-rose-900 border-rose-300'
            }`}>
              Attendance: {myPayrollRecord.attendanceStatus || 'Present'}
            </span>
            <span className={`px-3.5 py-1.5 rounded-full text-xs font-black border ${
              myPayrollRecord.salaryStatus === 'Paid'
                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                : 'bg-amber-100 text-amber-900 border-amber-300'
            }`}>
              Salary Status: {myPayrollRecord.salaryStatus}
            </span>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-3xl bg-white border-2 border-[#CBD6BA] shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-wider text-[#2D4530]">Net Payable Salary</p>
            <p className="font-display text-2xl font-black text-[#1D3B23] mt-1">₹{netPay.toLocaleString('en-IN')}</p>
            <p className="text-[11px] text-[#2D4530] mt-1">Base: ₹{(myPayrollRecord.baseSalary || 0).toLocaleString('en-IN')} + Incentives: ₹{(myPayrollRecord.incentives || 0).toLocaleString('en-IN')}</p>
          </div>

          <div className="p-5 rounded-3xl bg-white border-2 border-[#CBD6BA] shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-wider text-[#2D4530]">Leaves Taken</p>
            <p className="font-display text-2xl font-black text-[#111D12] mt-1">{leavesTaken} <span className="text-sm font-bold text-[#2D4530]">/ {leaveAllowance} days</span></p>
            <p className="text-[11px] text-emerald-800 font-bold mt-1">{leavesRemaining} leave days remaining</p>
          </div>

          <div className="p-5 rounded-3xl bg-white border-2 border-[#CBD6BA] shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-wider text-[#2D4530]">Bonuses Awarded</p>
            <p className="font-display text-2xl font-black text-emerald-800 mt-1">+₹{(myPayrollRecord.bonuses || 0).toLocaleString('en-IN')}</p>
            <p className="text-[11px] text-[#2D4530] mt-1">{myPayrollRecord.bonusReason || 'No bonus remarks recorded'}</p>
          </div>

          <div className="p-5 rounded-3xl bg-white border-2 border-[#CBD6BA] shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-wider text-[#2D4530]">Deductions</p>
            <p className="font-display text-2xl font-black text-rose-800 mt-1">-₹{(myPayrollRecord.deductions || 0).toLocaleString('en-IN')}</p>
            <p className="text-[11px] text-[#2D4530] mt-1">{myPayrollRecord.deductionReason || 'No deductions recorded'}</p>
          </div>
        </div>

        {/* Detailed Breakdown Table */}
        <div className="bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-sm overflow-hidden">
          <div className="p-5 border-b border-[#CBD6BA]/60 bg-[#FAFBF6] flex items-center justify-between">
            <h3 className="font-display font-black text-sm text-[#111D12]">Compensation &amp; Leave Breakdown</h3>
            <span className="text-[11px] font-mono font-bold text-[#2D4530]">Employee ID: {myPayrollRecord.id}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-[#CBD6BA]/50">
                <tr>
                  <td className="py-3.5 px-5 font-bold text-[#2D4530]">Basic Monthly Salary</td>
                  <td className="py-3.5 px-5 text-right font-mono font-bold text-[#111D12]">₹{(myPayrollRecord.baseSalary || 0).toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                  <td className="py-3.5 px-5 font-bold text-[#2D4530]">Clinical / Shift Incentives</td>
                  <td className="py-3.5 px-5 text-right font-mono font-bold text-[#111D12]">+₹{(myPayrollRecord.incentives || 0).toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                  <td className="py-3.5 px-5 font-bold text-[#2D4530]">Performance Bonus {myPayrollRecord.bonusReason ? `(${myPayrollRecord.bonusReason})` : ''}</td>
                  <td className="py-3.5 px-5 text-right font-mono font-bold text-emerald-800">+₹{(myPayrollRecord.bonuses || 0).toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                  <td className="py-3.5 px-5 font-bold text-[#2D4530]">Salary Deductions {myPayrollRecord.deductionReason ? `(${myPayrollRecord.deductionReason})` : ''}</td>
                  <td className="py-3.5 px-5 text-right font-mono font-bold text-rose-800">-₹{(myPayrollRecord.deductions || 0).toLocaleString('en-IN')}</td>
                </tr>
                <tr className="bg-[#E5E8CE]/40">
                  <td className="py-4 px-5 font-black text-sm text-[#111D12]">Net Take-Home Salary</td>
                  <td className="py-4 px-5 text-right font-mono font-black text-base text-[#1D3B23]">₹{netPay.toLocaleString('en-IN')}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 glide-enter text-[#111D12] font-sans">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#111D12] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border-2 border-[#1D3B23] animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#4ADE80] flex-shrink-0" />
          <span className="text-xs font-bold">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-white/70 hover:text-white ml-2 text-xs font-black">
            ✕
          </button>
        </div>
      )}

      {/* 1. Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border-2 border-[#CBD6BA] shadow-md flex flex-col xl:flex-row xl:items-center justify-between gap-6 glidable">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#E5E8CE] border border-[#CBD6BA] text-[#111D12] text-[11px] font-black uppercase tracking-wider">
            <Wallet className="w-3.5 h-3.5 text-[#1D3B23]" />
            <span>Staff Payroll &amp; Leave Governance Desk</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[#111D12] tracking-tight">
            Hospital Staff Salaries, Bonuses &amp; Leaves
          </h1>
          <p className="text-xs sm:text-sm text-[#2D4530] font-medium max-w-2xl leading-relaxed">
            Centralized portal across all clinical &amp; operational roles — disburse monthly salaries, award performance bonuses, apply deductions, and keep leave records always updated.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleResetCycle}
            className="px-4 py-2.5 rounded-full bg-white hover:bg-[#E5E8CE] text-[#111D12] border-2 border-[#CBD6BA] text-xs font-black flex items-center gap-2 shadow-xs transition glidable-pill cursor-pointer"
            title="Reset monthly payroll cycle to pending"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#1D3B23]" />
            <span>Reset Pay Cycle</span>
          </button>

          <button
            onClick={handleDisburseAll}
            className="px-5 py-2.5 rounded-full bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-extrabold flex items-center gap-2 shadow-md transition glidable-pill active:scale-95 border border-white/20 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Disburse All Salaries ({stats.pendingCount} Pending)</span>
          </button>
        </div>
      </div>

      {/* 2. Aggregate KPI Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* KPI 1: Total Personnel */}
        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">Hospital Personnel</span>
          <p className="font-display text-2xl font-black text-[#111D12]">{stats.totalStaff}</p>
          <span className="text-[10px] text-[#1D3B23] font-bold">Active across all sectors</span>
        </div>

        {/* KPI 2: Total Net Payroll */}
        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">Monthly Net Payroll</span>
          <p className="font-mono text-xl sm:text-2xl font-black text-[#1D3B23]">
            ₹{stats.totalPayroll.toLocaleString('en-IN')}
          </p>
          <span className="text-[10px] text-[#2D4530] font-bold">
            +₹{stats.totalBonuses.toLocaleString('en-IN')} bonus &bull; -₹{stats.totalDeductions.toLocaleString('en-IN')} ded.
          </span>
        </div>

        {/* KPI 3: Leaves Taken */}
        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">Staff Leaves Taken</span>
          <p className="font-display text-2xl font-black text-[#111D12] flex items-baseline gap-1.5">
            <span>{stats.totalLeaves}</span>
            <span className="text-xs text-[#2D4530] font-bold">Days Recorded</span>
          </p>
          <span className="text-[10px] text-[#1D3B23] font-bold">Updated across all rosters</span>
        </div>

        {/* KPI 4: Disbursement Status */}
        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#2D4530]">Pay Cycle Status</span>
          <p className="font-display text-base sm:text-lg font-black text-[#111D12] flex items-center gap-1.5">
            <span className="text-emerald-700">{stats.paidCount} Paid</span>
            <span>&bull;</span>
            <span className="text-amber-800">{stats.pendingCount} Pending</span>
          </p>
          <span className="text-[10px] text-[#2D4530] font-bold">Current month ledger</span>
        </div>
      </div>

      {/* 3. Role / Sector Selection Tabs */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs">
        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#1D3B23]" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border-2 border-[#CBD6BA] text-xs text-[#111D12] font-semibold focus:outline-none focus:border-[#1D3B23]"
          />
        </div>

        {/* Sector Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'ALL', label: 'All Roles' },
            { id: 'doctor', label: 'Doctors' },
            { id: 'nurse', label: 'Nurses' },
            { id: 'receptionist', label: 'Front Desk' },
            { id: 'pharmacist', label: 'Pharmacy' },
            { id: 'lab_tech', label: 'LIMS Lab' },
            { id: 'accountant', label: 'Accounts' },
            { id: 'admin', label: 'Admin' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setSelectedRoleFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition glidable-pill cursor-pointer whitespace-nowrap ${
                selectedRoleFilter === tab.id
                  ? 'bg-[#1D3B23] text-white shadow-xs'
                  : 'bg-[#E5E8CE] text-[#111D12] hover:bg-[#CBD6BA]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Status Dropdowns */}
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="h-9 px-2.5 rounded-xl bg-white border-2 border-[#CBD6BA] text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] cursor-pointer"
          >
            <option value="ALL">All Pay Status</option>
            <option value="Paid">Paid Only</option>
            <option value="Pending">Pending Only</option>
          </select>

          <select
            value={attendanceFilter}
            onChange={e => setAttendanceFilter(e.target.value)}
            className="h-9 px-2.5 rounded-xl bg-white border-2 border-[#CBD6BA] text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] cursor-pointer"
          >
            <option value="ALL">All Attendance</option>
            <option value="Present">Present</option>
            <option value="On Duty">On Duty</option>
            <option value="On Leave">On Leave</option>
            <option value="In OT">In OT</option>
          </select>
        </div>
      </div>

      {/* 4. Personnel Ledger & Payroll Table */}
      <div className="bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-md overflow-hidden">
        <div className="p-4 sm:p-5 border-b-2 border-[#CBD6BA] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-black text-lg text-[#111D12]">
              Hospital Roster &amp; Monthly Compensation Ledger
            </h2>
            <p className="text-xs text-[#2D4530] font-medium">
              Manage salary disbursements, bonuses, deductions, and leave balances across all clinical and administrative personnel.
            </p>
          </div>
          <span className="text-xs font-black text-[#1D3B23] bg-[#E5E8CE] px-3 py-1 rounded-full border border-[#CBD6BA] self-start sm:self-auto">
            {filteredPersonnel.length} Personnel Listed
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7EC] text-[#111D12] uppercase font-black tracking-wider text-[10px] border-b-2 border-[#CBD6BA]">
              <tr>
                <th className="py-3.5 px-4 whitespace-nowrap">Employee &amp; Role</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Department</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Base Salary</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">Leaves Taken / Quota</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Bonus / OT</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Deductions</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">Payment Status</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD6BA]/60">
              {filteredPersonnel.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#2D4530]">
                    <p className="font-bold text-sm text-[#111D12]">No staff personnel found for this selection.</p>
                    <p className="text-xs text-[#2D4530] mt-1">
                      Check your search query or role filter.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredPersonnel.map(emp => {
                  const meta = getRoleBadge(emp.role);
                  const leavesTaken = emp.leavesTaken || 0;
                  const leaveAllowance = emp.leaveAllowance || 18;
                  const leavesLeft = Math.max(0, leaveAllowance - leavesTaken);
                  const isPaid = emp.salaryStatus === 'Paid';

                  return (
                    <tr key={emp.id} className="hover:bg-[#F5F7EC]/50 transition">
                      {/* Employee Name & Role */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <span className={`w-9 h-9 rounded-xl ${meta.color} font-display font-extrabold text-[11px] flex items-center justify-center flex-shrink-0 shadow-xs`}>
                            {getInitials(emp.name)}
                          </span>
                          <div>
                            <p className="font-extrabold text-[#111D12] text-xs">{emp.name}</p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="inline-block px-2 py-0.2 rounded-full text-[9px] font-black uppercase bg-[#E5E8CE] border border-[#CBD6BA] text-[#111D12]">
                                {meta.label}
                              </span>
                              <span className="font-mono text-[10px] text-[#2D4530]">{emp.id}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Department */}
                      <td className="py-3.5 px-4 font-semibold text-[#2D4530]">
                        <p>{emp.department}</p>
                        <span className={`inline-block text-[9px] font-bold px-1.5 py-0.2 rounded mt-0.5 ${
                          emp.attendanceStatus === 'On Leave'
                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                            : 'bg-[#E5E8CE] text-[#1D3B23]'
                        }`}>
                          {emp.attendanceStatus || 'Present'}
                        </span>
                      </td>

                      {/* Base Salary */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-[#111D12]">
                        ₹{(emp.baseSalary || 40000).toLocaleString('en-IN')}
                      </td>

                      {/* Leaves Taken / Quota */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex flex-col items-center">
                          <button
                            type="button"
                            onClick={() => openLeaveModal(emp)}
                            className="inline-flex items-center gap-1.5 font-mono font-black text-xs text-[#1D3B23] bg-[#E5E8CE] hover:bg-[#CBD6BA] px-2.5 py-1 rounded-lg border border-[#CBD6BA] transition cursor-pointer"
                            title="Click to update leaves taken and allowance"
                          >
                            <Calendar className="w-3 h-3 text-[#1D3B23]" />
                            <span>{leavesTaken} / {leaveAllowance} Days</span>
                          </button>
                          <span className={`text-[9px] font-semibold mt-0.5 ${leavesLeft <= 2 ? 'text-rose-700 font-bold' : 'text-[#2D4530]'}`}>
                            {leavesLeft} days balance left
                          </span>
                        </div>
                      </td>

                      {/* Bonus */}
                      <td className="py-3.5 px-4 text-right">
                        {(emp.bonuses || 0) > 0 ? (
                          <div>
                            <span className="font-mono font-bold text-xs text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              +₹{(emp.bonuses || 0).toLocaleString('en-IN')}
                            </span>
                            {emp.bonusReason && (
                              <p className="text-[9px] text-emerald-700 truncate max-w-[110px] mt-0.5 ml-auto font-medium" title={emp.bonusReason}>
                                {emp.bonusReason}
                              </p>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setBonusModalEmp(emp);
                              setBonusAmount('5000');
                              setBonusReason('Performance & Clinical Overtime');
                            }}
                            className="text-[10px] font-bold text-[#1D3B23] hover:underline cursor-pointer"
                          >
                            + Add Bonus
                          </button>
                        )}
                      </td>

                      {/* Deductions */}
                      <td className="py-3.5 px-4 text-right">
                        {(emp.deductions || 0) > 0 ? (
                          <div>
                            <span className="font-mono font-bold text-xs text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                              -₹{(emp.deductions || 0).toLocaleString('en-IN')}
                            </span>
                            {emp.deductionReason && (
                              <p className="text-[9px] text-rose-700 truncate max-w-[110px] mt-0.5 ml-auto font-medium" title={emp.deductionReason}>
                                {emp.deductionReason}
                              </p>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setDeductModalEmp(emp);
                              setDeductAmount('2000');
                              setDeductReason('Unpaid Leaves & Advance Adjustment');
                            }}
                            className="text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                          >
                            - Deduct
                          </button>
                        )}
                      </td>

                      {/* Payment Status */}
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border ${
                          isPaid
                            ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                            : 'bg-amber-100 text-amber-950 border-amber-300'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${isPaid ? 'bg-emerald-700' : 'bg-amber-600 animate-pulse'}`} />
                          <span>{isPaid ? 'Disbursed' : 'Pending'}</span>
                        </span>
                      </td>

                      {/* Action Buttons */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end">
                          {/* Disburse / Paid Button */}
                          {!isPaid ? (
                            <button
                              type="button"
                              onClick={() => handleDisburseSingle(emp)}
                              className="px-3 py-1.5 rounded-lg bg-[#1D3B23] hover:bg-[#122617] text-white text-[11px] font-black flex items-center gap-1.5 transition shadow-xs cursor-pointer ml-auto"
                              title="Disburse monthly salary payment"
                            >
                              <Send className="w-3 h-3" />
                              <span>Pay Salary</span>
                            </button>
                          ) : (
                            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 ml-auto inline-block">
                              ✓ Paid
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Update & Record Leaves */}
      {leaveModalEmp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto animate-in fade-in"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLeaveModalEmp(null);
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
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-black text-[#111D12] text-base">
                    Update Employee Leaves
                  </h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">
                    {leaveModalEmp.name} &bull; {leaveModalEmp.role.toUpperCase()} ({leaveModalEmp.department})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLeaveModalEmp(null)}
                className="text-[#2D4530] hover:text-[#111D12] font-black p-1 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveLeaves} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#111D12] block">Leaves Taken (Days) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={leaveDaysInput}
                    onChange={e => setLeaveDaysInput(e.target.value)}
                    className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 font-mono font-bold text-[#1D3B23] focus:outline-none focus:border-[#1D3B23]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#111D12] block">Annual Quota (Days) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={leaveAllowanceInput}
                    onChange={e => setLeaveAllowanceInput(e.target.value)}
                    className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 font-mono font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                  />
                </div>
              </div>

              {/* Leave Balance Preview */}
              <div className="p-3 rounded-2xl bg-[#E5E8CE] border border-[#CBD6BA] flex items-center justify-between">
                <span className="font-bold text-[#2D4530] text-[11px]">Calculated Leave Balance:</span>
                <span className="font-mono font-black text-sm text-[#1D3B23]">
                  {Math.max(0, (parseInt(leaveAllowanceInput, 10) || 18) - (parseInt(leaveDaysInput, 10) || 0))} Days Remaining
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#111D12] block">Leave Category</label>
                  <select
                    value={leaveType}
                    onChange={e => setLeaveType(e.target.value as any)}
                    className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] cursor-pointer"
                  >
                    <option value="Casual Leave">Casual Leave (CL)</option>
                    <option value="Sick Leave">Sick / Medical Leave (SL)</option>
                    <option value="Earned Leave">Earned / Privilege Leave</option>
                    <option value="Emergency Leave">Emergency / Maternity</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#111D12] block">Current Attendance</label>
                  <select
                    value={leaveAttendanceStatus}
                    onChange={e => setLeaveAttendanceStatus(e.target.value as any)}
                    className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs font-semibold text-[#111D12] focus:outline-none focus:border-[#1D3B23] cursor-pointer"
                  >
                    <option value="Present">Present</option>
                    <option value="On Duty">On Duty</option>
                    <option value="On Leave">On Leave</option>
                    <option value="In OT">In OT</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Leave Reason &amp; Clinical Notes</label>
                <input
                  type="text"
                  value={leaveReason}
                  onChange={e => setLeaveReason(e.target.value)}
                  className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setLeaveModalEmp(null)}
                  className="px-4 py-2 rounded-xl border border-[#CBD6BA] text-xs font-bold text-[#2D4530] hover:bg-[#E5E8CE] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black shadow-sm transition cursor-pointer"
                >
                  Save &amp; Update Leaves
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Award Bonus */}
      {bonusModalEmp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto animate-in fade-in"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setBonusModalEmp(null);
          }}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-3xl border-2 border-emerald-300 shadow-2xl p-6 sm:p-7 space-y-4 my-auto overflow-y-auto"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-emerald-200">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-xs">
                  <Gift className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-black text-[#111D12] text-base">
                    Award Staff Bonus / Incentive
                  </h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">
                    {bonusModalEmp.name} &bull; Base: ₹{(bonusModalEmp.baseSalary || 40000).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBonusModalEmp(null)}
                className="text-[#2D4530] hover:text-[#111D12] font-black p-1 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleApplyBonus} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Bonus Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="500"
                  step="500"
                  value={bonusAmount}
                  onChange={e => setBonusAmount(e.target.value)}
                  className="w-full h-10 bg-white border-2 border-emerald-300 rounded-xl px-3 font-mono font-bold text-emerald-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Bonus Reason / Notes *</label>
                <input
                  type="text"
                  required
                  value={bonusReason}
                  onChange={e => setBonusReason(e.target.value)}
                  className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              {/* Preset Tags */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#2D4530] block">Quick Presets:</label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Performance & Clinical Excellence',
                    'Night Shift OT Allowance',
                    'Weekend Emergency Duty',
                    'Festive / Annual Bonus'
                  ].map(tag => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setBonusReason(tag)}
                      className="px-2 py-1 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] text-[10px] font-semibold transition cursor-pointer"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setBonusModalEmp(null)}
                  className="px-4 py-2 rounded-xl border border-[#CBD6BA] text-xs font-bold text-[#2D4530] hover:bg-[#E5E8CE] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black shadow-sm transition cursor-pointer"
                >
                  Grant Bonus
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Apply Deduction */}
      {deductModalEmp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto animate-in fade-in"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeductModalEmp(null);
          }}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-3xl border-2 border-rose-300 shadow-2xl p-6 sm:p-7 space-y-4 my-auto overflow-y-auto"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-rose-200">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-rose-700 text-white flex items-center justify-center shadow-xs">
                  <ArrowDownRight className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-black text-[#111D12] text-base">
                    Apply Salary Deduction
                  </h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">
                    {deductModalEmp.name} &bull; Base: ₹{(deductModalEmp.baseSalary || 40000).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeductModalEmp(null)}
                className="text-[#2D4530] hover:text-[#111D12] font-black p-1 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleApplyDeduction} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Deduction Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="100"
                  step="100"
                  value={deductAmount}
                  onChange={e => setDeductAmount(e.target.value)}
                  className="w-full h-10 bg-white border-2 border-rose-300 rounded-xl px-3 font-mono font-bold text-rose-900 focus:outline-none focus:border-rose-600"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#111D12] block">Deduction Reason / Notes *</label>
                <input
                  type="text"
                  required
                  value={deductReason}
                  onChange={e => setDeductReason(e.target.value)}
                  className="w-full h-10 bg-white border-2 border-[#CBD6BA] rounded-xl px-3 text-xs text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
                />
              </div>

              {/* Preset Tags */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#2D4530] block">Quick Presets:</label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Unpaid Leaves Adjustment',
                    'Salary Advance Recovery',
                    'Uniform / Kit Processing',
                    'Roster Shortage Adjustment'
                  ].map(tag => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setDeductReason(tag)}
                      className="px-2 py-1 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] text-[10px] font-semibold transition cursor-pointer"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => setDeductModalEmp(null)}
                  className="px-4 py-2 rounded-xl border border-[#CBD6BA] text-xs font-bold text-[#2D4530] hover:bg-[#E5E8CE] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-black shadow-sm transition cursor-pointer"
                >
                  Apply Deduction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Digital Payslip Voucher */}
      {payslipEmp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto animate-in fade-in"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPayslipEmp(null);
          }}
        >
          <div
            className="relative w-full max-w-lg bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 sm:p-7 space-y-4 my-auto overflow-y-auto"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b-2 border-[#CBD6BA]">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#1D3B23] text-white flex items-center justify-center shadow-xs">
                  <BadgeCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-black text-[#111D12] text-base">
                    Monthly Salary Payslip
                  </h3>
                  <p className="text-[11px] text-[#2D4530] font-mono">
                    ID: {payslipEmp.id} &bull; {currentTenant?.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPayslipEmp(null)}
                className="text-[#2D4530] hover:text-[#111D12] font-black p-1 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Payslip Body */}
            <div className="space-y-4 text-xs text-[#111D12]">
              <div className="p-3.5 rounded-2xl bg-[#E5E8CE] border border-[#CBD6BA] space-y-1.5">
                <div className="flex justify-between">
                  <span className="font-bold text-[#2D4530]">Employee Name:</span>
                  <span className="font-black text-[#111D12]">{payslipEmp.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-[#2D4530]">Designation / Role:</span>
                  <span className="font-bold text-[#111D12]">{payslipEmp.designation} ({payslipEmp.role.toUpperCase()})</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-[#2D4530]">Department:</span>
                  <span className="font-bold text-[#111D12]">{payslipEmp.department}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-[#2D4530]">Leaves Taken / Allowance:</span>
                  <span className="font-mono font-bold text-[#1D3B23]">{payslipEmp.leavesTaken || 0} / {payslipEmp.leaveAllowance || 18} Days</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-[#2D4530]">Disbursement Status:</span>
                  <span className={`font-black uppercase text-[10px] ${payslipEmp.salaryStatus === 'Paid' ? 'text-emerald-800' : 'text-amber-800'}`}>
                    {payslipEmp.salaryStatus === 'Paid' ? 'Disbursed to Bank Account' : 'Pending Authorization'}
                  </span>
                </div>
              </div>

              {/* Earnings & Deductions Breakdown */}
              {(() => {
                const base = payslipEmp.baseSalary || 40000;
                const bonus = payslipEmp.bonuses || 0;
                const deductions = payslipEmp.deductions || 0;
                const pf = Math.round(base * 0.12);
                const pt = 200;
                const net = computeEmployeeNetSalary(payslipEmp);

                return (
                  <div className="space-y-2 border border-[#CBD6BA] rounded-2xl p-3.5 bg-white">
                    <h4 className="font-bold text-xs uppercase text-[#2D4530] border-b border-[#CBD6BA] pb-1">Earnings &amp; Deductions</h4>
                    <div className="space-y-1.5 font-mono">
                      <div className="flex justify-between">
                        <span>Basic Salary:</span>
                        <span className="font-bold">₹{base.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-emerald-800">
                        <span>+ Performance / OT Bonus:</span>
                        <span className="font-bold">+₹{bonus.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-rose-800">
                        <span>- Adjustments / Leaves Deduction:</span>
                        <span className="font-bold">-₹{deductions.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-[#2D4530]">
                        <span>- Provident Fund (12%):</span>
                        <span className="font-bold">-₹{pf.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-[#2D4530]">
                        <span>- Professional Tax (PT):</span>
                        <span className="font-bold">-₹{pt}</span>
                      </div>
                      <div className="pt-2 border-t border-[#CBD6BA] flex justify-between text-sm font-black text-[#1D3B23]">
                        <span>Net Take-Home Payable:</span>
                        <span>₹{net.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="flex justify-end gap-2 pt-2 border-t border-[#CBD6BA]">
                <button
                  type="button"
                  onClick={() => alert(`Payslip for ${payslipEmp.name} spooled to hospital printer.`)}
                  className="px-4 py-2 rounded-xl border border-[#CBD6BA] text-xs font-bold text-[#111D12] hover:bg-[#E5E8CE] flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Slip</span>
                </button>
                <button
                  type="button"
                  onClick={() => alert(`Official Payslip PDF generated for ${payslipEmp.name}.`)}
                  className="px-4 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
