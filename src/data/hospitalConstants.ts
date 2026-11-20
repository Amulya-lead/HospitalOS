export const STANDARD_WARDS = [
  'ICU (Intensive Care Unit)',
  'Emergency & Trauma',
  'General Ward Male',
  'General Ward Female',
  'Deluxe Private Room',
  'Semi-Private Ward',
  'Pediatric Ward',
  'Maternity & Labor Ward',
  'Post-Op Recovery',
  'Operation Theatre (OT)'
] as const;

export const STANDARD_DEPARTMENTS = [
  'General Medicine',
  'Emergency & Trauma Care',
  'Critical Care (ICU)',
  'General Surgery',
  'Cardiology',
  'Orthopedics',
  'Pediatrics',
  'Obstetrics & Gynecology',
  'Pathology & Laboratory',
  'Hospital Pharmacy',
  'Nursing Administration',
  'Hospital Administration & HR',
  'Billing & Accounts'
] as const;

export const STANDARD_STAFF_ROLES = [
  { role: 'doctor', title: 'Consultant Doctor / Physician' },
  { role: 'nurse', title: 'Staff Nurse / Nursing Supervisor' },
  { role: 'admin', title: 'Hospital Administrator / Medical Director' },
  { role: 'receptionist', title: 'Front Desk / Patient Triage' },
  { role: 'pharmacist', title: 'Hospital Pharmacist' },
  { role: 'lab_tech', title: 'Laboratory Technologist / Pathologist' },
  { role: 'accountant', title: 'Billing Officer / Cashier' },
  { role: 'hr_manager', title: 'HR & Staff Coordinator' }
] as const;

