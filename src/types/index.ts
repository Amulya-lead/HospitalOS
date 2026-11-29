export type TenantType = 'hospital' | 'clinic' | 'diagnostic' | 'network';

export interface Branch {
  id: string;
  name: string;
  city: string;
  beds: number;
  activeDoctors: number;
}

export interface Tenant {
  id: string;
  name: string;
  type: TenantType;
  logo: string;
  tagline: string;
  licenseNumber: string;
  branches: Branch[];
  currentBranchId: string;
  abdmFacilityId: string;
  nabhAccredited: boolean;
  themeColor: string;
  subscriptionPlan?: SubscriptionPlan;
  status?: TenantAccountStatus;
  releaseChannel?: ReleaseChannel;
}

export type UserRole =
  | 'owner'
  | 'admin'
  | 'doctor'
  | 'nurse'
  | 'receptionist'
  | 'lab_tech'
  | 'pharmacist'
  | 'hr_manager'
  | 'accountant'
  | 'super_admin'
  | 'patient'
  | (string & {});

export interface CustomRoleDefinition {
  id: string;
  label: string;
  code: string;
  description?: string;
  department?: string;
  baseSalary?: number;
  allowedModules: NavigationModule[];
  isBuiltIn?: boolean;
  createdAt?: string;
}

export type SubscriptionPlan = 'Starter' | 'Pro' | 'Enterprise';
export type TenantAccountStatus = 'Active' | 'Suspended';
export type ReleaseChannel = 'Production' | 'Staging' | 'Development';

export interface TenantGovernanceMeta {
  plan: SubscriptionPlan;
  status: TenantAccountStatus;
  releaseChannel?: ReleaseChannel;
  createdAt?: string;
}

export interface HospitalMember {
  id: string;
  tenantId: string;
  userId: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt?: string;
}

export interface AuditLogEntry {
  id: string;
  tenantId: string;
  actorUserId?: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceTable: string;
  resourceId?: string;
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface DeletedRecordEntry {
  id: string;
  tenantId: string;
  resourceType: 'invoice' | 'patient' | 'pharmacy' | 'injection' | 'bed' | 'staff' | 'equipment';
  resourceId: string;
  deletedAt: string;
  deletedByEmail: string;
  deletedByRole: string;
  deletedByName: string;
  title: string;
  financialAmount?: number;
  paymentMethod?: string;
  isCashRisk?: boolean;
  status: 'Deleted' | 'Restored' | 'Flagged';
  snapshot: any;
  notes?: string;
}

export interface DesktopUpdateState {
  status: 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error' | 'dev-mode';
  version?: string;
  progress?: number;
  message?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  title: string;
  department: string;
  avatar: string;
  hprId?: string; // Healthcare Professional Registry
  specialization?: string;
}

export interface PatientVital {
  temperature: string; // e.g., "98.6 °F"
  bloodPressure: string; // e.g., "120/80 mmHg"
  pulseRate: number; // bpm
  spO2: number; // %
  respiratoryRate: number;
  bmi: string;
  recordedAt: string;
}

export interface WardTransferRecord {
  id: string;
  transferredAt: string; // e.g., "2026-11-15 14:30"
  fromBedNumber: string;
  fromWard: string;
  toBedNumber: string;
  toWard: string;
  reason?: string;
  transferredBy?: string;
}

export interface Patient {
  id: string; // e.g. "PT-2026-0891"
  abhaId: string; // Ayushman Bharat Health Account
  abhaAddress: string; // e.g. "aarav.sharma@abdm"
  name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup: string;
  phone: string;
  email: string;
  emergencyContact: {
    name: string;
    relationship: string;
    phone: string;
  };
  allergies: string[];
  chronicConditions: string[];
  status: 'Outpatient' | 'Admitted' | 'Discharged' | 'In Emergency' | 'Consulting';
  assignedDoctorId: string;
  assignedDoctorName: string;
  department?: string;
  assignedBed?: string;
  ward?: string;
  admissionDate?: string; // Date patient was admitted (e.g. "2026-11-12 10:30")
  lastBed?: string; // Preserved last bed occupied prior to discharge
  lastWard?: string; // Preserved last ward occupied prior to discharge
  vitals: PatientVital;
  registrationDate: string;
  recentDiagnosis?: string;
  insuranceProvider?: string;
  insurancePolicyNo?: string;
  totalBilled: number;
  pendingBalance: number;
  dischargeDate?: string;
  dischargeSummary?: string;
  transferHistory?: WardTransferRecord[]; // History of ward and bed transfers
  address?: string; // Residential Domicile Address
  customFields?: Record<string, any>; // Dynamic custom fields configured by Admin
}

export interface Doctor {
  id: string;
  name: string;
  specialization: string;
  department: string;
  qualification: string;
  experienceYears: number;
  hprId: string;
  consultationFee: number;
  availableDays: string[];
  timing: string;
  currentRoom: string;
  todayAppointmentsCount: number;
  rating: number;
  avatar: string;
  status: 'In Consultation' | 'Available' | 'On Round' | 'In Surgery' | 'Offline';
}

export interface ConsultationRecord {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  department?: string;
  hospitalId?: string;
  hospitalName?: string;
  timestamp: string;
  date?: string;
  timeSlot?: string;
  symptoms: string[];
  diagnosis: string;
  icd10Code: string;
  clinicalNotes: string;
  prescriptions: PrescribedMedicine[];
  orderedLabTests: string[];
  followUpDays: number;
  vitalsAtConsultation: PatientVital;
  signedDigitally: boolean;
  fee?: number;
  invoiceId?: string;
  paymentStatus?: 'Paid' | 'Unpaid';
}

export interface PrescribedMedicine {
  id: string;
  medicineName: string;
  dosage: string; // "500 mg"
  frequency: string; // "1-0-1 (After Food)"
  duration: string; // "5 Days"
  instructions: string;
  dispensed: boolean;
}

export type LabTestStatus = 'Ordered' | 'Sample Collected' | 'Analyzing' | 'Pending Review' | 'Approved' | 'Delivered';

export interface LabTestOrder {
  id: string;
  barcode: string;
  patientId: string;
  patientName: string;
  patientAge: number;
  patientGender: string;
  testName: string;
  category: string;
  orderedByDoctor: string;
  orderedAt: string;
  sampleType: string; // Blood, Urine, Serum, Swab, Sputum
  status: LabTestStatus;
  technicianName?: string;
  parameters: {
    name: string;
    value: string;
    unit: string;
    normalRange: string;
    isAbnormal: boolean;
  }[];
  criticalAlert: boolean;
  doctorApprovedAt?: string;
  approvedBy?: string;
  reportUrl?: string;
  cost: number;
  customFields?: Record<string, any>;
}

export interface PharmacyItem {
  id: string;
  name: string;
  genericName: string;
  category: 'Antibiotic' | 'Analgesic' | 'Cardiovascular' | 'Antidiabetic' | 'Respiratory' | 'Emergency IV' | (string & {});
  batchNo: string;
  stockQty: number;
  reorderLevel: number;
  unitPrice: number;
  mrp: number;
  expiryDate: string;
  supplier: string;
  rackLocation: string;
  requiresPrescription: boolean;
  purchasePrice?: number;
  scheme?: string;
  discountPercentage?: number;
  schemeRemarks?: string;
  customFields?: Record<string, any>;
}

export type InjectionRoute = 'IV' | 'IM' | 'SC' | 'ID' | 'IV Infusion' | 'Subcutaneous' | 'Multi-Route';
export type InjectionPackaging = 'Vial' | 'Ampoule' | 'Pre-filled Syringe' | 'Infusion Bottle' | 'Cartridge';
export type InjectionStorage = 'Room Temp (15-25°C)' | 'Cold Storage 2-8°C (Refrigerator)' | 'Deep Freeze (-20°C)' | 'Protect from Light';

export interface InjectionItem {
  id: string;
  name: string;
  genericName: string;
  brandName?: string;
  route: InjectionRoute;
  packaging: InjectionPackaging;
  strength: string;
  batchNo: string;
  stockQty: number;
  reorderLevel: number;
  unitCost: number;
  mrp: number;
  expiryDate: string;
  manufacturer: string;
  storageCondition: InjectionStorage;
  reconstitutionNotes?: string;
  isHighAlert?: boolean;
  scheduleDrug?: 'Schedule H' | 'Schedule H1' | 'Schedule X' | 'General Rx' | 'High Alert';
  rackLocation?: string;
  createdAt?: string;
  customFields?: Record<string, any>;
  updatedAt?: string;
}

export interface InjectionAdministrationRecord {
  id: string;
  injectionId: string;
  injectionName: string;
  batchNo: string;
  quantity: number;
  patientId?: string;
  patientName: string;
  bedNumber?: string;
  ward?: string;
  administeredBy: string;
  administeredAt: string;
  routeUsed: string;
  diluentUsed?: string;
  doseGiven?: string;
  notes?: string;
}

export interface Bed {
  id: string;
  bedNumber: string;
  wardType: 'ICU' | 'Emergency Triage' | 'Deluxe Private' | 'Semi-Private' | 'General Male' | 'General Female';
  floor: string;
  status: 'Occupied' | 'Available' | 'Cleaning' | 'Maintenance' | 'Reserved';
  patientId?: string;
  patientName?: string;
  admittedAt?: string;
  nurseInCharge?: string;
  oxygenEquipped: boolean;
  ventilatorEquipped: boolean;
  dailyRate: number;
}

export interface BillingInvoice {
  id: string;
  patientId: string;
  patientName: string;
  abhaId: string;
  invoiceDate: string;
  type: 'OPD Consultation' | 'IPD Admission' | 'Diagnostics' | 'Pharmacy' | 'Comprehensive Package';
  items: {
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate: number; // 0, 5, 12, 18%
    total: number;
  }[];
  subtotal: number;
  taxAmount: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  paymentMethod: 'UPI' | 'Credit/Debit Card' | 'Cash' | 'Insurance Cashless (TPA)' | 'PMJAY' | 'Pending';
  status: 'Paid' | 'Partially Paid' | 'Unpaid' | 'Claim Processing';
  insuranceClaimStatus?: 'Submitted' | 'Pre-Authorized' | 'Approved' | 'Disputed' | 'Reimbursed';
  transactionRef?: string;
}

export interface SystemEventLog {
  id: string;
  timestamp: string;
  module: 'PATIENT' | 'DOCTOR' | 'LIMS' | 'PHARMACY' | 'BILLING' | 'BEDS' | 'NOTIFICATIONS' | 'SECURITY';
  title: string;
  description: string;
  severity: 'info' | 'success' | 'warning' | 'critical';
  actor: string;
  patientId?: string;
}

export interface StaffEmployee {
  id: string;
  name: string;
  designation: string;
  department: string;
  role: UserRole;
  phone: string;
  email: string;
  joiningDate: string;
  shift: 'Morning (08:00 - 16:00)' | 'Evening (16:00 - 00:00)' | 'Night (00:00 - 08:00)' | 'General (09:00 - 18:00)';
  attendanceStatus: 'Present' | 'On Duty' | 'On Leave' | 'In OT';
  baseSalary: number;
  incentives: number;
  bonuses: number;
  deductions: number;
  salaryStatus: 'Paid' | 'Pending';
  lastDisbursedDate?: string;
  bonusReason?: string;
  deductionReason?: string;
  leavesTaken?: number;
  leaveAllowance?: number;
}

export interface OperationalMetrics {
  totalPatientsToday: number;
  opdCount: number;
  ipdAdmissions: number;
  activeDoctors: number;
  bedOccupancyRate: number; // percentage
  availableBeds: number;
  totalBeds: number;
  totalRevenueToday: number;
  pendingClaimsAmount: number;
  criticalLabAlerts: number;
  pendingPrescriptions: number;
  activeOtSurgeries: number;
}

export interface EquipmentExpense {
  id: string;
  equipmentName: string;
  category: 'Diagnostic' | 'Surgical & OT' | 'ICU & Life Support' | 'Ward & Furniture' | 'IT & Infrastructure' | 'Maintenance & Repair';
  department: string;
  vendor: string;
  quantity: number;
  amount: number;
  purchaseDate: string;
  paymentMethod: 'Bank Transfer' | 'UPI' | 'Card' | 'Cash' | 'Cheque';
  status: 'Paid' | 'Pending';
  notes?: string;
}

export type MultiCloudEngineMode = 'hybrid_auto' | 'aws_primary' | 'oracle_primary' | 'supabase_primary' | 'local_offline';

export interface AwsCloudConfig {
  region: string;
  accessKeyId: string;
  secretAccessKeyMasked: string;
  ec2InstanceId: string;
  ec2PublicIp: string;
  ec2Status: 'running' | 'stopped' | 'pending' | 'rebooting';
  ec2InstanceType: string;
  ec2ApiGatewayUrl: string;
  s3BucketName: string;
  s3StorageClass: string;
  s3TotalObjects: number;
  s3UsedBytes: number;
  rdsEndpoint: string;
  rdsStatus: 'available' | 'backing-up' | 'modifying';
  rdsMultiAz: boolean;
  cloudWatchCpuPercent: number;
  cloudWatchMemoryPercent: number;
  lastPingLatencyMs: number;
  connected: boolean;
  lastSyncTime?: string;
}

export interface OracleCloudConfig {
  tenancyOcid: string;
  compartmentOcid: string;
  userOcid: string;
  region: string;
  armK3sClusterName: string;
  armK3sNodeStatus: 'active' | 'degraded' | 'syncing';
  armAllocatedOcpu: number;
  armAllocatedRamGb: number;
  autonomousDbName: string;
  autonomousDbTnsString: string;
  autonomousDbStatus: 'AVAILABLE' | 'STOPPED' | 'SCALING';
  goldenGateStreamId: string;
  goldenGateStatus: 'RUNNING' | 'PAUSED' | 'LAGGING';
  goldenGateLagMs: number;
  lastReplicationTimestamp?: string;
  connected: boolean;
}

export interface HospitalDailyBackupSnapshot {
  id: string;
  timestamp: string;
  dateKey: string; // YYYY-MM-DD
  tenantId: string;
  tenantName: string;
  totalRecordsCount: number;
  stats: {
    patientsCount: number;
    invoicesCount: number;
    totalRevenue: number;
    bedsCount: number;
    pharmacyCount: number;
    injectionsCount: number;
    staffCount: number;
    labTestsCount: number;
  };
  payload: {
    patients: Patient[];
    invoices: BillingInvoice[];
    beds: Bed[];
    pharmacyItems: PharmacyItem[];
    injections: InjectionItem[];
    injectionLogs: InjectionAdministrationRecord[];
    staff: StaffEmployee[];
    labTests: LabTestOrder[];
    equipmentExpenses: EquipmentExpense[];
    deletedRecords: DeletedRecordEntry[];
  };
  note?: string;
  isAutoDaily?: boolean;
}

export type FormIdentifier =
  | 'patient_registration'
  | 'doctor_prescription'
  | 'doctor_consultation'
  | 'nurse_inpatient'
  | 'nurse_shift_handover'
  | 'nurse_medication_schedule'
  | 'lab_test_order'
  | 'pharmacy_dispense'
  | 'billing_invoice'
  | 'insurance_claim'
  | 'injection_administration'
  | 'narcotics_dispense'
  | 'drug_allergy_record'
  | 'rtv_vendor_memo';

export type CustomFieldType = 'text' | 'number' | 'date' | 'select' | 'textarea' | 'checkbox';

export interface DynamicFormField {
  id: string;
  formId: FormIdentifier;
  fieldName: string;
  label: string;
  fieldType: CustomFieldType;
  options?: string[];
  placeholder?: string;
  defaultValue?: any;
  isCompulsory: boolean;
  isVisible: boolean;
  isSystemDefault?: boolean;
  helpText?: string;
}

export interface HospitalFieldConfig {
  id: string;
  section: 'patient' | 'billing' | 'doctor' | 'pharmacy';
  fieldName: string;
  label: string;
  isCompulsory: boolean;
  isVisible: boolean;
  description?: string;
}

export type NavigationModule =
  | 'doctors'
  | 'patients'
  | 'operations'
  | 'lims'
  | 'pharmacy'
  | 'injections'
  | 'drug_safety'
  | 'expiry_tracker'
  | 'billing'
  | 'daily_transactions'
  | 'deletion_audit'
  | 'admin_payroll'
  | 'insurance'
  | 'salaries'
  | 'super_admin'
  | 'architecture'
  | 'governance_customizer'
  | 'patient_portal'
  | 'medication_schedule'
  | 'shift_handover'
  | 'form_builder'
  | 'group_meeting'
  | 'meetings'
  | 'chat'
  | 'vendor_trade';

export type RoleModuleMap = Record<UserRole, NavigationModule[]>;



