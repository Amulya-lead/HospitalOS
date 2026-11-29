import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  CreditCard,
  Search,
  CheckCircle2,
  FileText,
  X,
  Plus,
  Clock,
  DollarSign,
  Check,
  User,
  Receipt,
  Download,
  AlertTriangle,
  Trash2,
  ChevronDown,
  ShieldCheck,
  Printer,
  Calendar,
  RotateCcw,
  MessageCircle
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { BillingInvoice } from '../../types';
import { printTabularReport } from '../../lib/printTabular';
import { sharePdfToWhatsApp } from '../../lib/pdfGenerator';

export const BillingFinancials: React.FC = () => {
  const { invoices, payInvoice, createInvoice, deleteInvoice, clearAllInvoices, metrics, patients, currentTenant, dynamicFormFields, getFieldsForForm } = useHospitalOS();

  // Dynamic Custom Form Fields (Configured in Dynamic Form Studio)
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const activeCustomFields = useMemo(() => {
    return getFieldsForForm ? getFieldsForForm('billing_invoice').filter(f => !f.isSystemDefault && f.isVisible) : [];
  }, [getFieldsForForm, dynamicFormFields]);

  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedDate, setSelectedDate] = useState<string>(''); // YYYY-MM-DD
  const [selectedYear, setSelectedYear] = useState<string>('ALL'); // 'ALL' or '2026', '2025', etc.
  const [timeRangeFilter, setTimeRangeFilter] = useState<'ALL' | '15Y' | '10Y' | '5Y' | '1Y'>('ALL');

  const currentYear = new Date().getFullYear();
  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    yearsSet.add(currentYear);
    invoices.forEach(inv => {
      if (inv.invoiceDate) {
        const y = parseInt(inv.invoiceDate.slice(0, 4));
        if (!isNaN(y) && y > 2000 && y <= currentYear + 1) yearsSet.add(y);
      }
    });
    for (let i = 0; i < 15; i++) {
      yearsSet.add(currentYear - i);
    }
    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [invoices, currentYear]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [settleModalOpen, setSettleModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<BillingInvoice['paymentMethod']>('UPI');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [expandedInvoiceIds, setExpandedInvoiceIds] = useState<Record<string, boolean>>({});
  const [noDuePatient, setNoDuePatient] = useState<{ patientName: string; patientId: string; totalPaid: number } | null>(null);

  const { cashTotal, upiTotal, cardTotal } = useMemo(() => {
    let cash = 0, upi = 0, card = 0;
    for (const inv of invoices) {
      if (inv.status === 'Paid') {
        if (inv.paymentMethod === 'Cash') cash += inv.totalAmount;
        else if (inv.paymentMethod === 'UPI') upi += inv.totalAmount;
        else if (inv.paymentMethod === 'Credit/Debit Card') card += inv.totalAmount;
      }
    }
    return { cashTotal: cash, upiTotal: upi, cardTotal: card };
  }, [invoices]);

  const toggleInvoiceDropdown = (id: string) => {
    setExpandedInvoiceIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // New Invoice Form state
  const [newInvForm, setNewInvForm] = useState({
    patientId: patients[0]?.id || '',
    patientName: patients[0]?.name || '',
    type: 'OPD Consultation' as BillingInvoice['type'],
    amount: '800',
    description: 'Specialist Clinical Consultation Fee',
    invoiceDate: new Date().toISOString().slice(0, 10),
    paymentStatus: 'Unpaid' as BillingInvoice['status'],
    paymentMethod: 'UPI' as BillingInvoice['paymentMethod']
  });

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    const currentYear = new Date().getFullYear();

    return invoices.filter(inv => {
      const matchesSearch = !q ||
        inv.patientName.toLowerCase().includes(q) ||
        inv.id.toLowerCase().includes(q) ||
        inv.type.toLowerCase().includes(q);
      const matchesStatus =
        selectedStatus === 'ALL' ||
        (selectedStatus === 'Paid' && inv.status === 'Paid') ||
        (selectedStatus === 'Unpaid' && inv.status !== 'Paid');

      let matchesTime = true;
      if (selectedDate) {
        matchesTime = inv.invoiceDate === selectedDate;
      } else if (selectedYear !== 'ALL') {
        matchesTime = Boolean(inv.invoiceDate && inv.invoiceDate.startsWith(selectedYear));
      } else if (timeRangeFilter !== 'ALL' && inv.invoiceDate) {
        const invYear = parseInt(inv.invoiceDate.slice(0, 4));
        if (!isNaN(invYear)) {
          if (timeRangeFilter === '15Y') matchesTime = invYear >= currentYear - 15;
          else if (timeRangeFilter === '10Y') matchesTime = invYear >= currentYear - 10;
          else if (timeRangeFilter === '5Y') matchesTime = invYear >= currentYear - 5;
          else if (timeRangeFilter === '1Y') matchesTime = invYear >= currentYear - 1;
        }
      }

      return matchesSearch && matchesStatus && matchesTime;
    });
  }, [invoices, search, selectedStatus, selectedDate, selectedYear, timeRangeFilter, currentYear]);

  const activeInvoice =
    (selectedInvoiceId && invoices.find(i => i.id === selectedInvoiceId)) ||
    filteredInvoices[0] ||
    invoices[0] ||
    null;

  const handleSettleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInvoice) return;
    payInvoice(activeInvoice.id, paymentMethod);
    setSettleModalOpen(false);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Enforce any institutional compulsory fields
    for (const cf of activeCustomFields) {
      if (cf.isCompulsory && !customFieldValues[cf.fieldName]) {
        alert(`"${cf.label}" is required by institutional billing policy.`);
        return;
      }
    }

    const amt = parseFloat(newInvForm.amount) || 500;
    const pt = patients.find(p => p.id === newInvForm.patientId) || patients[0];

    const created = createInvoice({
      patientId: pt ? pt.id : `PT-${Date.now().toString().slice(-4)}`,
      patientName: pt ? pt.name : (newInvForm.patientName || 'Registered Patient'),
      abhaId: pt ? pt.abhaId : '',
      type: newInvForm.type,
      invoiceDate: newInvForm.invoiceDate || new Date().toISOString().slice(0, 10),
      totalAmount: amt,
      status: newInvForm.paymentStatus,
      paidAmount: newInvForm.paymentStatus === 'Paid' ? amt : 0,
      paymentMethod: newInvForm.paymentStatus === 'Paid' ? newInvForm.paymentMethod : 'Pending',
      items: [
        {
          description: newInvForm.description || 'Hospital Healthcare Service',
          quantity: 1,
          unitPrice: amt,
          taxRate: 0,
          total: amt
        }
      ]
    });

    setCustomFieldValues({});
    setSelectedInvoiceId(created.id);
    setIsCreateModalOpen(false);
  };

  const handleDeleteInvoice = (inv: BillingInvoice) => {
    if (!window.confirm(`Delete invoice #${inv.id} for ${inv.patientName}?`)) return;
    deleteInvoice(inv.id);
    if (selectedInvoiceId === inv.id) {
      setSelectedInvoiceId(null);
    }
  };

  const handleClearAllInvoices = () => {
    if (!window.confirm(`Delete all ${invoices.length} billing invoices permanently?`)) return;
    clearAllInvoices();
    setSelectedInvoiceId(null);
  };

  const { totalInvoiced, settledRevenue, pendingDues, paidCount, unpaidCount } = useMemo(() => {
    let invoiced = 0;
    let settled = 0;
    let dues = 0;
    let paid = 0;
    let unpaid = 0;
    for (const curr of invoices) {
      const total = Number(curr.totalAmount) || 0;
      const paidAmt = Number(curr.paidAmount) || 0;
      invoiced += total;
      settled += paidAmt;
      if (curr.status === 'Paid') {
        paid++;
      } else {
        unpaid++;
        dues += Math.max(0, total - paidAmt);
      }
    }
    return {
      totalInvoiced: invoiced,
      settledRevenue: settled,
      pendingDues: dues,
      paidCount: paid,
      unpaidCount: unpaid
    };
  }, [invoices]);

  return (
    <div className="space-y-6">
      {/* Architectural Workspace Banner — Lavish Financials Hub */}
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
          {/* Glowing Credit Card Orb */}
          <div className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-gradient-to-br from-teal-400/40 via-emerald-600/30 to-emerald-950/80 p-1 flex items-center justify-center shadow-[0_0_35px_rgba(20,184,166,0.3)] border border-teal-300/40 shrink-0">
            <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-gradient-to-br from-white via-emerald-50 to-teal-50 flex items-center justify-center shadow-inner border border-white/60">
              <CreditCard className="w-8 h-8 text-emerald-700" />
            </div>
          </div>

          <div className="space-y-2 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 backdrop-blur-md border border-emerald-400/30 text-[11px] font-black uppercase tracking-wider text-emerald-300 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>HOSPITAL ACCOUNTS &bull; CASHIER LEDGER</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
              Billing, Invoicing &amp; Cashier Desk
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/85 max-w-xl font-medium leading-relaxed">
              Real-time billing ledger, payment receipts via UPI / Cash / Card, and outstanding collection tracking.
            </p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2.5 flex-wrap flex-shrink-0">
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs inline-flex items-center gap-2 shadow-xl shadow-emerald-950/40 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer border border-white/20"
          >
            <Plus className="w-4 h-4 text-white" />
            <span>+ Generate Bill / Invoice</span>
          </button>
        </div>
      </div>

      {/* 4 Lavish Billing & Finance KPI Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Invoiced */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F6F9F2] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-[#1D3B23]/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#1D3B23]">Total Invoiced</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-800 group-hover:scale-110 transition-transform">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-[#111D12] mt-2.5 tabular-nums tracking-tight">
            ₹{totalInvoiced.toLocaleString('en-IN')}
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{invoices.length} total hospital invoices</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-emerald-500/5 blur-xl" />
        </div>

        {/* Settled Collections */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F2F8F6] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-teal-700/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-teal-900">Settled Collections</span>
            <div className="w-8 h-8 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-800 group-hover:scale-110 transition-transform">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-teal-950 mt-2.5 tabular-nums tracking-tight">
            ₹{settledRevenue.toLocaleString('en-IN')}
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-teal-500" />
            <span>{paidCount} paid receipts credited</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-teal-500/5 blur-xl" />
        </div>

        {/* Outstanding Due */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#FDF8F4] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-amber-700/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-900">Outstanding Balance</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-800 group-hover:scale-110 transition-transform">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-amber-950 mt-2.5 tabular-nums tracking-tight">
            ₹{pendingDues.toLocaleString('en-IN')}
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className={`w-2 h-2 rounded-full ${pendingDues > 0 ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
            <span>{unpaidCount} pending patient accounts</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-amber-500/5 blur-xl" />
        </div>

        {/* Cashier Reconciliation */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-white to-[#F2F7F2] p-5 border border-[#CBD6BA] shadow-xs hover:shadow-md hover:border-emerald-800/50 transition-all duration-300 hover:-translate-y-0.5 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#064e3b]">Cash Drawer Balance</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-600/10 border border-emerald-600/20 flex items-center justify-center text-[#064e3b] group-hover:scale-110 transition-transform">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-black text-[#064e3b] mt-2.5 tabular-nums tracking-tight">
            ₹{cashTotal.toLocaleString('en-IN')}
          </p>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-[#2D4530]">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            <span>Physical currency in drawer</span>
          </div>
          <div className="pointer-events-none absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-emerald-600/5 blur-xl" />
        </div>
      </div>

      {/* Daily Cashier Drawer Reconciliation */}
      <div className="p-3.5 rounded-2xl bg-[#E5E8CE]/60 border-2 border-[#CBD6BA] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#1D3B23]" />
          <div>
            <span className="font-extrabold text-[#111D12] block">Daily Cash Drawer &amp; Settlement Reconciliation</span>
            <span className="text-hospital-700 text-[11px]">Active cashier collection breakdown</span>
          </div>
        </div>
        <div className="flex items-center gap-2 font-mono font-bold flex-wrap">
          <span className="px-2.5 py-1 rounded-lg bg-white border border-[#CBD6BA] text-hospital-900">
            UPI: ₹{upiTotal.toLocaleString('en-IN')}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white border border-[#CBD6BA] text-hospital-900">
            Cash: ₹{cashTotal.toLocaleString('en-IN')}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white border border-[#CBD6BA] text-hospital-900">
            Card: ₹{cardTotal.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="lavish-card p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-hospital-700 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-hospital-50 border border-hospital-300/80 rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-hospital-950 placeholder-hospital-500 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Calendar Day Picker */}
          <div className="flex items-center gap-1.5 bg-white border border-hospital-300 rounded-xl px-2.5 py-1.5 shadow-xs hover:border-[#1D3B23] transition">
            <Calendar className="w-4 h-4 text-[#1D3B23] shrink-0" />
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold text-[#2D4530] hidden sm:inline">Select Day:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  if (e.target.value) {
                    setSelectedYear(e.target.value.slice(0, 4));
                  }
                }}
                className="text-xs font-bold bg-transparent text-[#111D12] focus:outline-none cursor-pointer"
                title="Select specific billing date from calendar"
              />
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate('')}
                  className="text-[#2D4530] hover:text-[#111D12] font-bold text-xs p-0.5 rounded cursor-pointer"
                  title="Clear selected day"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Year Selector Dropdown */}
          <select
            value={selectedYear}
            onChange={(e) => {
              const yr = e.target.value;
              setSelectedYear(yr);
              if (yr === 'ALL') {
                setSelectedDate('');
              } else if (selectedDate && !selectedDate.startsWith(yr)) {
                setSelectedDate('');
              }
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-hospital-950 border border-hospital-300 shadow-xs focus:outline-none focus:border-[#1D3B23] cursor-pointer"
            title="Filter invoices by year"
          >
            <option value="ALL">All Years</option>
            {availableYears.map(yr => (
              <option key={yr} value={yr.toString()}>
                {yr === currentYear ? `Year ${yr} (Current)` : `Year ${yr}`}
              </option>
            ))}
          </select>

          {/* Quick Preset: Today */}
          <button
            type="button"
            onClick={() => {
              const todayStr = new Date().toISOString().slice(0, 10);
              setSelectedDate(todayStr);
              setSelectedYear(todayStr.slice(0, 4));
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              selectedDate === new Date().toISOString().slice(0, 10)
                ? 'bg-[#1D3B23] text-white shadow-xs'
                : 'bg-white hover:bg-hospital-50 text-[#111D12] border border-hospital-300'
            }`}
            title="View today's invoices"
          >
            Today
          </button>

          {(selectedDate || selectedYear !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSelectedDate('');
                setSelectedYear('ALL');
              }}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 transition flex items-center gap-1 cursor-pointer"
              title="Reset date & year to view all invoices"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Date</span>
            </button>
          )}

          <div className="flex items-center gap-1.5">
            {['ALL', 'Paid', 'Unpaid'].map((status) => (
              <button
                key={status}
                onClick={() => setSelectedStatus(status)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${selectedStatus === status
                  ? 'btn-zoho-primary text-white shadow-xs'
                  : 'bg-hospital-50 hover:bg-hospital-50/80 text-hospital-900 hover:text-[#39786B] border border-hospital-300/90'
                  }`}
              >
                {status === 'ALL' ? `All Invoices (${invoices.length})` : status === 'Paid' ? `Settled (${invoices.filter(i => i.status === 'Paid').length})` : `Pending (${invoices.filter(i => i.status !== 'Paid').length})`}
              </button>
            ))}
            {invoices.length > 0 && (
              <button
                onClick={handleClearAllInvoices}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 flex items-center gap-1.5 transition"
                title="Delete all invoices"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Invoices Directory - Unified Single-Box Layout with Dropdown */}
      <div className="space-y-3">
        {filteredInvoices.length === 0 ? (
          <div className="p-12 rounded-3xl bg-white border-2 border-[#CBD6BA] shadow-sm text-center space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] flex items-center justify-center mx-auto">
              <Receipt className="w-6 h-6" />
            </div>
            <p className="font-display font-black text-[#111D12] text-sm">No Invoices Found</p>
            <p className="text-xs text-[#2D4530] font-medium max-w-md mx-auto">
              {search || selectedStatus !== 'ALL'
                ? 'No records match your search filter.'
                : 'Invoices appear automatically when consultations are booked, or click "Generate Bill / Invoice" in the header above.'}
            </p>
          </div>
        ) : (
          filteredInvoices.map(inv => {
            const isOpen = !!expandedInvoiceIds[inv.id];
            const isPaid = inv.status === 'Paid';

            return (
              <div
                key={inv.id}
                className="rounded-3xl bg-white border-2 border-[#CBD6BA] shadow-sm hover:border-[#1D3B23]/40 transition-all duration-200 overflow-hidden"
              >
                {/* Single Box Header / Dropdown Trigger */}
                <div
                  onClick={() => toggleInvoiceDropdown(inv.id)}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer hover:bg-[#F8FAF4] transition-colors select-none"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-[#E5E8CE] border border-[#CBD6BA] flex items-center justify-center text-[#1D3B23] flex-shrink-0">
                      <FileText className="w-5 h-5 text-[#1D3B23]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display font-black text-base text-[#111D12] capitalize">{inv.patientName}</span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${isPaid
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}>
                          {inv.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#2D4530] mt-0.5 font-medium">
                        <span className="font-mono font-bold text-[#111D12]">{inv.id}</span> &bull; {inv.type} &bull; Date: {inv.invoiceDate}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <div className="text-left sm:text-right">
                      <span className="font-mono font-black text-[#111D12] text-lg block tabular-nums">
                        ₹{inv.totalAmount.toLocaleString('en-IN')}
                      </span>
                      <span className="text-[10px] text-[#2D4530] font-bold uppercase tracking-wider">{inv.paymentMethod}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {!isPaid ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedInvoiceId(inv.id);
                            setSettleModalOpen(true);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs shadow-xs transition"
                        >
                          Collect Payment
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-emerald-700 stroke-[3]" /> Settled
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setNoDuePatient({
                                patientName: inv.patientName,
                                patientId: inv.patientId,
                                totalPaid: inv.totalAmount
                              });
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#E5E8CE] border border-[#CBD6BA] text-[#1D3B23] text-xs font-bold flex items-center gap-1 transition"
                            title="Generate No-Dues Clearance Slip"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>No-Dues Slip</span>
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteInvoice(inv);
                        }}
                        className="p-2 rounded-xl text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition"
                        title="Delete Invoice"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleInvoiceDropdown(inv.id);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#111D12] text-xs font-black flex items-center gap-1.5 transition border border-[#CBD6BA]"
                      >
                        <span>{isOpen ? 'Hide' : 'View Dropdown'}</span>
                        <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Dropdown Content inside the same box */}
                {isOpen && (
                  <div className="p-6 pt-3 border-t-2 border-[#CBD6BA] bg-[#FDFEFB] space-y-4 animate-in fade-in slide-in-from-top-1 duration-150">
                    <div className="flex items-center justify-between pb-2 border-b border-[#CBD6BA]">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#1D3B23]">
                        Official Hospital Tax Invoice &bull; #{inv.id}
                      </span>
                      <span className="text-xs text-[#2D4530] font-medium font-mono">Issued on {inv.invoiceDate}</span>
                    </div>

                    {/* Patient & Billing Info */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs p-3.5 rounded-2xl bg-[#F8FAF4] border border-[#CBD6BA]">
                      <div>
                        <span className="text-[10px] text-[#2D4530] uppercase font-black tracking-wider block">Billed To Patient</span>
                        <p className="font-black text-[#111D12] text-sm mt-0.5 capitalize">{inv.patientName}</p>
                        <p className="text-[#2D4530] font-mono text-[11px] mt-0.5">Patient ID: {inv.patientId}</p>
                      </div>

                      <div>
                        <span className="text-[10px] text-[#2D4530] uppercase font-black tracking-wider block">Invoice Classification</span>
                        <p className="font-black text-[#111D12] text-sm mt-0.5">{inv.type}</p>
                        <p className="text-[#2D4530] font-mono text-[11px] mt-0.5">Payment Mode: {inv.paymentMethod}</p>
                      </div>
                    </div>

                    {/* Itemized Table */}
                    <div className="overflow-x-auto rounded-2xl border border-[#CBD6BA]">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#E5E8CE] text-[#111D12] font-black">
                          <tr>
                            <th className="p-3">Service &amp; Clinical Item Description</th>
                            <th className="p-3 text-center">Qty</th>
                            <th className="p-3 text-right">Unit Price</th>
                            <th className="p-3 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#CBD6BA]">
                          {inv.items.map((it, idx) => (
                            <tr key={idx} className="hover:bg-[#F8FAF4]">
                              <td className="p-3 font-bold text-[#111D12]">{it.description}</td>
                              <td className="p-3 text-center font-mono text-[#2D4530]">{it.quantity}</td>
                              <td className="p-3 text-right font-mono text-[#2D4530]">₹{it.unitPrice.toLocaleString('en-IN')}</td>
                              <td className="p-3 text-right font-mono font-black text-[#111D12]">₹{it.total.toLocaleString('en-IN')}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Total Calculation */}
                    <div className="p-4 rounded-2xl bg-[#F8FAF4] border border-[#CBD6BA] space-y-1.5 text-xs font-mono tabular-nums">
                      <div className="flex justify-between text-[#2D4530] font-medium">
                        <span>Subtotal:</span>
                        <span>₹{inv.subtotal.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-[#2D4530] font-medium">
                        <span>Taxes &amp; GST (0% Exempt Medical):</span>
                        <span>₹{inv.taxAmount.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-base font-black text-[#111D12] pt-2 border-t border-[#CBD6BA]">
                        <span>Total Bill Amount:</span>
                        <span className="text-[#1D3B23]">₹{inv.totalAmount.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-xs text-[#2D4530] pt-0.5">
                        <span>Amount Paid:</span>
                        <span className="text-[#111D12] font-bold">₹{inv.paidAmount.toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                    {/* Print Bill & Send to WhatsApp */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const pat = patients.find(p => p.id === inv.patientId);
                          printTabularReport({
                            hospitalName: currentTenant?.name || 'HospitalOS',
                            title: `Tax Invoice #${inv.id}`,
                            subtitle: `Patient: ${inv.patientName}${pat?.phone ? ` | Ph: ${pat.phone}` : ''} | Date: ${inv.invoiceDate} | Type: ${inv.type} | Status: ${inv.status}`,
                            columns: [
                              { label: 'Description', width: '50%' },
                              { label: 'Qty', align: 'right', width: '12%' },
                              { label: 'Unit Price (₹)', align: 'right', width: '18%' },
                              { label: 'Total (₹)', align: 'right', width: '20%' }
                            ],
                            rows: (inv.items || []).map(it => [
                              it.description,
                              it.quantity,
                              `₹${Number(it.unitPrice || 0).toLocaleString('en-IN')}`,
                              `₹${Number(it.total || 0).toLocaleString('en-IN')}`
                            ]),
                            footerRow: [
                              `Payment: ${inv.paymentMethod || 'Pending'}`,
                              '',
                              'Total Amount',
                              `₹${Number(inv.totalAmount || 0).toLocaleString('en-IN')}`
                            ]
                          });
                        }}
                        className="flex-1 py-2.5 px-4 rounded-2xl bg-white hover:bg-[#E5E8CE] border border-[#CBD6BA] text-[#1D3B23] font-black text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print Bill</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const pat = patients.find(p => p.id === inv.patientId);
                          sharePdfToWhatsApp({
                            hospitalName: currentTenant?.name || 'HospitalOS',
                            title: `Tax Invoice #${inv.id}`,
                            subtitle: `${inv.type} • Issued: ${inv.invoiceDate}`,
                            metaPairs: [
                              ['Patient Name', inv.patientName],
                              ['Patient ID', inv.patientId],
                              ['Invoice #', inv.id],
                              ['Status', `${inv.status} (${inv.paymentMethod || 'N/A'})`]
                            ],
                            columns: [
                              { label: 'Description', widthPct: 50 },
                              { label: 'Qty', widthPct: 12, align: 'right' },
                              { label: 'Unit Price', widthPct: 18, align: 'right' },
                              { label: 'Total', widthPct: 20, align: 'right' }
                            ],
                            rows: (inv.items || []).map(it => [
                              it.description,
                              it.quantity,
                              `Rs.${Number(it.unitPrice || 0).toLocaleString('en-IN')}`,
                              `Rs.${Number(it.total || 0).toLocaleString('en-IN')}`
                            ]),
                            footerNote: `Total Amount: Rs.${Number(inv.totalAmount || 0).toLocaleString('en-IN')} | Paid: Rs.${Number(inv.paidAmount || 0).toLocaleString('en-IN')}`,
                            rawPhone: pat?.phone,
                            filename: `Invoice_${inv.id}.pdf`,
                            tenantId: currentTenant?.id
                          });
                        }}
                        className="flex-1 py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Send PDF (WhatsApp)</span>
                      </button>
                    </div>

                    {/* Settlement Status / Collect */}
                    {inv.status !== 'Paid' ? (
                      <button
                        onClick={() => {
                          setSelectedInvoiceId(inv.id);
                          setSettleModalOpen(true);
                        }}
                        className="w-full py-3 rounded-2xl bg-[#1D3B23] hover:bg-[#122617] text-white font-black text-xs shadow-xs transition active:scale-[0.98] flex items-center justify-center gap-2"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>Collect Payment &amp; Settle Bill (₹{inv.totalAmount.toLocaleString('en-IN')})</span>
                      </button>
                    ) : (
                      <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-black flex items-center justify-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        <span>Invoice Fully Settled via {inv.paymentMethod}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Settle Modal */}
      {settleModalOpen && activeInvoice && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSettleModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#CBD6BA] shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-150 flex flex-col"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              <div className="flex items-center justify-between pb-3 border-b border-hospital-50">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-hospital-50 text-hospital-700 border border-hospital-200/70">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-hospital-950 text-base">Collect Bill Payment</h3>
                    <p className="text-xs font-medium text-hospital-900">Invoice #{activeInvoice.id} &bull; Patient: {activeInvoice.patientName}</p>
                  </div>
                </div>
                <button onClick={() => setSettleModalOpen(false)} className="text-hospital-800 hover:text-hospital-950 hover:bg-hospital-50 rounded-lg p-1.5">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSettleSubmit} className="space-y-3.5">
                <div>
                  <label className="text-xs font-bold text-hospital-900 block mb-1">Select Payment Mode</label>
                  <select
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value as any)}
                    className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                  >
                    <option value="UPI">UPI / QR Code (Instant Settlement)</option>
                    <option value="Cash">Cash at Counter</option>
                    <option value="Credit/Debit Card">Credit / Debit Card POS</option>
                    <option value="Insurance Cashless (TPA)">Insurance Cashless (TPA)</option>
                  </select>
                </div>

                <div className="p-3.5 rounded-xl bg-hospital-50 border border-hospital-300 text-xs font-mono space-y-1.5">
                  <div className="flex justify-between text-hospital-900 font-semibold">
                    <span>Amount Due:</span>
                    <span>₹{activeInvoice.totalAmount.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between font-bold text-hospital-950 pt-1.5 border-t border-hospital-300">
                    <span>Receivable Amount:</span>
                    <span className="text-hospital-700">₹{activeInvoice.totalAmount.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-lg bg-hospital-600 hover:bg-hospital-700 text-white font-semibold text-xs shadow-button transition"
                  >
                    Confirm Receipt of ₹{activeInvoice.totalAmount.toLocaleString('en-IN')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Manual Generate Bill Modal */}
      {isCreateModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCreateModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-[#CBD6BA] shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-150 flex flex-col"
            style={{ maxHeight: 'calc(100dvh - 32px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
                    <div className="flex items-center justify-between pb-3 border-b border-hospital-50">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-hospital-50 text-[#39786B] border border-hospital-200/80">
                          <Receipt className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-display font-bold text-hospital-950 text-base">Generate Hospital Bill</h3>
                          <p className="text-xs font-medium text-hospital-900">Create tax invoice for clinical or diagnostic services</p>
                        </div>
                      </div>
                      <button onClick={() => setIsCreateModalOpen(false)} className="text-hospital-800 hover:text-hospital-950 hover:bg-hospital-50 rounded-lg p-1.5">
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <form onSubmit={handleCreateSubmit} className="space-y-3.5">
                      <div>
                        <label className="text-xs font-bold text-hospital-900 block mb-1">
                          {patients.length > 0 ? 'Select Patient *' : 'Patient Name *'}
                        </label>
                        {patients.length > 0 ? (
                          <select
                            value={newInvForm.patientId}
                            onChange={e => {
                              const pt = patients.find(p => p.id === e.target.value);
                              setNewInvForm({
                                ...newInvForm,
                                patientId: e.target.value,
                                patientName: pt?.name || ''
                              });
                            }}
                            className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                          >
                            {patients.map(p => (
                              <option key={p.id} value={p.id}>{p.name} ({p.id} &bull; {p.status})</option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            required
                            value={newInvForm.patientName}
                            onChange={e => setNewInvForm({ ...newInvForm, patientName: e.target.value })}
                            className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                          />
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-bold text-hospital-900 block mb-1">Invoice Type</label>
                          <select
                            value={newInvForm.type}
                            onChange={e => setNewInvForm({ ...newInvForm, type: e.target.value as any })}
                            className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                          >
                            <option value="OPD Consultation">OPD Consultation</option>
                            <option value="IPD Admission">IPD Admission</option>
                            <option value="Diagnostics">Diagnostics / Lab Test</option>
                            <option value="Pharmacy">Pharmacy Dispensation</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-xs font-bold text-hospital-900 block mb-1">Invoice Date (Backdate Support)</label>
                          <input
                            type="date"
                            value={newInvForm.invoiceDate}
                            onChange={e => setNewInvForm({ ...newInvForm, invoiceDate: e.target.value })}
                            className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-bold text-hospital-900 block mb-1">Total Bill Amount (₹) *</label>
                          <input
                            type="number"
                            required
                            value={newInvForm.amount}
                            onChange={e => setNewInvForm({ ...newInvForm, amount: e.target.value })}
                            className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs text-hospital-950 font-mono font-bold focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                          />
                        </div>

                        <div>
                          <label className="text-xs font-bold text-hospital-900 block mb-1">Payment Status</label>
                          <select
                            value={newInvForm.paymentStatus}
                            onChange={e => setNewInvForm({ ...newInvForm, paymentStatus: e.target.value as any })}
                            className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                          >
                            <option value="Unpaid">Unpaid / Pending</option>
                            <option value="Paid">Paid / Settled</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-hospital-900 block mb-1">Service Description</label>
                        <input
                          type="text"
                          value={newInvForm.description}
                          onChange={e => setNewInvForm({ ...newInvForm, description: e.target.value })}
                          
                          className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-bold text-hospital-900 block mb-1">Initial Status</label>
                          <select
                            value={newInvForm.paymentStatus}
                            onChange={e => setNewInvForm({ ...newInvForm, paymentStatus: e.target.value as any })}
                            className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                          >
                            <option value="Paid">Mark Paid (Settled)</option>
                            <option value="Unpaid">Unpaid (Pending Collection)</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-xs font-bold text-hospital-900 block mb-1">Payment Method</label>
                          <select
                            value={newInvForm.paymentMethod}
                            onChange={e => setNewInvForm({ ...newInvForm, paymentMethod: e.target.value as any })}
                            className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                          >
                            <option value="UPI">UPI</option>
                            <option value="Cash">Cash</option>
                            <option value="Credit/Debit Card">Card</option>
                          </select>
                        </div>
                      </div>

                      {/* Custom Form Fields Added by Admin */}
                      {activeCustomFields.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          {activeCustomFields.map(field => (
                            <div key={field.id} className={field.fieldType === 'textarea' ? 'sm:col-span-2' : ''}>
                              <label className="text-xs font-bold text-hospital-900 block mb-1">
                                {field.label} {field.isCompulsory && <span className="text-rose-500 font-bold">*</span>}
                              </label>
                              {field.fieldType === 'select' ? (
                                <select
                                  value={customFieldValues[field.fieldName] || ''}
                                  onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                                  required={field.isCompulsory}
                                  className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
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
                                  className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                                />
                              ) : field.fieldType === 'checkbox' ? (
                                <label className="flex items-center gap-2 mt-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={!!customFieldValues[field.fieldName]}
                                    onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.checked }))}
                                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                                  />
                                  <span className="text-xs font-semibold text-hospital-900">{field.label}</span>
                                </label>
                              ) : (
                                <input
                                  type={field.fieldType === 'number' ? 'number' : field.fieldType === 'date' ? 'date' : 'text'}
                                  value={customFieldValues[field.fieldName] || ''}
                                  onChange={e => setCustomFieldValues(prev => ({ ...prev, [field.fieldName]: e.target.value }))}
                                  placeholder={field.placeholder || ''}
                                  required={field.isCompulsory}
                                  className="w-full px-3.5 py-2 rounded-xl bg-hospital-50 border border-hospital-300/80 text-xs font-medium text-hospital-950 focus:outline-none focus:border-[#39786B] focus:bg-white transition"
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="pt-2 flex justify-end">
                        <button
                          type="submit"
                          className="px-5 py-2 rounded-xl btn-zoho-primary text-white font-bold text-xs transition active:scale-[0.98]"
                        >
                          Create Invoice
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>,
              document.body
      )}

      {/* Official No-Due Certificate Modal */}
      {noDuePatient && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.15)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setNoDuePatient(null);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-2xl p-6 sm:p-8 space-y-5 animate-in zoom-in-95 duration-150" onClick={e => e.stopPropagation()}>
            <div className="text-center pb-4 border-b border-[#CBD6BA] space-y-1">
              <span className="text-[10px] uppercase font-extrabold tracking-widest text-[#1D3B23] bg-[#E5E8CE] px-3 py-1 rounded-full border border-[#CBD6BA]">
                HOSPITAL FINANCIAL CLEARANCE
              </span>
              <h3 className="font-display font-extrabold text-xl text-[#111D12] pt-1">No-Dues Certificate</h3>
              <p className="text-xs text-hospital-700">Official Discharge Clearance &amp; Financial Settlement Slip</p>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAF4] border border-[#CBD6BA] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#2D4530] font-bold">Patient Name:</span>
                <span className="font-extrabold text-[#111D12]">{noDuePatient.patientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#2D4530] font-bold">Patient ID / MRN:</span>
                <span className="font-mono font-bold text-hospital-900">{noDuePatient.patientId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#2D4530] font-bold">Settled Amount:</span>
                <span className="font-mono font-black text-emerald-800">₹{noDuePatient.totalPaid.toLocaleString('en-IN')} (Cleared)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#2D4530] font-bold">Outstanding Hospital Dues:</span>
                <span className="font-mono font-black text-emerald-700">₹0.00 (NIL)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#2D4530] font-bold">Clearance Timestamp:</span>
                <span className="font-mono text-hospital-700">{new Date().toLocaleString()}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium text-center">
              ✓ This certifies that all Pharmacy, Diagnostics, Room Rent, and Consultation charges for the above patient have been verified and settled in full. Patient is cleared for discharge.
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[10px] text-hospital-600 font-mono">Hospital Accounts Seal &bull; Digitally Signed</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setNoDuePatient(null)}
                  className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const pat = patients.find(p => p.id === noDuePatient.patientId);
                    sharePdfToWhatsApp({
                      hospitalName: currentTenant?.name || 'HospitalOS',
                      title: 'No-Due Clearance Certificate',
                      subtitle: 'All Pharmacy, Diagnostics, Room Rent & Consultation dues settled in full.',
                      metaPairs: [
                        ['Patient Name', noDuePatient.patientName],
                        ['Patient ID', noDuePatient.patientId],
                        ['Total Settled', `Rs.${noDuePatient.totalPaid.toLocaleString('en-IN')}`],
                        ['Clearance', 'Approved for Discharge']
                      ],
                      columns: [
                        { label: 'Clearance Item', widthPct: 65 },
                        { label: 'Status', widthPct: 35, align: 'right' }
                      ],
                      rows: [
                        ['Consultation & OPD/IPD Charges', 'Settled'],
                        ['Pharmacy & Diagnostics', 'Settled'],
                        ['Total Amount Verified', `Rs.${noDuePatient.totalPaid.toLocaleString('en-IN')}`]
                      ],
                      rawPhone: pat?.phone,
                      filename: `NoDue_${noDuePatient.patientId}.pdf`,
                      tenantId: currentTenant?.id
                    });
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>PDF (WhatsApp)</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#1D3B23] text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Certificate</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
            </div>
          );
};
