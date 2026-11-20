import { UserRole, NavigationModule, HospitalFieldConfig, HospitalDailyBackupSnapshot, RoleModuleMap } from '../types';

export const DEFAULT_ROLE_MODULES: RoleModuleMap = {
  admin: [
    'admin_payroll',
    'daily_transactions',
    'deletion_audit',
    'governance_customizer',
    'architecture'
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
    'narcotics_register',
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
    'governance_customizer',
    'architecture'
  ],
  patient: [
    'patient_portal'
  ]
};

export const ALL_AVAILABLE_MODULES: { id: NavigationModule; label: string; description: string }[] = [
  { id: 'admin_payroll', label: 'Admin Dashboard & Governance', description: 'Primary hospital governance and sector management' },
  { id: 'daily_transactions', label: 'Daily Transaction Ledger', description: 'Real-time daily/monthly revenue ledger with cash vs card analytics' },
  { id: 'deletion_audit', label: 'Deleted Records Vault', description: 'Anti-fraud audit log and recovery desk for purged records' },
  { id: 'governance_customizer', label: 'Dynamic Hospital & Field Governance', description: 'Customize role tabs, compulsory fields, and daily backups' },
  { id: 'architecture', label: 'AWS & Oracle Cloud Hub', description: 'EC2, S3 PACS, OCI ARM, Autonomous DB, and multi-cloud sync' },
  { id: 'patients', label: 'Patient Directory & Registration', description: 'Inpatient & outpatient admissions and records' },
  { id: 'doctors', label: 'Doctor OPD Consultation & Prescriptions', description: 'Clinical examinations, ICD-10 notes, and digital prescriptions' },
  { id: 'operations', label: 'Ward & Bed Operations', description: 'Real-time bed allocation, occupancy map, and transfers' },
  { id: 'medication_schedule', label: 'Medication Administration Schedule', description: 'Nurse shift chart for scheduled IV, IM, and oral medications' },
  { id: 'shift_handover', label: 'Shift Handover & Vitals Log', description: 'Inter-shift patient condition notes and clinical alerts' },
  { id: 'pharmacy', label: 'Pharmacy Dispensary & Stores', description: 'Inventory, batch tracking, and prescription dispensing' },
  { id: 'injections', label: 'Injections & Infusions Desk', description: 'Cold-chain storage, vials, ampoules, and dose logging' },
  { id: 'narcotics_register', label: 'Narcotics & High-Alert Register', description: 'Schedule X/H drug tracking with double-signoff' },
  { id: 'drug_safety', label: 'Drug Safety & Allergy Screening', description: 'Allergy checking and adverse interaction prevention' },
  { id: 'expiry_tracker', label: 'Near-Expiry Tracker & Vendor Returns', description: '90-day expiry notifications and vendor credit returns' },
  { id: 'lims', label: 'Laboratory Diagnostics (LIMS)', description: 'Blood, bio, and imaging test orders and verification' },
  { id: 'billing', label: 'Billing & Cashier Invoicing', description: 'Invoicing, receipts, and multi-mode payment collection' },
  { id: 'insurance', label: 'Insurance & Claims TPA Desk', description: 'Cashless pre-authorizations and government PMJAY schemes' },
  { id: 'salaries', label: 'Payroll & Staff Salaries', description: 'Staff attendance, compensation, and salary disbursements' },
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
        return { ...DEFAULT_ROLE_MODULES, ...parsed };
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

export function loadStoredDailyBackups(): HospitalDailyBackupSnapshot[] {
  try {
    const raw = localStorage.getItem(DAILY_BACKUPS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch { }
  return [];
}

export function saveStoredDailyBackups(backups: HospitalDailyBackupSnapshot[]): void {
  try {
    localStorage.setItem(DAILY_BACKUPS_STORAGE_KEY, JSON.stringify(backups));
  } catch { }
}
