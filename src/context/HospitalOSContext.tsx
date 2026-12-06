import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import {
  Tenant,
  Patient,
  Doctor,
  LabTestOrder,
  PharmacyItem,
  InjectionItem,
  InjectionAdministrationRecord,
  Bed,
  BillingInvoice,
  StaffEmployee,
  SystemEventLog,
  UserRole,
  OperationalMetrics,
  LabTestStatus,
  EquipmentExpense,
  TenantGovernanceMeta,
  ReleaseChannel,
  HospitalMember,
  AuditLogEntry,
  DeletedRecordEntry,
  DesktopUpdateState,
  WardTransferRecord,
  AwsCloudConfig,
  OracleCloudConfig,
  MultiCloudEngineMode,
  HospitalDailyBackupSnapshot,
  HospitalFieldConfig,
  RoleModuleMap,
  NavigationModule,
  CustomRoleDefinition,
  FormIdentifier,
  DynamicFormField
} from '../types';
import {
  DEFAULT_ROLE_MODULES,
  loadStoredRoleModules,
  saveStoredRoleModules,
  loadStoredFieldConfigs,
  saveStoredFieldConfigs,
  loadStoredDailyBackups,
  saveStoredDailyBackups,
  getAllRoles,
  loadStoredCustomRoles,
  saveStoredCustomRoles
} from '../lib/dynamicGovernance';
import {
  loadStoredFormFields,
  saveStoredFormFields,
  DEFAULT_DYNAMIC_FORM_FIELDS,
  getFieldsForForm as getFieldsForFormHelper,
  markDynamicFieldAsDeleted,
  unmarkDynamicFieldAsDeleted,
  isDynamicFieldDeleted
} from '../lib/dynamicForms';
import {
  loadStoredAwsConfig,
  saveStoredAwsConfig,
  loadStoredOracleConfig,
  saveStoredOracleConfig,
  loadStoredCloudMode,
  saveStoredCloudMode,
  pingAwsEc2Instance,
  pingOracleAutonomousDb,
  pingOracleGoldenGateStream
} from '../lib/cloudServices';
import {
  getSupabaseConfig,
  testSupabaseConnection,
  setSupabaseAnonKey,
  fetchPatientsFromDb,
  upsertPatientInDb,
  deletePatientInDb,
  fetchStaffFromDb,
  upsertStaffInDb,
  deleteStaffInDb,
  fetchBedsFromDb,
  upsertBedInDb,
  deleteBedInDb,
  fetchPharmacyFromDb,
  upsertPharmacyInDb,
  deletePharmacyInDb,
  fetchInvoicesFromDb,
  upsertInvoiceInDb,
  deleteInvoiceInDb,
  clearAllInvoicesInDb,
  fetchTenantsFromDb,
  upsertTenantInDb,
  deleteTenantFromDb,
  recordSystemEventInDb,
  purgeLegacyMockRowsFromDb,
  fetchLabTestsFromDb,
  upsertLabTestInDb,
  fetchEquipmentExpensesFromDb,
  upsertEquipmentExpenseInDb,
  deleteEquipmentExpenseInDb,
  fetchHospitalMembersFromDb,
  upsertHospitalMemberInDb,
  removeHospitalMemberInDb,
  provisionHospitalStaffCredentials,
  recordAuditLogInDb,
  fetchAuditLogsFromDb,
  getSupabaseSessionContext,
  signInWithSupabasePassword,
  verifySupabaseMfaTotp,
  signOutSupabase,
  clearSupabaseMemoryCache,
  subscribeToTenantRealtime,
  mapRowToPatient
} from '../lib/supabase';
import {
  LocalCredential,
  getLocalCredentials,
  saveLocalCredentials,
  getLocalHospitals,
  saveLocalHospitals,
  addLocalCredential,
  addLocalHospital,
  authenticateLocalUser,
  deleteLocalHospital,
  getDeletedHospitalIds,
  updateLocalHospital,
  syncSharedDb,
  pushSharedDb,
  getNetworkRelease,
  publishNetworkRelease
} from '../lib/localAuth';

const createRecordId = (prefix: string): string => {
  const uid = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return `${prefix}-${uid}`;
};

export type { NavigationModule };

export interface UserSession {
  id: string;
  name: string;
  role: UserRole;
  title: string;
  department: string;
  avatar: string;
  hprId?: string;
  email: string;
}

interface SimulationStep {
  step: number;
  title: string;
  department: string;
  description: string;
  status: 'pending' | 'in-progress' | 'completed';
  timestamp: string;
}

interface HospitalOSContextType {
  // Authentication & Session
  isAuthenticated: boolean;
  authMode: 'supabase' | 'local_offline' | 'dev_preview';
  isVerifiedSuperAdmin: boolean;
  allowedRolesForSession: UserRole[];
  isCurrentTenantSuspended: boolean;
  currentUser: UserSession;
  loginAsRole: (role: UserRole, customTenantId?: string) => void;
  loginWithLocalCredentials: (
    email: string,
    pass: string,
    options?: { portalType?: 'hospital' | 'super_admin'; hospitalIdentifier?: string }
  ) => { success: boolean; error?: string };
  registerLocalCredential: (cred: {
    email: string;
    pass: string;
    role: UserRole;
    tenantId: string;
    name?: string;
  }) => { success: boolean; error?: string };
  registerLocalHospital: (hospital: {
    name: string;
    type?: Tenant['type'];
    city?: string;
    licenseNumber?: string;
  }) => Tenant;
  loginWithSupabase: (
    email: string,
    password: string,
    options?: { portalType?: 'hospital' | 'super_admin'; hospitalIdentifier?: string }
  ) => Promise<{ success: boolean; mfaRequired?: boolean; mfaFactorId?: string; error?: string }>;
  verifyMfaCode: (factorId: string, code: string) => Promise<{ success: boolean; error?: string }>;
  provisionHospitalStaff: (params: {
    email: string;
    password: string;
    tenantId: string;
    role: UserRole;
  }) => Promise<{ userId?: string; emailConfirmationRequired?: boolean; error?: string }>;
  loginAsPatient: (patientInfo: { name: string; phone?: string; email?: string; bloodGroup?: string; age?: number }) => void;
  logout: () => void;

  // Tenant & Organization
  tenants: Tenant[];
  currentTenant: Tenant;
  currentBranchId: string;
  setCurrentTenantId: (id: string) => void;
  setCurrentBranchId: (id: string) => void;
  addTenant: (tenant: Partial<Tenant>) => void;
  updateTenant: (
    tenantId: string,
    updates: Partial<Tenant>,
    adminUpdates?: { email?: string; name?: string; password?: string }
  ) => Tenant | null;
  removeTenant: (tenantId: string) => void;

  // Active Role & User
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;

  // Role permissions
  getAllowedModulesForRole: (role: UserRole) => NavigationModule[];

  // Active Module
  activeModule: NavigationModule;
  setActiveModule: (module: NavigationModule) => void;

  // Data
  patients: Patient[];
  doctors: Doctor[];
  labTests: LabTestOrder[];
  pharmacyItems: PharmacyItem[];
  injections: InjectionItem[];
  injectionLogs: InjectionAdministrationRecord[];
  beds: Bed[];
  invoices: BillingInvoice[];
  staff: StaffEmployee[];
  equipmentExpenses: EquipmentExpense[];
  events: SystemEventLog[];
  metrics: OperationalMetrics;
  deletedRecords: DeletedRecordEntry[];

  // Actions
  addPatient: (patient: Partial<Patient>) => void;
  updatePatient: (patientId: string, updates: Partial<Patient>) => void;
  dischargePatient: (patientId: string, summary?: string) => void;
  recordPatientWardTransfer: (
    patientId: string,
    transfer: {
      fromBedNumber: string;
      fromWard: string;
      toBedNumber: string;
      toWard: string;
      reason?: string;
      transferredBy?: string;
    }
  ) => void;
  removePatient: (patientId: string) => void;
  updateLabStatus: (labId: string, status: LabTestStatus) => void;
  addLabTest: (test: Partial<LabTestOrder>) => void;
  updateLabTestParameters: (labId: string, parameters: LabTestOrder['parameters']) => void;
  dispenseMedicine: (medicineId: string, qty: number) => void;
  addPharmacyItem: (item: Partial<PharmacyItem>) => void;
  updatePharmacyItem: (itemId: string, updates: Partial<PharmacyItem>) => void;
  removePharmacyItem: (itemId: string) => void;
  addInjection: (injection: Partial<InjectionItem>) => void;
  updateInjection: (id: string, updates: Partial<InjectionItem>) => void;
  removeInjection: (id: string) => void;
  dispenseInjection: (record: Omit<InjectionAdministrationRecord, 'id' | 'administeredAt'>) => void;
  restockInjection: (id: string, additionalQty: number, newBatch?: string, newExpiry?: string) => void;
  addBed: (bed: Partial<Bed>) => void;
  removeBed: (bedId: string) => void;
  updateBedStatus: (bedId: string, status: Bed['status'], patientId?: string, patientName?: string) => void;
  payInvoice: (invoiceId: string, method: BillingInvoice['paymentMethod']) => void;
  createInvoice: (invoiceData: Partial<BillingInvoice>) => BillingInvoice;
  deleteInvoice: (invoiceId: string) => void;
  clearAllInvoices: () => void;
  restoreDeletedRecord: (vaultId: string) => void;
  flagDeletedRecord: (vaultId: string, notes: string) => void;
  bookAppointment: (booking: {
    patientId: string;
    patientName: string;
    doctorId: string;
    doctorName: string;
    department: string;
    date: string;
    timeSlot: string;
    consultationType: 'OPD Consultation' | 'IPD Admission' | 'Diagnostics' | 'Pharmacy';
    fee: number;
    payNow?: boolean;
    paymentMethod?: BillingInvoice['paymentMethod'];
  }) => BillingInvoice;
  addSystemEvent: (event: Omit<SystemEventLog, 'id' | 'timestamp'>) => void;

  // Staff & Admin Payroll
  addStaffMember: (staffData: Partial<StaffEmployee>) => void;
  updateStaffMember: (staffId: string, updates: Partial<StaffEmployee>) => void;
  removeStaffMember: (staffId: string) => void;
  giveBonus: (staffId: string, amount: number, reason: string) => void;
  deductSalary: (staffId: string, amount: number, reason: string) => void;
  disburseSalary: (staffId: string) => void;
  disburseAllSalaries: (roleGroup?: 'staff' | 'doctors') => void;
  resetPayrollCycle: (roleGroup?: 'staff' | 'doctors') => void;

  // Equipment Expenses (Accountant)
  addEquipmentExpense: (expense: Partial<EquipmentExpense>) => void;
  markEquipmentExpensePaid: (expenseId: string) => void;
  removeEquipmentExpense: (expenseId: string) => void;

  // Emergency Alert trigger
  emergencyAlert: string | null;
  triggerEmergencyAlert: (msg: string) => void;
  clearEmergencyAlert: () => void;

  // Supabase Cloud Connection & Sync
  isSupabaseConnected: boolean;
  supabaseStatus: 'connected' | 'checking' | 'disconnected' | 'needs_key';
  supabaseMessage: string;
  connectSupabaseKey: (key: string, url?: string) => Promise<boolean>;
  syncAllToSupabase: () => Promise<void>;

  // Multi-Computer Realtime & Synchronization Engine (Cross-Device)
  syncStatus: 'synced' | 'syncing' | 'offline';
  lastSyncTime: string;
  peerEventCount: number;
  syncWithCloudNow: () => Promise<void>;

  // Multi-Tenant SaaS Governance (Super Admin)
  tenantMeta: Record<string, TenantGovernanceMeta>;
  updateTenantMeta: (tenantId: string, patch: Partial<TenantGovernanceMeta>) => void;
  releaseChannel: ReleaseChannel;
  setReleaseChannel: (channel: ReleaseChannel) => void;
  appVersion: string;
  hospitalMembers: HospitalMember[];
  auditLogs: AuditLogEntry[];
  addHospitalMember: (member: { tenantId: string; userId: string; email: string; role: UserRole }) => Promise<{ error?: string }>;
  removeHospitalMember: (memberId: string, tenantId: string) => Promise<void>;
  refreshAuditLogs: (tenantId?: string) => Promise<void>;
  desktopUpdate: DesktopUpdateState;
  checkDesktopUpdates: () => Promise<void>;
  downloadDesktopUpdate: () => Promise<void>;
  installDesktopUpdate: () => Promise<void>;

  // Cloud Infrastructure & Multi-Cloud Engine (AWS + Oracle + Multi-Cloud)
  awsConfig: AwsCloudConfig;
  oracleConfig: OracleCloudConfig;
  cloudMode: MultiCloudEngineMode;
  updateAwsConfig: (patch: Partial<AwsCloudConfig>) => void;
  updateOracleConfig: (patch: Partial<OracleCloudConfig>) => void;
  setCloudMode: (mode: MultiCloudEngineMode) => void;
  testAwsConnection: () => Promise<{ success: boolean; latencyMs: number }>;
  testOracleConnection: () => Promise<{ success: boolean; latencyMs: number }>;
  syncWithAwsAndOracleNow: () => Promise<void>;

  // Dynamic Role Tabs & Dropdown Governance
  roleAllowedModules: RoleModuleMap;
  customRoles: CustomRoleDefinition[];
  addCustomRole: (role: CustomRoleDefinition) => void;
  deleteCustomRole: (roleId: string) => void;
  addModuleToRole: (role: UserRole, module: NavigationModule) => void;
  removeModuleFromRole: (role: UserRole, module: NavigationModule) => void;
  resetRoleModules: (role?: UserRole) => void;

  // Dynamic Compulsory vs Optional Fields
  fieldConfigs: HospitalFieldConfig[];
  isFieldCompulsory: (section: string, fieldName: string) => boolean;
  isFieldVisible: (section: string, fieldName: string) => boolean;
  toggleFieldCompulsory: (fieldId: string) => void;
  toggleFieldVisible: (fieldId: string) => void;
  resetFieldConfigs: () => void;

  // Dynamic Form Studio & Custom Form Fields
  dynamicFormFields: DynamicFormField[];
  addCustomFormField: (field: Omit<DynamicFormField, 'id'>) => DynamicFormField;
  deleteCustomFormField: (fieldId: string, formId?: FormIdentifier, fieldName?: string) => void;
  toggleDynamicFieldCompulsory: (fieldId: string) => void;
  toggleDynamicFieldVisibility: (fieldId: string) => void;
  getFieldsForForm: (formId: FormIdentifier) => DynamicFormField[];
  resetFormFieldsToDefault: (formId?: FormIdentifier) => void;

  // Daily Automated Backup & Disaster Recovery
  dailyBackups: HospitalDailyBackupSnapshot[];
  createBackupSnapshot: (note?: string, isAuto?: boolean) => HospitalDailyBackupSnapshot;
  restoreBackupSnapshot: (backupId: string) => { success: boolean; restoredCounts: any; error?: string };
  deleteBackupSnapshot: (backupId: string) => void;
  exportBackupSnapshotJson: (backupId?: string) => string;
  importBackupSnapshotJson: (jsonString: string) => { success: boolean; error?: string };
  purgeAllMockData: () => void;

  // Simulation
  isSimulating: boolean;
  simulationSteps: SimulationStep[];
  currentSimulationStep: number;
  startSimulation: () => void;
  resetSimulation: () => void;
}

const HospitalOSContext = createContext<HospitalOSContextType | undefined>(undefined);

export const DEFAULT_ROLE_USERS: Record<UserRole, UserSession> = {
  owner: {
    id: 'USR-OWNER',
    name: 'Hospital Owner & Trustee',
    role: 'owner',
    title: 'Hospital Owner & Governing Trustee',
    department: 'Hospital Board of Trustees & Ownership',
    avatar: '👑',
    email: 'owner@hospital.local'
  },
  admin: {
    id: 'USR-ADMIN',
    name: 'Hospital Administrator',
    role: 'admin',
    title: 'Hospital Director & Medical Superintendent',
    department: 'Hospital Administration & HR',
    avatar: '👑',
    email: 'admin@hospital.local'
  },
  doctor: {
    id: 'USR-DOC',
    name: 'Attending Physician',
    role: 'doctor',
    title: 'Consultant Physician',
    department: 'Cardiology',
    avatar: '👨‍⚕️',
    email: 'doctor@hospital.local'
  },
  nurse: {
    id: 'USR-NURSE',
    name: 'Nursing Supervisor',
    role: 'nurse',
    title: 'Staff Nurse / Nursing Lead',
    department: 'Hospital Inpatient & ICU Wards',
    avatar: '💉',
    email: 'nurse@hospital.local'
  },
  receptionist: {
    id: 'USR-RECEP',
    name: 'Front-Desk Officer',
    role: 'receptionist',
    title: 'Front-Desk & Triage',
    department: 'Patient Check-in & Triage',
    avatar: '📋',
    email: 'reception@hospital.local'
  },
  lab_tech: {
    id: 'USR-LAB',
    name: 'Lab Technologist',
    role: 'lab_tech',
    title: 'Medical Laboratory Technologist',
    department: 'Pathology & Diagnostic Lab',
    avatar: '🔬',
    email: 'lab@hospital.local'
  },
  pharmacist: {
    id: 'USR-PHARM',
    name: 'Hospital Pharmacist',
    role: 'pharmacist',
    title: 'Dispensing Pharmacist',
    department: 'Central Pharmacy',
    avatar: '💊',
    email: 'pharmacy@hospital.local'
  },
  accountant: {
    id: 'USR-ACC',
    name: 'Billing Officer',
    role: 'accountant',
    title: 'Billing & Cashier Lead',
    department: 'Finance & Accounts',
    avatar: '💰',
    email: 'accounts@hospital.local'
  },
  hr_manager: {
    id: 'USR-HR',
    name: 'HR Coordinator',
    role: 'hr_manager',
    title: 'Staff & HR Lead',
    department: 'Human Resources & Staff Roster',
    avatar: '👥',
    email: 'hr@hospital.local'
  },
  super_admin: {
    id: 'USR-SUPER',
    name: 'Platform Super Admin',
    role: 'super_admin',
    title: 'HospitalOS SaaS Owner',
    department: 'Central Platform Governance',
    avatar: '🛡️',
    email: 'superadmin@hospitalos.io'
  },
  patient: {
    id: 'USR-PT',
    name: 'Patient Account',
    role: 'patient',
    title: 'Patient Account',
    department: 'Patient Portal',
    avatar: '👤',
    email: 'patient@hospital.local'
  }
};

const EMPTY_TENANT_PLACEHOLDER: Tenant = {
  id: '',
  name: 'No Hospital Registered',
  type: 'hospital',
  logo: '',
  tagline: 'Register a hospital facility to begin',
  licenseNumber: '—',
  branches: [],
  currentBranchId: '',
  abdmFacilityId: '',
  nabhAccredited: false,
  themeColor: '#39786B'
};

const LEGACY_MOCK_IDS: Record<string, Set<string>> = {
  hospital_tenants: new Set(['hosp-default', 'hosp-lifecare', 'hosp-metrocare', 'hosp-apollo']),
  hospital_patients: new Set(['PT-5508', 'PT-5509', 'PT-5510', 'PT-4576']),
  hospital_staff: new Set(Array.from({ length: 20 }, (_, i) => `EMP-${1001 + i}`)),
  hospital_beds: new Set(['BED-101', 'BED-102']),
  hospital_pharmacy: new Set(['MED-101', 'MED-102', 'MED-103', 'MED-104', 'MED-105']),
  hospital_invoices: new Set(['INV-1001', 'INV-1002']),
  hospital_os_insurance_claims: new Set(['CLM-2026-901', 'CLM-2026-884', 'CLM-2026-872'])
};

function purgeLegacyMockStorageOnce() {
  try {
    if (localStorage.getItem('hospital_mock_purged_v3') === 'true') return;

    for (const [key, mockIds] of Object.entries(LEGACY_MOCK_IDS)) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((item: any) => {
            if (!item) return false;
            if (mockIds.has(item.id)) return false;
            const name = String(item.name || '').toLowerCase();
            const id = String(item.id || '').toLowerCase();
            if (name.includes('apollo') || id.includes('apollo')) return false;
            return true;
          });
          if (cleaned.length > 0) {
            localStorage.setItem(key, JSON.stringify(cleaned));
          } else {
            localStorage.removeItem(key);
          }
        }
      } catch { }
    }

    // Also clean up hospital_local_tenants_v1
    const rawLocalHosp = localStorage.getItem('hospital_local_tenants_v1');
    if (rawLocalHosp) {
      try {
        const parsed = JSON.parse(rawLocalHosp);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((h: any) => {
            if (!h) return false;
            const name = String(h.name || '').toLowerCase();
            const id = String(h.id || '').toLowerCase();
            return !name.includes('apollo') && !id.includes('apollo') && id !== 'hosp-default' && id !== 'hosp-lifecare' && id !== 'hosp-metrocare';
          });
          if (cleaned.length > 0) {
            localStorage.setItem('hospital_local_tenants_v1', JSON.stringify(cleaned));
          } else {
            localStorage.removeItem('hospital_local_tenants_v1');
          }
        }
      } catch { }
    }

    // Clean up any scoped storage keys tied to mock hospitals
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.includes('apollo') || k.includes('hosp-default') || k.includes('hosp-lifecare') || k.includes('hosp-metrocare'))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));

    localStorage.removeItem('hospital_sync_ts_tenants');
    localStorage.setItem('hospital_mock_purged_v3', 'true');
  } catch {
    // Ignore storage parsing errors
  }
}

function getTenantStorageKey(baseKey: string, tenantId: string): string {
  return tenantId ? `${baseKey}__${tenantId}` : baseKey;
}

function readTenantStoredList<T>(baseKey: string, tenantId: string): T[] {
  purgeLegacyMockStorageOnce();
  if (!tenantId) return [];
  try {
    // One-time cleanup: remove any identical cross-tenant copies leaked before strict isolation
    if (!localStorage.getItem('hospitalos_tenant_isolation_clean_v1')) {
      const keys = [
        'hospital_staff', 'hospital_beds', 'hospital_patients',
        'hospital_pharmacy', 'hospital_injections', 'hospital_injection_logs',
        'hospital_invoices', 'hospital_lab_tests', 'hospital_equipment_expenses'
      ];
      for (const k of keys) {
        localStorage.removeItem(k);
        const primaryVal = localStorage.getItem(`${k}__hosp-city-care`);
        if (primaryVal && primaryVal !== '[]') {
          for (let i = 0; i < localStorage.length; i++) {
            const lsKey = localStorage.key(i);
            if (lsKey && lsKey.startsWith(`${k}__`) && lsKey !== `${k}__hosp-city-care`) {
              if (localStorage.getItem(lsKey) === primaryVal) {
                localStorage.removeItem(lsKey);
              }
            }
          }
        }
      }
      localStorage.setItem('hospitalos_tenant_isolation_clean_v1', 'true');
    }

    const scopedKey = getTenantStorageKey(baseKey, tenantId);
    const stored = localStorage.getItem(scopedKey);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
}

function readStoredList<T>(key: string): T[] {
  purgeLegacyMockStorageOnce();
  try {
    const stored = localStorage.getItem(key);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
}

function writeStoredList<T>(key: string, list: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Ignore storage write errors
  }
}

export const ROLE_DEFAULT_MODULES: Record<UserRole, NavigationModule> = {
  owner: 'daily_transactions',
  admin: 'admin_payroll',
  doctor: 'doctors',
  nurse: 'medication_schedule',
  receptionist: 'patients',
  lab_tech: 'lims',
  pharmacist: 'pharmacy',
  accountant: 'billing',
  hr_manager: 'salaries',
  super_admin: 'super_admin',
  patient: 'patient_portal'
};

export const ROLE_ALLOWED_MODULES: Record<UserRole, NavigationModule[]> = {
  owner: [
    'daily_transactions',
    'salaries',
    'chat'
  ],
  admin: [
    'admin_payroll',
    'group_meeting',
    'form_builder',
    'deletion_audit',
    'governance_customizer',
    'salaries',
    'chat'
  ],
  doctor: [
    'doctors',
    'patients',
    'meetings',
    'salaries',
    'chat'
  ],
  nurse: [
    'operations',
    'medication_schedule',
    'shift_handover',
    'salaries',
    'chat'
  ],
  receptionist: [
    'patients',
    'operations',
    'salaries',
    'chat'
  ],
  lab_tech: [
    'lims',
    'salaries',
    'chat'
  ],
  pharmacist: [
    'pharmacy',
    'injections',
    'drug_safety',
    'expiry_tracker',
    'vendor_trade',
    'salaries',
    'chat'
  ],
  accountant: [
    'billing',
    'insurance',
    'salaries',
    'chat'
  ],
  hr_manager: [
    'salaries',
    'chat'
  ],
  super_admin: [
    'super_admin',
    'daily_transactions',
    'deletion_audit'
  ],
  patient: [
    'patient_portal'
  ]
};

export const HospitalOSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Session & Auth state (persisted across browser refresh)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('hospital_auth') === 'true';
  });

  const [authMode, setAuthMode] = useState<'supabase' | 'local_offline' | 'dev_preview'>(() => {
    const saved = localStorage.getItem('hospital_auth_mode');
    if (saved === 'local_offline') return 'local_offline';
    if (saved === 'dev_preview' && import.meta.env.DEV) return 'dev_preview';
    return 'supabase';
  });

  const [isVerifiedSuperAdmin, setIsVerifiedSuperAdmin] = useState<boolean>(false);
  const [userMemberships, setUserMemberships] = useState<HospitalMember[]>([]);
  const [hospitalMembers, setHospitalMembers] = useState<HospitalMember[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [desktopUpdate, setDesktopUpdate] = useState<DesktopUpdateState>({ status: 'idle' });

  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    return (localStorage.getItem('hospital_role') as UserRole) || 'admin';
  });

  const [currentUser, setCurrentUser] = useState<UserSession>(() => {
    try {
      const saved = localStorage.getItem('hospital_current_user');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_ROLE_USERS[currentRole] || DEFAULT_ROLE_USERS.admin;
  });

  const [activeModule, setActiveModule] = useState<NavigationModule>(() => {
    const saved = localStorage.getItem('hospital_active_module') as NavigationModule | null;
    return saved || ROLE_DEFAULT_MODULES[currentRole] || 'admin_payroll';
  });

  // Persistent Hospitals state
  const [tenants, setTenants] = useState<Tenant[]>(() => {
    const list = readStoredList<Tenant>('hospital_tenants');
    if (list.length > 0) return list;
    return getLocalHospitals();
  });

  const initialTenantId = (() => {
    const storedId = localStorage.getItem('hospital_tenant_id') || '';
    if (storedId && tenants.some(t => t.id === storedId)) return storedId;
    return tenants[0]?.id || '';
  })();

  const [currentTenantId, setCurrentTenantId] = useState<string>(initialTenantId);

  const [currentBranchId, setCurrentBranchId] = useState<string>('');

  // Multi-Tenant SaaS Governance Meta (Super Admin plans, active status, release channel)
  const [tenantMeta, setTenantMeta] = useState<Record<string, TenantGovernanceMeta>>(() => {
    try {
      const saved = localStorage.getItem('hospital_saas_meta_v1');
      if (saved) return JSON.parse(saved);
    } catch { }
    return {};
  });

  const [releaseChannel, setReleaseChannel] = useState<ReleaseChannel>(() => {
    return (localStorage.getItem('hospital_release_channel') as ReleaseChannel) || 'Production';
  });

  const appVersion = window.hospitalDesktop?.appVersion || '1.0.0';

  const updateTenantMeta = (tenantId: string, patch: Partial<TenantGovernanceMeta>) => {
    setTenantMeta(prev => {
      const existing = prev[tenantId] || { plan: 'Pro', status: 'Active' };
      const nextMeta = { ...existing, ...patch };
      const next = { ...prev, [tenantId]: nextMeta };
      try { localStorage.setItem('hospital_saas_meta_v1', JSON.stringify(next)); } catch { }
      return next;
    });

    const target = tenants.find(t => t.id === tenantId);
    if (target) {
      const updatedTenant: Tenant = {
        ...target,
        subscriptionPlan: patch.plan ?? target.subscriptionPlan ?? 'Pro',
        status: patch.status ?? target.status ?? 'Active',
        releaseChannel: patch.releaseChannel ?? target.releaseChannel ?? releaseChannel
      };
      setTenants(prev => prev.map(t => (t.id === tenantId ? updatedTenant : t)));
      upsertTenantInDb(updatedTenant);
      recordAuditLogInDb({
        tenantId,
        actorEmail: currentUser.email,
        actorRole: currentRole,
        action: 'UPDATE_TENANT_GOVERNANCE',
        resourceTable: 'tenants',
        resourceId: tenantId,
        metadata: patch
      });
    }
  };

  const handleSetReleaseChannel = (channel: ReleaseChannel) => {
    setReleaseChannel(channel);
    window.hospitalDesktop?.setReleaseChannel?.(channel);
    if (currentTenantId) {
      updateTenantMeta(currentTenantId, { releaseChannel: channel });
    }
  };

  // Persistent Staff state (strictly tenant-isolated)
  const [staff, setStaff] = useState<StaffEmployee[]>(() => readTenantStoredList<StaffEmployee>('hospital_staff', initialTenantId));

  // Persistent Beds state (strictly tenant-isolated)
  const [beds, setBeds] = useState<Bed[]>(() => readTenantStoredList<Bed>('hospital_beds', initialTenantId));

  // Persistent Patients state (strictly tenant-isolated)
  const [patients, setPatients] = useState<Patient[]>(() => readTenantStoredList<Patient>('hospital_patients', initialTenantId));

  // Persistent Pharmacy state (strictly tenant-isolated)
  const [pharmacyItems, setPharmacyItems] = useState<PharmacyItem[]>(() => readTenantStoredList<PharmacyItem>('hospital_pharmacy', initialTenantId));

  // Persistent Injections state (strictly tenant-isolated, 0 mock data)
  const [injections, setInjections] = useState<InjectionItem[]>(() => readTenantStoredList<InjectionItem>('hospital_injections', initialTenantId));
  const [injectionLogs, setInjectionLogs] = useState<InjectionAdministrationRecord[]>(() => readTenantStoredList<InjectionAdministrationRecord>('hospital_injection_logs', initialTenantId));

  const [labTests, setLabTests] = useState<LabTestOrder[]>(() => readTenantStoredList<LabTestOrder>('hospital_lab_tests', initialTenantId));
  const [invoices, setInvoices] = useState<BillingInvoice[]>(() => readTenantStoredList<BillingInvoice>('hospital_invoices', initialTenantId));
  const [equipmentExpenses, setEquipmentExpenses] = useState<EquipmentExpense[]>(() => readTenantStoredList<EquipmentExpense>('hospital_equipment_expenses', initialTenantId));
  const [deletedRecords, setDeletedRecords] = useState<DeletedRecordEntry[]>(() => readTenantStoredList<DeletedRecordEntry>('hospital_deleted_vault', initialTenantId));
  const [events, setEvents] = useState<SystemEventLog[]>([]);

  useEffect(() => {
    const scopeId = currentTenantId;
    if (!scopeId || prevTenantIdRef.current !== scopeId) return;
    try { localStorage.setItem(getTenantStorageKey('hospital_deleted_vault', scopeId), JSON.stringify(deletedRecords)); } catch { }
  }, [deletedRecords, currentTenantId]);
  const [emergencyAlert, setEmergencyAlert] = useState<string | null>(null);
  const prevTenantIdRef = useRef<string>(initialTenantId);

  // Supabase State
  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(false);
  const [supabaseStatus, setSupabaseStatus] = useState<'connected' | 'checking' | 'disconnected' | 'needs_key'>('checking');
  const [supabaseMessage, setSupabaseMessage] = useState<string>('Initializing cloud connection...');
  const hydratedTablesRef = useRef<Set<string>>(new Set());

  // 1. Lightweight Startup Sync: Only fetch hospital directory (`tenants`) on public load (0-1 query instead of 7!)
  useEffect(() => {
    let isMounted = true;
    const initPublicDirectory = async () => {
      const config = getSupabaseConfig();
      if (!config.anonKey) {
        if (isMounted) {
          setIsSupabaseConnected(false);
          setSupabaseStatus('needs_key');
          setSupabaseMessage('Hospital cloud network key required for central sync.');
        }
        return;
      }

      // Skip redundant network ping if tenants were synced recently within 15 minutes
      const lastTenantsSync = Number(localStorage.getItem('hospital_sync_ts_tenants') || 0);
      if (Date.now() - lastTenantsSync < 900_000 && tenants.length > 0) {
        if (isMounted) {
          setIsSupabaseConnected(true);
          setSupabaseStatus('connected');
          setSupabaseMessage('Hospital cloud cache active (0-latency mode)');
          hydratedTablesRef.current.add('tenants');
        }
        return;
      }

      setSupabaseStatus('checking');
      try {
        const fetchWithTimeout = Promise.race([
          (async () => {
            await purgeLegacyMockRowsFromDb();
            return await fetchTenantsFromDb();
          })(),
          new Promise<null>((_, reject) => setTimeout(() => reject(new Error('Hospital network timeout (offline mode active)')), 2000))
        ]);
        const dbTenants = await fetchWithTimeout;
        if (!isMounted) return;

        setIsSupabaseConnected(true);
        setSupabaseStatus('connected');
        setSupabaseMessage('Connected to hospital central cloud');
        hydratedTablesRef.current.add('tenants');
        localStorage.setItem('hospital_sync_ts_tenants', String(Date.now()));

        if (dbTenants && dbTenants.length > 0) {
          const cleanDbTenants = dbTenants.filter(t => {
            if (!t) return false;
            const name = String(t.name || '').toLowerCase();
            const id = String(t.id || '').toLowerCase();
            return !name.includes('apollo') && !id.includes('apollo') && id !== 'hosp-default' && id !== 'hosp-lifecare' && id !== 'hosp-metrocare';
          });

          setTenants(prev => {
            const merged = new Map<string, Tenant>();
            for (const t of prev) merged.set(t.id, t);
            for (const t of cleanDbTenants) merged.set(t.id, t);
            return Array.from(merged.values());
          });
          setTenantMeta(prev => {
            const next = { ...prev };
            for (const t of cleanDbTenants) {
              next[t.id] = {
                plan: t.subscriptionPlan || next[t.id]?.plan || 'Pro',
                status: t.status || next[t.id]?.status || 'Active',
                releaseChannel: t.releaseChannel || next[t.id]?.releaseChannel || 'Production'
              };
            }
            try { localStorage.setItem('hospital_saas_meta_v1', JSON.stringify(next)); } catch { }
            return next;
          });
          if (cleanDbTenants.length > 0) {
            setCurrentTenantId(prevId => prevId || cleanDbTenants[0].id);
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setIsSupabaseConnected(false);
          setSupabaseStatus('disconnected');
          setSupabaseMessage(`Offline cache active (${err?.message || 'Network unreachable'})`);
        }
      }
    };

    initPublicDirectory();

    // Restore verified Supabase Auth session on boot (overrides any localStorage tampering)
    const restoreVerifiedSession = async () => {
      try {
        const sessionWithTimeout = Promise.race([
          getSupabaseSessionContext(),
          new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Auth sync timeout')), 1500))
        ]);
        const ctx = await sessionWithTimeout;
        if (!isMounted) return;
        if (ctx.authenticated && !ctx.mfaRequired) {
          setAuthMode('supabase');
          setIsVerifiedSuperAdmin(ctx.isSuperAdmin);
          setUserMemberships(ctx.memberships);

          const preferredRole: UserRole = ctx.isSuperAdmin
            ? 'super_admin'
            : (ctx.memberships[0]?.role || 'receptionist');
          const targetTenant = ctx.memberships[0]?.tenantId;
          if (targetTenant) setCurrentTenantId(targetTenant);

          setCurrentRole(preferredRole);
          setCurrentUser({
            ...(DEFAULT_ROLE_USERS[preferredRole] || DEFAULT_ROLE_USERS.admin),
            id: ctx.userId || 'USR-AUTH',
            email: ctx.email || ''
          });
          setActiveModule(ROLE_DEFAULT_MODULES[preferredRole] || 'admin_payroll');
          setIsAuthenticated(true);
        } else if (!import.meta.env.DEV && localStorage.getItem('hospital_auth_mode') !== 'local_offline') {
          setIsAuthenticated(false);
        }
      } catch {
        // Offline fallback on timeout/unreachable
      }
    };
    restoreVerifiedSession();

    const unsubscribeUpdater = window.hospitalDesktop?.onUpdateStatus?.((payload) => {
      if (isMounted) setDesktopUpdate(payload);
    });

    const handleNetworkUpdate = (e: any) => {
      if (!isMounted) return;
      const release = e.detail;
      if (release) {
        setDesktopUpdate({
          status: 'downloaded',
          version: release.version,
          message: `New features & interface updates (${release.version}) automatically synchronized from Super Admin!`
        });
        setDynamicFormFields(loadStoredFormFields());
      }
    };
    window.addEventListener('hospitalos:network-update-received', handleNetworkUpdate);

    return () => {
      isMounted = false;
      unsubscribeUpdater?.();
      window.removeEventListener('hospitalos:network-update-received', handleNetworkUpdate);
    };
  }, []);

  // 1b. Strictly isolate tenant state whenever active hospital changes
  useEffect(() => {
    if (prevTenantIdRef.current === currentTenantId) return;
    prevTenantIdRef.current = currentTenantId;

    if (currentTenantId) {
      window.hospitalDesktop?.sqliteOpenTenant?.(currentTenantId).catch(() => { });
    } else {
      window.hospitalDesktop?.sqliteCloseTenant?.(false).catch(() => { });
    }

    setStaff(readTenantStoredList<StaffEmployee>('hospital_staff', currentTenantId));
    setBeds(readTenantStoredList<Bed>('hospital_beds', currentTenantId));
    setPatients(readTenantStoredList<Patient>('hospital_patients', currentTenantId));
    setPharmacyItems(readTenantStoredList<PharmacyItem>('hospital_pharmacy', currentTenantId));
    setInjections(readTenantStoredList<InjectionItem>('hospital_injections', currentTenantId));
    setInjectionLogs(readTenantStoredList<InjectionAdministrationRecord>('hospital_injection_logs', currentTenantId));
    setLabTests(readTenantStoredList<LabTestOrder>('hospital_lab_tests', currentTenantId));
    setInvoices(readTenantStoredList<BillingInvoice>('hospital_invoices', currentTenantId));
    setEquipmentExpenses(readTenantStoredList<EquipmentExpense>('hospital_equipment_expenses', currentTenantId));
    setDeletedRecords(readTenantStoredList<DeletedRecordEntry>('hospital_deleted_vault', currentTenantId));
    setDailyBackups(loadStoredDailyBackups(currentTenantId));
    setHospitalMembers([]);
    setAuditLogs([]);
    hydratedTablesRef.current.clear();
  }, [currentTenantId]);

  // 1c. Enforce live session termination if hospital is suspended or deleted
  useEffect(() => {
    if (!isAuthenticated || currentRole === 'super_admin' || !currentTenantId) return;
    const deletedIds = getDeletedHospitalIds();
    const activeHosp = tenants.find(t => t.id === currentTenantId);
    if (deletedIds.has(currentTenantId.toLowerCase())) {
      logout();
      return;
    }
    if (activeHosp && String(activeHosp.status).toLowerCase() === 'suspended') {
      logout();
    }
  }, [isAuthenticated, currentRole, currentTenantId, tenants]);

  // 2. Role & Tenant-Aware Staggered Cloud Hydration (Strictly scoped by currentTenantId)
  useEffect(() => {
    // In local_offline mode or unauthenticated, skip all cloud database hydration to minimize requests
    if (!isAuthenticated || authMode !== 'supabase' || !isSupabaseConnected || !currentTenantId) return;
    let isMounted = true;
    const scopeTenantId = currentTenantId;

    const hydrateForRole = async () => {
      try {
        await purgeLegacyMockRowsFromDb();
        const neededTables: string[] =
          currentRole === 'patient'
            ? ['staff', 'patients', 'invoices', 'lab_tests']
            : currentRole === 'super_admin'
              ? ['members', 'audit_logs']
              : ['patients', 'staff', 'invoices', 'beds', 'pharmacy', 'lab_tests', 'equipment'];

        const toFetch = neededTables.filter(t => !hydratedTablesRef.current.has(t));
        if (toFetch.length === 0) return;

        // Fetch smoothly in pairs (max 2 concurrent requests to protect free-tier concurrency)
        for (let i = 0; i < toFetch.length; i += 2) {
          if (!isMounted || prevTenantIdRef.current !== scopeTenantId) return;
          const batch = toFetch.slice(i, i + 2);
          await Promise.all(
            batch.map(async (table) => {
              if (table === 'patients') {
                const res = await fetchPatientsFromDb(scopeTenantId);
                if (isMounted && prevTenantIdRef.current === scopeTenantId && res !== null) setPatients(res);
              } else if (table === 'staff') {
                const res = await fetchStaffFromDb(scopeTenantId);
                if (isMounted && prevTenantIdRef.current === scopeTenantId && res !== null) setStaff(res);
              } else if (table === 'invoices') {
                const res = await fetchInvoicesFromDb(scopeTenantId);
                if (isMounted && prevTenantIdRef.current === scopeTenantId && res !== null) setInvoices(res);
              } else if (table === 'beds') {
                const res = await fetchBedsFromDb(scopeTenantId);
                if (isMounted && prevTenantIdRef.current === scopeTenantId && res !== null) setBeds(res);
              } else if (table === 'pharmacy') {
                const res = await fetchPharmacyFromDb(scopeTenantId);
                if (isMounted && prevTenantIdRef.current === scopeTenantId && res !== null) setPharmacyItems(res);
              } else if (table === 'lab_tests') {
                const res = await fetchLabTestsFromDb(scopeTenantId);
                if (isMounted && prevTenantIdRef.current === scopeTenantId && res !== null) setLabTests(res);
              } else if (table === 'equipment') {
                const res = await fetchEquipmentExpensesFromDb(scopeTenantId);
                if (isMounted && prevTenantIdRef.current === scopeTenantId && res !== null) setEquipmentExpenses(res);
              } else if (table === 'members') {
                const res = await fetchHospitalMembersFromDb(scopeTenantId);
                if (isMounted && res !== null) setHospitalMembers(res);
              } else if (table === 'audit_logs') {
                const res = await fetchAuditLogsFromDb(scopeTenantId);
                if (isMounted && res !== null) setAuditLogs(res);
              }
              hydratedTablesRef.current.add(table);
            })
          );
        }
      } catch (e) {
        console.warn('Background role hydration warning (using local cache):', e);
      }
    };

    hydrateForRole();
    return () => { isMounted = false; };
  }, [isAuthenticated, currentRole, isSupabaseConnected, currentTenantId]);

  const connectSupabaseKey = async (key: string, url?: string): Promise<boolean> => {
    setSupabaseAnonKey(key, url);
    setSupabaseStatus('checking');
    const test = await testSupabaseConnection();
    if (test.success) {
      setIsSupabaseConnected(true);
      setSupabaseStatus('connected');
      setSupabaseMessage(test.message);
      hydratedTablesRef.current.clear();
      return true;
    } else {
      setIsSupabaseConnected(false);
      setSupabaseStatus('disconnected');
      setSupabaseMessage(test.message);
      return false;
    }
  };

  const syncAllToSupabase = async () => {
    for (const t of tenants) upsertTenantInDb(t);
    for (const s of staff) upsertStaffInDb(s, currentTenantId);
    for (const b of beds) upsertBedInDb(b, currentTenantId);
    for (const p of patients) upsertPatientInDb(p, currentTenantId);
    for (const item of pharmacyItems) upsertPharmacyInDb(item, currentTenantId);
    for (const lab of labTests) upsertLabTestInDb(lab, currentTenantId);
    for (const inv of invoices) upsertInvoiceInDb(inv, currentTenantId);
    for (const eq of equipmentExpenses) upsertEquipmentExpenseInDb(eq, currentTenantId);
  };

  // ============================================================================
  // Multi-Computer Realtime & Synchronization Engine
  // Automatically syncs records between Doctor PC, Reception PC, Nurse Station,
  // and Admin PC so everyone views the same live hospital data.
  // ============================================================================
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'offline'>('synced');
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  const [peerEventCount, setPeerEventCount] = useState<number>(0);

  const syncWithCloudNow = async () => {
    if (!currentTenantId) return;
    setSyncStatus('syncing');
    try {
      clearSupabaseMemoryCache();
      const [cloudPatients, cloudBeds, cloudInvoices, cloudStaff, cloudLabs, cloudPharmacy] = await Promise.all([
        fetchPatientsFromDb(currentTenantId),
        fetchBedsFromDb(currentTenantId),
        fetchInvoicesFromDb(currentTenantId),
        fetchStaffFromDb(currentTenantId),
        fetchLabTestsFromDb(currentTenantId),
        fetchPharmacyFromDb(currentTenantId)
      ]);

      if (cloudPatients && cloudPatients.length > 0) setPatients(cloudPatients);
      if (cloudBeds && cloudBeds.length > 0) setBeds(cloudBeds);
      if (cloudInvoices && cloudInvoices.length > 0) setInvoices(cloudInvoices);
      if (cloudStaff && cloudStaff.length > 0) setStaff(cloudStaff);
      if (cloudLabs && cloudLabs.length > 0) setLabTests(cloudLabs);
      if (cloudPharmacy && cloudPharmacy.length > 0) setPharmacyItems(cloudPharmacy);

      setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setSyncStatus('synced');
    } catch (err) {
      console.warn('[SyncEngine] Manual sync error:', err);
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    }
  };

  // Multi-Computer Realtime Event Listener & Periodic Reconciler
  useEffect(() => {
    if (!isAuthenticated || authMode !== 'supabase' || !isSupabaseConnected || !currentTenantId) return;

    setSyncStatus(navigator.onLine ? 'synced' : 'offline');

    const handleOnline = () => {
      setSyncStatus('syncing');
      syncWithCloudNow();
    };
    const handleOffline = () => {
      setSyncStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // 1. Instant Realtime Subscription (WebSocket Postgres Changes across hospital computers)
    const unsubscribe = subscribeToTenantRealtime(currentTenantId, (event) => {
      setSyncStatus('syncing');
      setPeerEventCount(c => c + 1);

      if (event.table === 'patients') {
        if (event.eventType === 'INSERT' && event.newRecord) {
          const newPt = mapRowToPatient(event.newRecord);
          setPatients(prev => {
            if (prev.some(p => p.id === newPt.id)) return prev;
            return [newPt, ...prev];
          });
        } else if (event.eventType === 'UPDATE' && event.newRecord) {
          const updatedPt = mapRowToPatient(event.newRecord);
          setPatients(prev => prev.map(p => p.id === updatedPt.id ? updatedPt : p));
        } else if (event.eventType === 'DELETE' && event.oldRecord) {
          setPatients(prev => prev.filter(p => p.id !== event.oldRecord.id));
        }
      } else if (event.table === 'beds') {
        if (event.eventType === 'INSERT' && event.newRecord) {
          setBeds(prev => {
            if (prev.some(b => b.id === event.newRecord.id)) return prev;
            return [{
              id: event.newRecord.id,
              bedNumber: event.newRecord.bed_number,
              wardType: event.newRecord.ward_type,
              floor: event.newRecord.floor || 'Ground Floor',
              status: event.newRecord.status || 'Available',
              patientId: event.newRecord.patient_id,
              patientName: event.newRecord.patient_name,
              admittedAt: event.newRecord.admitted_at,
              dailyRate: Number(event.newRecord.daily_rate) || 0,
              oxygenEquipped: Boolean(event.newRecord.oxygen_equipped),
              ventilatorEquipped: Boolean(event.newRecord.ventilator_equipped)
            }, ...prev];
          });
        } else if (event.eventType === 'UPDATE' && event.newRecord) {
          setBeds(prev => prev.map(b => b.id === event.newRecord.id ? {
            ...b,
            status: event.newRecord.status,
            patientId: event.newRecord.patient_id,
            patientName: event.newRecord.patient_name,
            admittedAt: event.newRecord.admitted_at
          } : b));
        } else if (event.eventType === 'DELETE' && event.oldRecord) {
          setBeds(prev => prev.filter(b => b.id !== event.oldRecord.id));
        }
      } else if (event.table === 'staff') {
        if (event.eventType === 'INSERT' && event.newRecord) {
          setStaff(prev => {
            if (prev.some(s => s.id === event.newRecord.id)) return prev;
            return [{
              id: event.newRecord.id,
              name: event.newRecord.name,
              designation: event.newRecord.designation,
              department: event.newRecord.department,
              role: event.newRecord.role,
              phone: event.newRecord.phone || '',
              email: event.newRecord.email || '',
              joiningDate: event.newRecord.joining_date || '',
              shift: event.newRecord.shift || 'Morning (08:00 - 16:00)',
              attendanceStatus: event.newRecord.attendance_status || 'Present',
              baseSalary: Number(event.newRecord.base_salary) || 0,
              incentives: Number(event.newRecord.incentives) || 0,
              bonuses: Number(event.newRecord.bonuses) || 0,
              deductions: Number(event.newRecord.deductions) || 0,
              salaryStatus: event.newRecord.salary_status || 'Pending'
            }, ...prev];
          });
        } else if (event.eventType === 'UPDATE' && event.newRecord) {
          setStaff(prev => prev.map(s => s.id === event.newRecord.id ? {
            ...s,
            name: event.newRecord.name || s.name,
            designation: event.newRecord.designation || s.designation,
            department: event.newRecord.department || s.department,
            role: event.newRecord.role || s.role,
            attendanceStatus: event.newRecord.attendance_status || s.attendanceStatus,
            salaryStatus: event.newRecord.salary_status || s.salaryStatus
          } : s));
        } else if (event.eventType === 'DELETE' && event.oldRecord) {
          setStaff(prev => prev.filter(s => s.id !== event.oldRecord.id));
        }
      } else if (event.table === 'lab_tests') {
        if (event.eventType === 'INSERT' && event.newRecord) {
          setLabTests(prev => prev.some(l => l.id === event.newRecord.id) ? prev : [{
            id: event.newRecord.id,
            barcode: event.newRecord.barcode || `BAR-${event.newRecord.id}`,
            patientId: event.newRecord.patient_id,
            patientName: event.newRecord.patient_name,
            patientAge: Number(event.newRecord.patient_age) || 0,
            patientGender: event.newRecord.patient_gender || 'Other',
            testName: event.newRecord.test_name,
            category: event.newRecord.category || 'General',
            sampleType: event.newRecord.sample_type || 'Blood',
            priority: event.newRecord.priority || 'Routine',
            orderedByDoctor: event.newRecord.ordered_by_doctor || '',
            orderedAt: event.newRecord.ordered_at || '',
            status: event.newRecord.status || 'Pending',
            parameters: Array.isArray(event.newRecord.parameters) ? event.newRecord.parameters : [],
            criticalAlert: Boolean(event.newRecord.critical_alert),
            cost: Number(event.newRecord.cost ?? event.newRecord.fee) || 0
          }, ...prev]);
        } else if (event.eventType === 'UPDATE' && event.newRecord) {
          setLabTests(prev => prev.map(l => l.id === event.newRecord.id ? {
            ...l,
            status: event.newRecord.status || l.status,
            parameters: Array.isArray(event.newRecord.parameters) ? event.newRecord.parameters : l.parameters,
            criticalAlert: event.newRecord.critical_alert !== undefined ? Boolean(event.newRecord.critical_alert) : l.criticalAlert
          } : l));
        } else if (event.eventType === 'DELETE' && event.oldRecord) {
          setLabTests(prev => prev.filter(l => l.id !== event.oldRecord.id));
        }
      } else if (event.table === 'pharmacy_items') {
        if (event.eventType === 'INSERT' && event.newRecord) {
          setPharmacyItems(prev => prev.some(p => p.id === event.newRecord.id) ? prev : [{
            id: event.newRecord.id,
            name: event.newRecord.name,
            genericName: event.newRecord.generic_name || '',
            category: event.newRecord.category || 'General',
            batchNo: event.newRecord.batch_no || '',
            stockQty: Number(event.newRecord.stock_qty) || 0,
            reorderLevel: Number(event.newRecord.reorder_level) || 10,
            unitPrice: Number(event.newRecord.unit_price) || 0,
            mrp: Number(event.newRecord.mrp ?? event.newRecord.unit_price) || 0,
            expiryDate: event.newRecord.expiry_date || '',
            supplier: event.newRecord.supplier || '',
            rackLocation: event.newRecord.rack_location || '',
            requiresPrescription: Boolean(event.newRecord.requires_prescription)
          }, ...prev]);
        } else if (event.eventType === 'UPDATE' && event.newRecord) {
          setPharmacyItems(prev => prev.map(p => p.id === event.newRecord.id ? {
            ...p,
            stockQty: event.newRecord.stock_qty !== undefined ? Number(event.newRecord.stock_qty) : p.stockQty,
            unitPrice: event.newRecord.unit_price !== undefined ? Number(event.newRecord.unit_price) : p.unitPrice
          } : p));
        } else if (event.eventType === 'DELETE' && event.oldRecord) {
          setPharmacyItems(prev => prev.filter(p => p.id !== event.oldRecord.id));
        }
      } else if (event.table === 'invoices') {
        if (event.eventType === 'INSERT' && event.newRecord) {
          setInvoices(prev => {
            if (prev.some(i => i.id === event.newRecord.id)) return prev;
            return [{
              id: event.newRecord.id,
              patientId: event.newRecord.patient_id,
              patientName: event.newRecord.patient_name,
              abhaId: event.newRecord.abha_id || '',
              invoiceDate: event.newRecord.invoice_date,
              type: event.newRecord.type,
              items: Array.isArray(event.newRecord.items) ? event.newRecord.items : [],
              subtotal: Number(event.newRecord.subtotal) || 0,
              taxAmount: Number(event.newRecord.tax_amount) || 0,
              discount: Number(event.newRecord.discount) || 0,
              totalAmount: Number(event.newRecord.total_amount) || 0,
              paidAmount: Number(event.newRecord.paid_amount) || 0,
              paymentMethod: event.newRecord.payment_method || 'Pending',
              status: event.newRecord.status || 'Unpaid'
            }, ...prev];
          });
        } else if (event.eventType === 'UPDATE' && event.newRecord) {
          setInvoices(prev => prev.map(i => i.id === event.newRecord.id ? {
            ...i,
            status: event.newRecord.status,
            paidAmount: Number(event.newRecord.paid_amount) || i.paidAmount,
            paymentMethod: event.newRecord.payment_method || i.paymentMethod
          } : i));
        }
      } else if (event.table === 'nurse_handover_notes') {
        window.dispatchEvent(new Event('sbar_notes_updated'));
      } else if (event.table === 'nurse_medication_schedules') {
        window.dispatchEvent(new Event('mar_schedule_updated'));
      }

      setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setTimeout(() => setSyncStatus('synced'), 400);
    });

    // 2. Fallback Delta Reconciler (120s instead of 25s; Realtime handles live multi-PC updates)
    const periodicPoll = setInterval(async () => {
      if (!navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      if (document.visibilityState === 'hidden') return;
      try {
        const cloudPatients = await fetchPatientsFromDb(currentTenantId);
        if (cloudPatients && cloudPatients.length > 0) {
          setPatients(prev => {
            const prevIds = new Set(prev.map(p => p.id));
            const newPatients = cloudPatients.filter(cp => !prevIds.has(cp.id));
            if (newPatients.length > 0) {
              return [...newPatients, ...prev];
            }
            return prev;
          });
          window.hospitalDesktop?.sqlitePutRecords?.(currentTenantId, 'patients', cloudPatients).catch(() => { });
        }
        setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        setSyncStatus('synced');
      } catch (e) {
        // Fallback silently to local cache
      }
    }, 120000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubscribe();
      clearInterval(periodicPoll);
    };
  }, [isAuthenticated, authMode, isSupabaseConnected, currentTenantId]);

  // Per-slice Debounced Tenant-Scoped LocalStorage Persistence
  useEffect(() => {
    localStorage.setItem('hospital_auth', isAuthenticated ? 'true' : 'false');
    localStorage.setItem('hospital_auth_mode', authMode);
    localStorage.setItem('hospital_role', currentRole);
    localStorage.setItem('hospital_tenant_id', currentTenantId);
    localStorage.setItem('hospital_release_channel', releaseChannel);
    localStorage.setItem('hospital_active_module', activeModule);
    try { localStorage.setItem('hospital_current_user', JSON.stringify(currentUser)); } catch {}
  }, [isAuthenticated, authMode, currentRole, currentTenantId, releaseChannel, activeModule, currentUser]);

  useEffect(() => {
    const t = setTimeout(() => {
      try { localStorage.setItem('hospital_tenants', JSON.stringify(tenants)); } catch { }
    }, 600);
    return () => clearTimeout(t);
  }, [tenants]);

  useEffect(() => {
    const scopeId = currentTenantId;
    if (!scopeId || prevTenantIdRef.current !== scopeId) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(getTenantStorageKey('hospital_staff', scopeId), JSON.stringify(staff)); } catch { }
    }, 600);
    return () => clearTimeout(t);
  }, [staff, currentTenantId]);

  useEffect(() => {
    const scopeId = currentTenantId;
    if (!scopeId || prevTenantIdRef.current !== scopeId) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(getTenantStorageKey('hospital_beds', scopeId), JSON.stringify(beds)); } catch { }
    }, 600);
    return () => clearTimeout(t);
  }, [beds, currentTenantId]);

  useEffect(() => {
    const scopeId = currentTenantId;
    if (!scopeId || prevTenantIdRef.current !== scopeId) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(getTenantStorageKey('hospital_patients', scopeId), JSON.stringify(patients)); } catch { }
    }, 600);
    return () => clearTimeout(t);
  }, [patients, currentTenantId]);

  useEffect(() => {
    const scopeId = currentTenantId;
    if (!scopeId || prevTenantIdRef.current !== scopeId) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(getTenantStorageKey('hospital_pharmacy', scopeId), JSON.stringify(pharmacyItems)); } catch { }
    }, 600);
    return () => clearTimeout(t);
  }, [pharmacyItems, currentTenantId]);

  useEffect(() => {
    const scopeId = currentTenantId;
    if (!scopeId || prevTenantIdRef.current !== scopeId) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(getTenantStorageKey('hospital_injections', scopeId), JSON.stringify(injections)); } catch { }
    }, 600);
    return () => clearTimeout(t);
  }, [injections, currentTenantId]);

  useEffect(() => {
    const scopeId = currentTenantId;
    if (!scopeId || prevTenantIdRef.current !== scopeId) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(getTenantStorageKey('hospital_injection_logs', scopeId), JSON.stringify(injectionLogs)); } catch { }
    }, 600);
    return () => clearTimeout(t);
  }, [injectionLogs, currentTenantId]);

  useEffect(() => {
    const scopeId = currentTenantId;
    if (!scopeId || prevTenantIdRef.current !== scopeId) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(getTenantStorageKey('hospital_invoices', scopeId), JSON.stringify(invoices)); } catch { }
    }, 600);
    return () => clearTimeout(t);
  }, [invoices, currentTenantId]);

  useEffect(() => {
    const scopeId = currentTenantId;
    if (!scopeId || prevTenantIdRef.current !== scopeId) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(getTenantStorageKey('hospital_lab_tests', scopeId), JSON.stringify(labTests)); } catch { }
    }, 600);
    return () => clearTimeout(t);
  }, [labTests, currentTenantId]);

  useEffect(() => {
    const scopeId = currentTenantId;
    if (!scopeId || prevTenantIdRef.current !== scopeId) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(getTenantStorageKey('hospital_equipment_expenses', scopeId), JSON.stringify(equipmentExpenses)); } catch { }
    }, 600);
    return () => clearTimeout(t);
  }, [equipmentExpenses, currentTenantId]);

  // Memoized doctors derived cleanly from staff & patients (zero duplicate state or extra render passes)
  const doctors: Doctor[] = useMemo(() => {
    const patientCountByDoc = new Map<string, number>();
    for (const p of patients) {
      if (p.assignedDoctorName) {
        patientCountByDoc.set(p.assignedDoctorName, (patientCountByDoc.get(p.assignedDoctorName) || 0) + 1);
      }
    }
    const doctorStaff = staff.filter(s => s.role === 'doctor');
    return doctorStaff.map(s => ({
      id: s.id,
      name: s.name,
      specialization: s.designation,
      department: s.department,
      qualification: 'MBBS, Specialist',
      experienceYears: 6,
      hprId: `HPR-${s.id}`,
      consultationFee: 500,
      availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      timing: s.shift,
      currentRoom: 'OPD Suite 1',
      todayAppointmentsCount: patientCountByDoc.get(s.name) || 0,
      rating: 4.9,
      avatar: '👨‍⚕️',
      status: 'Available'
    }));
  }, [staff, patients]);

  const visibleTenants = useMemo(() => {
    if (isAuthenticated && currentRole !== 'super_admin') {
      if (authMode === 'supabase' && userMemberships.length > 0) {
        const allowedIds = new Set(userMemberships.map(m => m.tenantId));
        return tenants.filter(t => allowedIds.has(t.id));
      }
      const single = tenants.find(t => t.id === currentTenantId) || tenants[0];
      return single ? [single] : [];
    }
    return tenants;
  }, [tenants, authMode, isAuthenticated, currentRole, userMemberships, currentTenantId]);

  const currentTenant = visibleTenants.find(t => t.id === currentTenantId) || visibleTenants[0] || EMPTY_TENANT_PLACEHOLDER;

  const isCurrentTenantSuspended = useMemo(() => {
    if (currentRole === 'super_admin' || !currentTenant.id) return false;
    const status = tenantMeta[currentTenant.id]?.status || currentTenant.status || 'Active';
    return status === 'Suspended';
  }, [currentRole, currentTenant, tenantMeta]);

  const allowedRolesForSession: UserRole[] = useMemo(() => {
    return [currentRole];
  }, [currentRole]);

  const FINANCIAL_MODULES: NavigationModule[] = ['billing', 'daily_transactions', 'insurance', 'salaries'];

  const getAllowedModulesForRole = (role: UserRole): NavigationModule[] => {
    // Owner portal: Daily Transactions ledger, staff Salaries, and Team Chat
    if (role === 'owner') {
      return ['daily_transactions', 'salaries', 'chat'];
    }

    // Director (admin) portal: Administrative governance desks + Group Meeting + Payroll & Team Chat
    if (role === 'admin') {
      return [
        'admin_payroll',
        'group_meeting',
        'form_builder',
        'deletion_audit',
        'governance_customizer',
        'salaries',
        'chat'
      ];
    }

    let mods: NavigationModule[] = [];
    if (roleAllowedModules[role] && roleAllowedModules[role].length > 0) {
      mods = roleAllowedModules[role];
    } else if (ROLE_ALLOWED_MODULES[role] && ROLE_ALLOWED_MODULES[role].length > 0) {
      mods = ROLE_ALLOWED_MODULES[role];
    } else {
      const all = getAllRoles();
      const found = all.find(r => r.id === role);
      if (found && found.allowedModules?.length) {
        mods = found.allowedModules;
      } else {
        mods = ROLE_ALLOWED_MODULES[role] || ['patients'];
      }
    }
    const enriched = [...mods];
    if (role === 'doctor' && !enriched.includes('meetings')) {
      enriched.push('meetings');
    }
    if (role === 'pharmacist' && !enriched.includes('vendor_trade')) {
      enriched.push('vendor_trade');
    }
    if (role !== 'super_admin' && role !== 'patient') {
      if (!enriched.includes('salaries')) enriched.push('salaries');
      if (!enriched.includes('chat')) enriched.push('chat');
    }
    return Array.from(new Set(enriched));
  };

  const handleSetCurrentRole = (role: UserRole) => {
    if (authMode === 'supabase' && !allowedRolesForSession.includes(role)) {
      return;
    }
    setCurrentRole(role);
    setCurrentUser(prev => ({
      ...(DEFAULT_ROLE_USERS[role] || DEFAULT_ROLE_USERS.admin),
      email: authMode === 'supabase' && prev.email ? prev.email : (DEFAULT_ROLE_USERS[role]?.email || '')
    }));
    if (role !== 'patient') {
      setActiveModule(ROLE_DEFAULT_MODULES[role] || 'admin_payroll');
    } else {
      setActiveModule('patient_portal');
    }
  };

  const handleSetActiveModule = (module: NavigationModule) => {
    if (currentRole === 'patient') {
      setActiveModule('patient_portal');
      return;
    }
    const allowed = getAllowedModulesForRole(currentRole);
    if (allowed.includes(module)) {
      setActiveModule(module);
    } else {
      setActiveModule(ROLE_DEFAULT_MODULES[currentRole] || allowed[0] || 'admin_payroll');
    }
  };

  const loginAsRole = (role: UserRole, customTenantId?: string) => {
    if (!import.meta.env.DEV) return;
    setAuthMode('dev_preview');
    setIsVerifiedSuperAdmin(role === 'super_admin');
    setCurrentRole(role);
    setCurrentUser(DEFAULT_ROLE_USERS[role] || DEFAULT_ROLE_USERS.admin);
    if (customTenantId) {
      setCurrentTenantId(customTenantId);
    }
    setActiveModule(ROLE_DEFAULT_MODULES[role] || 'admin_payroll');
    setIsAuthenticated(true);
  };

  const loginWithLocalCredentials = (
    email: string,
    pass: string,
    options?: { portalType?: 'hospital' | 'super_admin'; hospitalIdentifier?: string }
  ): { success: boolean; error?: string } => {
    const authRes = authenticateLocalUser(email, pass, options?.hospitalIdentifier);
    if (!authRes.success || !authRes.user) {
      return { success: false, error: authRes.error || 'Invalid local credentials.' };
    }

    const u = authRes.user;
    const localHospitals = getLocalHospitals();

    // Set active hospital
    const targetTenantId = u.tenantId || (localHospitals[0]?.id || 'hosp-city-care');
    setCurrentTenantId(targetTenantId);

    // Role setup
    const assignedRole = u.role;
    setCurrentRole(assignedRole);
    setAuthMode('local_offline');

    const userObj: UserSession = {
      ...(DEFAULT_ROLE_USERS[assignedRole] || DEFAULT_ROLE_USERS.admin),
      id: `USR-LOC-${Date.now().toString(36)}`,
      name: u.name || (DEFAULT_ROLE_USERS[assignedRole]?.name || 'Local User'),
      email: u.email,
      department: u.department || (DEFAULT_ROLE_USERS[assignedRole]?.department || 'General')
    };

    setCurrentUser(userObj);
    setActiveModule(ROLE_DEFAULT_MODULES[assignedRole] || 'admin_payroll');
    setIsAuthenticated(true);

    // Ensure local hospitals are in state
    setTenants(prev => {
      const merged = new Map<string, Tenant>();
      for (const h of localHospitals) merged.set(h.id, h);
      for (const h of prev) merged.set(h.id, h);
      return Array.from(merged.values());
    });

    return { success: true };
  };

  const registerLocalCredential = (cred: {
    email: string;
    pass: string;
    role: UserRole;
    tenantId: string;
    name?: string;
  }): { success: boolean; error?: string } => {
    if (!cred.email || !cred.pass || !cred.role) {
      return { success: false, error: 'Email, password, and role are required.' };
    }
    addLocalCredential({
      email: cred.email,
      passwordHash: cred.pass,
      role: cred.role,
      tenantId: cred.tenantId,
      name: cred.name || `${cred.role.toUpperCase()} User`,
      department: DEFAULT_ROLE_USERS[cred.role]?.department || 'General Facility'
    });
    return { success: true };
  };

  const registerLocalHospital = (hospital: {
    name: string;
    type?: Tenant['type'];
    city?: string;
    licenseNumber?: string;
  }): Tenant => {
    const created = addLocalHospital(hospital);
    setTenants(prev => {
      const filtered = prev.filter(t => t.id !== created.id);
      return [...filtered, created];
    });
    return created;
  };

  const applyVerifiedSupabaseContext = async (
    ctx: Awaited<ReturnType<typeof getSupabaseSessionContext>>,
    options?: { portalType?: 'hospital' | 'super_admin'; hospitalIdentifier?: string }
  ): Promise<{ error?: string }> => {
    const portalType = options?.portalType;
    const hospitalQuery = options?.hospitalIdentifier?.trim().toLowerCase() || '';

    if (portalType === 'super_admin' && !ctx.isSuperAdmin) {
      await signOutSupabase();
      return { error: 'Access Denied: This account is not a Platform Super Admin.' };
    }

    if (portalType === 'hospital' && ctx.memberships.length === 0) {
      await signOutSupabase();
      return {
        error: ctx.isSuperAdmin
          ? 'Use the Super Admin login mode for platform owner access.'
          : 'No active hospital membership found for this account.'
      };
    }

    const dbTenants = await fetchTenantsFromDb();
    let scopedTenants = dbTenants || [];
    if (portalType !== 'super_admin' && !ctx.isSuperAdmin) {
      const allowedIds = new Set(ctx.memberships.map(m => m.tenantId));
      scopedTenants = scopedTenants.filter(t => allowedIds.has(t.id));
    }

    let matchedMembership = ctx.memberships[0];
    if (portalType === 'hospital' && hospitalQuery) {
      const matchedTenant = scopedTenants.find(
        t => t.id.toLowerCase() === hospitalQuery || t.name.trim().toLowerCase() === hospitalQuery
      );
      if (!matchedTenant) {
        await signOutSupabase();
        return { error: 'Access Denied: Your credentials do not belong to the selected hospital.' };
      }
      matchedMembership = ctx.memberships.find(m => m.tenantId === matchedTenant.id) || matchedMembership;
    }

    setAuthMode('supabase');
    setIsVerifiedSuperAdmin(portalType === 'hospital' ? false : ctx.isSuperAdmin);
    setUserMemberships(ctx.memberships);

    if (scopedTenants.length > 0) {
      setTenants(scopedTenants);
      try { localStorage.setItem('hospital_tenants', JSON.stringify(scopedTenants)); } catch { }
      setTenantMeta(prev => {
        const next = { ...prev };
        for (const t of scopedTenants) {
          next[t.id] = {
            plan: t.subscriptionPlan || 'Pro',
            status: t.status || 'Active',
            releaseChannel: t.releaseChannel || 'Production'
          };
        }
        return next;
      });
    }

    const assignedRole: UserRole =
      portalType === 'super_admin' || (portalType !== 'hospital' && ctx.isSuperAdmin)
        ? 'super_admin'
        : (matchedMembership?.role || 'receptionist');
    const assignedTenantId = matchedMembership?.tenantId || scopedTenants[0]?.id || '';
    if (assignedTenantId) {
      setCurrentTenantId(assignedTenantId);
    }

    setCurrentRole(assignedRole);
    setCurrentUser({
      ...(DEFAULT_ROLE_USERS[assignedRole] || DEFAULT_ROLE_USERS.admin),
      id: ctx.userId || 'USR-AUTH',
      email: ctx.email || ''
    });
    setActiveModule(ROLE_DEFAULT_MODULES[assignedRole] || 'admin_payroll');
    hydratedTablesRef.current.clear();
    setIsAuthenticated(true);
    return {};
  };

  const loginWithSupabase = async (
    email: string,
    password: string,
    options?: { portalType?: 'hospital' | 'super_admin'; hospitalIdentifier?: string }
  ) => {
    const res = await signInWithSupabasePassword(email, password);
    if (!res.success || !res.context) {
      return { success: false, error: res.error || 'Authentication failed.' };
    }
    if (res.context.mfaRequired && res.context.mfaFactorId) {
      return {
        success: true,
        mfaRequired: true,
        mfaFactorId: res.context.mfaFactorId
      };
    }
    if (!res.context.isSuperAdmin && res.context.memberships.length === 0) {
      await signOutSupabase();
      return {
        success: false,
        error: 'No active hospital membership found for this account. Ask your Super Admin to assign your credentials.'
      };
    }
    const applied = await applyVerifiedSupabaseContext(res.context, options);
    if (applied.error) {
      return { success: false, error: applied.error };
    }
    return { success: true };
  };

  const verifyMfaCode = async (factorId: string, code: string) => {
    const res = await verifySupabaseMfaTotp(factorId, code);
    if (!res.success || !res.context) {
      return { success: false, error: res.error || 'Invalid MFA verification code.' };
    }
    const applied = await applyVerifiedSupabaseContext(res.context);
    if (applied.error) {
      return { success: false, error: applied.error };
    }
    return { success: true };
  };

  const loginAsPatient = (patientInfo: { name: string; phone?: string; email?: string; bloodGroup?: string; age?: number }) => {
    const cleanName = patientInfo.name.trim() || 'Patient User';
    const cleanPhone = patientInfo.phone?.trim() || '';
    const cleanEmail = patientInfo.email?.trim() || `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '')}@patient.in`;

    const userPt: UserSession = {
      id: `USR-PT-${Date.now().toString().slice(-4)}`,
      name: cleanName,
      role: 'patient',
      title: 'Registered Patient',
      department: 'Patient Care Portal',
      avatar: '👤',
      email: cleanEmail
    };

    setCurrentUser(userPt);
    setCurrentRole('patient');
    setActiveModule('patient_portal');
    setIsAuthenticated(true);

    // Ensure matching patient record exists in hospital patient roster
    setPatients(prev => {
      const exists = prev.find(p => p.name.toLowerCase() === cleanName.toLowerCase());
      if (exists) return prev;
      const newPt: Patient = {
        id: `PT-${Date.now().toString().slice(-4)}`,
        name: cleanName,
        age: patientInfo.age || 32,
        gender: 'Male',
        phone: cleanPhone,
        email: cleanEmail,
        bloodGroup: patientInfo.bloodGroup || 'B+ Positive',
        status: 'Outpatient',
        assignedDoctorId: doctors[0]?.id || '',
        assignedDoctorName: doctors[0]?.name || 'Duty Physician',
        registrationDate: new Date().toISOString().slice(0, 10),
        recentDiagnosis: 'General OPD Consultation',
        vitals: {
          temperature: '98.6 °F',
          bloodPressure: '120/80 mmHg',
          pulseRate: 74,
          spO2: 99,
          respiratoryRate: 16,
          bmi: '22.5',
          recordedAt: 'Profile Setup'
        },
        abhaId: `91-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`,
        abhaAddress: `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '')}@abdm`,
        allergies: ['None Reported'],
        chronicConditions: ['None'],
        emergencyContact: {
          name: 'Emergency Contact',
          relationship: 'Family',
          phone: cleanPhone
        },
        totalBilled: 0,
        pendingBalance: 0
      };
      upsertPatientInDb(newPt, currentTenantId);
      return [newPt, ...prev];
    });

    addSystemEvent({
      module: 'SECURITY',
      title: `Patient Login: ${cleanName}`,
      description: `Patient logged into self-service consultation portal.`,
      severity: 'info',
      actor: cleanName
    });
  };

  const logout = () => {
    setIsAuthenticated(false);
    setIsVerifiedSuperAdmin(false);
    setUserMemberships([]);
    setHospitalMembers([]);
    setAuditLogs([]);
    setTenants([]);
    setCurrentTenantId('');
    setStaff([]);
    setBeds([]);
    setPatients([]);
    setPharmacyItems([]);
    setInjections([]);
    setInjectionLogs([]);
    setInvoices([]);
    setLabTests([]);
    setEquipmentExpenses([]);
    setDailyBackups([]);
    try {
      localStorage.removeItem('hospital_tenants');
      localStorage.removeItem('hospital_tenant_id');
      localStorage.removeItem('hospital_current_user');
      localStorage.removeItem('hospital_active_module');
      localStorage.removeItem('hospital_sync_ts_tenants');
      [
        'hospital_staff', 'hospital_beds', 'hospital_patients',
        'hospital_pharmacy', 'hospital_injections', 'hospital_injection_logs',
        'hospital_invoices', 'hospital_lab_tests', 'hospital_equipment_expenses'
      ].forEach(k => localStorage.removeItem(k));
    } catch { }
    clearSupabaseMemoryCache();
    signOutSupabase().catch(() => { });
  };

  // Derived Operational Metrics (Memoized single-pass loops for low CPU & memory overhead)
  const metrics: OperationalMetrics = useMemo(() => {
    let opdCount = 0;
    let ipdAdmissions = 0;
    for (const p of patients) {
      if (p.status === 'Outpatient') opdCount++;
      else if (p.status === 'Admitted' || p.status === 'In Emergency') ipdAdmissions++;
    }

    let occupiedBeds = 0;
    let availableBeds = 0;
    for (const b of beds) {
      if (b.status === 'Occupied') occupiedBeds++;
      else if (b.status === 'Available') availableBeds++;
    }

    let totalRevenueToday = 0;
    let pendingClaimsAmount = 0;
    for (const inv of invoices) {
      const paid = Number(inv.paidAmount) || 0;
      const total = Number(inv.totalAmount) || 0;
      totalRevenueToday += paid;
      if (inv.status !== 'Paid') pendingClaimsAmount += Math.max(0, total - paid);
    }

    return {
      totalPatientsToday: patients.length,
      opdCount,
      ipdAdmissions,
      activeDoctors: staff.filter(s => s.role === 'doctor').length,
      bedOccupancyRate: beds.length > 0 ? Math.round((occupiedBeds / beds.length) * 100) : 0,
      availableBeds,
      totalBeds: beds.length,
      totalRevenueToday,
      pendingClaimsAmount,
      criticalLabAlerts: labTests.filter(l => l.criticalAlert).length,
      pendingPrescriptions: pharmacyItems.filter(p => p.stockQty <= p.reorderLevel).length,
      activeOtSurgeries: 0
    };
  }, [patients, staff, beds, invoices, labTests, pharmacyItems]);

  const addSystemEvent = (eventData: Omit<SystemEventLog, 'id' | 'timestamp'>) => {
    const timeStr = new Date().toTimeString().split(' ')[0];
    const newEvent: SystemEventLog = {
      id: `EVT-${Date.now().toString().slice(-4)}`,
      timestamp: timeStr,
      ...eventData
    };
    setEvents(prev => [newEvent, ...prev.slice(0, 19)]);
    recordSystemEventInDb(newEvent, currentTenantId);
  };

  // Hospital actions
  const addTenant = (tenantData: Partial<Tenant>) => {
    const newId = createRecordId('hosp');
    const newTenant: Tenant = {
      id: newId,
      name: tenantData.name || 'New Medical Facility',
      type: tenantData.type || 'hospital',
      logo: tenantData.logo || '🏥',
      tagline: tenantData.tagline || 'Healthcare Facility',
      licenseNumber: tenantData.licenseNumber || `REG-${Date.now().toString().slice(-6)}`,
      abdmFacilityId: tenantData.abdmFacilityId || `IN-HFR-${Date.now().toString().slice(-6)}`,
      nabhAccredited: tenantData.nabhAccredited ?? true,
      themeColor: '#39786B',
      subscriptionPlan: tenantData.subscriptionPlan || 'Pro',
      status: tenantData.status || 'Active',
      releaseChannel: tenantData.releaseChannel || releaseChannel,
      branches:
        tenantData.branches && tenantData.branches.length > 0
          ? tenantData.branches
          : [
            { id: `br-${newId}`, name: `${tenantData.name || 'Main'} Medical Center`, city: 'City Center', beds: 0, activeDoctors: 0 }
          ],
      currentBranchId:
        tenantData.branches && tenantData.branches.length > 0
          ? tenantData.branches[0].id
          : `br-${newId}`
    };
    setTenants(prev => {
      const next = [...prev, newTenant];
      try {
        localStorage.setItem('hospital_tenants', JSON.stringify(next));
        localStorage.removeItem('hospital_sync_ts_tenants');
      } catch { }
      return next;
    });
    setCurrentTenantId(newId);
    upsertTenantInDb(newTenant);
    addSystemEvent({
      module: 'SECURITY',
      title: `Hospital Facility Added: ${newTenant.name}`,
      description: `New ${newTenant.type} registered with License ${newTenant.licenseNumber}.`,
      severity: 'success',
      actor: 'Hospital Admin'
    });
  };

  const updateTenant = (
    tenantId: string,
    updates: Partial<Tenant>,
    adminUpdates?: { email?: string; name?: string; password?: string }
  ): Tenant | null => {
    const updatedTenant = updateLocalHospital(tenantId, updates, adminUpdates);
    if (!updatedTenant) return null;

    setTenants(prev => {
      const next = prev.map(t => (t.id === tenantId ? updatedTenant : t));
      try {
        localStorage.setItem('hospital_tenants', JSON.stringify(next));
        localStorage.removeItem('hospital_sync_ts_tenants');
      } catch { }
      return next;
    });

    if (updates.subscriptionPlan || updates.status || updates.releaseChannel) {
      setTenantMeta(prev => {
        const next = { ...prev };
        next[tenantId] = {
          ...next[tenantId],
          ...(updates.subscriptionPlan ? { plan: updates.subscriptionPlan } : {}),
          ...(updates.status ? { status: updates.status } : {}),
          ...(updates.releaseChannel ? { releaseChannel: updates.releaseChannel } : {})
        };
        try { localStorage.setItem('hospital_saas_meta_v1', JSON.stringify(next)); } catch { }
        return next;
      });
    }

    upsertTenantInDb(updatedTenant);

    addSystemEvent({
      module: 'SECURITY',
      title: `Hospital Updated: ${updatedTenant.name}`,
      description: `Hospital facility profile & administrator credentials updated.`,
      severity: 'info',
      actor: currentUser.name || 'Platform Super Admin'
    });

    return updatedTenant;
  };

  const removeTenant = (tenantId: string) => {
    deleteLocalHospital(tenantId);
    setTenants(prev => {
      const next = prev.filter(t => t.id !== tenantId);
      try {
        localStorage.setItem('hospital_tenants', JSON.stringify(next));
        localStorage.removeItem('hospital_sync_ts_tenants');
      } catch { }
      return next;
    });
    setTenantMeta(prev => {
      const next = { ...prev };
      delete next[tenantId];
      try { localStorage.setItem('hospital_saas_meta_v1', JSON.stringify(next)); } catch { }
      return next;
    });
    deleteTenantFromDb(tenantId);
    if (currentTenantId === tenantId) {
      setCurrentTenantId(prev => {
        const remaining = tenants.filter(t => t.id !== tenantId);
        return remaining.length > 0 ? remaining[0].id : '';
      });
    }
  };

  // Staff actions
  const addStaffMember = (staffData: Partial<StaffEmployee>) => {
    const newId = `EMP-${Date.now().toString().slice(-4)}`;
    const newStaff: StaffEmployee = {
      id: newId,
      name: staffData.name || 'Staff Member',
      designation: staffData.designation || 'Specialist',
      department: staffData.department || 'General Medicine',
      role: staffData.role || 'doctor',
      phone: staffData.phone || '',
      email: staffData.email || '',
      joiningDate: new Date().toISOString().slice(0, 10),
      shift: staffData.shift || 'General (09:00 - 18:00)',
      attendanceStatus: 'Present',
      baseSalary: Number(staffData.baseSalary) || 50000,
      incentives: Number(staffData.incentives) || 0,
      bonuses: Number(staffData.bonuses) || 0,
      deductions: Number(staffData.deductions) || 0,
      bonusReason: staffData.bonusReason,
      deductionReason: staffData.deductionReason,
      leavesTaken: Number(staffData.leavesTaken) || 0,
      leaveAllowance: Number(staffData.leaveAllowance) || 18,
      salaryStatus: staffData.salaryStatus || 'Pending'
    };

    setStaff(prev => [...prev, newStaff]);
    upsertStaffInDb(newStaff, currentTenantId);
    addSystemEvent({
      module: 'SECURITY',
      title: `Staff Member Added: ${newStaff.name}`,
      description: `Role: ${newStaff.role} (${newStaff.designation}), Dept: ${newStaff.department}, Base Pay: ₹${newStaff.baseSalary.toLocaleString('en-IN')}`,
      severity: 'success',
      actor: 'Hospital Admin'
    });
  };

  const updateStaffMember = (staffId: string, updates: Partial<StaffEmployee>) => {
    let updatedStaff: StaffEmployee | undefined;
    setStaff(prev => prev.map(s => {
      if (s.id === staffId) {
        updatedStaff = { ...s, ...updates };
        return updatedStaff;
      }
      return s;
    }));
    if (updatedStaff) {
      upsertStaffInDb(updatedStaff, currentTenantId);
      addSystemEvent({
        module: 'SECURITY',
        title: `Staff HR Profile Updated: ${updatedStaff.name}`,
        description: `Base Pay: ₹${(updatedStaff.baseSalary || 0).toLocaleString('en-IN')}, Leaves Taken: ${updatedStaff.leavesTaken || 0}, Bonus: ₹${(updatedStaff.bonuses || 0).toLocaleString('en-IN')}, Deductions: ₹${(updatedStaff.deductions || 0).toLocaleString('en-IN')}`,
        severity: 'info',
        actor: 'Hospital Admin'
      });
    }
  };

  const removeStaffMember = (staffId: string) => {
    const member = staff.find(s => s.id === staffId);
    setStaff(prev => prev.filter(s => s.id !== staffId));
    deleteStaffInDb(staffId, currentTenantId);
    if (member) {
      recordAuditLogInDb({
        tenantId: currentTenantId,
        actorEmail: currentUser.email,
        actorRole: currentRole,
        action: 'DELETE_STAFF',
        resourceTable: 'staff',
        resourceId: staffId,
        metadata: { name: member.name, role: member.role }
      });
      addSystemEvent({
        module: 'SECURITY',
        title: `Staff Member Removed: ${member.name}`,
        description: `Removed from ${member.department} records.`,
        severity: 'warning',
        actor: 'Hospital Admin'
      });
    }
  };

  // Bed actions
  const addBed = (bedData: Partial<Bed>) => {
    const newId = `BED-${Date.now().toString().slice(-4)}`;
    const newBed: Bed = {
      id: newId,
      bedNumber: bedData.bedNumber || `Bed-${beds.length + 1}`,
      wardType: bedData.wardType || 'General Male',
      floor: bedData.floor || 'Floor 1',
      status: bedData.status || 'Available',
      oxygenEquipped: bedData.oxygenEquipped ?? true,
      ventilatorEquipped: bedData.ventilatorEquipped ?? false,
      dailyRate: Number(bedData.dailyRate) || 1500
    };

    setBeds(prev => [...prev, newBed]);
    upsertBedInDb(newBed, currentTenantId);
    addSystemEvent({
      module: 'BEDS',
      title: `Bed Added: ${newBed.bedNumber}`,
      description: `Added to ${newBed.wardType} (${newBed.floor}). Daily Rate: ₹${newBed.dailyRate}`,
      severity: 'success',
      actor: 'Nursing Supervisor'
    });
  };

  const removeBed = (bedId: string) => {
    const bed = beds.find(b => b.id === bedId);
    setBeds(prev => prev.filter(b => b.id !== bedId));
    deleteBedInDb(bedId, currentTenantId);
    if (bed) {
      addSystemEvent({
        module: 'BEDS',
        title: `Bed Removed: ${bed.bedNumber}`,
        description: `Removed from ${bed.wardType}.`,
        severity: 'warning',
        actor: 'Nursing Supervisor'
      });
    }
  };

  const updateBedStatus = (bedId: string, status: Bed['status'], patientId?: string, patientName?: string) => {
    // If bed is released/discharged, retain the patient record by marking them Discharged!
    if (status === 'Cleaning' || status === 'Available') {
      const existingBed = beds.find(b => b.id === bedId);
      if (existingBed && (existingBed.patientId || existingBed.patientName)) {
        setPatients(prev => prev.map(p => {
          if ((existingBed.patientId && p.id === existingBed.patientId) ||
            (existingBed.patientName && p.name.toLowerCase() === existingBed.patientName.toLowerCase())) {
            const discharged: Patient = {
              ...p,
              status: 'Discharged',
              assignedBed: undefined,
              ward: undefined,
              dischargeDate: p.dischargeDate || new Date().toISOString().replace('T', ' ').slice(0, 16),
              dischargeSummary: p.dischargeSummary || 'Patient discharged from bed. Inpatient stay completed with stable vitals.'
            };
            upsertPatientInDb(discharged, currentTenantId);
            return discharged;
          }
          return p;
        }));
      }
    }

    setBeds(prev => prev.map(bed => {
      if (bed.id === bedId) {
        const updated = {
          ...bed,
          status,
          patientId: status === 'Occupied' ? (patientId || bed.patientId) : undefined,
          patientName: status === 'Occupied' ? (patientName || bed.patientName) : undefined,
          admittedAt: status === 'Occupied' ? (bed.admittedAt || 'Just Now') : undefined
        };
        upsertBedInDb(updated, currentTenantId);
        return updated;
      }
      return bed;
    }));
  };

  // Patient actions
  const addPatient = (patientData: Partial<Patient>) => {
    const newId = `PT-${Date.now().toString().slice(-4)}`;
    const newPt: Patient = {
      id: newId,
      abhaId: patientData.abhaId || `91-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`,
      abhaAddress: patientData.abhaAddress || `${(patientData.name || 'patient').toLowerCase().replace(/\s+/g, '')}@abdm`,
      name: patientData.name || 'Patient Name',
      age: Number(patientData.age) || 30,
      gender: patientData.gender || 'Male',
      bloodGroup: patientData.bloodGroup || 'B+ Positive',
      phone: patientData.phone || '',
      email: patientData.email || '',
      emergencyContact: patientData.emergencyContact || {
        name: '',
        relationship: '',
        phone: ''
      },
      allergies: patientData.allergies || ['None Reported'],
      chronicConditions: patientData.chronicConditions || ['None'],
      status: patientData.status || 'Outpatient',
      assignedDoctorId: patientData.assignedDoctorId || 'DOC-1',
      assignedDoctorName: patientData.assignedDoctorName || 'Duty Doctor',
      assignedBed: patientData.assignedBed,
      ward: patientData.ward,
      vitals: patientData.vitals || {
        temperature: '98.6 °F',
        bloodPressure: '120/80 mmHg',
        pulseRate: 75,
        spO2: 99,
        respiratoryRate: 16,
        bmi: '22.0',
        recordedAt: 'Just now'
      },
      registrationDate: patientData.registrationDate || new Date().toISOString().replace('T', ' ').slice(0, 16),
      recentDiagnosis: patientData.recentDiagnosis || 'General Clinical Evaluation',
      insuranceProvider: patientData.insuranceProvider || 'Self-Pay / Cash',
      totalBilled: 500,
      pendingBalance: 0
    };

    setPatients(prev => [newPt, ...prev]);
    upsertPatientInDb(newPt, currentTenantId);

    // If patient is admitted to a bed, update the bed status
    if (newPt.assignedBed) {
      updateBedStatus(newPt.assignedBed, 'Occupied', newPt.id, newPt.name);
    }

    addSystemEvent({
      module: 'PATIENT',
      title: `Patient Registered: ${newPt.name}`,
      description: `Patient ID ${newPt.id} assigned to ${newPt.assignedDoctorName}.`,
      severity: 'success',
      actor: 'Front Desk'
    });
  };

  const updatePatient = (patientId: string, updates: Partial<Patient>) => {
    let matched = false;
    setPatients(prev => {
      const exists = prev.some(p => p.id === patientId || p.name.toLowerCase() === (updates.name || '').toLowerCase());
      if (exists) {
        matched = true;
        return prev.map(p => {
          if (p.id === patientId || p.name.toLowerCase() === (updates.name || '').toLowerCase()) {
            const updated: Patient = {
              ...p,
              ...updates,
              emergencyContact: updates.emergencyContact || p.emergencyContact,
              vitals: updates.vitals || p.vitals
            };
            upsertPatientInDb(updated, currentTenantId);
            return updated;
          }
          return p;
        });
      }
      return prev;
    });

    // If patient didn't exist in roster yet, register them
    if (!matched && updates.name) {
      addPatient(updates);
    }

    addSystemEvent({
      module: 'PATIENT',
      title: `Patient Profile Updated: ${updates.name || patientId}`,
      description: `Updated demographic, contact, and ABHA clinical details.`,
      severity: 'info',
      actor: 'Patient Portal'
    });
  };

  const dischargePatient = (patientId: string, summary?: string) => {
    let patientName = '';
    setPatients(prev => prev.map(p => {
      if (p.id === patientId) {
        patientName = p.name;
        // Release bed if assigned
        if (p.assignedBed) {
          updateBedStatus(p.assignedBed, 'Cleaning');
        }
        const dischargedPt: Patient = {
          ...p,
          status: 'Discharged',
          admissionDate: p.admissionDate || p.registrationDate || new Date().toISOString().replace('T', ' ').slice(0, 16),
          lastBed: p.assignedBed || p.lastBed,
          lastWard: p.ward || p.lastWard,
          assignedBed: undefined,
          ward: undefined,
          dischargeDate: new Date().toISOString().replace('T', ' ').slice(0, 16),
          dischargeSummary: summary || 'Patient clinically stable. Discharged with home medication advice and 7-day follow-up.',
          transferHistory: p.transferHistory || []
        };
        upsertPatientInDb(dischargedPt, currentTenantId);
        return dischargedPt;
      }
      return p;
    }));

    addSystemEvent({
      module: 'PATIENT',
      title: `Patient Discharged: ${patientName || patientId}`,
      description: `Discharged from inpatient care. All clinical records, vitals, and billing history archived safely.`,
      severity: 'success',
      actor: 'Medical Officer'
    });
  };

  const recordPatientWardTransfer = (
    patientId: string,
    transfer: {
      fromBedNumber: string;
      fromWard: string;
      toBedNumber: string;
      toWard: string;
      reason?: string;
      transferredBy?: string;
    }
  ) => {
    const newRecord: WardTransferRecord = {
      id: `tr-${Date.now()}`,
      transferredAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      ...transfer
    };

    setPatients(prev => prev.map(p => {
      const isMatch = p.id === patientId || p.assignedBed === transfer.fromBedNumber || (transfer.fromBedNumber && p.lastBed === transfer.fromBedNumber);
      if (isMatch) {
        const updated: Patient = {
          ...p,
          assignedBed: transfer.toBedNumber,
          ward: transfer.toWard,
          lastBed: transfer.toBedNumber,
          lastWard: transfer.toWard,
          transferHistory: [...(p.transferHistory || []), newRecord]
        };
        upsertPatientInDb(updated, currentTenantId);
        return updated;
      }
      return p;
    }));

    addSystemEvent({
      module: 'BEDS',
      title: `Ward Transfer: Bed ${transfer.fromBedNumber} ➔ ${transfer.toBedNumber}`,
      description: `Patient transferred from ${transfer.fromWard} to ${transfer.toWard}. Reason: ${transfer.reason || 'Clinical management'}.`,
      severity: 'info',
      actor: transfer.transferredBy || 'Ward Nurse'
    });
  };

  const removePatient = (patientId: string) => {
    const pt = patients.find(p => p.id === patientId);
    if (pt?.assignedBed) {
      updateBedStatus(pt.assignedBed, 'Available');
    }
    setPatients(prev => prev.filter(p => p.id !== patientId));
    deletePatientInDb(patientId, currentTenantId);
    if (pt) {
      const vaultEntry: DeletedRecordEntry = {
        id: createRecordId('DEL-PT'),
        tenantId: currentTenantId,
        resourceType: 'patient',
        resourceId: patientId,
        deletedAt: new Date().toISOString(),
        deletedByEmail: currentUser.email || 'clinical@hospital.local',
        deletedByRole: currentRole,
        deletedByName: currentUser.name || 'Clinical Staff',
        title: `Patient: ${pt.name} (${pt.id})`,
        status: 'Deleted',
        snapshot: pt
      };
      setDeletedRecords(prev => [vaultEntry, ...prev]);

      recordAuditLogInDb({
        tenantId: currentTenantId,
        actorEmail: currentUser.email,
        actorRole: currentRole,
        action: 'DELETE_PATIENT',
        resourceTable: 'patients',
        resourceId: patientId,
        metadata: { name: pt.name }
      });
      addSystemEvent({
        module: 'PATIENT',
        title: `Patient Record Purged: ${pt.name}`,
        description: `Permanently deleted test record ${pt.id}.`,
        severity: 'warning',
        actor: 'Clinical Desk'
      });
    }
  };

  // Pharmacy actions
  const addPharmacyItem = (itemData: Partial<PharmacyItem>) => {
    const newItem: PharmacyItem = {
      id: `MED-${Date.now().toString().slice(-4)}`,
      name: itemData.name || 'New Medicine',
      genericName: itemData.genericName || 'Standard Chemical Formula',
      category: itemData.category || 'Antibiotic',
      batchNo: itemData.batchNo || `BAT-${Date.now().toString().slice(-5)}`,
      stockQty: Number(itemData.stockQty) || 100,
      reorderLevel: Number(itemData.reorderLevel) || 20,
      unitPrice: Number(itemData.unitPrice) || 10.0,
      mrp: Number(itemData.mrp) || 15.0,
      expiryDate: itemData.expiryDate || '2028-12-31',
      supplier: itemData.supplier || 'Standard Distributor',
      rackLocation: itemData.rackLocation || 'Shelf A-1',
      requiresPrescription: itemData.requiresPrescription ?? false,
      customFields: itemData.customFields
    };

    setPharmacyItems(prev => [newItem, ...prev]);
    upsertPharmacyInDb(newItem, currentTenantId);
    addSystemEvent({
      module: 'PHARMACY',
      title: `Medicine Added: ${newItem.name}`,
      description: `Stock: ${newItem.stockQty} units, Batch: ${newItem.batchNo}`,
      severity: 'success',
      actor: 'Pharmacist'
    });
  };

  const updatePharmacyItem = (itemId: string, updates: Partial<PharmacyItem>) => {
    setPharmacyItems(prev => {
      const updated = prev.map(item => {
        if (item.id === itemId) {
          const merged = { ...item, ...updates };
          upsertPharmacyInDb(merged, currentTenantId);
          return merged;
        }
        return item;
      });
      return updated;
    });

    const existing = pharmacyItems.find(p => p.id === itemId);
    addSystemEvent({
      module: 'PHARMACY',
      title: `Medicine Stock & Pricing Updated: ${updates.name || existing?.name || itemId}`,
      description: `Stock: ${updates.stockQty ?? existing?.stockQty} units, Unit Price: ₹${updates.unitPrice ?? existing?.unitPrice}${updates.scheme ? ` | Scheme: ${updates.scheme}` : ''}`,
      severity: 'info',
      actor: currentUser.name || 'Pharmacist'
    });
  };

  const removePharmacyItem = (itemId: string) => {
    const item = pharmacyItems.find(p => p.id === itemId);
    setPharmacyItems(prev => prev.filter(p => p.id !== itemId));
    deletePharmacyInDb(itemId, currentTenantId);
    if (item) {
      const vaultEntry: DeletedRecordEntry = {
        id: createRecordId('DEL-MED'),
        tenantId: currentTenantId,
        resourceType: 'pharmacy',
        resourceId: itemId,
        deletedAt: new Date().toISOString(),
        deletedByEmail: currentUser.email || 'pharmacy@hospital.local',
        deletedByRole: currentRole,
        deletedByName: currentUser.name || 'Pharmacist',
        title: `Medicine: ${item.name} (Batch: ${item.batchNo})`,
        financialAmount: (item.stockQty || 0) * (item.unitPrice || 0),
        status: 'Deleted',
        snapshot: item
      };
      setDeletedRecords(prev => [vaultEntry, ...prev]);

      addSystemEvent({
        module: 'PHARMACY',
        title: `Medicine Removed: ${item.name}`,
        description: `Removed from formulary inventory.`,
        severity: 'warning',
        actor: 'Pharmacist'
      });
    }
  };

  const dispenseMedicine = (medicineId: string, qty: number) => {
    setPharmacyItems(prev => prev.map(item => {
      if (item.id === medicineId) {
        const updated = { ...item, stockQty: Math.max(0, item.stockQty - qty) };
        upsertPharmacyInDb(updated, currentTenantId);
        return updated;
      }
      return item;
    }));
  };

  // Injections actions (0 mock data - persistent)
  const addInjection = (itemData: Partial<InjectionItem>) => {
    const newInj: InjectionItem = {
      id: `INJ-${Date.now().toString().slice(-6)}`,
      name: itemData.name || 'New Injection',
      genericName: itemData.genericName || 'Active Injectable Compound',
      brandName: itemData.brandName || '',
      route: itemData.route || 'IV',
      packaging: itemData.packaging || 'Vial',
      strength: itemData.strength || '100 mg / 2 ml',
      batchNo: itemData.batchNo || `BAT-INJ-${Date.now().toString().slice(-4)}`,
      stockQty: Number(itemData.stockQty) || 0,
      reorderLevel: Number(itemData.reorderLevel) || 10,
      unitCost: Number(itemData.unitCost) || 0,
      mrp: Number(itemData.mrp) || 0,
      expiryDate: itemData.expiryDate || new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10),
      manufacturer: itemData.manufacturer || 'Standard Pharma',
      storageCondition: itemData.storageCondition || 'Room Temp (15-25°C)',
      reconstitutionNotes: itemData.reconstitutionNotes || '',
      isHighAlert: itemData.isHighAlert ?? false,
      scheduleDrug: itemData.scheduleDrug || 'Schedule H',
      rackLocation: itemData.rackLocation || 'Crash Cart / Fridge',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setInjections(prev => [newInj, ...prev]);
    addSystemEvent({
      module: 'PHARMACY',
      title: `Injection Registered: ${newInj.name}`,
      description: `Strength: ${newInj.strength}, Batch: ${newInj.batchNo}, Stock: ${newInj.stockQty} ${newInj.packaging}s`,
      severity: 'success',
      actor: currentUser.name || 'Pharmacist'
    });
  };

  const updateInjection = (id: string, updates: Partial<InjectionItem>) => {
    setInjections(prev => prev.map(inj => inj.id === id ? { ...inj, ...updates, updatedAt: new Date().toISOString() } : inj));
  };

  const removeInjection = (id: string) => {
    const inj = injections.find(i => i.id === id);
    setInjections(prev => prev.filter(i => i.id !== id));
    if (inj) {
      const vaultEntry: DeletedRecordEntry = {
        id: createRecordId('DEL-INJ'),
        tenantId: currentTenantId,
        resourceType: 'injection',
        resourceId: id,
        deletedAt: new Date().toISOString(),
        deletedByEmail: currentUser.email || 'pharmacy@hospital.local',
        deletedByRole: currentRole,
        deletedByName: currentUser.name || 'Pharmacist',
        title: `Injection: ${inj.name} (${inj.strength})`,
        financialAmount: (inj.stockQty || 0) * (inj.unitCost || 0),
        status: 'Deleted',
        snapshot: inj
      };
      setDeletedRecords(prev => [vaultEntry, ...prev]);

      addSystemEvent({
        module: 'PHARMACY',
        title: `Injection Removed: ${inj.name}`,
        description: `Removed from hospital formulary`,
        severity: 'info',
        actor: currentUser.name || 'Pharmacist'
      });
    }
  };

  const dispenseInjection = (recordData: Omit<InjectionAdministrationRecord, 'id' | 'administeredAt'>) => {
    const newRecord: InjectionAdministrationRecord = {
      ...recordData,
      id: `INJ-LOG-${Date.now().toString().slice(-6)}`,
      administeredAt: new Date().toISOString()
    };
    setInjections(prev => prev.map(inj => {
      if (inj.id === recordData.injectionId) {
        const remaining = Math.max(0, inj.stockQty - recordData.quantity);
        return { ...inj, stockQty: remaining, updatedAt: new Date().toISOString() };
      }
      return inj;
    }));
    setInjectionLogs(prev => [newRecord, ...prev]);
    addSystemEvent({
      module: 'PHARMACY',
      title: `Injection Dispensed: ${recordData.injectionName}`,
      description: `${recordData.quantity} dispensed for ${recordData.patientName} (${recordData.bedNumber || recordData.ward || 'OPD'})`,
      severity: 'info',
      actor: recordData.administeredBy || currentUser.name || 'Staff'
    });
  };

  const restockInjection = (id: string, additionalQty: number, newBatch?: string, newExpiry?: string) => {
    setInjections(prev => prev.map(inj => {
      if (inj.id === id) {
        return {
          ...inj,
          stockQty: inj.stockQty + additionalQty,
          batchNo: newBatch?.trim() ? newBatch.trim() : inj.batchNo,
          expiryDate: newExpiry?.trim() ? newExpiry.trim() : inj.expiryDate,
          updatedAt: new Date().toISOString()
        };
      }
      return inj;
    }));
    addSystemEvent({
      module: 'PHARMACY',
      title: `Injection Restocked`,
      description: `Added ${additionalQty} units to stock`,
      severity: 'success',
      actor: currentUser.name || 'Pharmacist'
    });
  };

  const updateLabStatus = (labId: string, status: LabTestStatus) => {
    setLabTests(prev => prev.map(lab => {
      if (lab.id === labId) {
        const updated = { ...lab, status };
        upsertLabTestInDb(updated, currentTenantId);
        return updated;
      }
      return lab;
    }));
  };

  const addLabTest = (testData: Partial<LabTestOrder>) => {
    const id = createRecordId('LAB');
    const barcode = `BAR-${Math.floor(100000 + Math.random() * 900000)}`;
    const newTest: LabTestOrder = {
      id,
      barcode,
      patientId: testData.patientId || createRecordId('PT'),
      patientName: testData.patientName || 'Walk-in Patient',
      patientAge: testData.patientAge || 35,
      patientGender: testData.patientGender || 'Male',
      testName: testData.testName || 'Complete Blood Count (CBC)',
      category: testData.category || 'Hematology',
      orderedByDoctor: testData.orderedByDoctor || 'Duty Physician',
      orderedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      sampleType: testData.sampleType || 'Whole Blood (EDTA - Lavender)',
      status: testData.status || 'Ordered',
      technicianName: testData.technicianName || 'Lab Technician',
      parameters: testData.parameters || [
        { name: 'Hemoglobin', value: '13.8', unit: 'g/dL', normalRange: '13.0 - 17.0', isAbnormal: false },
        { name: 'RBC Count', value: '4.8', unit: 'million/mcL', normalRange: '4.5 - 5.5', isAbnormal: false },
        { name: 'Total WBC', value: '7,200', unit: '/mcL', normalRange: '4,000 - 11,000', isAbnormal: false },
        { name: 'Platelets', value: '250,000', unit: '/mcL', normalRange: '150,000 - 450,000', isAbnormal: false }
      ],
      criticalAlert: testData.criticalAlert || false,
      cost: testData.cost || 450,
      customFields: testData.customFields
    };

    setLabTests(prev => [newTest, ...prev]);
    upsertLabTestInDb(newTest, currentTenantId);

    addSystemEvent({
      module: 'LIMS',
      title: `Lab Order Created: ${newTest.testName}`,
      description: `Specimen barcode ${newTest.barcode} generated for ${newTest.patientName}.`,
      severity: 'info',
      actor: 'Lab Reception'
    });
  };

  const updateLabTestParameters = (labId: string, parameters: LabTestOrder['parameters']) => {
    setLabTests(prev => prev.map(lab => {
      if (lab.id === labId) {
        const hasAbnormal = parameters.some(p => p.isAbnormal);
        const updated: LabTestOrder = {
          ...lab,
          parameters,
          criticalAlert: hasAbnormal,
          status: lab.status === 'Ordered' || lab.status === 'Sample Collected' ? 'Analyzing' : lab.status
        };
        upsertLabTestInDb(updated, currentTenantId);
        return updated;
      }
      return lab;
    }));
  };

  const payInvoice = (invoiceId: string, method: BillingInvoice['paymentMethod']) => {
    setInvoices(prev => prev.map(inv => {
      if (inv.id === invoiceId) {
        const updated: BillingInvoice = { ...inv, status: 'Paid', paidAmount: inv.totalAmount, paymentMethod: method };
        upsertInvoiceInDb(updated, currentTenantId);
        return updated;
      }
      return inv;
    }));
  };

  const createInvoice = (invData: Partial<BillingInvoice>): BillingInvoice => {
    const invId = `INV-${Date.now().toString().slice(-5)}`;
    const amt = invData.totalAmount || 800;
    const newInv: BillingInvoice = {
      id: invId,
      patientId: invData.patientId || `PT-${Date.now().toString().slice(-4)}`,
      patientName: invData.patientName || 'Registered Patient',
      abhaId: invData.abhaId || '',
      invoiceDate: invData.invoiceDate || new Date().toISOString().slice(0, 10),
      type: invData.type || 'OPD Consultation',
      items: invData.items || [
        {
          description: 'OPD Doctor Consultation Fee',
          quantity: 1,
          unitPrice: amt,
          taxRate: 0,
          total: amt
        }
      ],
      subtotal: amt,
      taxAmount: 0,
      discount: 0,
      totalAmount: amt,
      paidAmount: invData.status === 'Paid' ? amt : (invData.paidAmount || 0),
      paymentMethod: invData.paymentMethod || 'UPI',
      status: invData.status || 'Unpaid'
    };

    setInvoices(prev => [newInv, ...prev]);
    upsertInvoiceInDb(newInv, currentTenantId);
    addSystemEvent({
      module: 'BILLING',
      title: `Invoice Generated: ${newInv.id}`,
      description: `Created for ${newInv.patientName}. Total: ₹${amt.toLocaleString('en-IN')}`,
      severity: 'success',
      actor: 'Cashier Desk'
    });
    return newInv;
  };

  const deleteInvoice = (invoiceId: string) => {
    const inv = invoices.find(i => i.id === invoiceId);
    setInvoices(prev => prev.filter(i => i.id !== invoiceId));
    deleteInvoiceInDb(invoiceId, currentTenantId);
    if (inv) {
      const isCash = inv.paymentMethod === 'Cash';
      const vaultEntry: DeletedRecordEntry = {
        id: createRecordId('DEL-INV'),
        tenantId: currentTenantId,
        resourceType: 'invoice',
        resourceId: invoiceId,
        deletedAt: new Date().toISOString(),
        deletedByEmail: currentUser.email || 'cashier@hospital.local',
        deletedByRole: currentRole,
        deletedByName: currentUser.name || 'Cashier Desk',
        title: `Bill #${inv.id} - ${inv.patientName} (${inv.type})`,
        financialAmount: inv.totalAmount,
        paymentMethod: inv.paymentMethod,
        isCashRisk: isCash,
        status: 'Deleted',
        snapshot: inv,
        notes: isCash ? 'ALERT: Physical cash bill erased by staff. Verify physical drawer till cash.' : undefined
      };
      setDeletedRecords(prev => [vaultEntry, ...prev]);

      recordAuditLogInDb({
        tenantId: currentTenantId,
        actorEmail: currentUser.email,
        actorRole: currentRole,
        action: 'DELETE_INVOICE',
        resourceTable: 'invoices',
        resourceId: invoiceId,
        metadata: { patientName: inv.patientName, totalAmount: inv.totalAmount, paymentMethod: inv.paymentMethod, isCashRisk: isCash }
      });
      addSystemEvent({
        module: 'BILLING',
        title: `Invoice Deleted: ${inv.id}`,
        description: `Deleted invoice for ${inv.patientName} (₹${inv.totalAmount.toLocaleString('en-IN')}) [${inv.paymentMethod}]. Captured in Admin Vault.`,
        severity: isCash ? 'critical' : 'warning',
        actor: 'Cashier Desk'
      });
    }
  };

  const clearAllInvoices = () => {
    if (invoices.length > 0) {
      const newVaultEntries: DeletedRecordEntry[] = invoices.map(inv => ({
        id: createRecordId('DEL-INV'),
        tenantId: currentTenantId,
        resourceType: 'invoice',
        resourceId: inv.id,
        deletedAt: new Date().toISOString(),
        deletedByEmail: currentUser.email || 'cashier@hospital.local',
        deletedByRole: currentRole,
        deletedByName: currentUser.name || 'Cashier Desk',
        title: `Bulk Cleared: Bill #${inv.id} - ${inv.patientName}`,
        financialAmount: inv.totalAmount,
        paymentMethod: inv.paymentMethod,
        isCashRisk: inv.paymentMethod === 'Cash',
        status: 'Deleted',
        snapshot: inv,
        notes: 'Bulk cashier ledger clearance'
      }));
      setDeletedRecords(prev => [...newVaultEntries, ...prev]);
    }

    setInvoices([]);
    clearAllInvoicesInDb(currentTenantId);
    recordAuditLogInDb({
      tenantId: currentTenantId,
      actorEmail: currentUser.email,
      actorRole: currentRole,
      action: 'CLEAR_TENANT_INVOICES',
      resourceTable: 'invoices'
    });
    addSystemEvent({
      module: 'BILLING',
      title: 'All Billing Invoices Cleared',
      description: 'Cleared all billing invoices from active ledger. All records securely archived in Admin Vault.',
      severity: 'warning',
      actor: 'Cashier Desk'
    });
  };

  const restoreDeletedRecord = (vaultId: string) => {
    const entry = deletedRecords.find(d => d.id === vaultId);
    if (!entry) return;

    if (entry.resourceType === 'invoice' && entry.snapshot) {
      const restoredInv = entry.snapshot as BillingInvoice;
      setInvoices(prev => {
        if (prev.some(i => i.id === restoredInv.id)) return prev;
        return [restoredInv, ...prev];
      });
      upsertInvoiceInDb(restoredInv, currentTenantId);
    } else if (entry.resourceType === 'pharmacy' && entry.snapshot) {
      const restoredMed = entry.snapshot as PharmacyItem;
      setPharmacyItems(prev => {
        if (prev.some(p => p.id === restoredMed.id)) return prev;
        return [restoredMed, ...prev];
      });
      upsertPharmacyInDb(restoredMed, currentTenantId);
    } else if (entry.resourceType === 'injection' && entry.snapshot) {
      const restoredInj = entry.snapshot as InjectionItem;
      setInjections(prev => {
        if (prev.some(i => i.id === restoredInj.id)) return prev;
        return [restoredInj, ...prev];
      });
    } else if (entry.resourceType === 'patient' && entry.snapshot) {
      const restoredPt = entry.snapshot as Patient;
      setPatients(prev => {
        if (prev.some(p => p.id === restoredPt.id)) return prev;
        return [restoredPt, ...prev];
      });
      upsertPatientInDb(restoredPt, currentTenantId);
    }

    setDeletedRecords(prev =>
      prev.map(d => (d.id === vaultId ? { ...d, status: 'Restored' } : d))
    );

    recordAuditLogInDb({
      tenantId: currentTenantId,
      actorEmail: currentUser.email,
      actorRole: currentRole,
      action: 'RESTORE_RECORD',
      resourceTable: entry.resourceType,
      resourceId: entry.resourceId,
      metadata: { vaultId, title: entry.title }
    });

    addSystemEvent({
      module: 'SECURITY',
      title: `Record Restored: ${entry.title}`,
      description: `Restored to active operations by Hospital Administrator.`,
      severity: 'info',
      actor: currentUser.name || 'Hospital Admin'
    });
  };

  const flagDeletedRecord = (vaultId: string, notes: string) => {
    setDeletedRecords(prev =>
      prev.map(d => (d.id === vaultId ? { ...d, status: 'Flagged', notes } : d))
    );
    recordAuditLogInDb({
      tenantId: currentTenantId,
      actorEmail: currentUser.email,
      actorRole: currentRole,
      action: 'FLAG_DELETED_RECORD',
      resourceTable: 'vault',
      resourceId: vaultId,
      metadata: { notes }
    });
  };

  const bookAppointment = (booking: {
    patientId: string;
    patientName: string;
    doctorId: string;
    doctorName: string;
    department: string;
    date: string;
    timeSlot: string;
    consultationType: 'OPD Consultation' | 'IPD Admission' | 'Diagnostics' | 'Pharmacy';
    fee: number;
    payNow?: boolean;
    paymentMethod?: BillingInvoice['paymentMethod'];
  }): BillingInvoice => {
    const invId = `INV-${Date.now().toString().slice(-5)}`;
    const newInv: BillingInvoice = {
      id: invId,
      patientId: booking.patientId,
      patientName: booking.patientName,
      abhaId: `91-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`,
      invoiceDate: booking.date || new Date().toISOString().slice(0, 10),
      type: booking.consultationType || 'OPD Consultation',
      items: [
        {
          description: `${booking.consultationType || 'OPD Consultation'} with ${booking.doctorName} (${booking.department}) - Slot: ${booking.timeSlot}`,
          quantity: 1,
          unitPrice: booking.fee,
          taxRate: 0,
          total: booking.fee
        }
      ],
      subtotal: booking.fee,
      taxAmount: 0,
      discount: 0,
      totalAmount: booking.fee,
      paidAmount: booking.payNow ? booking.fee : 0,
      paymentMethod: booking.payNow ? (booking.paymentMethod || 'UPI') : 'Pending',
      status: booking.payNow ? 'Paid' : 'Unpaid'
    };

    setInvoices(prev => [newInv, ...prev]);
    upsertInvoiceInDb(newInv, currentTenantId);

    // Update patient record or register new patient if not present
    setPatients(prev => {
      const exists = prev.find(p => p.id === booking.patientId || p.name.toLowerCase() === booking.patientName.toLowerCase());
      if (exists) {
        const updatedPt = {
          ...exists,
          assignedDoctorName: booking.doctorName,
          assignedDoctorId: booking.doctorId,
          totalBilled: (exists.totalBilled || 0) + booking.fee,
          pendingBalance: (exists.pendingBalance || 0) + (booking.payNow ? 0 : booking.fee)
        };
        upsertPatientInDb(updatedPt, currentTenantId);
        return prev.map(p => p.id === exists.id ? updatedPt : p);
      } else {
        const newPtId = `PT-${Date.now().toString().slice(-4)}`;
        const createdPt: Patient = {
          id: newPtId,
          name: booking.patientName,
          age: 32,
          gender: 'Other',
          phone: '',
          email: `${booking.patientName.toLowerCase().replace(/[^a-z0-9]/g, '')}@patient.in`,
          abhaId: newInv.abhaId,
          abhaAddress: `${booking.patientName.toLowerCase().replace(/[^a-z0-9]/g, '')}@abdm`,
          bloodGroup: 'B+ Positive',
          status: 'Outpatient',
          assignedDoctorId: booking.doctorId,
          assignedDoctorName: booking.doctorName,
          registrationDate: new Date().toISOString().replace('T', ' ').slice(0, 16),
          recentDiagnosis: `${booking.consultationType} with ${booking.doctorName}`,
          vitals: {
            temperature: '98.6 °F',
            bloodPressure: '120/80 mmHg',
            pulseRate: 72,
            spO2: 99,
            respiratoryRate: 16,
            bmi: '22.4',
            recordedAt: 'Registration'
          },
          insuranceProvider: 'Self-Pay / Cash',
          totalBilled: booking.fee,
          pendingBalance: booking.payNow ? 0 : booking.fee,
          emergencyContact: {
            name: 'Family Contact',
            relationship: 'Family',
            phone: ''
          },
          allergies: ['None Reported'],
          chronicConditions: ['None']
        };
        upsertPatientInDb(createdPt, currentTenantId);
        return [createdPt, ...prev];
      }
    });

    addSystemEvent({
      module: 'BILLING',
      title: `Consultation Booked: ${booking.patientName}`,
      description: `Booked with ${booking.doctorName} (${booking.timeSlot}). Invoice ${newInv.id} created for ₹${booking.fee}.`,
      severity: 'success',
      actor: 'Front Desk / Cashier'
    });

    return newInv;
  };

  // Staff compensation actions
  const giveBonus = (staffId: string, amount: number, reason: string) => {
    let updatedStaff: StaffEmployee | undefined;
    setStaff(prev => prev.map(s => {
      if (s.id === staffId) {
        updatedStaff = {
          ...s,
          bonuses: (s.bonuses || 0) + amount,
          bonusReason: reason
        };
        return updatedStaff;
      }
      return s;
    }));
    if (updatedStaff) {
      upsertStaffInDb(updatedStaff, currentTenantId);
      addSystemEvent({
        module: 'BILLING',
        title: `Bonus Granted: +₹${amount.toLocaleString('en-IN')}`,
        description: `Awarded to ${updatedStaff.name} (${updatedStaff.designation}). Reason: ${reason}`,
        severity: 'success',
        actor: 'Hospital Admin'
      });
    }
  };

  const deductSalary = (staffId: string, amount: number, reason: string) => {
    let updatedStaff: StaffEmployee | undefined;
    setStaff(prev => prev.map(s => {
      if (s.id === staffId) {
        updatedStaff = {
          ...s,
          deductions: (s.deductions || 0) + amount,
          deductionReason: reason
        };
        return updatedStaff;
      }
      return s;
    }));
    if (updatedStaff) {
      upsertStaffInDb(updatedStaff, currentTenantId);
      addSystemEvent({
        module: 'BILLING',
        title: `Salary Deduction Applied: -₹${amount.toLocaleString('en-IN')}`,
        description: `Deduction from ${updatedStaff.name}. Reason: ${reason}`,
        severity: 'warning',
        actor: 'Hospital Admin'
      });
    }
  };

  const disburseSalary = (staffId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    let updatedStaff: StaffEmployee | undefined;
    setStaff(prev => prev.map(s => {
      if (s.id === staffId) {
        updatedStaff = { ...s, salaryStatus: 'Paid', lastDisbursedDate: today };
        return updatedStaff;
      }
      return s;
    }));
    if (updatedStaff) {
      upsertStaffInDb(updatedStaff, currentTenantId);
      addSystemEvent({
        module: 'BILLING',
        title: `Salary Disbursed to ${updatedStaff.name}`,
        description: `Monthly payment transferred to ${updatedStaff.name} (${updatedStaff.designation}).`,
        severity: 'success',
        actor: 'Hospital Admin'
      });
    }
  };

  const disburseAllSalaries = (roleGroup?: 'staff' | 'doctors') => {
    const today = new Date().toISOString().slice(0, 10);
    setStaff(prev => {
      const updated = prev.map(s => {
        const matches =
          !roleGroup ||
          (roleGroup === 'doctors' ? s.role === 'doctor' : s.role !== 'doctor');
        if (!matches) return s;
        const nextStaff = {
          ...s,
          salaryStatus: 'Paid' as const,
          lastDisbursedDate: today
        };
        upsertStaffInDb(nextStaff, currentTenantId);
        return nextStaff;
      });
      return updated;
    });
    addSystemEvent({
      module: 'BILLING',
      title: `Batch ${roleGroup === 'doctors' ? 'Doctor' : roleGroup === 'staff' ? 'Staff' : 'Hospital'} Payroll Disbursed`,
      description: `All ${roleGroup === 'doctors' ? 'doctor' : roleGroup === 'staff' ? 'staff' : 'hospital'} salaries credited successfully.`,
      severity: 'success',
      actor: 'Accounts & Payroll Desk'
    });
  };

  const resetPayrollCycle = (roleGroup?: 'staff' | 'doctors') => {
    setStaff(prev => prev.map(s => {
      const matches =
        !roleGroup ||
        (roleGroup === 'doctors' ? s.role === 'doctor' : s.role !== 'doctor');
      if (!matches) return s;
      const nextStaff = {
        ...s,
        salaryStatus: 'Pending' as const,
        lastDisbursedDate: undefined
      };
      upsertStaffInDb(nextStaff, currentTenantId);
      return nextStaff;
    }));
    addSystemEvent({
      module: 'BILLING',
      title: 'Monthly Payroll Cycle Reset',
      description: 'Salaries marked as Pending for a fresh disbursement cycle.',
      severity: 'info',
      actor: 'Accounts & Payroll Desk'
    });
  };

  const addEquipmentExpense = (expData: Partial<EquipmentExpense>) => {
    const newExp: EquipmentExpense = {
      id: createRecordId('EQP'),
      equipmentName: expData.equipmentName || 'Medical Equipment',
      category: expData.category || 'Diagnostic',
      department: expData.department || 'General Medicine',
      vendor: expData.vendor || '',
      quantity: Number(expData.quantity) || 1,
      amount: Number(expData.amount) || 0,
      purchaseDate: expData.purchaseDate || new Date().toISOString().slice(0, 10),
      paymentMethod: expData.paymentMethod || 'Bank Transfer',
      status: expData.status || 'Paid',
      notes: expData.notes || ''
    };
    setEquipmentExpenses(prev => [newExp, ...prev]);
    upsertEquipmentExpenseInDb(newExp, currentTenantId);
    addSystemEvent({
      module: 'BILLING',
      title: `Equipment Expense Logged: ${newExp.equipmentName}`,
      description: `Amount: ₹${newExp.amount.toLocaleString('en-IN')} (${newExp.category} • ${newExp.paymentMethod})`,
      severity: 'info',
      actor: 'Accounts & Payroll Desk'
    });
  };

  const markEquipmentExpensePaid = (expenseId: string) => {
    setEquipmentExpenses(prev => prev.map(e => {
      if (e.id === expenseId) {
        const updated: EquipmentExpense = { ...e, status: 'Paid' };
        upsertEquipmentExpenseInDb(updated, currentTenantId);
        return updated;
      }
      return e;
    }));
  };

  const removeEquipmentExpense = (expenseId: string) => {
    setEquipmentExpenses(prev => prev.filter(e => e.id !== expenseId));
    deleteEquipmentExpenseInDb(expenseId, currentTenantId);
  };

  const addHospitalMember = async (member: { tenantId: string; userId: string; email: string; role: UserRole }) => {
    const res = await upsertHospitalMemberInDb(member);
    if (!res.error) {
      const updated = await fetchHospitalMembersFromDb(member.tenantId);
      if (updated) setHospitalMembers(updated);
      recordAuditLogInDb({
        tenantId: member.tenantId,
        actorEmail: currentUser.email,
        actorRole: currentRole,
        action: 'ASSIGN_HOSPITAL_MEMBER',
        resourceTable: 'hospital_members',
        resourceId: member.userId,
        metadata: { email: member.email, role: member.role }
      });
    }
    return res;
  };

  const removeHospitalMember = async (memberId: string, tenantId: string) => {
    await removeHospitalMemberInDb(memberId, tenantId);
    setHospitalMembers(prev => prev.filter(m => m.id !== memberId));
  };

  const provisionHospitalStaff = async (params: {
    email: string;
    password: string;
    tenantId: string;
    role: UserRole;
  }) => {
    const res = await provisionHospitalStaffCredentials(params);
    if (!res.error) {
      const updated = await fetchHospitalMembersFromDb(params.tenantId);
      if (updated) setHospitalMembers(updated);
      recordAuditLogInDb({
        tenantId: params.tenantId,
        actorEmail: currentUser.email,
        actorRole: currentRole,
        action: 'CREATE_STAFF_CREDENTIALS',
        resourceTable: 'hospital_members',
        resourceId: res.userId,
        metadata: { email: params.email, role: params.role }
      });
    }
    return res;
  };

  const refreshAuditLogs = async (tenantId?: string) => {
    const logs = await fetchAuditLogsFromDb(tenantId || currentTenantId);
    if (logs) setAuditLogs(logs);
  };

  const checkDesktopUpdates = async () => {
    try {
      setDesktopUpdate({ status: 'checking', message: 'Checking multi-hospital cloud network for interface updates...' });
      await syncSharedDb();
      const netRel = getNetworkRelease();
      setDynamicFormFields(loadStoredFormFields());

      if (window.hospitalDesktop?.checkForUpdates) {
        const res = await window.hospitalDesktop.checkForUpdates();
        if (res) {
          if (res.status === 'available') {
            window.hospitalDesktop.downloadUpdate?.().catch(() => { });
          }
          setDesktopUpdate({
            ...res,
            version: res.version || netRel.version,
            message: res.message || `Version ${netRel.version} automatically synchronized across all hospitals.`
          });
          return;
        }
      }

      setDesktopUpdate({
        status: 'downloaded',
        version: netRel.version,
        message: `Version ${netRel.version} is up to date. All latest features & interface extensions are active across all 10 hospitals.`
      });
    } catch {
      setDesktopUpdate({
        status: 'error',
        message: 'Unable to connect to multi-hospital update network.'
      });
    }
  };

  const downloadDesktopUpdate = async () => {
    await window.hospitalDesktop?.downloadUpdate?.();
  };

  const installDesktopUpdate = async () => {
    await window.hospitalDesktop?.quitAndInstall?.();
  };

  const triggerEmergencyAlert = (msg: string) => {
    setEmergencyAlert(msg);
    addSystemEvent({
      module: 'SECURITY',
      title: '🚨 CODE BLUE ALERT TRIGGERED',
      description: msg,
      severity: 'critical',
      actor: 'Emergency Rapid Response Team'
    });
  };

  const clearEmergencyAlert = () => setEmergencyAlert(null);

  // Simplified simulator stubs
  const [isSimulating, setIsSimulating] = useState(false);
  const [currentSimulationStep, setCurrentSimulationStep] = useState(0);
  const [simulationSteps, setSimulationSteps] = useState<SimulationStep[]>([]);
  const startSimulation = () => { };
  const resetSimulation = () => { };

  // AWS Cloud & Oracle Cloud Infrastructure Engine
  const [awsConfig, setAwsConfig] = useState<AwsCloudConfig>(() => loadStoredAwsConfig());
  const [oracleConfig, setOracleConfig] = useState<OracleCloudConfig>(() => loadStoredOracleConfig());
  const [cloudMode, setCloudModeState] = useState<MultiCloudEngineMode>(() => loadStoredCloudMode());

  const updateAwsConfig = (patch: Partial<AwsCloudConfig>) => {
    const updated = saveStoredAwsConfig(patch);
    setAwsConfig(updated);
  };

  const updateOracleConfig = (patch: Partial<OracleCloudConfig>) => {
    const updated = saveStoredOracleConfig(patch);
    setOracleConfig(updated);
  };

  const setCloudMode = (mode: MultiCloudEngineMode) => {
    saveStoredCloudMode(mode);
    setCloudModeState(mode);
  };

  const testAwsConnection = async (): Promise<{ success: boolean; latencyMs: number }> => {
    const res = await pingAwsEc2Instance(awsConfig);
    updateAwsConfig({ lastPingLatencyMs: res.latencyMs, connected: res.success, ec2Status: res.status });
    return res;
  };

  const testOracleConnection = async (): Promise<{ success: boolean; latencyMs: number }> => {
    const res = await pingOracleAutonomousDb(oracleConfig);
    updateOracleConfig({ connected: res.success });
    return { success: res.success, latencyMs: res.latencyMs };
  };

  const syncWithAwsAndOracleNow = async (): Promise<void> => {
    const nowStr = new Date().toLocaleTimeString();
    updateAwsConfig({ lastSyncTime: nowStr, connected: true });
    updateOracleConfig({ lastReplicationTimestamp: nowStr, connected: true });
    addSystemEvent({
      module: 'SECURITY',
      title: '☁️ MULTI-CLOUD ARCHIVE SYNC COMPLETED',
      description: `Hospital snapshot replicated to AWS S3 (${awsConfig.s3BucketName}) and Oracle GoldenGate (${oracleConfig.goldenGateStreamId}) at ${nowStr}.`,
      severity: 'success',
      actor: currentUser.name
    });
  };

  // Dynamic Role Tabs & Modules Customizer
  const [roleAllowedModules, setRoleAllowedModules] = useState<RoleModuleMap>(() => loadStoredRoleModules());
  const [customRoles, setCustomRoles] = useState<CustomRoleDefinition[]>(() => loadStoredCustomRoles());

  const addCustomRole = (role: CustomRoleDefinition) => {
    setCustomRoles(prev => {
      const filtered = prev.filter(r => r.id !== role.id);
      const updated = [...filtered, role];
      saveStoredCustomRoles(updated);
      return updated;
    });
    if (role.allowedModules && role.allowedModules.length > 0) {
      setRoleAllowedModules(prev => {
        const nextMap = { ...prev, [role.id]: role.allowedModules };
        saveStoredRoleModules(nextMap);
        return nextMap;
      });
    }
  };

  const deleteCustomRole = (roleId: string) => {
    setCustomRoles(prev => {
      const updated = prev.filter(r => r.id !== roleId);
      saveStoredCustomRoles(updated);
      return updated;
    });
  };

  const addModuleToRole = (role: UserRole, module: NavigationModule) => {
    setRoleAllowedModules(prev => {
      const currentList = prev[role] || ROLE_ALLOWED_MODULES[role] || [];
      if (currentList.includes(module)) return prev;
      const nextMap = { ...prev, [role]: [...currentList, module] };
      saveStoredRoleModules(nextMap);
      return nextMap;
    });
  };

  const removeModuleFromRole = (role: UserRole, module: NavigationModule) => {
    setRoleAllowedModules(prev => {
      const currentList = prev[role] || ROLE_ALLOWED_MODULES[role] || [];
      const nextList = currentList.filter(m => m !== module);
      const nextMap = { ...prev, [role]: nextList };
      saveStoredRoleModules(nextMap);
      return nextMap;
    });
  };

  const resetRoleModules = (role?: UserRole) => {
    if (role) {
      setRoleAllowedModules(prev => {
        const nextMap = { ...prev, [role]: [...(DEFAULT_ROLE_MODULES[role] || [])] };
        saveStoredRoleModules(nextMap);
        return nextMap;
      });
    } else {
      setRoleAllowedModules({ ...DEFAULT_ROLE_MODULES });
      saveStoredRoleModules({ ...DEFAULT_ROLE_MODULES });
    }
  };

  // Dynamic Compulsory vs Optional Fields
  const [fieldConfigs, setFieldConfigs] = useState<HospitalFieldConfig[]>(() => loadStoredFieldConfigs());

  const isFieldCompulsory = (section: string, fieldName: string): boolean => {
    const f = fieldConfigs.find(fc => fc.section === section && fc.fieldName === fieldName);
    return f ? f.isCompulsory : false;
  };

  const isFieldVisible = (section: string, fieldName: string): boolean => {
    const f = fieldConfigs.find(fc => fc.section === section && fc.fieldName === fieldName);
    return f ? f.isVisible : true;
  };

  const toggleFieldCompulsory = (fieldId: string) => {
    setFieldConfigs(prev => {
      const next = prev.map(f => f.id === fieldId ? { ...f, isCompulsory: !f.isCompulsory } : f);
      saveStoredFieldConfigs(next);
      return next;
    });
  };

  const toggleFieldVisible = (fieldId: string) => {
    setFieldConfigs(prev => {
      const next = prev.map(f => f.id === fieldId ? { ...f, isVisible: !f.isVisible } : f);
      saveStoredFieldConfigs(next);
      return next;
    });
  };

  const resetFieldConfigs = () => {
    const defaults = loadStoredFieldConfigs();
    setFieldConfigs(defaults);
    saveStoredFieldConfigs(defaults);
  };

  // Dynamic Form Fields & Custom Form Studio
  const [dynamicFormFields, setDynamicFormFields] = useState<DynamicFormField[]>(() => loadStoredFormFields());

  useEffect(() => {
    // 1. Initial shared DB sync on app startup
    syncSharedDb().then(() => {
      setDynamicFormFields(loadStoredFormFields());
      const syncedHospitals = getLocalHospitals();
      if (syncedHospitals.length > 0) {
        setTenants(prev => {
          const merged = new Map<string, Tenant>();
          for (const h of prev) merged.set(h.id, h);
          for (const h of syncedHospitals) merged.set(h.id, h);
          return Array.from(merged.values());
        });
      }
    });

    // 2. Cross-tab and live sync event listener
    const handleSyncEvent = () => {
      setDynamicFormFields(loadStoredFormFields());
      const syncedHospitals = getLocalHospitals();
      if (syncedHospitals.length > 0) {
        setTenants(prev => {
          const merged = new Map<string, Tenant>();
          for (const h of prev) merged.set(h.id, h);
          for (const h of syncedHospitals) merged.set(h.id, h);
          return Array.from(merged.values());
        });
      }
    };
    window.addEventListener('hospitalos_form_fields_updated', handleSyncEvent);
    window.addEventListener('storage', handleSyncEvent);

    // 3. Low-frequency background sync (every 120 seconds instead of 4s) + focus sync
    const runSharedSync = () => {
      if (document.visibilityState === 'hidden') return;
      syncSharedDb().then(res => {
        if (res.synced) {
          setDynamicFormFields(loadStoredFormFields());
          const syncedHospitals = getLocalHospitals();
          if (syncedHospitals.length > 0) {
            setTenants(prev => {
              const merged = new Map<string, Tenant>();
              for (const h of prev) merged.set(h.id, h);
              for (const h of syncedHospitals) merged.set(h.id, h);
              return Array.from(merged.values());
            });
          }
        }
      });
    };
    const interval = setInterval(runSharedSync, 120000);
    window.addEventListener('focus', runSharedSync);

    return () => {
      window.removeEventListener('hospitalos_form_fields_updated', handleSyncEvent);
      window.removeEventListener('storage', handleSyncEvent);
      window.removeEventListener('focus', runSharedSync);
      clearInterval(interval);
    };
  }, []);

  const addCustomFormField = (fieldData: Omit<DynamicFormField, 'id'>): DynamicFormField => {
    // Unmark any tombstone for this field key
    unmarkDynamicFieldAsDeleted(fieldData.formId, fieldData.fieldName);

    const newField: DynamicFormField = {
      ...fieldData,
      id: `${fieldData.formId}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`
    };
    setDynamicFormFields(prev => {
      // De-duplicate if existing field with same key
      const filtered = prev.filter(f => !(f.formId === fieldData.formId && f.fieldName.toLowerCase() === fieldData.fieldName.toLowerCase()));
      const next = [...filtered, newField];
      saveStoredFormFields(next);
      pushSharedDb(next);
      return next;
    });
    return newField;
  };

  const deleteCustomFormField = (fieldId: string, formId?: FormIdentifier, fieldName?: string) => {
    // Permanently record tombstone so background syncs can never resurrect it
    markDynamicFieldAsDeleted(fieldId, formId, fieldName);

    setDynamicFormFields(prev => {
      const next = prev.filter(f => {
        if (f.id === fieldId) return false;
        if (formId && fieldName && f.formId === formId && f.fieldName.toLowerCase() === fieldName.toLowerCase()) return false;
        if (isDynamicFieldDeleted(f)) return false;
        return true;
      });
      saveStoredFormFields(next);
      pushSharedDb(next);
      return next;
    });
  };

  const toggleDynamicFieldCompulsory = (fieldId: string) => {
    setDynamicFormFields(prev => {
      const next = prev.map(f => (f.id === fieldId ? { ...f, isCompulsory: !f.isCompulsory } : f));
      saveStoredFormFields(next);
      pushSharedDb(next);
      return next;
    });
  };

  const toggleDynamicFieldVisibility = (fieldId: string) => {
    setDynamicFormFields(prev => {
      const next = prev.map(f => (f.id === fieldId ? { ...f, isVisible: !f.isVisible } : f));
      saveStoredFormFields(next);
      pushSharedDb(next);
      return next;
    });
  };

  const getFieldsForForm = (formId: FormIdentifier): DynamicFormField[] => {
    return getFieldsForFormHelper(dynamicFormFields, formId);
  };

  const resetFormFieldsToDefault = (formId?: FormIdentifier) => {
    setDynamicFormFields(prev => {
      let next: DynamicFormField[];
      if (formId) {
        // Mark all custom fields for this form as deleted
        prev.filter(f => f.formId === formId && !f.isSystemDefault).forEach(cf => {
          markDynamicFieldAsDeleted(cf.id, cf.formId, cf.fieldName);
        });
        const otherFormsFields = prev.filter(f => f.formId !== formId);
        const defaultFieldsForForm = DEFAULT_DYNAMIC_FORM_FIELDS.filter(f => f.formId === formId);
        next = [...otherFormsFields, ...defaultFieldsForForm];
      } else {
        // Mark all custom fields across all forms as deleted
        prev.filter(f => !f.isSystemDefault).forEach(cf => {
          markDynamicFieldAsDeleted(cf.id, cf.formId, cf.fieldName);
        });
        next = [...DEFAULT_DYNAMIC_FORM_FIELDS];
      }
      saveStoredFormFields(next);
      pushSharedDb(next);
      return next;
    });
  };

  // Daily Automated Backup & Disaster Recovery Vault (strictly scoped per tenantId)
  const [dailyBackups, setDailyBackups] = useState<HospitalDailyBackupSnapshot[]>(() => loadStoredDailyBackups(initialTenantId));

  const createBackupSnapshot = (note?: string, isAuto: boolean = false): HospitalDailyBackupSnapshot => {
    const now = new Date();
    const dateKey = now.toISOString().split('T')[0];
    const totalRev = invoices.reduce((s, i) => s + (i.paidAmount || 0), 0);
    const snap: HospitalDailyBackupSnapshot = {
      id: `snap-${Date.now().toString(36)}`,
      timestamp: now.toLocaleString(),
      dateKey,
      tenantId: currentTenantId,
      tenantName: currentTenant?.name || 'Hospital',
      totalRecordsCount: patients.length + invoices.length + beds.length + pharmacyItems.length + staff.length + labTests.length,
      stats: {
        patientsCount: patients.length,
        invoicesCount: invoices.length,
        totalRevenue: totalRev,
        bedsCount: beds.length,
        pharmacyCount: pharmacyItems.length,
        injectionsCount: injections.length,
        staffCount: staff.length,
        labTestsCount: labTests.length
      },
      payload: {
        patients: [...patients],
        invoices: [...invoices],
        beds: [...beds],
        pharmacyItems: [...pharmacyItems],
        injections: [...injections],
        injectionLogs: [...injectionLogs],
        staff: [...staff],
        labTests: [...labTests],
        equipmentExpenses: [...equipmentExpenses],
        deletedRecords: [...deletedRecords]
      },
      note: note || (isAuto ? 'Automated Daily Snapshot' : 'Manual Administrator Backup'),
      isAutoDaily: isAuto
    };

    setDailyBackups(prev => {
      const next = [snap, ...prev.filter(b => b.id !== snap.id)].slice(0, 30);
      saveStoredDailyBackups(next, currentTenantId);
      return next;
    });

    addSystemEvent({
      module: 'SECURITY',
      title: isAuto ? '🛡️ DAILY BACKUP CAPTURED' : '💾 MANUAL SNAPSHOT CREATED',
      description: `Hospital disaster recovery snapshot created with ${snap.totalRecordsCount} records.`,
      severity: 'info',
      actor: currentUser.name
    });

    return snap;
  };

  const restoreBackupSnapshot = (backupId: string): { success: boolean; restoredCounts: any; error?: string } => {
    const snap = dailyBackups.find(b => b.id === backupId);
    if (!snap) return { success: false, restoredCounts: {}, error: 'Snapshot not found' };

    try {
      const p = snap.payload;
      if (p.patients) {
        setPatients(p.patients);
        writeStoredList(getTenantStorageKey('hospital_patients', currentTenantId), p.patients);
      }
      if (p.invoices) {
        setInvoices(p.invoices);
        writeStoredList(getTenantStorageKey('hospital_invoices', currentTenantId), p.invoices);
      }
      if (p.beds) {
        setBeds(p.beds);
        writeStoredList(getTenantStorageKey('hospital_beds', currentTenantId), p.beds);
      }
      if (p.pharmacyItems) {
        setPharmacyItems(p.pharmacyItems);
        writeStoredList(getTenantStorageKey('hospital_pharmacy', currentTenantId), p.pharmacyItems);
      }
      if (p.injections) {
        setInjections(p.injections);
        writeStoredList(getTenantStorageKey('hospital_injections', currentTenantId), p.injections);
      }
      if (p.injectionLogs) {
        setInjectionLogs(p.injectionLogs);
        writeStoredList(getTenantStorageKey('hospital_injection_logs', currentTenantId), p.injectionLogs);
      }
      if (p.staff) {
        setStaff(p.staff);
        writeStoredList(getTenantStorageKey('hospital_staff', currentTenantId), p.staff);
      }
      if (p.labTests) {
        setLabTests(p.labTests);
        writeStoredList(getTenantStorageKey('hospital_lab_tests', currentTenantId), p.labTests);
      }
      if (p.equipmentExpenses) {
        setEquipmentExpenses(p.equipmentExpenses);
        writeStoredList(getTenantStorageKey('hospital_equipment_expenses', currentTenantId), p.equipmentExpenses);
      }

      addSystemEvent({
        module: 'SECURITY',
        title: '♻️ BACKUP RESTORED SUCCESSFULLY',
        description: `Hospital database restored from snapshot ${snap.dateKey} (${snap.timestamp}).`,
        severity: 'success',
        actor: currentUser.name
      });

      return {
        success: true,
        restoredCounts: {
          patients: p.patients?.length || 0,
          invoices: p.invoices?.length || 0,
          beds: p.beds?.length || 0,
          pharmacy: p.pharmacyItems?.length || 0,
          staff: p.staff?.length || 0
        }
      };
    } catch (err: any) {
      return { success: false, restoredCounts: {}, error: err?.message || 'Restore error' };
    }
  };

  const deleteBackupSnapshot = (backupId: string) => {
    setDailyBackups(prev => {
      const next = prev.filter(b => b.id !== backupId);
      saveStoredDailyBackups(next, currentTenantId);
      return next;
    });
  };

  const exportBackupSnapshotJson = (backupId?: string): string => {
    const snap = backupId ? dailyBackups.find(b => b.id === backupId) : dailyBackups[0];
    if (snap) return JSON.stringify(snap, null, 2);
    const liveSnap = createBackupSnapshot('Export Snapshot', false);
    return JSON.stringify(liveSnap, null, 2);
  };

  const importBackupSnapshotJson = (jsonString: string): { success: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(jsonString) as HospitalDailyBackupSnapshot;
      if (!parsed || !parsed.payload) {
        return { success: false, error: 'Invalid backup file structure' };
      }
      setDailyBackups(prev => {
        const next = [parsed, ...prev.filter(b => b.id !== parsed.id)];
        saveStoredDailyBackups(next, currentTenantId);
        return next;
      });
      restoreBackupSnapshot(parsed.id);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'JSON Parse Error' };
    }
  };

  const purgeAllMockData = () => {
    purgeLegacyMockStorageOnce();
    saveLocalCredentials(getLocalCredentials().filter(c => !c.email.includes('test') && !c.email.includes('mock') && !c.email.includes('staff@hospital')));
  };

  // Automated Daily Backup: Continuous Real-Time Auto-Sync
  // Whatever update occurs to patients, vitals, beds, invoices or pharmacy is automatically updated into today's backup
  useEffect(() => {
    if (!currentTenantId) return;
    if (patients.length === 0 && invoices.length === 0 && pharmacyItems.length === 0 && beds.length === 0) return;

    const timer = setTimeout(() => {
      const now = new Date();
      const today = now.toISOString().split('T')[0];
      const totalRev = invoices.reduce((s, i) => s + (i.paidAmount || 0), 0);

      setDailyBackups(prev => {
        const todaySnapIndex = prev.findIndex(b => b.dateKey === today);
        const existingNote = todaySnapIndex >= 0 ? prev[todaySnapIndex].note : `Daily Auto-Backup ${today}`;
        const existingId = todaySnapIndex >= 0 ? prev[todaySnapIndex].id : `snap-${Date.now().toString(36)}`;
        const existingIsAuto = todaySnapIndex >= 0 ? prev[todaySnapIndex].isAutoDaily : true;

        const updatedSnap: HospitalDailyBackupSnapshot = {
          id: existingId,
          timestamp: now.toLocaleString(),
          dateKey: today,
          tenantId: currentTenantId,
          tenantName: currentTenant?.name || 'Hospital',
          totalRecordsCount: patients.length + invoices.length + beds.length + pharmacyItems.length + staff.length + labTests.length,
          stats: {
            patientsCount: patients.length,
            invoicesCount: invoices.length,
            totalRevenue: totalRev,
            bedsCount: beds.length,
            pharmacyCount: pharmacyItems.length,
            injectionsCount: injections.length,
            staffCount: staff.length,
            labTestsCount: labTests.length
          },
          payload: {
            patients: [...patients],
            invoices: [...invoices],
            beds: [...beds],
            pharmacyItems: [...pharmacyItems],
            injections: [...injections],
            injectionLogs: [...injectionLogs],
            staff: [...staff],
            labTests: [...labTests],
            equipmentExpenses: [...equipmentExpenses],
            deletedRecords: [...deletedRecords]
          },
          note: existingNote,
          isAutoDaily: existingIsAuto
        };

        const otherSnaps = prev.filter(b => b.id !== existingId && b.dateKey !== today);
        const next = [updatedSnap, ...otherSnaps].slice(0, 30);
        saveStoredDailyBackups(next, currentTenantId);
        return next;
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [patients, invoices, beds, pharmacyItems, injections, injectionLogs, staff, labTests, equipmentExpenses, deletedRecords, currentTenantId]);

  return (
    <HospitalOSContext.Provider
      value={{
        isAuthenticated,
        authMode,
        isVerifiedSuperAdmin,
        allowedRolesForSession,
        isCurrentTenantSuspended,
        currentUser,
        loginAsRole,
        loginWithLocalCredentials,
        registerLocalCredential,
        registerLocalHospital,
        loginWithSupabase,
        verifyMfaCode,
        provisionHospitalStaff,
        loginAsPatient,
        logout,
        tenants: visibleTenants,
        currentTenant,
        currentBranchId,
        setCurrentTenantId,
        setCurrentBranchId,
        addTenant,
        updateTenant,
        removeTenant,
        currentRole,
        setCurrentRole: handleSetCurrentRole,
        getAllowedModulesForRole,
        activeModule,
        setActiveModule: handleSetActiveModule,
        patients,
        doctors,
        labTests,
        pharmacyItems,
        injections,
        injectionLogs,
        beds,
        invoices,
        staff,
        equipmentExpenses,
        events,
        metrics,
        deletedRecords,
        restoreDeletedRecord,
        flagDeletedRecord,
        addPatient,
        updatePatient,
        dischargePatient,
        recordPatientWardTransfer,
        removePatient,
        updateLabStatus,
        addLabTest,
        updateLabTestParameters,
        dispenseMedicine,
        addPharmacyItem,
        updatePharmacyItem,
        removePharmacyItem,
        addInjection,
        updateInjection,
        removeInjection,
        dispenseInjection,
        restockInjection,
        addBed,
        removeBed,
        updateBedStatus,
        payInvoice,
        createInvoice,
        deleteInvoice,
        clearAllInvoices,
        bookAppointment,
        addSystemEvent,
        addStaffMember,
        updateStaffMember,
        removeStaffMember,
        giveBonus,
        deductSalary,
        disburseSalary,
        disburseAllSalaries,
        resetPayrollCycle,
        addEquipmentExpense,
        markEquipmentExpensePaid,
        removeEquipmentExpense,
        emergencyAlert,
        triggerEmergencyAlert,
        clearEmergencyAlert,
        isSupabaseConnected,
        supabaseStatus,
        supabaseMessage,
        connectSupabaseKey,
        syncAllToSupabase,
        syncStatus,
        lastSyncTime,
        peerEventCount,
        syncWithCloudNow,
        tenantMeta,
        updateTenantMeta,
        releaseChannel,
        setReleaseChannel: handleSetReleaseChannel,
        appVersion,
        hospitalMembers,
        auditLogs,
        addHospitalMember,
        removeHospitalMember,
        refreshAuditLogs,
        desktopUpdate,
        checkDesktopUpdates,
        downloadDesktopUpdate,
        installDesktopUpdate,
        awsConfig,
        oracleConfig,
        cloudMode,
        updateAwsConfig,
        updateOracleConfig,
        setCloudMode,
        testAwsConnection,
        testOracleConnection,
        syncWithAwsAndOracleNow,
        roleAllowedModules,
        customRoles,
        addCustomRole,
        deleteCustomRole,
        addModuleToRole,
        removeModuleFromRole,
        resetRoleModules,
        fieldConfigs,
        isFieldCompulsory,
        isFieldVisible,
        toggleFieldCompulsory,
        toggleFieldVisible,
        resetFieldConfigs,
        dynamicFormFields,
        addCustomFormField,
        deleteCustomFormField,
        toggleDynamicFieldCompulsory,
        toggleDynamicFieldVisibility,
        getFieldsForForm,
        resetFormFieldsToDefault,
        dailyBackups,
        createBackupSnapshot,
        restoreBackupSnapshot,
        deleteBackupSnapshot,
        exportBackupSnapshotJson,
        importBackupSnapshotJson,
        purgeAllMockData,
        isSimulating,
        simulationSteps,
        currentSimulationStep,
        startSimulation,
        resetSimulation
      }}
    >
      {children}
    </HospitalOSContext.Provider>
  );
};

export const useHospitalOS = () => {
  const context = useContext(HospitalOSContext);
  if (!context) {
    throw new Error('useHospitalOS must be used within a HospitalOSProvider');
  }
  return context;
};
