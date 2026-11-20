import React from 'react';
import { 
  Users, 
  Stethoscope, 
  FlaskConical, 
  Pill, 
  BedDouble, 
  CreditCard, 
  ShieldAlert, 
  DollarSign, 
  ShieldCheck, 
  X, 
  Wallet,
  Cloud,
  Clock,
  FileText,
  Syringe,
  AlertOctagon,
  Hourglass,
  Receipt,
  Sliders
} from 'lucide-react';
import { useHospitalOS, NavigationModule } from '../../context/HospitalOSContext';

interface SidebarItem {
  id: NavigationModule;
  label: string;
  sublabel: string;
  icon: React.ElementType;
  badge?: string;
  badgeColor?: string;
}

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const DESK_ICON_ACCENTS: Partial<Record<NavigationModule, { active: string; idle: string; card: string }>> = {
  admin_payroll: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  doctors: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  patients: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  operations: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  pharmacy: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  injections: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  narcotics_register: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  drug_safety: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  expiry_tracker: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  lims: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  billing: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  daily_transactions: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  insurance: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  salaries: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  medication_schedule: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  shift_handover: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  architecture: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  super_admin: {
    active: 'bg-[#1D3B23] text-white',
    idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
    card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
  },
  deletion_audit: {
    active: 'bg-rose-900 text-white',
    idle: 'bg-[#E5E8CE] text-rose-900 border border-rose-300 group-hover:bg-rose-100',
    card: 'bg-[#E5E8CE] border-2 border-rose-900 text-[#111D12]'
  }
};

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen = false, onCloseMobile }) => {
  const { activeModule, setActiveModule, metrics, currentRole, getAllowedModulesForRole, injections } = useHospitalOS();

  const allowedModules = getAllowedModulesForRole(currentRole);

  const allNavItems: SidebarItem[] = [
    {
      id: 'admin_payroll',
      label: 'Admin Governance Hub',
      sublabel: 'Issue Sector Credentials',
      icon: ShieldCheck,
      badge: 'Admin Desk',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'salaries',
      label: 'Staff Payroll & Leaves',
      sublabel: 'Pay Salaries, Bonus, Deduct & Leaves',
      icon: Wallet,
      badge: 'All Roles',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'doctors',
      label: 'Doctor OPD Desk',
      sublabel: 'Consultation & Prescriptions',
      icon: Stethoscope,
      badge: `${metrics.activeDoctors} Doctors`,
      badgeColor: 'bg-[#E5E8CE] text-[#111D12]'
    },
    {
      id: 'patients',
      label: currentRole === 'doctor' ? 'My Assigned Patients' : 'Patient Records & EMR',
      sublabel: currentRole === 'nurse' ? 'All Ward Bedside Charts' : 'Patient Directory & Vitals',
      icon: Users,
      badge: `${metrics.totalPatientsToday}`,
      badgeColor: 'bg-[#E5E8CE] text-[#111D12]'
    },
    {
      id: 'operations',
      label: 'Hospital Beds & Operations',
      sublabel: 'Add Beds, Wards & Allocations',
      icon: BedDouble,
      badge: `${metrics.availableBeds} Available`,
      badgeColor: 'bg-[#E5E8CE] text-[#111D12]'
    },
    {
      id: 'medication_schedule',
      label: 'Nurse Medication Schedule',
      sublabel: 'Patient Medicine Timetable & Doses',
      icon: Clock,
      badge: 'Timetable',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'shift_handover',
      label: 'Nurse Shift Handover',
      sublabel: 'SBAR Duty Handover Notes',
      icon: FileText,
      badge: 'SBAR Protocol',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'pharmacy',
      label: 'Pharmacy & Formulary',
      sublabel: 'Stock, Dispense & Medicines',
      icon: Pill,
      badge: `${metrics.pendingPrescriptions > 0 ? `${metrics.pendingPrescriptions} Reorder` : 'Normal'}`,
      badgeColor: metrics.pendingPrescriptions > 0 ? 'bg-[#CBD6BA] text-[#111D12]' : 'bg-[#E5E8CE] text-[#111D12]'
    },
    {
      id: 'injections',
      label: 'Injections & Infusions',
      sublabel: 'Vials, Ampoules & Cold Chain',
      icon: Syringe,
      badge: `${injections && injections.length > 0 ? `${injections.length} Vials` : 'Formulary'}`,
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'narcotics_register',
      label: 'Narcotics & Controlled Rx',
      sublabel: 'Dual-Signatory Schedule X Register',
      icon: ShieldAlert,
      badge: 'Dual Sign-off',
      badgeColor: 'bg-rose-100 text-rose-900 border border-rose-300'
    },
    {
      id: 'drug_safety',
      label: 'Drug Allergy & Interaction',
      sublabel: 'Contraindication & Safety Check',
      icon: AlertOctagon,
      badge: 'Safety Scan',
      badgeColor: 'bg-amber-100 text-amber-900 border border-amber-300'
    },
    {
      id: 'expiry_tracker',
      label: 'Near-Expiry & Vendor Return',
      sublabel: 'Expiry Watchlist & RTV Credits',
      icon: Hourglass,
      badge: 'RTV Memos',
      badgeColor: 'bg-[#E5E8CE] text-[#111D12]'
    },
    {
      id: 'lims',
      label: 'Laboratory (LIMS)',
      sublabel: 'Test Orders & Results',
      icon: FlaskConical
    },
    {
      id: 'billing',
      label: 'Billing & Cashier',
      sublabel: 'Invoices & Receipts',
      icon: CreditCard
    },
    {
      id: 'daily_transactions',
      label: 'Daily Cashier & Ledger',
      sublabel: 'Day-by-Day Revenue & Cash/Card',
      icon: Receipt,
      badge: 'Admin Only',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'insurance',
      label: 'Insurance & Claims',
      sublabel: 'TPA Pre-authorizations',
      icon: ShieldAlert
    },
    {
      id: 'super_admin',
      label: 'Super Admin Network',
      sublabel: 'Multi-Hospital SaaS Governance',
      icon: ShieldCheck
    },
    {
      id: 'architecture',
      label: 'AWS & Oracle Cloud Hub',
      sublabel: 'EC2, S3, OCI & Multi-Cloud',
      icon: Cloud,
      badge: 'Multi-Cloud',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'governance_customizer',
      label: 'Tabs, Fields & Daily Backups',
      sublabel: 'Dynamic Hospital Customizer',
      icon: Sliders,
      badge: 'Admin Only',
      badgeColor: 'bg-[#1D3B23] text-white'
    },
    {
      id: 'deletion_audit',
      label: 'Deleted Records Vault',
      sublabel: 'Anti-Fraud & Cash Audit Surveillance',
      icon: ShieldAlert,
      badge: 'Admin Only',
      badgeColor: 'bg-rose-700 text-white'
    }
  ];

  // Strictly filter only allowed modules for this role
  const visibleNavItems = allNavItems.filter(item => allowedModules.includes(item.id));

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-[#0E190F]/40  md:hidden animate-in fade-in"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed md:sticky top-0 md:top-16 left-0 z-50 md:z-30 h-full md:h-[calc(100vh-4rem)] w-72 md:w-64 flex-shrink-0 border-r-2 border-[#CBD6BA] bg-white/95 md:bg-white/95  flex flex-col justify-between shadow-lg md:shadow-none transform transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Top Nav Modules */}
        <div className="p-3.5 space-y-3 overflow-y-auto">
          {/* Mobile Header inside Drawer */}
          <div className="flex items-center justify-between md:hidden pb-2 border-b border-[#CBD6BA]">
            <span className="text-xs font-black uppercase tracking-wider text-[#111D12]">
              Clinical Desks
            </span>
            <button
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-[#2D4530] hover:text-[#111D12] hover:bg-[#E5E8CE]/60 transition"
              aria-label="Close Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="space-y-1">
            {visibleNavItems.map(item => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              const accent = DESK_ICON_ACCENTS[item.id] || {
                active: 'bg-[#1D3B23] text-white',
                idle: 'bg-[#E5E8CE] text-[#1D3B23] border border-[#CBD6BA] group-hover:bg-[#CBD6BA]',
                card: 'bg-[#E5E8CE] border-2 border-[#1D3B23] text-[#111D12]'
              };

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveModule(item.id);
                    onCloseMobile?.();
                  }}
                  className={`group w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between transition-all duration-200 text-xs glidable glidable-pill ${
                    isActive
                      ? `${accent.card} font-extrabold border-2 shadow-xs`
                      : 'text-[#243D28] hover:text-[#0E190F] hover:bg-[#E5E8CE]/60 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-all duration-200 shadow-xs ${
                        isActive ? `${accent.active}` : accent.idle
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="truncate">
                      <p className="truncate leading-tight text-[#111D12] font-bold">{item.label}</p>
                      <p className="text-[10px] text-[#2D4530] truncate leading-tight font-medium mt-0.5">
                        {item.sublabel}
                      </p>
                    </div>
                  </div>

                  {item.badge && (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold whitespace-nowrap ml-1.5 tabular-nums ${
                      item.badgeColor || 'bg-[#E5E8CE] text-[#111D12] border border-[#CBD6BA]'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Role Info */}
        <div className="p-3.5 border-t-2 border-[#CBD6BA] bg-[#F4F7EA]">
          <div className="flex items-center gap-2 text-xs text-[#111D12]">
            <ShieldCheck className="w-4 h-4 text-[#1D3B23] flex-shrink-0" />
            <span className="font-extrabold text-[#111D12] text-[11px]">Hospital Governance & Security</span>
          </div>
          <p className="text-[10px] text-[#2D4530] mt-1 leading-snug font-medium">
            {currentRole === 'doctor' && 'Doctor OPD desk: add physicians, manage chambers & schedules.'}
            {currentRole === 'nurse' && 'Nurse authority over all ward charts & beds.'}
            {currentRole === 'admin' && 'Primary Administrator: provision and govern hospital sector credentials.'}
            {currentRole === 'pharmacist' && 'Formulary dispensing & medicine management.'}
            {currentRole === 'lab_tech' && 'Specimen tests & diagnostic report approval.'}
            {currentRole === 'accountant' && 'Billing invoices, claims, staff/doctor salaries & equipment.'}
            {currentRole === 'receptionist' && 'Patient registration, EMR & OPD check-in.'}
            {currentRole === 'patient' && 'Personal health records & prescriptions.'}
          </p>
        </div>
      </aside>
    </>
  );
};
