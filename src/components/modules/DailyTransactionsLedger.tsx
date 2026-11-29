import React, { useState, useMemo } from 'react';
import {
  CreditCard,
  Search,
  Calendar,
  DollarSign,
  Receipt,
  Printer,
  Download,
  CheckCircle2,
  X,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Clock,
  User,
  ShieldCheck,
  FileText,
  Filter,
  ArrowUpRight,
  Sparkles,
  MessageCircle
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { BillingInvoice } from '../../types';
import { printTabularReport } from '../../lib/printTabular';
import { sharePdfToWhatsApp } from '../../lib/pdfGenerator';

export const DailyTransactionsLedger: React.FC = () => {
  const { invoices, patients, currentTenant } = useHospitalOS();

  // Date range defaults to today (From Date to To Date)
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const yesterdayStr = useMemo(() => {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    return y.toISOString().slice(0, 10);
  }, []);

  const [startDate, setStartDate] = useState<string>(todayStr);
  const [endDate, setEndDate] = useState<string>(todayStr);
  const [rangePickingMode, setRangePickingMode] = useState<'from' | 'to'>('from');
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [viewReceiptInv, setViewReceiptInv] = useState<BillingInvoice | null>(null);

  // Calendar navigation month/year
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());

  // Search & Filter
  const [search, setSearch] = useState('');
  const [selectedMethod, setSelectedMethod] = useState<'ALL' | 'Cash' | 'Card' | 'UPI' | 'Insurance'>('ALL');

  // Dates with transaction counts for calendar view
  const transactionsByDate = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    invoices.forEach(inv => {
      const d = (inv.invoiceDate || '').slice(0, 10);
      if (d) {
        const cur = map.get(d) || { count: 0, total: 0 };
        cur.count += 1;
        if (inv.status === 'Paid') {
          cur.total += Number(inv.totalAmount) || 0;
        }
        map.set(d, cur);
      }
    });
    return map;
  }, [invoices]);

  // Selected Date Range breakdown (From startDate to endDate inclusive)
  const selectedDateInvoices = useMemo(() => {
    return invoices.filter(inv => {
      const d = (inv.invoiceDate || '').slice(0, 10);
      if (!d) return false;
      return d >= startDate && d <= endDate;
    });
  }, [invoices, startDate, endDate]);

  // Filtered by search & payment method
  const filteredDateInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return selectedDateInvoices.filter(inv => {
      const matchSearch =
        !q ||
        inv.id.toLowerCase().includes(q) ||
        inv.patientName.toLowerCase().includes(q) ||
        (inv.type && inv.type.toLowerCase().includes(q)) ||
        (inv.items && inv.items.some(i => i.description.toLowerCase().includes(q)));

      let matchMethod = true;
      if (selectedMethod === 'Cash') {
        matchMethod = inv.paymentMethod === 'Cash';
      } else if (selectedMethod === 'Card') {
        matchMethod = inv.paymentMethod === 'Credit/Debit Card';
      } else if (selectedMethod === 'UPI') {
        matchMethod = inv.paymentMethod === 'UPI';
      } else if (selectedMethod === 'Insurance') {
        matchMethod = inv.paymentMethod === 'Insurance Cashless (TPA)' || inv.paymentMethod === 'PMJAY';
      }

      return matchSearch && matchMethod;
    });
  }, [selectedDateInvoices, search, selectedMethod]);

  // Breakdown by payment method for selected date range
  const dayStats = useMemo(() => {
    let cash = 0, cashCount = 0;
    let card = 0, cardCount = 0;
    let upi = 0, upiCount = 0;
    let insurance = 0, insuranceCount = 0;
    let other = 0, otherCount = 0;
    let totalSettled = 0;

    selectedDateInvoices.forEach(inv => {
      const amt = Number(inv.totalAmount) || 0;
      if (inv.status === 'Paid') {
        totalSettled += amt;
        if (inv.paymentMethod === 'Cash') {
          cash += amt;
          cashCount++;
        } else if (inv.paymentMethod === 'Credit/Debit Card') {
          card += amt;
          cardCount++;
        } else if (inv.paymentMethod === 'UPI') {
          upi += amt;
          upiCount++;
        } else if (inv.paymentMethod === 'Insurance Cashless (TPA)' || inv.paymentMethod === 'PMJAY') {
          insurance += amt;
          insuranceCount++;
        } else {
          other += amt;
          otherCount++;
        }
      }
    });

    return {
      totalBills: selectedDateInvoices.length,
      paidBills: cashCount + cardCount + upiCount + insuranceCount + otherCount,
      totalSettled,
      cash,
      cashCount,
      card,
      cardCount,
      upi,
      upiCount,
      insurance,
      insuranceCount,
      other,
      otherCount
    };
  }, [selectedDateInvoices]);

  // Multi-horizon Revenue Calculations (Daily, Monthly, Yearly)
  const currentMonthPrefix = endDate ? endDate.slice(0, 7) : todayStr.slice(0, 7);
  const currentYearPrefix = endDate ? endDate.slice(0, 4) : todayStr.slice(0, 4);

  const horizonStats = useMemo(() => {
    let monthTotal = 0, monthBills = 0;
    let yearTotal = 0, yearBills = 0;
    let allTimeTotal = 0, allTimeBills = 0;

    invoices.forEach(inv => {
      const d = (inv.invoiceDate || '').slice(0, 10);
      const amt = Number(inv.totalAmount) || 0;

      if (d.startsWith(currentMonthPrefix)) {
        monthBills++;
        if (inv.status === 'Paid') monthTotal += amt;
      }
      if (d.startsWith(currentYearPrefix)) {
        yearBills++;
        if (inv.status === 'Paid') yearTotal += amt;
      }
      allTimeBills++;
      if (inv.status === 'Paid') allTimeTotal += amt;
    });

    return {
      monthTotal,
      monthBills,
      yearTotal,
      yearBills,
      allTimeTotal,
      allTimeBills
    };
  }, [invoices, currentMonthPrefix, currentYearPrefix]);

  // Calendar rendering helpers
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days = [];
    // Previous month filler days
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      days.push({
        dayNumber: prevMonthDays - i,
        dateStr: '',
        isCurrentMonth: false
      });
    }

    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(i).padStart(2, '0');
      const dateStr = `${year}-${mStr}-${dStr}`;
      days.push({
        dayNumber: i,
        dateStr,
        isCurrentMonth: true
      });
    }

    return days;
  }, [calendarMonth]);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handlePrintDaySummary = () => {
    const totalAmt = filteredDateInvoices.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0);
    printTabularReport({
      hospitalName: currentTenant?.name || 'HospitalOS',
      title: 'Daily Transactions Ledger',
      subtitle: `Period: ${formattedRangeDate} | Total Bills: ${filteredDateInvoices.length}`,
      columns: [
        { label: 'Bill / Txn ID', width: '15%' },
        { label: 'Date', width: '11%' },
        { label: 'Patient', width: '20%' },
        { label: 'Department / Service', width: '22%' },
        { label: 'Payment', width: '12%' },
        { label: 'Status', width: '9%' },
        { label: 'Amount (₹)', align: 'right', width: '11%' }
      ],
      rows: filteredDateInvoices.map(inv => [
        inv.id,
        inv.invoiceDate || '',
        inv.patientName || '',
        inv.type || (inv.items?.[0]?.description ?? 'Hospital Bill'),
        inv.paymentMethod || '',
        inv.status || '',
        `₹${(Number(inv.totalAmount) || 0).toLocaleString('en-IN')}`
      ]),
      footerRow: [
        'Total',
        '',
        '',
        `${filteredDateInvoices.length} Transactions`,
        '',
        '',
        `₹${totalAmt.toLocaleString('en-IN')}`
      ]
    });
  };

  const formattedRangeDate = useMemo(() => {
    if (startDate === endDate) {
      if (startDate === todayStr) return `Today (${startDate})`;
      if (startDate === yesterdayStr) return `Yesterday (${startDate})`;
      return startDate;
    }
    return `${startDate} to ${endDate}`;
  }, [startDate, endDate, todayStr, yesterdayStr]);

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          .printable-ledger-section,
          .printable-ledger-section * {
            visibility: visible !important;
          }
          .printable-ledger-section {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 12px !important;
            background: #ffffff !important;
            border: none !important;
            box-shadow: none !important;
          }
          .printable-ledger-table {
            width: 100% !important;
            border-collapse: collapse !important;
            font-size: 10px !important;
            table-layout: fixed !important;
          }
          .printable-ledger-table th,
          .printable-ledger-table td {
            border: 1px solid #cbd5e1 !important;
            padding: 6px 8px !important;
            text-align: left !important;
            vertical-align: top !important;
            word-break: break-word !important;
          }
          .printable-ledger-table th {
            background-color: #f1f5f9 !important;
            color: #0f172a !important;
            font-weight: 800 !important;
          }
          .printable-ledger-table thead {
            display: table-header-group !important;
          }
          .printable-ledger-table tr {
            page-break-inside: avoid !important;
          }
        }
      `}</style>
      {/* Architectural Workspace Banner */}
      <div className="workspace-banner workspace-banner-billing p-6 sm:p-7 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl shadow-lg border-2 border-[#CBD6BA] bg-gradient-to-r from-[#1D3B23] via-[#24472C] to-[#1D3B23]">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-white/15 border border-hospital-300/35 text-[11px] font-bold uppercase tracking-wider text-hospital-200">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
            <span>Daily Cashier &amp; Revenue Reconciliation Desk</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-white flex items-center gap-2.5 tracking-tight">
            <Receipt className="w-6 h-6 text-hospital-300" />
            <span>Daily Transactions &amp; Revenue Ledger</span>
          </h2>
          <p className="text-xs sm:text-sm text-hospital-50 max-w-2xl">
            Live transaction audit with Card vs Cash breakdown, custom From-To date range filtering, and daily, monthly, and yearly revenue tracking.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Print Reconciliation Sheet */}
          <button
            onClick={handlePrintDaySummary}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-hospital-50 text-[#10221F] font-bold text-xs flex items-center gap-2 shadow-lg transition active:scale-[0.98] flex-shrink-0 cursor-pointer"
            title="Print transaction reconciliation sheet"
          >
            <Printer className="w-4 h-4 text-[#39786B]" />
            <span>Print Ledger</span>
          </button>
        </div>
      </div>

      {/* ================= TIME-HORIZON REVENUE METRICS (Range, Monthly, Yearly) ================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono tabular-nums">
        {/* 1. Range Transacted */}
        <div className="p-4 rounded-2xl bg-white border-2 border-[#1D3B23] shadow-md relative overflow-hidden">
          <div className="flex items-center justify-between pb-1">
            <span className="text-[11px] font-bold text-hospital-900 uppercase font-sans tracking-wide">
              {startDate === endDate
                ? `Transacted (${startDate === todayStr ? 'Today' : startDate})`
                : `Period Transacted (${startDate} to ${endDate})`}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#E5E8CE] text-[#1D3B23]">
              {dayStats.totalBills} Bills
            </span>
          </div>
          <div className="text-2xl font-black text-[#1D3B23] mt-1">
            ₹{dayStats.totalSettled.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] font-sans text-hospital-700 mt-1 flex items-center justify-between">
            <span>{dayStats.paidBills} settled of {dayStats.totalBills} issued</span>
            <span className="text-[#1D3B23] font-bold font-mono">
              Avg: ₹{dayStats.paidBills > 0 ? Math.round(dayStats.totalSettled / dayStats.paidBills).toLocaleString('en-IN') : 0}
            </span>
          </div>
        </div>

        {/* 2. Monthly Transacted */}
        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between pb-1">
            <span className="text-[11px] font-bold text-hospital-900 uppercase font-sans tracking-wide">
              Monthly Transacted ({monthNames[calendarMonth.getMonth()]} {currentYearPrefix})
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200">
              {horizonStats.monthBills} Bills
            </span>
          </div>
          <div className="text-2xl font-black text-hospital-950 mt-1">
            ₹{horizonStats.monthTotal.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] font-sans text-hospital-700 mt-1">
            Aggregated collections across this calendar month
          </div>
        </div>

        {/* 3. Yearly Transacted */}
        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between pb-1">
            <span className="text-[11px] font-bold text-hospital-900 uppercase font-sans tracking-wide">
              Yearly Transacted (FY {currentYearPrefix})
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-50 text-blue-800 border border-blue-200">
              {horizonStats.yearBills} Bills
            </span>
          </div>
          <div className="text-2xl font-black text-hospital-950 mt-1">
            ₹{horizonStats.yearTotal.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] font-sans text-hospital-700 mt-1">
            Annual cumulative hospital receipts &amp; collections
          </div>
        </div>

        {/* 4. All-Time Cumulative */}
        <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between pb-1">
            <span className="text-[11px] font-bold text-hospital-900 uppercase font-sans tracking-wide">
              All-Time Revenue
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#E5E8CE] text-[#1D3B23]">
              {horizonStats.allTimeBills} Bills
            </span>
          </div>
          <div className="text-2xl font-black text-hospital-950 mt-1">
            ₹{horizonStats.allTimeTotal.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] font-sans text-hospital-700 mt-1">
            Total ledger volume on HospitalOS local &amp; cloud store
          </div>
        </div>
      </div>

      {/* ================= PAYMENT METHOD BREAKDOWN (Card vs Cash vs UPI vs Insurance) ================= */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#E5E8CE]/60 border-2 border-[#CBD6BA] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#CBD6BA]">
          <div>
            <h3 className="font-display font-extrabold text-base text-[#111D12] flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#1D3B23]" />
              <span>Payment Method Breakdown for {formattedRangeDate}</span>
            </h3>
            <p className="text-xs text-hospital-800">
              Cash Drawer, Card swipe reconciliation, UPI online receipts, and TPA insurance settlements
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs font-bold text-hospital-700 block">Range Total Settled</span>
            <span className="text-lg font-black font-mono text-[#1D3B23]">₹{dayStats.totalSettled.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* Breakdown Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Card */}
          <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-hospital-900 flex items-center gap-1.5">
                💳 Credit / Debit Card
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-blue-100 text-blue-900 border border-blue-200">
                {dayStats.cardCount} Bills
              </span>
            </div>
            <div className="text-xl font-black font-mono text-hospital-950 my-2">
              ₹{dayStats.card.toLocaleString('en-IN')}
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{
                  width: `${dayStats.totalSettled > 0 ? Math.round((dayStats.card / dayStats.totalSettled) * 100) : 0}%`
                }}
              />
            </div>
            <span className="text-[10px] text-hospital-700 font-semibold mt-1">
              {dayStats.totalSettled > 0 ? Math.round((dayStats.card / dayStats.totalSettled) * 100) : 0}% of range collections
            </span>
          </div>

          {/* Cash */}
          <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-hospital-900 flex items-center gap-1.5">
                💵 Cash Drawer
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-200">
                {dayStats.cashCount} Bills
              </span>
            </div>
            <div className="text-xl font-black font-mono text-hospital-950 my-2">
              ₹{dayStats.cash.toLocaleString('en-IN')}
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
              <div
                className="bg-emerald-600 h-2 rounded-full transition-all duration-300"
                style={{
                  width: `${dayStats.totalSettled > 0 ? Math.round((dayStats.cash / dayStats.totalSettled) * 100) : 0}%`
                }}
              />
            </div>
            <span className="text-[10px] text-hospital-700 font-semibold mt-1">
              {dayStats.totalSettled > 0 ? Math.round((dayStats.cash / dayStats.totalSettled) * 100) : 0}% of range collections
            </span>
          </div>

          {/* UPI */}
          <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-hospital-900 flex items-center gap-1.5">
                📱 UPI / QR Code
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-200">
                {dayStats.upiCount} Bills
              </span>
            </div>
            <div className="text-xl font-black font-mono text-hospital-950 my-2">
              ₹{dayStats.upi.toLocaleString('en-IN')}
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
              <div
                className="bg-amber-600 h-2 rounded-full transition-all duration-300"
                style={{
                  width: `${dayStats.totalSettled > 0 ? Math.round((dayStats.upi / dayStats.totalSettled) * 100) : 0}%`
                }}
              />
            </div>
            <span className="text-[10px] text-hospital-700 font-semibold mt-1">
              {dayStats.totalSettled > 0 ? Math.round((dayStats.upi / dayStats.totalSettled) * 100) : 0}% of range collections
            </span>
          </div>

          {/* Insurance / TPA */}
          <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-hospital-900 flex items-center gap-1.5">
                🛡️ Insurance / TPA
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-purple-100 text-purple-900 border border-purple-200">
                {dayStats.insuranceCount} Bills
              </span>
            </div>
            <div className="text-xl font-black font-mono text-hospital-950 my-2">
              ₹{dayStats.insurance.toLocaleString('en-IN')}
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
              <div
                className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                style={{
                  width: `${dayStats.totalSettled > 0 ? Math.round((dayStats.insurance / dayStats.totalSettled) * 100) : 0}%`
                }}
              />
            </div>
            <span className="text-[10px] text-hospital-700 font-semibold mt-1">
              {dayStats.totalSettled > 0 ? Math.round((dayStats.insurance / dayStats.totalSettled) * 100) : 0}% of range collections
            </span>
          </div>
        </div>
      </div>

      {/* ================= DATE RANGE SELECTOR & FILTER BAR ================= */}
      <div className="p-4 rounded-2xl bg-white border-2 border-[#CBD6BA] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Date Range: From particular date to other date */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* From Date */}
          <div className="flex items-center gap-1.5 bg-[#FAFBF6] border-2 border-[#CBD6BA] rounded-xl px-2.5 py-1.5 shadow-xs">
            <span className="text-[10px] font-black uppercase text-[#2D4530]">From</span>
            <Calendar className="w-3.5 h-3.5 text-[#1D3B23]" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                if (e.target.value) {
                  const val = e.target.value;
                  setStartDate(val);
                  if (val > endDate) setEndDate(val);
                  const p = val.split('-');
                  setCalendarMonth(new Date(Number(p[0]), Number(p[1]) - 1, 1));
                }
              }}
              className="text-xs font-black bg-transparent text-[#111D12] focus:outline-none cursor-pointer"
              title="From date"
            />
          </div>

          {/* To Date */}
          <div className="flex items-center gap-1.5 bg-[#FAFBF6] border-2 border-[#CBD6BA] rounded-xl px-2.5 py-1.5 shadow-xs">
            <span className="text-[10px] font-black uppercase text-[#2D4530]">To</span>
            <Calendar className="w-3.5 h-3.5 text-[#1D3B23]" />
            <input
              type="date"
              value={endDate}
              min={startDate}
              onChange={(e) => {
                if (e.target.value) {
                  const val = e.target.value;
                  setEndDate(val);
                  if (val < startDate) setStartDate(val);
                }
              }}
              className="text-xs font-black bg-transparent text-[#111D12] focus:outline-none cursor-pointer"
              title="To date"
            />
          </div>

          {/* Fast Presets */}
          <button
            onClick={() => {
              setStartDate(todayStr);
              setEndDate(todayStr);
              setCalendarMonth(new Date());
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${startDate === todayStr && endDate === todayStr
              ? 'bg-[#1D3B23] text-white shadow-xs'
              : 'bg-white hover:bg-gray-100 text-[#111D12] border border-[#CBD6BA]'
              }`}
          >
            Today
          </button>

          <button
            onClick={() => {
              setStartDate(yesterdayStr);
              setEndDate(yesterdayStr);
              const p = yesterdayStr.split('-');
              setCalendarMonth(new Date(Number(p[0]), Number(p[1]) - 1, 1));
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${startDate === yesterdayStr && endDate === yesterdayStr
              ? 'bg-[#1D3B23] text-white shadow-xs'
              : 'bg-white hover:bg-gray-100 text-[#111D12] border border-[#CBD6BA]'
              }`}
          >
            Yesterday
          </button>

          <button
            onClick={() => {
              const d7 = new Date();
              d7.setDate(d7.getDate() - 6);
              setStartDate(d7.toISOString().slice(0, 10));
              setEndDate(todayStr);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-gray-100 text-[#111D12] border border-[#CBD6BA] transition cursor-pointer"
          >
            Last 7 Days
          </button>

          <button
            onClick={() => {
              const firstDay = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
              setStartDate(firstDay);
              setEndDate(todayStr);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-gray-100 text-[#111D12] border border-[#CBD6BA] transition cursor-pointer"
          >
            This Month
          </button>

          {/* Single Calendar Range Button */}
          <button
            onClick={() => setCalendarModalOpen(true)}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#1D3B23] text-white hover:bg-[#152a19] transition flex items-center gap-1 cursor-pointer"
            title="Open interactive calendar range picker"
          >
            <Calendar className="w-3.5 h-3.5 text-[#E5E8CE]" />
            <span>Calendar Range</span>
          </button>

          <div className="text-xs text-hospital-700 font-bold ml-1 hidden md:block">
            Range: <span className="text-[#1D3B23]">{formattedRangeDate}</span>
          </div>
        </div>

        {/* Search & Payment Mode Filter */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-hospital-700 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-hospital-50 border border-hospital-300 rounded-xl pl-8 pr-3 py-1.5 text-xs font-medium text-hospital-950 placeholder-hospital-500 focus:outline-none focus:border-[#1D3B23] focus:bg-white transition w-56 sm:w-64"
            />
          </div>

          <div className="flex items-center gap-1 bg-hospital-50 p-1 rounded-xl border border-hospital-300">
            {(['ALL', 'Card', 'Cash', 'UPI', 'Insurance'] as const).map(mode => (
              <button
                key={mode}
                onClick={() => setSelectedMethod(mode)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${selectedMethod === mode
                  ? 'bg-[#1D3B23] text-white shadow-xs'
                  : 'text-hospital-800 hover:text-hospital-950 hover:bg-white'
                  }`}
              >
                {mode === 'ALL' ? 'All' : mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ================= ITEMIZED TRANSACTIONS TABLE FOR SELECTED DATE RANGE ================= */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border-2 border-[#CBD6BA] shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#CBD6BA]">
          <div>
            <h3 className="font-display font-extrabold text-base text-hospital-950 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-[#1D3B23]" />
              <span>All Transactions ({formattedRangeDate})</span>
            </h3>
            <p className="text-xs text-hospital-700">
              Complete list of all bills issued, paid, or pending in this date range ({filteredDateInvoices.length} transactions shown)
            </p>
          </div>

          <div className="text-xs font-mono font-bold text-[#1D3B23] px-3 py-1 rounded-xl bg-[#E5E8CE] border border-[#CBD6BA] self-start sm:self-auto">
            Total Bills: {selectedDateInvoices.length} | Settled: ₹{dayStats.totalSettled.toLocaleString('en-IN')}
          </div>
        </div>

        {filteredDateInvoices.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-hospital-50/60 border border-dashed border-[#CBD6BA] space-y-3">
            <Receipt className="w-10 h-10 text-hospital-400 mx-auto" />
            <h4 className="text-sm font-bold text-hospital-900">No Transactions Found for This Date Range</h4>
            <p className="text-xs text-hospital-700 max-w-md mx-auto">
              There are no transactions matching your date range ({formattedRangeDate}) or search filter.
            </p>
            <button
              onClick={() => {
                setStartDate(todayStr);
                setEndDate(todayStr);
              }}
              className="px-4 py-2 rounded-xl bg-[#1D3B23] text-white font-bold text-xs hover:bg-[#152a19] transition cursor-pointer"
            >
              Reset to Today ({todayStr})
            </button>
          </div>
        ) : (
          <div className="printable-ledger-section overflow-x-auto rounded-2xl border border-[#CBD6BA] bg-white">
            <div className="hidden print:flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-3">
              <div>
                <h2 className="text-base font-black text-slate-900">{currentTenant?.name || 'HospitalOS'} — Daily Transactions Ledger</h2>
                <p className="text-[11px] text-slate-600">Period: {formattedRangeDate} &bull; Generated: {new Date().toLocaleString()}</p>
              </div>
              <div className="text-right text-[11px] font-bold text-slate-800">
                <div>Total Bills: {filteredDateInvoices.length}</div>
                <div>Settled Total: ₹{dayStats.totalSettled.toLocaleString('en-IN')}</div>
              </div>
            </div>
            <table className="printable-ledger-table w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#E5E8CE] text-[#111D12] font-black uppercase text-[10px] tracking-wider border-b border-[#CBD6BA]">
                  <th className="p-3 w-[14%]">Bill / Txn ID</th>
                  <th className="p-3 w-[20%]">Patient Details</th>
                  <th className="p-3 w-[24%]">Department / Service</th>
                  <th className="p-3 w-[16%]">Payment Method</th>
                  <th className="p-3 w-[12%]">Status</th>
                  <th className="p-3 w-[14%] text-right">Amount (₹)</th>
                  <th className="p-3 text-center print:hidden">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD6BA]/50">
                {filteredDateInvoices.map((inv, idx) => {
                  const isPaid = inv.status === 'Paid';
                  let methodBadge = { bg: 'bg-gray-100 text-gray-800 border-gray-200', icon: '❓' };
                  if (inv.paymentMethod === 'Cash') {
                    methodBadge = { bg: 'bg-emerald-100 text-emerald-900 border-emerald-300', icon: '💵 Cash' };
                  } else if (inv.paymentMethod === 'Credit/Debit Card') {
                    methodBadge = { bg: 'bg-blue-100 text-blue-900 border-blue-300', icon: '💳 Card' };
                  } else if (inv.paymentMethod === 'UPI') {
                    methodBadge = { bg: 'bg-amber-100 text-amber-900 border-amber-300', icon: '📱 UPI' };
                  } else if (inv.paymentMethod === 'Insurance Cashless (TPA)' || inv.paymentMethod === 'PMJAY') {
                    methodBadge = { bg: 'bg-purple-100 text-purple-900 border-purple-300', icon: '🛡️ TPA' };
                  }

                  return (
                    <tr
                      key={inv.id}
                      className={`hover:bg-[#E5E8CE]/30 transition ${idx % 2 === 0 ? 'bg-white' : 'bg-[#FDFEFB]'
                        }`}
                    >
                      <td className="p-3 font-mono font-bold text-[#1D3B23]">
                        {inv.id}
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-[#111D12]">{inv.patientName}</div>
                        <div className="text-[10px] text-hospital-700 font-mono">
                          {inv.patientId} {inv.abhaId ? `• ABHA: ${inv.abhaId}` : ''}
                        </div>
                      </td>
                      <td className="p-3">
                        <span className="font-semibold text-hospital-900 block">{inv.type}</span>
                        <span className="text-[10px] text-hospital-700 truncate max-w-xs block">
                          {inv.items && inv.items.length > 0 ? inv.items[0].description : 'Hospital Clinical Care'}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${methodBadge.bg}`}>
                          {methodBadge.icon}
                        </span>
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black border ${isPaid
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                            : 'bg-amber-100 text-amber-900 border-amber-300'
                            }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="p-3 text-right font-mono font-black text-sm text-[#111D12]">
                        ₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="p-3 text-center print:hidden">
                        <button
                          onClick={() => setViewReceiptInv(inv)}
                          className="px-2.5 py-1 rounded-lg bg-[#E5E8CE] hover:bg-[#CBD6BA] text-[#1D3B23] font-bold text-[11px] transition inline-flex items-center gap-1 cursor-pointer"
                          title="View & print tax receipt"
                        >
                          <Receipt className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[#E5E8CE]/60 border-t-2 border-[#1D3B23] font-black text-[#111D12]">
                  <td colSpan={5} className="p-3 text-right uppercase text-[11px] tracking-wider">
                    Ledger Total ({filteredDateInvoices.length} Bills)
                  </td>
                  <td className="p-3 text-right font-mono text-sm text-[#1D3B23]">
                    ₹{filteredDateInvoices.reduce((sum, i) => sum + (Number(i.totalAmount) || 0), 0).toLocaleString('en-IN')}
                  </td>
                  <td className="p-3 print:hidden" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* ================= CALENDAR POPUP MODAL ================= */}
      {calendarModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#1D3B23]" />
                <div>
                  <h3 className="font-display font-black text-base text-[#111D12]">
                    Select Date Range (From - To)
                  </h3>
                  <p className="text-[11px] text-[#2D4530] font-medium">
                    Pick a starting date and ending date to audit transactions
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCalendarModalOpen(false)}
                className="p-1 rounded-lg text-gray-500 hover:text-black hover:bg-gray-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Range Selection Step Indicator Buttons */}
            <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#F5F7EC] rounded-2xl border border-[#CBD6BA]">
              <button
                type="button"
                onClick={() => setRangePickingMode('from')}
                className={`py-2 px-3 rounded-xl text-left transition cursor-pointer ${rangePickingMode === 'from'
                  ? 'bg-[#1D3B23] text-white shadow-sm ring-2 ring-[#1D3B23]/30'
                  : 'bg-white hover:bg-white/80 text-[#111D12]'
                  }`}
              >
                <span className="text-[10px] uppercase font-bold tracking-wider block opacity-75">1. From Date</span>
                <span className="font-mono font-black text-xs">{startDate}</span>
              </button>

              <button
                type="button"
                onClick={() => setRangePickingMode('to')}
                className={`py-2 px-3 rounded-xl text-left transition cursor-pointer ${rangePickingMode === 'to'
                  ? 'bg-[#1D3B23] text-white shadow-sm ring-2 ring-[#1D3B23]/30'
                  : 'bg-white hover:bg-white/80 text-[#111D12]'
                  }`}
              >
                <span className="text-[10px] uppercase font-bold tracking-wider block opacity-75">2. To Date</span>
                <span className="font-mono font-black text-xs">{endDate}</span>
              </button>
            </div>

            {/* Month & Year Navigation */}
            <div className="flex items-center justify-between px-2">
              <button
                onClick={() => {
                  setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1));
                }}
                className="p-1.5 rounded-lg border border-[#CBD6BA] hover:bg-[#E5E8CE] text-[#1D3B23] transition cursor-pointer"
                title="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="font-extrabold text-sm text-[#111D12]">
                {monthNames[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
              </span>

              <button
                onClick={() => {
                  setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1));
                }}
                className="p-1.5 rounded-lg border border-[#CBD6BA] hover:bg-[#E5E8CE] text-[#1D3B23] transition cursor-pointer"
                title="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => (
                <div key={day} className="text-[10px] font-black text-hospital-700 uppercase py-1">
                  {day}
                </div>
              ))}

              {calendarDays.map((cd, i) => {
                if (!cd.isCurrentMonth) {
                  return (
                    <div key={i} className="h-10 text-xs text-gray-300 flex items-center justify-center font-mono">
                      {cd.dayNumber}
                    </div>
                  );
                }

                const dayData = transactionsByDate.get(cd.dateStr);
                const hasTransactions = dayData && dayData.count > 0;
                const isStart = cd.dateStr === startDate;
                const isEnd = cd.dateStr === endDate;
                const isInRange = cd.dateStr > startDate && cd.dateStr < endDate;
                const isToday = cd.dateStr === todayStr;

                return (
                  <button
                    key={i}
                    onClick={() => {
                      if (rangePickingMode === 'from') {
                        setStartDate(cd.dateStr);
                        if (cd.dateStr > endDate) {
                          setEndDate(cd.dateStr);
                        }
                        setRangePickingMode('to');
                      } else {
                        if (cd.dateStr < startDate) {
                          setStartDate(cd.dateStr);
                        } else {
                          setEndDate(cd.dateStr);
                        }
                        setRangePickingMode('from');
                      }
                    }}
                    className={`h-11 rounded-xl text-xs font-bold transition flex flex-col items-center justify-center relative cursor-pointer ${isStart || isEnd
                      ? 'bg-[#1D3B23] text-white shadow-md font-black'
                      : isInRange
                        ? 'bg-[#E5E8CE] text-[#1D3B23] font-bold'
                        : isToday
                          ? 'border-2 border-[#1D3B23] text-[#1D3B23] bg-white'
                          : hasTransactions
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-200'
                            : 'hover:bg-gray-100 text-gray-800'
                      }`}
                  >
                    <span>{cd.dayNumber}</span>
                    {hasTransactions && (
                      <span className={`text-[8px] font-mono leading-none ${isStart || isEnd ? 'text-emerald-200' : 'text-emerald-700 font-extrabold'}`}>
                        {dayData.count}b
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#CBD6BA] text-xs">
              <button
                onClick={() => {
                  setStartDate(todayStr);
                  setEndDate(todayStr);
                  setCalendarMonth(new Date());
                  setRangePickingMode('from');
                }}
                className="font-bold text-[#1D3B23] hover:underline cursor-pointer"
              >
                Reset to Today ({todayStr})
              </button>

              <button
                onClick={() => setCalendarModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-[#1D3B23] text-white font-bold cursor-pointer hover:bg-[#122617] transition shadow-xs"
              >
                Apply Range
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= RECEIPT VIEW MODAL ================= */}
      {viewReceiptInv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]">
              <div>
                <h3 className="font-display font-black text-base text-[#111D12]">
                  Official Cashier Receipt #{viewReceiptInv.id}
                </h3>
                <p className="text-xs text-hospital-700">Issued by {currentTenant?.name || 'City Care Multispeciality Hospital'}</p>
              </div>
              <button
                onClick={() => setViewReceiptInv(null)}
                className="p-1 rounded-lg text-gray-500 hover:text-black hover:bg-gray-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-[#E5E8CE]/50 border border-[#CBD6BA] space-y-1">
                <div className="flex justify-between">
                  <span className="font-bold text-hospital-700">Patient:</span>
                  <span className="font-extrabold text-[#111D12]">{viewReceiptInv.patientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-hospital-700">Date:</span>
                  <span className="font-mono">{viewReceiptInv.invoiceDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-hospital-700">Payment Mode:</span>
                  <span className="font-extrabold text-[#1D3B23]">{viewReceiptInv.paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-hospital-700">Status:</span>
                  <span className="font-black text-emerald-800">{viewReceiptInv.status}</span>
                </div>
              </div>

              <div className="border border-[#CBD6BA] rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-[#E5E8CE] text-[#111D12] font-black text-[10px] uppercase">
                    <tr>
                      <th className="p-2">Item Description</th>
                      <th className="p-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#CBD6BA]/50">
                    {viewReceiptInv.items && viewReceiptInv.items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-medium">{it.description}</td>
                        <td className="p-2 text-right font-mono font-bold">₹{it.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between items-center text-sm font-black pt-2 border-t border-[#CBD6BA]">
                <span>Total Amount Paid:</span>
                <span className="text-[#1D3B23] font-mono text-base">₹{Number(viewReceiptInv.totalAmount || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#CBD6BA]">
              <button
                onClick={() => {
                  const pat = patients.find(p => p.id === viewReceiptInv.patientId);
                  sharePdfToWhatsApp({
                    hospitalName: currentTenant?.name || 'HospitalOS',
                    title: `Payment Receipt #${viewReceiptInv.id}`,
                    subtitle: `Date: ${viewReceiptInv.invoiceDate} • Mode: ${viewReceiptInv.paymentMethod}`,
                    metaPairs: [
                      ['Patient Name', viewReceiptInv.patientName],
                      ['Receipt #', viewReceiptInv.id],
                      ['Payment Mode', viewReceiptInv.paymentMethod],
                      ['Status', viewReceiptInv.status]
                    ],
                    columns: [
                      { label: 'Item Description', widthPct: 60 },
                      { label: 'Qty', widthPct: 15, align: 'right' },
                      { label: 'Amount', widthPct: 25, align: 'right' }
                    ],
                    rows: (viewReceiptInv.items || []).map(it => [
                      it.description,
                      it.quantity,
                      `Rs.${Number(it.total || 0).toLocaleString('en-IN')}`
                    ]),
                    footerNote: `Total Paid: Rs.${Number(viewReceiptInv.totalAmount || 0).toLocaleString('en-IN')}`,
                    rawPhone: pat?.phone,
                    filename: `Receipt_${viewReceiptInv.id}.pdf`,
                    tenantId: currentTenant?.id
                  });
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Send PDF (WhatsApp)</span>
              </button>
              <button
                onClick={() => {
                  const pat = patients.find(p => p.id === viewReceiptInv.patientId);
                  printTabularReport({
                    hospitalName: currentTenant?.name || 'HospitalOS',
                    title: `Payment Receipt — #${viewReceiptInv.id}`,
                    subtitle: `Patient: ${viewReceiptInv.patientName}${pat?.phone ? ` | Ph: ${pat.phone}` : ''} | Date: ${viewReceiptInv.invoiceDate} | Mode: ${viewReceiptInv.paymentMethod} | Status: ${viewReceiptInv.status}`,
                    columns: [
                      { label: 'Item Description', width: '60%' },
                      { label: 'Qty', align: 'right', width: '15%' },
                      { label: 'Amount (₹)', align: 'right', width: '25%' }
                    ],
                    rows: (viewReceiptInv.items || []).map(it => [
                      it.description,
                      it.quantity,
                      `₹${Number(it.total || 0).toLocaleString('en-IN')}`
                    ]),
                    footerRow: [
                      'Total Amount Paid',
                      '',
                      `₹${Number(viewReceiptInv.totalAmount || 0).toLocaleString('en-IN')}`
                    ]
                  });
                }}
                className="px-4 py-2 rounded-xl bg-[#1D3B23] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default DailyTransactionsLedger;
