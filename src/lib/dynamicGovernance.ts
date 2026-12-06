import { UserRole, NavigationModule, HospitalFieldConfig, HospitalDailyBackupSnapshot, RoleModuleMap, CustomRoleDefinition } from '../types';

export const DEFAULT_ROLE_MODULES: RoleModuleMap = {
  owner: [
    'daily_transactions',
    'salaries'
  ],
  admin: [
    'admin_payroll',
    'form_builder',
    'deletion_audit',
    'governance_customizer'
  ],
  doctor: [
    'doctors',
    'patients'
  ],
  nurse: [
    'operations',
    'medication_schedule',
    'shift_handover'
  ],
  receptionist: [
    'patients',
    'operations'
  ],
  lab_tech: [
    'lims'
  ],
  pharmacist: [
    'pharmacy',
    'injections',
    'drug_safety',
    'expiry_tracker'
  ],
  accountant: [
    'billing',
    'insurance'
  ],
  hr_manager: [
    'salaries'
  ],
  super_admin: [
    'super_admin',
    'daily_transactions',
    'deletion_audit',
    'governance_customizer'
  ],
  patient: [
    'patient_portal'
  ]
};

export const ALL_AVAILABLE_MODULES: { id: NavigationModule; label: string; description: string; isFinancial?: boolean }[] = [
  { id: 'admin_payroll', label: 'Admin Dashboard & Governance', description: 'Primary hospital governance and sector management' },
  { id: 'form_builder', label: 'Dynamic Forms Studio', description: 'Customize Patient, Prescription, OPD and Role Form Fields' },
  { id: 'daily_transactions', label: 'Daily Transaction Ledger (Owner Only)', description: 'Real-time daily/monthly revenue ledger with cash vs card analytics', isFinancial: true },
  { id: 'billing', label: 'Billing & Cashier Invoicing (Owner Only)', description: 'Invoicing, receipts, and multi-mode payment collection', isFinancial: true },
  { id: 'insurance', label: 'Insurance & Claims TPA Desk (Owner Only)', description: 'Cashless pre-authorizations and government PMJAY schemes', isFinancial: true },
  { id: 'salaries', label: 'Payroll & Staff Salaries (Owner Only)', description: 'Staff attendance, compensation, and salary disbursements', isFinancial: true },
  { id: 'deletion_audit', label: 'Deleted Records Vault', description: 'Anti-fraud audit log and recovery desk for purged records' },
  { id: 'governance_customizer', label: 'Daily Patient Backups & Archive', description: 'Automated daily patient archives, disaster recovery, and data protection' },
  { id: 'patients', label: 'Patient Directory & Registration', description: 'Inpatient & outpatient admissions and records' },
  { id: 'doctors', label: 'Doctor OPD Consultation & Prescriptions', description: 'Clinical examinations, ICD-10 notes, and digital prescriptions' },
  { id: 'operations', label: 'Ward & Bed Operations', description: 'Real-time bed allocation, occupancy map, and transfers' },
  { id: 'medication_schedule', label: 'Medication Administration Schedule', description: 'Nurse shift chart for scheduled IV, IM, and oral medications' },
  { id: 'shift_handover', label: 'Shift Handover & Vitals Log', description: 'Inter-shift patient condition notes and clinical alerts' },
  { id: 'pharmacy', label: 'Pharmacy Dispensary & Stores', description: 'Inventory, batch tracking, and prescription dispensing' },
  { id: 'injections', label: 'Injections & Infusions Desk', description: 'Cold-chain storage, vials, ampoules, and dose logging' },
  { id: 'drug_safety', label: 'Drug Safety & Allergy Screening', description: 'Allergy checking and adverse interaction prevention' },
  { id: 'expiry_tracker', label: 'Near-Expiry Tracker & Vendor Returns', description: '90-day expiry notifications and vendor credit returns' },
  { id: 'lims', label: 'Laboratory Diagnostics (LIMS)', description: 'Blood, bio, and imaging test orders and verification' },
  { id: 'super_admin', label: 'Super Admin Multi-Hospital Network', description: 'Tenant provisioning and platform subscription control' },
  { id: 'patient_portal', label: 'Patient Self-Service Portal', description: 'Patient access to personal medical records and invoices' }
];

export const DEFAULT_FIELD_CONFIGS: HospitalFieldConfig[] = [
  // Patient Fields
  { id: 'pat_phone', section: 'patient', fieldName: 'phone', label: 'Primary Contact Phone', isCompulsory: true, isVisible: true, description: 'Required for SMS notifications & duplicate checking' },
  { id: 'pat_age', section: 'patient', fieldName: 'age', label: 'Patient Age / DOB', isCompulsory: true, isVisible: true, description: 'Clinical age calculation' },
  { id: 'pat_gender', section: 'patient', fieldName: 'gender', label: 'Gender', isCompulsory: true, isVisible: true, description: 'Ward assignment & clinical protocols' },
  { id: 'pat_bloodGroup', section: 'patient', fieldName: 'bloodGroup', label: 'Blood Group', isCompulsory: false, isVisible: true, description: 'Blood transfusion safety' },
  { id: 'pat_abhaId', section: 'patient', fieldName: 'abhaId', label: 'ABHA Health ID (ABDM)', isCompulsory: false, isVisible: true, description: 'National Digital Health Mission ID' },
  { id: 'pat_email', section: 'patient', fieldName: 'email', label: 'Email Address', isCompulsory: false, isVisible: true, description: 'Digital bills & medical reports dispatch' },
  { id: 'pat_emergencyContact', section: 'patient', fieldName: 'emergencyContact', label: 'Emergency Contact Person', isCompulsory: false, isVisible: true, description: 'Next of kin notification' },
  { id: 'pat_address', section: 'patient', fieldName: 'address', label: 'Residential Address', isCompulsory: false, isVisible: true, description: 'Patient domicile records' },
  { id: 'pat_allergies', section: 'patient', fieldName: 'allergies', label: 'Known Drug Allergies', isCompulsory: false, isVisible: true, description: 'Adverse drug reaction prevention' },
  { id: 'pat_insurance', section: 'patient', fieldName: 'insurance', label: 'Insurance / TPA Policy', isCompulsory: false, isVisible: true, description: 'Cashless claims processing' },

  // Billing & Invoicing Fields
  { id: 'bill_paymentMethod', section: 'billing', fieldName: 'paymentMethod', label: 'Payment Method (Cash/Card/UPI)', isCompulsory: true, isVisible: true, description: 'Cashier reconciliation' },
  { id: 'bill_taxRate', section: 'billing', fieldName: 'taxRate', label: 'GST Tax Percentage', isCompulsory: false, isVisible: true, description: 'Tax breakdown on medical goods' },
  { id: 'bill_discount', section: 'billing', fieldName: 'discount', label: 'Authorized Discount', isCompulsory: false, isVisible: true, description: 'Management concession' },
  { id: 'bill_transactionRef', section: 'billing', fieldName: 'transactionRef', label: 'Transaction Reference ID', isCompulsory: false, isVisible: true, description: 'Bank / UPI transaction tracking' },

  // Doctor Consultation Fields
  { id: 'doc_icd10', section: 'doctor', fieldName: 'icd10Code', label: 'ICD-10 Diagnostic Classification', isCompulsory: false, isVisible: true, description: 'Standard clinical diagnosis code' },
  { id: 'doc_vitals', section: 'doctor', fieldName: 'vitalsAtConsultation', label: 'Vital Signs at Consultation', isCompulsory: true, isVisible: true, description: 'Temperature, BP, Pulse, SpO2' },
  { id: 'doc_followUp', section: 'doctor', fieldName: 'followUpDays', label: 'Follow-up Recommendation', isCompulsory: false, isVisible: true, description: 'Return consultation timing' },

  // Pharmacy Fields
  { id: 'pharma_batchNo', section: 'pharmacy', fieldName: 'batchNo', label: 'Manufacturer Batch Number', isCompulsory: true, isVisible: true, description: 'Drug batch recall safety' },
  { id: 'pharma_expiryDate', section: 'pharmacy', fieldName: 'expiryDate', label: 'Medicine Expiry Date', isCompulsory: true, isVisible: true, description: 'Expiry surveillance' },
  { id: 'pharma_rackLocation', section: 'pharmacy', fieldName: 'rackLocation', label: 'Storage Rack Shelf Code', isCompulsory: false, isVisible: true, description: 'Dispensary physical bin location' }
];

const ROLE_MODULES_STORAGE_KEY = 'hospital_custom_role_modules_v2';
const FIELD_CONFIGS_STORAGE_KEY = 'hospital_custom_field_configs_v2';
const DAILY_BACKUPS_STORAGE_KEY = 'hospital_daily_backups_v2';

export function loadStoredRoleModules(): RoleModuleMap {
  try {
    const raw = localStorage.getItem(ROLE_MODULES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const cleaned: RoleModuleMap = { ...DEFAULT_ROLE_MODULES };
        for (const [k, v] of Object.entries(parsed)) {
          if (Array.isArray(v)) {
            cleaned[k as UserRole] = Array.from(new Set((v as NavigationModule[]).filter(m => String(m) !== 'architecture')));
          }
        }
        // Strict enforcement: Owner only sees Daily Transactions revenue ledger and Staff Salaries
        cleaned.owner = ['daily_transactions', 'salaries'];
        // Strict enforcement: Admin sees only administrative governance desks
        cleaned.admin = [
          'admin_payroll',
          'form_builder',
          'deletion_audit',
          'governance_customizer'
        ];
        return cleaned;
      }
    }
  } catch { }
  return { ...DEFAULT_ROLE_MODULES };
}

export function saveStoredRoleModules(map: RoleModuleMap): void {
  try {
    localStorage.setItem(ROLE_MODULES_STORAGE_KEY, JSON.stringify(map));
  } catch { }
}

export function loadStoredFieldConfigs(): HospitalFieldConfig[] {
  try {
    const raw = localStorage.getItem(FIELD_CONFIGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch { }
  return [...DEFAULT_FIELD_CONFIGS];
}

export function saveStoredFieldConfigs(configs: HospitalFieldConfig[]): void {
  try {
    localStorage.setItem(FIELD_CONFIGS_STORAGE_KEY, JSON.stringify(configs));
  } catch { }
}

export function loadStoredDailyBackups(tenantId?: string): HospitalDailyBackupSnapshot[] {
  if (!tenantId) return [];
  const scopedKey = `${DAILY_BACKUPS_STORAGE_KEY}__${tenantId}`;
  try {
    const raw = localStorage.getItem(scopedKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter(b => !b.tenantId || b.tenantId === tenantId);
    }

    // One-time migration from legacy unscoped key: only keep snapshots matching this exact tenantId
    const legacyRaw = localStorage.getItem(DAILY_BACKUPS_STORAGE_KEY);
    if (legacyRaw) {
      const parsedLegacy = JSON.parse(legacyRaw);
      if (Array.isArray(parsedLegacy)) {
        const ownSnaps = parsedLegacy.filter(b => b && b.tenantId === tenantId);
        if (ownSnaps.length > 0) {
          localStorage.setItem(scopedKey, JSON.stringify(ownSnaps));
        }
        return ownSnaps;
      }
    }
  } catch { }
  return [];
}

export function saveStoredDailyBackups(backups: HospitalDailyBackupSnapshot[], tenantId?: string): void {
  const scope = tenantId || backups[0]?.tenantId;
  if (!scope) return;
  try {
    const scopedOnly = backups.filter(b => !b.tenantId || b.tenantId === scope);
    localStorage.setItem(`${DAILY_BACKUPS_STORAGE_KEY}__${scope}`, JSON.stringify(scopedOnly));
  } catch { }
}

const CUSTOM_ROLES_STORAGE_KEY = 'hospital_custom_roles_v1';

export const BUILTIN_ROLES: CustomRoleDefinition[] = [
  {
    id: 'owner',
    label: 'Hospital Owner & Trustee',
    code: 'OW',
    description: 'Hospital ownership, daily revenue transactions ledger, and staff salary payroll',
    department: 'Hospital Board of Trustees & Ownership',
    baseSalary: 150000,
    allowedModules: ['daily_transactions', 'salaries'],
    isBuiltIn: true
  },
  {
    id: 'admin',
    label: 'Hospital Administrator',
    code: 'AD',
    description: 'Superintendent, administrative governance, department credentials, and facility auditing',
    department: 'Hospital Administration & HR',
    baseSalary: 95000,
    allowedModules: [
      'admin_payroll',
      'form_builder',
      'deletion_audit',
      'governance_customizer'
    ],
    isBuiltIn: true
  },
  {
    id: 'doctor',
    label: 'Doctor / Physician',
    code: 'DR',
    description: 'Clinical OPD consultations, patient diagnoses, and medical prescriptions',
    department: 'OPD & Inpatient Care',
    baseSalary: 85000,
    allowedModules: ['doctors', 'patients'],
    isBuiltIn: true
  },
  {
    id: 'nurse',
    label: 'Ward Nurse',
    code: 'NR',
    description: 'Bedside inpatient monitoring, medication administration, and shift handovers',
    department: 'Inpatient Wards & ICU',
    baseSalary: 45000,
    allowedModules: ['operations', 'medication_schedule', 'shift_handover'],
    isBuiltIn: true
  },
  {
    id: 'receptionist',
    label: 'Reception Desk',
    code: 'FD',
    description: 'Patient admissions, outpatient registrations, triage queue & token assignment',
    department: 'Front Desk & Patient Admissions',
    baseSalary: 35000,
    allowedModules: ['patients', 'operations'],
    isBuiltIn: true
  },
  {
    id: 'pharmacist',
    label: 'Pharmacist',
    code: 'PH',
    description: 'Pharmaceutical dispensing, inventory stock, narcotics register, and expiry audits',
    department: 'Hospital Central Pharmacy',
    baseSalary: 50000,
    allowedModules: ['pharmacy', 'injections', 'drug_safety', 'expiry_tracker'],
    isBuiltIn: true
  },
  {
    id: 'lab_tech',
    label: 'Lab Technologist',
    code: 'LB',
    description: 'Pathology, hematology, biochemistry test analysis, and LIMS certification',
    department: 'Pathology & Diagnostic LIMS',
    baseSalary: 45000,
    allowedModules: ['lims'],
    isBuiltIn: true
  },
  {
    id: 'accountant',
    label: 'Accountant / Cashier',
    code: 'AC',
    description: 'Patient billing, invoices, insurance claim settlement, and daily ledgers',
    department: 'Accounts & Billing Department',
    baseSalary: 50000,
    allowedModules: ['billing', 'insurance'],
    isBuiltIn: true
  }
];

export function loadStoredCustomRoles(): CustomRoleDefinition[] {
  try {
    const raw = localStorage.getItem(CUSTOM_ROLES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {}
  return [];
}

export function saveStoredCustomRoles(roles: CustomRoleDefinition[]): void {
  try {
    localStorage.setItem(CUSTOM_ROLES_STORAGE_KEY, JSON.stringify(roles));
  } catch {}
}

export function getAllRoles(): CustomRoleDefinition[] {
  const custom = loadStoredCustomRoles();
  const map = new Map<string, CustomRoleDefinition>();
  BUILTIN_ROLES.forEach(r => map.set(r.id, r));
  custom.forEach(r => map.set(r.id, r));
  return Array.from(map.values());
}
