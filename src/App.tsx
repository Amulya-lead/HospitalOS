import React, { useState, useEffect, Suspense } from 'react';
import { HospitalOSProvider, useHospitalOS, ROLE_ALLOWED_MODULES, ROLE_DEFAULT_MODULES } from './context/HospitalOSContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { HomePage } from './components/home/HomePage';
import { LoginPage } from './components/auth/LoginPage';
import { WhatsAppChatNotifier } from './components/common/WhatsAppChatNotifier';

const PatientManagement = React.lazy(() => import('./components/modules/PatientManagement').then(m => ({ default: m.PatientManagement })));
const DoctorManagement = React.lazy(() => import('./components/modules/DoctorManagement').then(m => ({ default: m.DoctorManagement })));
const LaboratoryLIMS = React.lazy(() => import('./components/modules/LaboratoryLIMS').then(m => ({ default: m.LaboratoryLIMS })));
const PharmacyManagement = React.lazy(() => import('./components/modules/PharmacyManagement').then(m => ({ default: m.PharmacyManagement })));
const HospitalOperations = React.lazy(() => import('./components/modules/HospitalOperations').then(m => ({ default: m.HospitalOperations })));
const BillingFinancials = React.lazy(() => import('./components/modules/BillingFinancials').then(m => ({ default: m.BillingFinancials })));
const AdminPayrollPortal = React.lazy(() => import('./components/modules/AdminPayrollPortal').then(m => ({ default: m.AdminPayrollPortal })));
const InsuranceClaims = React.lazy(() => import('./components/modules/InsuranceClaims').then(m => ({ default: m.InsuranceClaims })));
const AccountantPayrollDesk = React.lazy(() => import('./components/modules/AccountantPayrollDesk').then(m => ({ default: m.AccountantPayrollDesk })));
const HospitalAdminDashboard = React.lazy(() => import('./components/modules/HospitalAdminDashboard').then(m => ({ default: m.HospitalAdminDashboard })));
const SuperAdminDashboard = React.lazy(() => import('./components/modules/SuperAdminDashboard').then(m => ({ default: m.SuperAdminDashboard })));
const PatientPortal = React.lazy(() => import('./components/modules/PatientPortal').then(m => ({ default: m.PatientPortal })));
const NurseMedicationSchedule = React.lazy(() => import('./components/modules/NurseMedicationSchedule').then(m => ({ default: m.NurseMedicationSchedule })));
const NurseShiftHandover = React.lazy(() => import('./components/modules/NurseShiftHandover').then(m => ({ default: m.NurseShiftHandover })));
const InjectionsInfusionsDesk = React.lazy(() => import('./components/modules/InjectionsInfusionsDesk').then(m => ({ default: m.InjectionsInfusionsDesk })));
const DrugSafetyAllergyDesk = React.lazy(() => import('./components/modules/DrugSafetyAllergyDesk').then(m => ({ default: m.DrugSafetyAllergyDesk })));
const NearExpiryVendorDesk = React.lazy(() => import('./components/modules/NearExpiryVendorDesk').then(m => ({ default: m.NearExpiryVendorDesk })));
const DailyTransactionsLedger = React.lazy(() => import('./components/modules/DailyTransactionsLedger').then(m => ({ default: m.DailyTransactionsLedger })));
const AdminDeletionAuditVault = React.lazy(() => import('./components/modules/AdminDeletionAuditVault').then(m => ({ default: m.AdminDeletionAuditVault })));
const DynamicFormStudio = React.lazy(() => import('./components/modules/DynamicFormStudio').then(m => ({ default: m.DynamicFormStudio })));
const HospitalDynamicGovernanceDesk = React.lazy(() => import('./components/modules/HospitalDynamicGovernanceDesk').then(m => ({ default: m.HospitalDynamicGovernanceDesk })));
const MeetingsHub = React.lazy(() => import('./components/modules/MeetingsHub').then(m => ({ default: m.MeetingsHub })));
const StaffChatHub = React.lazy(() => import('./components/modules/StaffChatHub').then(m => ({ default: m.StaffChatHub })));
const PharmacyVendorTradeHub = React.lazy(() => import('./components/modules/PharmacyVendorTradeHub').then(m => ({ default: m.PharmacyVendorTradeHub })));
const PublicPdfViewer = React.lazy(() => import('./components/shared/PublicPdfViewer').then(m => ({ default: m.PublicPdfViewer })));
import { WhatsAppApiSetupModal } from './components/shared/WhatsAppApiSetupModal';

const ModuleLoader = () => (
  <div className="space-y-5 glide-enter p-1">
    <div className="h-24 rounded-2xl border border-hospital-300/80 bg-white/80 p-6 flex items-center justify-between shadow-sm">
      <div className="space-y-2.5 w-1/2">
        <div className="h-5 w-48 rounded-lg skeleton-shimmer" />
        <div className="h-3.5 w-72 rounded-md skeleton-shimmer" />
      </div>
      <div className="h-9 w-28 rounded-xl skeleton-shimmer" />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="h-32 rounded-2xl border border-hospital-300/80 bg-white/80 p-5 skeleton-shimmer" />
      <div className="h-32 rounded-2xl border border-hospital-300/80 bg-white/80 p-5 skeleton-shimmer" />
      <div className="h-32 rounded-2xl border border-hospital-300/80 bg-white/80 p-5 skeleton-shimmer" />
    </div>
  </div>
);

type AppView = 'home' | 'login' | 'os';

const MainAppContent: React.FC = () => {
  const { activeModule, setActiveModule, isAuthenticated, isCurrentTenantSuspended, currentTenant, currentRole, logout, getAllowedModulesForRole } = useHospitalOS();

  const [loginTab, setLoginTab] = useState<'user' | 'admin'>('user');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Persist view across browser refresh
  const [currentView, setCurrentView] = useState<AppView>(() => {
    const saved = localStorage.getItem('hospital_os_current_view') as AppView | null;
    const isAuth = localStorage.getItem('hospital_auth') === 'true';

    if (saved === 'os' && isAuth) return 'os';
    if (saved === 'login') return 'login';
    if (saved === 'home') return 'home';
    return isAuth ? 'os' : 'home';
  });

  useEffect(() => {
    localStorage.setItem('hospital_os_current_view', currentView);
  }, [currentView]);

  // If user logs out, switch to login view
  useEffect(() => {
    if (!isAuthenticated && currentView === 'os') {
      setCurrentView('login');
    }
  }, [isAuthenticated, currentView]);

  // If user is logged in as a Patient / Normal User -> Render dedicated Patient Consultation Portal!
  if (isAuthenticated && currentRole === 'patient') {
    return (
      <Suspense fallback={<ModuleLoader />}>
        <PatientPortal 
          onNavigateHome={() => {
            logout();
            setCurrentView('login');
          }} 
        />
      </Suspense>
    );
  }

  // Enforce Suspended Hospital Gate (Server RLS also blocks all suspended tenant queries)
  if (isAuthenticated && isCurrentTenantSuspended) {
    return (
      <div className="min-h-screen bg-[#E7F0E9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-red-200 shadow-modal p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold flex items-center justify-center mx-auto text-lg">
            !
          </div>
          <h2 className="font-display text-xl font-bold text-hospital-950">Hospital Subscription Suspended</h2>
          <p className="text-xs text-hospital-800 leading-relaxed">
            Access to <span className="font-bold">{currentTenant.name}</span> ({currentTenant.id}) has been suspended by the HospitalOS platform administrator. All clinical, billing, and database operations are disabled until reactivated.
          </p>
          <button
            onClick={() => {
              logout();
              setCurrentView('login');
            }}
            className="w-full py-2.5 rounded-xl bg-[#1D4840] hover:bg-[#10221F] text-white text-xs font-bold transition"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Require authentication before entering OS workspace
  if (currentView === 'os' && !isAuthenticated) {
    return (
      <LoginPage
        onNavigateHome={() => setCurrentView('home')}
        onLoginSuccess={() => setCurrentView('os')}
      />
    );
  }

  // If user is on home page
  if (currentView === 'home') {
    return (
      <HomePage
        onNavigateAdminLogin={() => {
          setCurrentView('login');
        }}
        onLaunchOS={() => setCurrentView('os')}
      />
    );
  }

  // If user is on login page
  if (currentView === 'login') {
    return (
      <LoginPage
        onNavigateHome={() => setCurrentView('home')}
        onLoginSuccess={() => setCurrentView('os')}
      />
    );
  }

  // Render Admin HospitalOS Workspace (Gated strictly by user role permissions)
  const renderActiveModule = () => {
    const allowed = getAllowedModulesForRole(currentRole);
    const effectiveModule = allowed.includes(activeModule) 
      ? activeModule 
      : (allowed[0] || 'admin_payroll');

    switch (effectiveModule) {
      case 'admin_payroll': return <HospitalAdminDashboard />;
      case 'group_meeting': return <MeetingsHub />;
      case 'meetings': return <MeetingsHub />;
      case 'chat': return <StaffChatHub />;
      case 'form_builder': return <DynamicFormStudio />;
      case 'deletion_audit': return <AdminDeletionAuditVault />;
      case 'governance_customizer': return <HospitalDynamicGovernanceDesk />;
      case 'patients': return <PatientManagement />;
      case 'doctors': return <DoctorManagement />;
      case 'lims': return <LaboratoryLIMS />;
      case 'pharmacy': return <PharmacyManagement />;
      case 'injections': return <InjectionsInfusionsDesk />;
      case 'drug_safety': return <DrugSafetyAllergyDesk />;
      case 'expiry_tracker': return <NearExpiryVendorDesk />;
      case 'vendor_trade': return <PharmacyVendorTradeHub />;
      case 'operations': return <HospitalOperations />;
      case 'billing': return <BillingFinancials />;
      case 'daily_transactions': return <DailyTransactionsLedger />;
      case 'insurance': return <InsuranceClaims />;
      case 'salaries': return <AccountantPayrollDesk />;
      case 'medication_schedule': return <NurseMedicationSchedule />;
      case 'shift_handover': return <NurseShiftHandover />;
      case 'super_admin': return <SuperAdminDashboard />;
      case 'patient_portal': return <PatientPortal />;
      default: return <HospitalAdminDashboard />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAF6] text-[#111D12] selection:bg-[#1D3B23] selection:text-white relative">
      {/* Ambient Atmospheric Luxury SaaS Mesh Background */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-gradient-to-br from-[#1D3B23]/12 to-transparent blur-3xl opacity-75 ambient-float" />
        <div className="absolute top-[30%] -right-[15%] w-[45%] h-[45%] rounded-full bg-gradient-to-bl from-[#39786B]/10 to-transparent blur-3xl opacity-65 ambient-float" style={{ animationDelay: '-6s' }} />
        <div className="absolute -bottom-[20%] left-[20%] w-[60%] h-[40%] rounded-full bg-gradient-to-t from-[#1D3B23]/08 to-transparent blur-3xl opacity-55 ambient-float" style={{ animationDelay: '-12s' }} />
        
        {/* Subtle Architectural Medical Watermarks */}
        <img src="/images/medical-cross.webp" alt="" className="absolute top-12 right-[18%] w-64 h-64 object-contain opacity-[0.025] select-none pointer-events-none" style={{ mixBlendMode: 'multiply' }} />
        <img src="/images/ecg-wave.svg" alt="" className="absolute bottom-6 right-0 w-[580px] max-w-[48vw] object-contain opacity-[0.08] select-none pointer-events-none" />
      </div>

      <Navbar
        onNavigateHome={() => setCurrentView('home')}
        onNavigateLogin={() => {
          setLoginTab('admin');
          setCurrentView('login');
        }}
        onToggleMobileSidebar={() => setMobileSidebarOpen(prev => !prev)}
      />

      <div className="flex-1 flex relative z-10">
        <Sidebar
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />
        <main className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 lg:p-8 scroll-smooth flex flex-col justify-between">
          <div key={activeModule} className="max-w-7xl mx-auto w-full glide-enter pb-8">
            <Suspense fallback={<ModuleLoader />}>
              {renderActiveModule()}
            </Suspense>
          </div>
        </main>
      </div>
      <WhatsAppChatNotifier />
      <WhatsAppApiSetupModal />
    </div>
  );
};

export function App() {
  const sharedPdfToken = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('pdf')
    : null;

  if (sharedPdfToken) {
    return (
      <Suspense fallback={<ModuleLoader />}>
        <PublicPdfViewer token={sharedPdfToken} />
      </Suspense>
    );
  }

  return (
    <HospitalOSProvider>
      <MainAppContent />
    </HospitalOSProvider>
  );
}

export default App;
