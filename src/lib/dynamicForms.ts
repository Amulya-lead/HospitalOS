import { FormIdentifier, DynamicFormField, CustomFieldType } from '../types';

export interface FormMetadata {
  id: FormIdentifier;
  title: string;
  category: 'Patient Care' | 'Clinical' | 'Nursing' | 'Diagnostics' | 'Pharmacy' | 'Financial';
  description: string;
  targetRole: string;
  iconName: string;
  accentColor: string;
}

export const SYSTEM_FORMS_REGISTRY: FormMetadata[] = [
  {
    id: 'patient_registration',
    title: 'Patient Registration & Intake Form',
    category: 'Patient Care',
    description: 'Demographics, National ABHA ID, Guardian, Insurance, Assigned Doctor, Department & Vitals recorded at reception desk.',
    targetRole: 'Receptionist / Front Desk & Inpatient Admissions',
    iconName: 'Users',
    accentColor: 'emerald'
  },
  {
    id: 'doctor_prescription',
    title: 'Doctor Digital Prescription (Rx) Form',
    category: 'Clinical',
    description: 'Patient selection, prescribing doctor, clinical diagnosis, prescribed medication regimen table, diet advice & follow-up.',
    targetRole: 'OPD Consultants & Inpatient Doctors',
    iconName: 'Pill',
    accentColor: 'teal'
  },
  {
    id: 'nurse_shift_handover',
    title: 'Nurse Shift Handover Form',
    category: 'Nursing',
    description: 'Inpatient selection, bed/ward, duty shift, outgoing/incoming nurses, current condition, instructions & vitals summary.',
    targetRole: 'Ward Nurses & Shift In-Charge',
    iconName: 'Clock',
    accentColor: 'emerald'
  },
  {
    id: 'nurse_medication_schedule',
    title: 'Nurse Medication Administration Schedule',
    category: 'Nursing',
    description: 'Inpatient selection, bed number, medicine name, dosage, administration route, duty shift slot & scheduled administration time.',
    targetRole: 'Ward Nurses & Medication In-Charge',
    iconName: 'Pill',
    accentColor: 'teal'
  },
  {
    id: 'lab_test_order',
    title: 'Laboratory Diagnostics (LIMS) Order Form',
    category: 'Diagnostics',
    description: 'Patient requisition, age, gender, test name profile, clinical category, specimen type, urgency priority & referring doctor.',
    targetRole: 'Doctors, Pathologists & Lab Technologists',
    iconName: 'FlaskConical',
    accentColor: 'purple'
  },
  {
    id: 'pharmacy_dispense',
    title: 'Pharmacy Formulary & Dispensation Form',
    category: 'Pharmacy',
    description: 'Formulary medicine brand name, generic formula, therapeutic category, batch number, stock units, unit price & counseling directions.',
    targetRole: 'Pharmacists & Dispensary Leads',
    iconName: 'ShieldAlert',
    accentColor: 'amber'
  },
  {
    id: 'billing_invoice',
    title: 'Patient Billing & Hospital Invoicing Form',
    category: 'Financial',
    description: 'Invoice generation, patient selection, billing department, billable amount, payment mode, discount & tax calculations.',
    targetRole: 'Accountants & Billing Cashiers',
    iconName: 'Receipt',
    accentColor: 'emerald'
  },
  {
    id: 'insurance_claim',
    title: 'Insurance & TPA Pre-Authorization Claim Form',
    category: 'Financial',
    description: 'TPA scheme selection, policy card number, estimated medical expense, care category & electronic document submission.',
    targetRole: 'TPA Desk & Insurance Coordinators',
    iconName: 'ShieldCheck',
    accentColor: 'teal'
  },
  {
    id: 'injection_administration',
    title: 'Hospital Injections & IV Formulary Form',
    category: 'Clinical',
    description: 'Injection name, generic molecule, route, packaging, strength, batch number, stock, storage temperature & schedule category.',
    targetRole: 'Ward Nurses & Injection In-Charge',
    iconName: 'Syringe',
    accentColor: 'teal'
  },
  {
    id: 'narcotics_dispense',
    title: 'Narcotics & Controlled Substances Dispensing Form',
    category: 'Pharmacy',
    description: 'Schedule X / NDPS narcotic dispensing, patient verification, dual-nurse witness signature, and custody ledger.',
    targetRole: 'Pharmacists & Senior Ward In-Charge',
    iconName: 'ShieldAlert',
    accentColor: 'rose'
  },
  {
    id: 'drug_allergy_record',
    title: 'Drug Safety & Patient Allergy Adverse Event Form',
    category: 'Clinical',
    description: 'Offending drug molecule, allergen category, reaction severity, clinical symptoms, and emergency intervention.',
    targetRole: 'Doctors, Nurses & Pharmacovigilance',
    iconName: 'AlertTriangle',
    accentColor: 'amber'
  },
  {
    id: 'rtv_vendor_memo',
    title: 'Near-Expiry Return-To-Vendor (RTV) Logistics Form',
    category: 'Financial',
    description: 'Near-expiry batch return, vendor supplier credit memo, quarantine reason, and refund credit tracking.',
    targetRole: 'Inventory Managers & Procurement Leads',
    iconName: 'RotateCcw',
    accentColor: 'indigo'
  }
];

export const DEFAULT_DYNAMIC_FORM_FIELDS: DynamicFormField[] = [
  // ─────────────────────────────────────────────────────────────
  // 1. PATIENT REGISTRATION FORM (Reception / Front Desk)
  // Mirrors PatientManagement.tsx "Register New Patient" Form
  // ─────────────────────────────────────────────────────────────
  {
    id: 'pat_full_name',
    formId: 'patient_registration',
    fieldName: 'name',
    label: 'Patient Full Name',
    fieldType: 'text',
    placeholder: 'e.g. Aarav Sharma',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Primary legal patient identity'
  },
  {
    id: 'pat_age',
    formId: 'patient_registration',
    fieldName: 'age',
    label: 'Patient Age',
    fieldType: 'number',
    placeholder: 'Years',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Clinical dosage and risk group calculation'
  },
  {
    id: 'pat_gender',
    formId: 'patient_registration',
    fieldName: 'gender',
    label: 'Biological Gender',
    fieldType: 'select',
    options: ['Male', 'Female', 'Other'],
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Ward and protocol assignment'
  },
  {
    id: 'pat_blood_group',
    formId: 'patient_registration',
    fieldName: 'bloodGroup',
    label: 'Blood Group',
    fieldType: 'select',
    options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Critical transfusion safety marker'
  },
  {
    id: 'pat_reg_date',
    formId: 'patient_registration',
    fieldName: 'registrationDate',
    label: 'Registration Date (Backdate Support)',
    fieldType: 'date',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Admission timestamp'
  },
  {
    id: 'pat_phone',
    formId: 'patient_registration',
    fieldName: 'phone',
    label: 'Primary Contact Mobile',
    fieldType: 'text',
    placeholder: '+91 98765 43210',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Used for SMS OTP, E-Prescriptions and bill alerts'
  },
  {
    id: 'pat_admission_status',
    formId: 'patient_registration',
    fieldName: 'status',
    label: 'Admission Status',
    fieldType: 'select',
    options: ['Outpatient', 'Admitted', 'In Emergency', 'Consulting'],
    defaultValue: 'Outpatient',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Current patient clinical trajectory'
  },
  {
    id: 'pat_assigned_doctor',
    formId: 'patient_registration',
    fieldName: 'assignedDoctorName',
    label: 'Assign Doctor',
    fieldType: 'text',
    placeholder: 'Consulting Doctor Name',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Primary attending physician'
  },
  {
    id: 'pat_department',
    formId: 'patient_registration',
    fieldName: 'department',
    label: 'Clinical Department',
    fieldType: 'select',
    options: [
      'Cardiology',
      'Neurology',
      'Orthopedics',
      'Pediatrics',
      'Oncology',
      'Emergency & Trauma',
      'General Medicine',
      'Gynecology & Obstetrics',
      'Dermatology',
      'Gastroenterology'
    ],
    defaultValue: 'General Medicine',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Clinical medical unit'
  },
  {
    id: 'pat_assigned_bed',
    formId: 'patient_registration',
    fieldName: 'assignedBed',
    label: 'Assign Bed (If Admitted)',
    fieldType: 'text',
    placeholder: 'e.g. ICU-02 / Ward-A Bed 104',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Ward bed allocation'
  },
  {
    id: 'pat_temp',
    formId: 'patient_registration',
    fieldName: 'temperature',
    label: 'Intake Temperature (°F)',
    fieldType: 'text',
    placeholder: '98.6 °F',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Baseline vitals: body temperature'
  },
  {
    id: 'pat_bp',
    formId: 'patient_registration',
    fieldName: 'bloodPressure',
    label: 'Intake Blood Pressure (mmHg)',
    fieldType: 'text',
    placeholder: '120/80 mmHg',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Baseline vitals: arterial blood pressure'
  },
  {
    id: 'pat_pulse',
    formId: 'patient_registration',
    fieldName: 'pulseRate',
    label: 'Intake Pulse Rate (BPM)',
    fieldType: 'number',
    placeholder: '72 BPM',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Baseline vitals: heart rate'
  },
  {
    id: 'pat_spo2',
    formId: 'patient_registration',
    fieldName: 'spO2',
    label: 'Intake Oxygen Saturation (SpO2 %)',
    fieldType: 'number',
    placeholder: '98 %',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Baseline vitals: blood oxygenation'
  },
  {
    id: 'pat_known_allergies',
    formId: 'patient_registration',
    fieldName: 'allergies',
    label: 'Known Drug Allergies',
    fieldType: 'text',
    placeholder: 'e.g. Penicillin, Sulfa, Aspirin (or None)',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Alerts doctors and pharmacists during prescription'
  },
  {
    id: 'pat_address',
    formId: 'patient_registration',
    fieldName: 'address',
    label: 'Residential Domicile Address',
    fieldType: 'textarea',
    placeholder: 'Street, Locality, City, State, PIN code...',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Billing and domicile records'
  },
  {
    id: 'pat_emergency_contact',
    formId: 'patient_registration',
    fieldName: 'emergencyContactPhone',
    label: 'Emergency Next-of-Kin Contact',
    fieldType: 'text',
    placeholder: 'Relative Name & Mobile number',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Urgent notification guardian'
  },
  {
    id: 'pat_abha_id',
    formId: 'patient_registration',
    fieldName: 'abhaId',
    label: 'Ayushman Bharat Health Account (ABHA ID)',
    fieldType: 'text',
    placeholder: '14-digit ABHA ID or @abdm',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Government ABDM electronic health record linking'
  },

  // ─────────────────────────────────────────────────────────────
  // 2. DOCTOR PRESCRIPTION (Rx) FORM (Doctor OPD Desk)
  // Mirrors DoctorManagement.tsx "Write Clinical Prescription (Rx)" Modal
  // ─────────────────────────────────────────────────────────────
  {
    id: 'rx_patient_select',
    formId: 'doctor_prescription',
    fieldName: 'patientId',
    label: 'Select Patient',
    fieldType: 'select',
    options: ['Choose Admitted / OPD Patient'],
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Registered patient receiving clinical prescription'
  },
  {
    id: 'rx_prescribing_doctor',
    formId: 'doctor_prescription',
    fieldName: 'doctorName',
    label: 'Prescribing Doctor',
    fieldType: 'text',
    placeholder: 'Consultant Physician Name',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Licensed physician issuing prescription'
  },
  {
    id: 'rx_clinical_department',
    formId: 'doctor_prescription',
    fieldName: 'department',
    label: 'Clinical Department',
    fieldType: 'select',
    options: [
      'General Medicine',
      'Cardiology',
      'Neurology',
      'Orthopedics',
      'Pediatrics',
      'Oncology',
      'Emergency & Trauma',
      'Gynecology & Obstetrics'
    ],
    defaultValue: 'General Medicine',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Consulting clinical department'
  },
  {
    id: 'rx_clinical_diagnosis',
    formId: 'doctor_prescription',
    fieldName: 'diagnosis',
    label: 'Clinical Diagnosis / Medical Condition',
    fieldType: 'text',
    placeholder: 'e.g. Acute Bronchitis, Type 2 DM with HTN',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: "Doctor's diagnostic clinical evaluation"
  },
  {
    id: 'rx_medication_name',
    formId: 'doctor_prescription',
    fieldName: 'medicineName',
    label: 'Drug / Brand Name',
    fieldType: 'text',
    placeholder: 'e.g. Tab. Paracetamol 650mg / Inj. Ceftriaxone 1g',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Prescribed medication brand or generic compound'
  },
  {
    id: 'rx_medication_dosage',
    formId: 'doctor_prescription',
    fieldName: 'dosage',
    label: 'Dosage & Strength',
    fieldType: 'text',
    placeholder: 'e.g. 500mg / 1 Vial / 10ml',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Specific dosage strength per administration'
  },
  {
    id: 'rx_medication_frequency',
    formId: 'doctor_prescription',
    fieldName: 'frequency',
    label: 'Frequency & Timing',
    fieldType: 'select',
    options: [
      '1-0-1 (Morning & Night after meals)',
      '1-0-0 (Morning after food)',
      '0-0-1 (Night at bedtime)',
      '1-1-1 (Thrice daily with food)',
      'SOS (As needed for pain/fever)',
      'Stat (Single immediate dose)'
    ],
    defaultValue: '1-0-1 (Morning & Night after meals)',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Frequency timetable for patient medication'
  },
  {
    id: 'rx_medication_duration',
    formId: 'doctor_prescription',
    fieldName: 'duration',
    label: 'Course Duration',
    fieldType: 'text',
    placeholder: 'e.g. 5 Days / 1 Week / 1 Month',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Total length of prescribed medication therapy'
  },
  {
    id: 'rx_medication_advice',
    formId: 'doctor_prescription',
    fieldName: 'instructions',
    label: 'Special Medication Advice',
    fieldType: 'text',
    placeholder: 'e.g. Take with warm water after food. Do not chew.',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Patient ingestion directions'
  },
  {
    id: 'rx_dietary_instructions',
    formId: 'doctor_prescription',
    fieldName: 'dietAdvice',
    label: 'Dietary & Lifestyle Advice',
    fieldType: 'textarea',
    placeholder: 'e.g. Low sodium diet, drink 3L warm fluids daily, avoid oily food',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Non-pharmacological guidance for patient recovery'
  },
  {
    id: 'rx_follow_up_schedule',
    formId: 'doctor_prescription',
    fieldName: 'followUp',
    label: 'Follow-Up Schedule',
    fieldType: 'text',
    placeholder: 'e.g. Review after 5 days / SOS if fever persists',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Scheduled return review visit'
  },
  {
    id: 'rx_order_lab_panel',
    formId: 'doctor_prescription',
    fieldName: 'orderLabTestWithRx',
    label: 'Order Connected Diagnostic Laboratory Panel',
    fieldType: 'checkbox',
    defaultValue: false,
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Direct auto-routing of test requisition to LIMS Laboratory'
  },

  // ─────────────────────────────────────────────────────────────
  // 3. NURSE SHIFT HANDOVER FORM (Nurse Station)
  // Mirrors NurseShiftHandover.tsx "Record Shift Handover Note" Modal
  // ─────────────────────────────────────────────────────────────
  {
    id: 'handover_patient_id',
    formId: 'nurse_shift_handover',
    fieldName: 'patientId',
    label: 'Select Inpatient (From Ward)',
    fieldType: 'select',
    options: ['Choose Admitted Ward Inpatient'],
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Admitted ward inpatient receiving duty handover'
  },
  {
    id: 'handover_patient_name',
    formId: 'nurse_shift_handover',
    fieldName: 'patientName',
    label: 'Patient Name',
    fieldType: 'text',
    placeholder: 'e.g. Uday / Priya Sharma',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Legal name of admitted inpatient'
  },
  {
    id: 'handover_bed_ward',
    formId: 'nurse_shift_handover',
    fieldName: 'bedNumber',
    label: 'Bed / Ward',
    fieldType: 'text',
    placeholder: 'e.g. ICU-102 / WAR-204',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Assigned bed allocation for the shift'
  },
  {
    id: 'handover_duty_shift',
    formId: 'nurse_shift_handover',
    fieldName: 'shift',
    label: 'Duty Shift',
    fieldType: 'select',
    options: ['Morning (08:00 - 16:00)', 'Evening (16:00 - 00:00)', 'Night (00:00 - 08:00)'],
    defaultValue: 'Morning (08:00 - 16:00)',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Active nurse shift cycle'
  },
  {
    id: 'handover_outgoing_nurse',
    formId: 'nurse_shift_handover',
    fieldName: 'outgoingNurse',
    label: 'Outgoing Nurse',
    fieldType: 'text',
    placeholder: 'e.g. Sister Anita Roy, RN',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Nurse handing over shift responsibility'
  },
  {
    id: 'handover_incoming_nurse',
    formId: 'nurse_shift_handover',
    fieldName: 'incomingNurse',
    label: 'Incoming Nurse (Taking over shift)',
    fieldType: 'text',
    placeholder: 'e.g. Sister Geeta, RN',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Nurse accepting shift responsibility'
  },
  {
    id: 'handover_condition',
    formId: 'nurse_shift_handover',
    fieldName: 'currentCondition',
    label: '1. Patient Current Condition',
    fieldType: 'textarea',
    placeholder: 'Patient status, alertness, comfort, fever, pain level...',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Current clinical and physical state of inpatient'
  },
  {
    id: 'handover_instructions',
    formId: 'nurse_shift_handover',
    fieldName: 'instructionsForNextShift',
    label: '2. Instructions & Next Steps for Shift',
    fieldType: 'textarea',
    placeholder: 'Pending vitals checks, upcoming infusions, tests scheduled...',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Immediate action items for incoming nurse'
  },
  {
    id: 'handover_vitals',
    formId: 'nurse_shift_handover',
    fieldName: 'vitalsAndObservations',
    label: '3. Vitals & Observations',
    fieldType: 'textarea',
    placeholder: 'BP, Pulse, Temp, SpO2, Urine output, IV site condition...',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Bedside telemetry summary and nursing observations'
  },

  // ─────────────────────────────────────────────────────────────
  // 4. NURSE MEDICATION SCHEDULE FORM (Nurse MAR Station)
  // Mirrors NurseMedicationSchedule.tsx "Schedule Medication" Modal
  // ─────────────────────────────────────────────────────────────
  {
    id: 'sched_patient_select',
    formId: 'nurse_medication_schedule',
    fieldName: 'patientId',
    label: 'Select Admitted Inpatient',
    fieldType: 'select',
    options: ['Choose Inpatient from Bed Directory'],
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Target inpatient receiving medication dose'
  },
  {
    id: 'sched_patient_name',
    formId: 'nurse_medication_schedule',
    fieldName: 'patientName',
    label: 'Patient Name',
    fieldType: 'text',
    placeholder: 'e.g. Uday / Priya Sharma',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Patient legal name'
  },
  {
    id: 'sched_bed_number',
    formId: 'nurse_medication_schedule',
    fieldName: 'bedNumber',
    label: 'Bed Number',
    fieldType: 'text',
    placeholder: 'e.g. ICU-102',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Bed allocation for bedside administration'
  },
  {
    id: 'sched_medicine_name',
    formId: 'nurse_medication_schedule',
    fieldName: 'medicineName',
    label: 'Medicine Name & Strength',
    fieldType: 'text',
    placeholder: 'e.g. Inj. Ceftriaxone 1g IV / Tab. Pantoprazole 40mg',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Prescribed drug identity and strength'
  },
  {
    id: 'sched_dosage',
    formId: 'nurse_medication_schedule',
    fieldName: 'dosage',
    label: 'Dosage',
    fieldType: 'text',
    placeholder: 'e.g. 1 vial IV infusion / 1 Tab',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Dose quantity and unit'
  },
  {
    id: 'sched_route',
    formId: 'nurse_medication_schedule',
    fieldName: 'route',
    label: 'Route of Administration',
    fieldType: 'select',
    options: [
      'Oral Tablet',
      'IV Infusion',
      'IV Bolus',
      'IM Injection',
      'Subcutaneous',
      'Nebulization',
      'Topical / External'
    ],
    defaultValue: 'Oral Tablet',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Clinical route of drug delivery'
  },
  {
    id: 'sched_shift',
    formId: 'nurse_medication_schedule',
    fieldName: 'shift',
    label: 'Scheduled Shift Slot',
    fieldType: 'select',
    options: [
      'Morning Shift (08:00)',
      'Afternoon Shift (14:00)',
      'Evening Shift (20:00)',
      'Night Shift (02:00)'
    ],
    defaultValue: 'Morning Shift (08:00)',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Duty shift slot for administration'
  },
  {
    id: 'sched_scheduled_time',
    formId: 'nurse_medication_schedule',
    fieldName: 'scheduledTime',
    label: 'Scheduled Time (HH:MM)',
    fieldType: 'text',
    placeholder: '14:00',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Wall clock target time for nurse administration'
  },
  {
    id: 'sched_doctor_name',
    formId: 'nurse_medication_schedule',
    fieldName: 'doctorName',
    label: 'Prescribing Doctor',
    fieldType: 'text',
    placeholder: 'e.g. Dr. Ramesh Gupta (Cardiology)',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Doctor authorizing medication'
  },
  {
    id: 'sched_instructions',
    formId: 'nurse_medication_schedule',
    fieldName: 'instructions',
    label: 'Special Administration Instructions',
    fieldType: 'textarea',
    placeholder: 'e.g. Infuse slowly over 30 mins with 100ml Normal Saline',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Bedside nurse precaution guidelines'
  },

  // ─────────────────────────────────────────────────────────────
  // 5. LABORATORY (LIMS) TEST ORDER FORM (Diagnostics)
  // Mirrors LaboratoryLIMS.tsx "Order Clinical Diagnostic Investigation" Modal
  // ─────────────────────────────────────────────────────────────
  {
    id: 'lims_patient_select',
    formId: 'lab_test_order',
    fieldName: 'patientId',
    label: 'Select Registered Patient or Type Walk-In',
    fieldType: 'select',
    options: ['Registered Hospital Inpatient / OPD Patient', 'Walk-in Direct'],
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Patient undergoing diagnostic laboratory test'
  },
  {
    id: 'lims_patient_name',
    formId: 'lab_test_order',
    fieldName: 'patientName',
    label: 'Patient Full Name',
    fieldType: 'text',
    placeholder: 'e.g. Ramesh Patel',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Legal name printed on diagnostic laboratory report'
  },
  {
    id: 'lims_patient_age',
    formId: 'lab_test_order',
    fieldName: 'patientAge',
    label: 'Patient Age (Years)',
    fieldType: 'number',
    placeholder: 'Years',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Reference interval age calculation'
  },
  {
    id: 'lims_patient_gender',
    formId: 'lab_test_order',
    fieldName: 'patientGender',
    label: 'Biological Gender',
    fieldType: 'select',
    options: ['Male', 'Female', 'Other'],
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Biological reference range baselines'
  },
  {
    id: 'lims_test_name',
    formId: 'lab_test_order',
    fieldName: 'testName',
    label: 'Investigation / Test Profile Name',
    fieldType: 'text',
    placeholder: 'e.g. Complete Blood Count (CBC) with ESR',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Pathology or diagnostic investigation package'
  },
  {
    id: 'lims_category',
    formId: 'lab_test_order',
    fieldName: 'category',
    label: 'Diagnostic Department / Category',
    fieldType: 'select',
    options: ['Hematology', 'Biochemistry', 'Microbiology', 'Serology', 'Clinical Pathology', 'Molecular'],
    defaultValue: 'Hematology',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Laboratory department handling processing'
  },
  {
    id: 'lims_sample_type',
    formId: 'lab_test_order',
    fieldName: 'sampleType',
    label: 'Biological Specimen Type',
    fieldType: 'select',
    options: ['Venous Blood (EDTA)', 'Serum (Plain/Gel)', 'Urine (Midstream)', 'Sputum', 'Stool', 'CSF / Fluid', 'Biopsy Tissue'],
    defaultValue: 'Venous Blood (EDTA)',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Specimen tube and collection requirements'
  },
  {
    id: 'lims_priority',
    formId: 'lab_test_order',
    fieldName: 'priority',
    label: 'Clinical Urgency Level',
    fieldType: 'select',
    options: ['Routine (Within 4 hrs)', 'Urgent (Within 60 mins)', 'STAT / Emergency (Immediate 15 mins)'],
    defaultValue: 'Routine (Within 4 hrs)',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Laboratory processing turnaround commitment'
  },
  {
    id: 'lims_fasting_status',
    formId: 'lab_test_order',
    fieldName: 'fastingRequired',
    label: 'Fasting Protocol Verification',
    fieldType: 'select',
    options: ['Not Required / Random', '10-12 Hour Overnight Fasting Verified', 'Post-Prandial (2 Hours)'],
    defaultValue: 'Not Required / Random',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Metabolic baseline verification'
  },
  {
    id: 'lims_ordering_doctor',
    formId: 'lab_test_order',
    fieldName: 'orderedByDoctor',
    label: 'Ordering / Referring Doctor',
    fieldType: 'text',
    placeholder: 'e.g. Dr. Priya Sharma (Cardiology)',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Physician ordering lab investigation'
  },
  {
    id: 'lims_clinical_notes',
    formId: 'lab_test_order',
    fieldName: 'clinicalNotes',
    label: 'Clinical Indications / Provisional Diagnosis',
    fieldType: 'textarea',
    placeholder: 'e.g. High fever for 4 days, rule out dengue/malaria',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Clinical notes for reporting pathologist'
  },

  // ─────────────────────────────────────────────────────────────
  // 6. PHARMACY FORMULARY & DISPENSATION FORM (Pharmacy)
  // Mirrors PharmacyManagement.tsx "Add Medicine to Formulary" Modal
  // ─────────────────────────────────────────────────────────────
  {
    id: 'pharma_brand_name',
    formId: 'pharmacy_dispense',
    fieldName: 'name',
    label: 'Brand Name',
    fieldType: 'text',
    placeholder: 'e.g. Augmentin 625 Duo',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Trade commercial brand name'
  },
  {
    id: 'pharma_generic_formula',
    formId: 'pharmacy_dispense',
    fieldName: 'genericName',
    label: 'Generic Formula',
    fieldType: 'text',
    placeholder: 'e.g. Amoxicillin 500mg + Clavulanic Acid 125mg',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Pharmacological chemical entity'
  },
  {
    id: 'pharma_category',
    formId: 'pharmacy_dispense',
    fieldName: 'category',
    label: 'Category',
    fieldType: 'select',
    options: ['Antibiotic', 'Analgesic', 'Cardiovascular', 'Antidiabetic', 'Respiratory', 'Emergency IV'],
    defaultValue: 'Antibiotic',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Therapeutic classification'
  },
  {
    id: 'pharma_batch_no',
    formId: 'pharmacy_dispense',
    fieldName: 'batchNo',
    label: 'Batch Number',
    fieldType: 'text',
    placeholder: 'e.g. BAT-9082',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Manufacturer batch tracking ID'
  },
  {
    id: 'pharma_stock_qty',
    formId: 'pharmacy_dispense',
    fieldName: 'stockQty',
    label: 'Initial Stock Units',
    fieldType: 'number',
    placeholder: '100',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Current physical inventory quantity'
  },
  {
    id: 'pharma_unit_price',
    formId: 'pharmacy_dispense',
    fieldName: 'unitPrice',
    label: 'Unit Price (₹)',
    fieldType: 'number',
    placeholder: '25.00',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Hospital billable unit price'
  },
  {
    id: 'pharma_expiry_date',
    formId: 'pharmacy_dispense',
    fieldName: 'expiryDate',
    label: 'Expiry Date',
    fieldType: 'date',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Drug shelf-life threshold'
  },
  {
    id: 'pharma_rack_location',
    formId: 'pharmacy_dispense',
    fieldName: 'rackLocation',
    label: 'Dispensary Rack / Shelf Location',
    fieldType: 'text',
    placeholder: 'e.g. Rack B-3 / Refrigerator #1',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Physical dispensary storage slot'
  },
  {
    id: 'pharma_requires_prescription',
    formId: 'pharmacy_dispense',
    fieldName: 'requiresPrescription',
    label: 'Prescription Required (Schedule H / Rx Only)',
    fieldType: 'checkbox',
    defaultValue: true,
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Mandates doctor prescription verification before dispensing'
  },
  {
    id: 'pharma_dispensing_pharmacist',
    formId: 'pharmacy_dispense',
    fieldName: 'dispensingPharmacist',
    label: 'Dispensing Pharmacist Name & Reg No',
    fieldType: 'text',
    placeholder: 'e.g. Rahul Verma (Reg: PH-84920)',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Legal verification of medicine release'
  },
  {
    id: 'pharma_counseling_notes',
    formId: 'pharmacy_dispense',
    fieldName: 'patientCounselingNotes',
    label: 'Pharmacist Counseling & Usage Notes',
    fieldType: 'textarea',
    placeholder: 'e.g. Advised to take with plenty of water. Finish full antibiotic course.',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Special drug advice handed to patient'
  },

  // ─────────────────────────────────────────────────────────────
  // 7. BILLING & INVOICING FORM (Accountant / Billing Desk)
  // Mirrors BillingFinancials.tsx "Generate New Invoice" Form
  // ─────────────────────────────────────────────────────────────
  {
    id: 'bill_patient_id',
    formId: 'billing_invoice',
    fieldName: 'patientId',
    label: 'Select Patient Record',
    fieldType: 'select',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Linked registered patient account for invoice'
  },
  {
    id: 'bill_invoice_type',
    formId: 'billing_invoice',
    fieldName: 'type',
    label: 'Invoice Type & Billing Department',
    fieldType: 'select',
    options: ['OPD Consultation', 'IPD Admission', 'Diagnostics', 'Pharmacy'],
    defaultValue: 'OPD Consultation',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Clinical operational cost center'
  },
  {
    id: 'bill_invoice_date',
    formId: 'billing_invoice',
    fieldName: 'invoiceDate',
    label: 'Invoice Date (Backdate Support)',
    fieldType: 'date',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Financial accrual date'
  },
  {
    id: 'bill_total_amount',
    formId: 'billing_invoice',
    fieldName: 'amount',
    label: 'Total Bill Amount (₹)',
    fieldType: 'number',
    placeholder: 'e.g. 2500',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Gross billable sum before concessions'
  },
  {
    id: 'bill_payment_mode',
    formId: 'billing_invoice',
    fieldName: 'paymentMode',
    label: 'Payment Method',
    fieldType: 'select',
    options: ['Cash', 'Credit Card', 'Debit Card', 'UPI / QR', 'Insurance / TPA', 'Net Banking'],
    defaultValue: 'UPI / QR',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Settlement instrument'
  },
  {
    id: 'bill_discount_percent',
    formId: 'billing_invoice',
    fieldName: 'discount',
    label: 'Special Concession / Discount (%)',
    fieldType: 'number',
    placeholder: '0',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Institutional discount waiver'
  },
  {
    id: 'bill_notes',
    formId: 'billing_invoice',
    fieldName: 'notes',
    label: 'Itemized Billing Remarks & Clinical Notes',
    fieldType: 'textarea',
    placeholder: 'e.g. Includes doctor consultation fees, nursing charges and disposable surgical pack.',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Printed itemization on customer receipt'
  },

  // ─────────────────────────────────────────────────────────────
  // 8. INSURANCE & TPA CLAIM FORM (Insurance / TPA Desk)
  // Mirrors InsuranceClaims.tsx "Submit Pre-Auth / Claim" Form
  // ─────────────────────────────────────────────────────────────
  {
    id: 'ins_patient_name',
    formId: 'insurance_claim',
    fieldName: 'patientName',
    label: 'Patient Name',
    fieldType: 'select',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Insured patient identity'
  },
  {
    id: 'ins_provider_scheme',
    formId: 'insurance_claim',
    fieldName: 'provider',
    label: 'Insurance Scheme / TPA Provider',
    fieldType: 'select',
    options: [
      'Star Health & Allied Insurance',
      'HDFC ERGO General Insurance',
      'Ayushman Bharat (PM-JAY)',
      'ICICI Lombard Health Care',
      'Care Health Insurance',
      'Max Bupa / Niva Bupa'
    ],
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Empaneled insurer or government scheme'
  },
  {
    id: 'ins_care_category',
    formId: 'insurance_claim',
    fieldName: 'claimType',
    label: 'Clinical Care Category',
    fieldType: 'select',
    options: [
      'Inpatient Hospitalization',
      'Emergency Inpatient (ICU)',
      'Cardiology Diagnostics & Angio',
      'Orthopedic Daycare Surgery',
      'Oncology Chemotherapy Daycare'
    ],
    defaultValue: 'Inpatient Hospitalization',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Medical specialty package'
  },
  {
    id: 'ins_estimated_expense',
    formId: 'insurance_claim',
    fieldName: 'amount',
    label: 'Estimated Claim Expense (₹)',
    fieldType: 'number',
    placeholder: 'e.g. 85000',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Total pre-auth estimation submitted to TPA'
  },
  {
    id: 'ins_policy_card_number',
    formId: 'insurance_claim',
    fieldName: 'policyNo',
    label: 'Policy / Beneficiary Card Number',
    fieldType: 'text',
    placeholder: 'e.g. POL-992841-A',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Unique TPA card identification number'
  },
  {
    id: 'ins_preauth_approval_number',
    formId: 'insurance_claim',
    fieldName: 'preAuthNumber',
    label: 'Pre-Authorization Approval Number (CCN)',
    fieldType: 'text',
    placeholder: 'e.g. CCN-2026-98124',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Official cashless authorization reference number'
  },
  {
    id: 'ins_clinical_summary',
    formId: 'insurance_claim',
    fieldName: 'clinicalSummary',
    label: 'Clinical Justification & Diagnosis Summary',
    fieldType: 'textarea',
    placeholder: 'e.g. Admitted with acute coronary symptoms. Underwent diagnostic evaluation...',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Medical summary reviewed by insurance adjudicator'
  },

  // ─────────────────────────────────────────────────────────────
  // 9. INJECTIONS & INFUSIONS FORMULARY FORM
  // Mirrors InjectionsInfusionsDesk.tsx "Add / Edit Hospital Injection" Form
  // ─────────────────────────────────────────────────────────────
  {
    id: 'inj_name',
    formId: 'injection_administration',
    fieldName: 'name',
    label: 'Injection Name',
    fieldType: 'text',
    placeholder: 'e.g., Inj. Ceftriaxone 1g',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Commercial injection trade and brand name'
  },
  {
    id: 'inj_generic',
    formId: 'injection_administration',
    fieldName: 'genericName',
    label: 'Generic Name / Chemical Formula',
    fieldType: 'text',
    placeholder: 'e.g. Ceftriaxone Sodium',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Active pharmaceutical ingredient molecule'
  },
  {
    id: 'inj_route',
    formId: 'injection_administration',
    fieldName: 'route',
    label: 'Injection Route',
    fieldType: 'select',
    options: ['IV (Intravenous)', 'IM (Intramuscular)', 'SC (Subcutaneous)', 'ID (Intradermal)', 'IV Infusion', 'Multi-Route (IV/IM/SC)'],
    defaultValue: 'IV (Intravenous)',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Administration route pathway'
  },
  {
    id: 'inj_packaging',
    formId: 'injection_administration',
    fieldName: 'packaging',
    label: 'Packaging',
    fieldType: 'select',
    options: ['Vial (Sterile Powder/Liquid)', 'Ampoule (Glass Breakable)', 'Pre-filled Syringe (PFS)', 'Infusion Bottle / Bag', 'Cartridge / Pen'],
    defaultValue: 'Vial (Sterile Powder/Liquid)',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Sterile injection container type'
  },
  {
    id: 'inj_strength',
    formId: 'injection_administration',
    fieldName: 'strength',
    label: 'Strength / Concentration',
    fieldType: 'text',
    placeholder: 'e.g. 1g / 10ml, 500mg, 40 IU/ml',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Dose concentration per container'
  },
  {
    id: 'inj_batch_no',
    formId: 'injection_administration',
    fieldName: 'batchNo',
    label: 'Batch Number',
    fieldType: 'text',
    placeholder: 'e.g. BATCH-77291',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Manufacturing lot identification'
  },
  {
    id: 'inj_stock_qty',
    formId: 'injection_administration',
    fieldName: 'stockQty',
    label: 'Initial Stock (Vials / Ampoules)',
    fieldType: 'number',
    placeholder: '50',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Physical vial/ampoule inventory count'
  },
  {
    id: 'inj_reorder_level',
    formId: 'injection_administration',
    fieldName: 'reorderLevel',
    label: 'Reorder Alert Level',
    fieldType: 'number',
    placeholder: '10',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Threshold for automated low-stock warnings'
  },
  {
    id: 'inj_storage_condition',
    formId: 'injection_administration',
    fieldName: 'storageCondition',
    label: 'Storage Condition',
    fieldType: 'select',
    options: ['Room Temp (15-25°C)', 'Cold Storage 2-8°C (Refrigerator)', 'Deep Freeze (-20°C)', 'Protect from Light'],
    defaultValue: 'Room Temp (15-25°C)',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Required temperature and storage environment'
  },
  {
    id: 'inj_expiry_date',
    formId: 'injection_administration',
    fieldName: 'expiryDate',
    label: 'Expiry Date',
    fieldType: 'date',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Sterility and chemical potency expiration'
  },
  {
    id: 'inj_rack_location',
    formId: 'injection_administration',
    fieldName: 'rackLocation',
    label: 'Hospital Storage Location',
    fieldType: 'text',
    placeholder: 'e.g. Cold Room Shelf B3',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Physical cabinet or refrigerator location'
  },
  {
    id: 'inj_reconstitution',
    formId: 'injection_administration',
    fieldName: 'reconstitutionNotes',
    label: 'Reconstitution Diluent & Method',
    fieldType: 'text',
    placeholder: 'e.g. 10ml Sterile Water for Inj',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Reconstitution liquid solvent and instructions'
  },
  {
    id: 'inj_manufacturer',
    formId: 'injection_administration',
    fieldName: 'manufacturer',
    label: 'Manufacturer / Pharma Supplier',
    fieldType: 'text',
    placeholder: 'e.g. Cipla Healthcare Ltd',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Licensed manufacturer or distributor'
  },
  {
    id: 'inj_high_alert',
    formId: 'injection_administration',
    fieldName: 'isHighAlert',
    label: 'High Alert Medication (ISMP Protocol)',
    fieldType: 'checkbox',
    defaultValue: false,
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Requires independent double-check prior to administration'
  },
  {
    id: 'inj_schedule_drug',
    formId: 'injection_administration',
    fieldName: 'scheduleDrug',
    label: 'Prescription Category / Type',
    fieldType: 'select',
    options: ['General Prescription', 'Schedule H Drug', 'Schedule H1 Drug (Restricted)', 'Schedule X (Psychotropic/Narcotic)'],
    defaultValue: 'General Prescription',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Regulatory drug schedule classification'
  },

  // ─────────────────────────────────────────────────────────────
  // 10. NARCOTICS & CONTROLLED DRUGS REGISTER FORM
  // Mirrors NarcoticsRegisterDesk.tsx "Dispense Narcotic" Form
  // ─────────────────────────────────────────────────────────────
  {
    id: 'narc_patient_name',
    formId: 'narcotics_dispense',
    fieldName: 'patientName',
    label: 'Patient Full Name',
    fieldType: 'text',
    placeholder: 'e.g. Aarav Sharma',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Admitted inpatient receiving controlled substance'
  },
  {
    id: 'narc_quantity',
    formId: 'narcotics_dispense',
    fieldName: 'quantity',
    label: 'Quantity',
    fieldType: 'number',
    placeholder: '1',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Exact physical unit count released from locked vault'
  },
  {
    id: 'narc_doctor',
    formId: 'narcotics_dispense',
    fieldName: 'prescribingDoctor',
    label: 'Prescribing Doctor',
    fieldType: 'text',
    placeholder: 'e.g. Dr. Rajesh Verma',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Attending physician counter-authorizing custody release'
  },
  {
    id: 'narc_nurse_witness',
    formId: 'narcotics_dispense',
    fieldName: 'witnessNurse',
    label: 'Witness Staff Nurse (Dual Sign)',
    fieldType: 'text',
    placeholder: 'e.g. Sister Priya Mathew',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Mandatory clinical witness countersignature'
  },
  {
    id: 'narc_clinical_reason',
    formId: 'narcotics_dispense',
    fieldName: 'clinicalReason',
    label: 'Clinical Indication / Procedure',
    fieldType: 'text',
    placeholder: 'e.g. Post-operative breakthrough pain (VAS 9/10)',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Clinical justification recorded in custody audit register'
  },

  // ─────────────────────────────────────────────────────────────
  // 11. DRUG SAFETY & ALLERGY ADVERSE EVENT FORM
  // Mirrors DrugSafetyAllergyDesk.tsx "Record Patient Drug Allergy" Form
  // ─────────────────────────────────────────────────────────────
  {
    id: 'alg_patient_select',
    formId: 'drug_allergy_record',
    fieldName: 'allergyPatientId',
    label: 'Select Inpatient Profile',
    fieldType: 'select',
    options: ['Choose Registered Inpatient'],
    defaultValue: 'Choose Registered Inpatient',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Admitted patient profile receiving lifetime safety flag'
  },
  {
    id: 'alg_offending_drug',
    formId: 'drug_allergy_record',
    fieldName: 'newAllergyText',
    label: 'Allergen Compound / Drug Class',
    fieldType: 'text',
    placeholder: 'e.g. Amoxicillin, Ibuprofen, Contrast Dye, Penicillin',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Chemical compound triggering adverse hypersensitivity'
  },

  // ─────────────────────────────────────────────────────────────
  // 12. NEAR-EXPIRY RETURN-TO-VENDOR (RTV) LOGISTICS FORM
  // Mirrors NearExpiryVendorDesk.tsx "Create RTV Memo" Form
  // ─────────────────────────────────────────────────────────────
  {
    id: 'rtv_vendor_name',
    formId: 'rtv_vendor_memo',
    fieldName: 'vendorName',
    label: 'Pharmaceutical Distributor / Vendor',
    fieldType: 'text',
    placeholder: 'e.g. MedSupply National Wholesalers Ltd',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Authorized pharmaceutical supply distributor'
  },
  {
    id: 'rtv_return_qty',
    formId: 'rtv_vendor_memo',
    fieldName: 'returnQty',
    label: 'Units to Return',
    fieldType: 'number',
    placeholder: '10',
    isCompulsory: true,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Physical quantity units returned to vendor'
  },
  {
    id: 'rtv_unit_price',
    formId: 'rtv_vendor_memo',
    fieldName: 'unitPrice',
    label: 'Unit Rate (₹)',
    fieldType: 'number',
    placeholder: '120',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Contract rate per unit for debit memo credit'
  },
  {
    id: 'rtv_remarks',
    formId: 'rtv_vendor_memo',
    fieldName: 'remarks',
    label: 'Remarks / Return Reason',
    fieldType: 'text',
    placeholder: 'e.g. Near-expiry credit return, batch replacement requested',
    isCompulsory: false,
    isVisible: true,
    isSystemDefault: true,
    helpText: 'Detailed return justification'
  }
];

const STORAGE_KEY_DYNAMIC_FORMS = 'hospitalos_dynamic_form_fields_v5';
const LEGACY_STORAGE_KEY = 'hospitalos_dynamic_form_fields_v4';
export const STORAGE_KEY_DELETED_DYNAMIC_FIELDS = 'hospitalos_deleted_dynamic_fields_v1';

export const INITIAL_DELETED_DYNAMIC_FIELD_KEYS = [
  'patient_registration_guardian_mwtnctd3',
  'patient_registration::guardian',
  'guardian'
];

/**
 * Returns the set of all deleted dynamic field identifiers and keys (lowercase).
 * This permanent tombstone prevents deleted custom fields from being resurrected by background syncs or stale caches.
 */
export function getDeletedDynamicFieldKeys(): Set<string> {
  const set = new Set<string>(INITIAL_DELETED_DYNAMIC_FIELD_KEYS.map(s => s.toLowerCase().trim()));
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY_DELETED_DYNAMIC_FIELDS);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          arr.forEach(s => set.add(String(s).toLowerCase().trim()));
        }
      }
    }
  } catch {}
  return set;
}

/**
 * Permanently mark a dynamic field as deleted so it can never be resurrected by remote syncs.
 */
export function markDynamicFieldAsDeleted(fieldId: string, formId?: string, fieldName?: string): void {
  const deleted = getDeletedDynamicFieldKeys();
  if (fieldId) deleted.add(fieldId.toLowerCase().trim());
  if (formId && fieldName) {
    deleted.add(`${formId}::${fieldName}`.toLowerCase().trim());
  }
  if (fieldName) {
    deleted.add(fieldName.toLowerCase().trim());
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_DELETED_DYNAMIC_FIELDS, JSON.stringify(Array.from(deleted)));
    }
  } catch {}
}

/**
 * Unmark a field if an admin explicitly re-creates a field with the same key.
 */
export function unmarkDynamicFieldAsDeleted(formId: string, fieldName: string): void {
  const deleted = getDeletedDynamicFieldKeys();
  deleted.delete(fieldName.toLowerCase().trim());
  deleted.delete(`${formId}::${fieldName}`.toLowerCase().trim());
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_DELETED_DYNAMIC_FIELDS, JSON.stringify(Array.from(deleted)));
    }
  } catch {}
}

/**
 * Helper to test if a dynamic field has been marked as deleted
 */
export function isDynamicFieldDeleted(field: { id?: string; formId?: string; fieldName?: string }): boolean {
  const deleted = getDeletedDynamicFieldKeys();
  if (field.id && deleted.has(field.id.toLowerCase().trim())) return true;
  if (field.fieldName && deleted.has(field.fieldName.toLowerCase().trim())) return true;
  if (field.formId && field.fieldName && deleted.has(`${field.formId}::${field.fieldName}`.toLowerCase().trim())) return true;
  return false;
}

/**
 * Load stored form fields from localStorage, safely merged with system defaults
 * System fields are always synchronized with the latest healthcare canonical schema,
 * while custom fields added by the Admin are strictly preserved unless marked as deleted.
 */
export function loadStoredFormFields(): DynamicFormField[] {
  try {
    const raw = typeof localStorage !== 'undefined'
      ? (localStorage.getItem(STORAGE_KEY_DYNAMIC_FORMS) || localStorage.getItem(LEGACY_STORAGE_KEY))
      : null;
    if (!raw) {
      saveStoredFormFields(DEFAULT_DYNAMIC_FORM_FIELDS);
      return [...DEFAULT_DYNAMIC_FORM_FIELDS];
    }

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      // 1. Extract any custom fields created by Admin that are NOT deleted
      const customFields = parsed.filter((f: DynamicFormField) => !f.isSystemDefault && !isDynamicFieldDeleted(f));

      // 2. Build a map of user customizations on system fields (e.g. changed isCompulsory or isVisible)
      const userSettingsMap = new Map<string, { isCompulsory?: boolean; isVisible?: boolean }>();
      parsed.forEach((f: DynamicFormField) => {
        if (f.isSystemDefault) {
          userSettingsMap.set(f.id, { isCompulsory: f.isCompulsory, isVisible: f.isVisible });
        }
      });

      // 3. Reconstruct system defaults with canonical schema plus user overrides
      const updatedSystemFields = DEFAULT_DYNAMIC_FORM_FIELDS.map(canonical => {
        const userOverride = userSettingsMap.get(canonical.id);
        if (userOverride) {
          return {
            ...canonical,
            isCompulsory: userOverride.isCompulsory !== undefined ? userOverride.isCompulsory : canonical.isCompulsory,
            isVisible: userOverride.isVisible !== undefined ? userOverride.isVisible : canonical.isVisible
          };
        }
        return canonical;
      });

      const merged = [...updatedSystemFields, ...customFields].filter(f => f.isSystemDefault || !isDynamicFieldDeleted(f));
      saveStoredFormFields(merged);
      return merged;
    }

    saveStoredFormFields(DEFAULT_DYNAMIC_FORM_FIELDS);
    return [...DEFAULT_DYNAMIC_FORM_FIELDS];
  } catch (err) {
    console.warn('Failed to load stored form fields, falling back to defaults:', err);
    return [...DEFAULT_DYNAMIC_FORM_FIELDS];
  }
}

/**
 * Persist form fields to localStorage and broadcast live update
 */
export function saveStoredFormFields(fields: DynamicFormField[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_DYNAMIC_FORMS, JSON.stringify(fields));
      localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(fields));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hospitalos_form_fields_updated', { detail: fields }));
    }
  } catch (err) {
    console.error('Failed to save form fields to localStorage:', err);
  }
}

/**
 * Helper to get fields for a specific form
 */
export function getFieldsForForm(fields: DynamicFormField[], formId: FormIdentifier): DynamicFormField[] {
  return fields.filter(f => f.formId === formId);
}
