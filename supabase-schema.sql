-- ==============================================================================
-- HOSPITAL OS PRODUCTION MULTI-TENANT SCHEMA & STRICT RLS (SUPABASE POSTGRESQL)
-- Execute this script in Supabase SQL Editor.
-- Safe to run on both fresh and existing databases.
-- ==============================================================================

-- 1. Tenants Table (Centralized Hospital Registry + Subscription Governance)
CREATE TABLE IF NOT EXISTS public.tenants (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'hospital',
    logo TEXT DEFAULT '',
    tagline TEXT DEFAULT '',
    license_number TEXT DEFAULT '',
    abdm_facility_id TEXT DEFAULT '',
    nabh_accredited BOOLEAN DEFAULT true,
    theme_color TEXT DEFAULT '#0284c7',
    branches JSONB DEFAULT '[]'::jsonb,
    subscription_plan TEXT NOT NULL DEFAULT 'Pro',
    status TEXT NOT NULL DEFAULT 'Active',
    release_channel TEXT NOT NULL DEFAULT 'Production',
    app_version TEXT DEFAULT '1.0.0',
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS subscription_plan TEXT NOT NULL DEFAULT 'Pro';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Active';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS release_channel TEXT NOT NULL DEFAULT 'Production';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS app_version TEXT DEFAULT '1.0.0';

-- 2. Platform Super Admins (Provisioned via SQL / Server Role Only)
CREATE TABLE IF NOT EXISTS public.platform_admins (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    mfa_enforced BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Hospital Staff Memberships (Verified User <-> Hospital <-> Role Mapping)
CREATE TABLE IF NOT EXISTS public.hospital_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE (tenant_id, user_id)
);

-- 4. Staff Table
CREATE TABLE IF NOT EXISTS public.staff (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    designation TEXT NOT NULL,
    department TEXT NOT NULL,
    role TEXT NOT NULL,
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    joining_date TEXT DEFAULT '',
    shift TEXT DEFAULT 'Morning (08:00 - 16:00)',
    attendance_status TEXT DEFAULT 'Present',
    base_salary NUMERIC(12,2) DEFAULT 0,
    incentives NUMERIC(12,2) DEFAULT 0,
    bonuses NUMERIC(12,2) DEFAULT 0,
    deductions NUMERIC(12,2) DEFAULT 0,
    salary_status TEXT DEFAULT 'Pending',
    last_disbursed_date TEXT DEFAULT '',
    bonus_reason TEXT DEFAULT '',
    deduction_reason TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Doctors Table
CREATE TABLE IF NOT EXISTS public.doctors (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    specialization TEXT NOT NULL,
    department TEXT NOT NULL,
    qualification TEXT DEFAULT '',
    experience_years INTEGER DEFAULT 0,
    hpr_id TEXT DEFAULT '',
    consultation_fee NUMERIC(10,2) DEFAULT 500,
    available_days JSONB DEFAULT '["Mon", "Tue", "Wed", "Thu", "Fri"]'::jsonb,
    timing TEXT DEFAULT '09:00 - 17:00',
    current_room TEXT DEFAULT 'OPD Suite 1',
    today_appointments_count INTEGER DEFAULT 0,
    rating NUMERIC(3,2) DEFAULT 4.9,
    avatar TEXT DEFAULT '👨‍⚕️',
    status TEXT DEFAULT 'Available',
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Patients Table
CREATE TABLE IF NOT EXISTS public.patients (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    abha_id TEXT DEFAULT '',
    abha_address TEXT DEFAULT '',
    name TEXT NOT NULL,
    age INTEGER DEFAULT 0,
    gender TEXT DEFAULT 'Other',
    blood_group TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    emergency_contact JSONB DEFAULT '{"name": "", "relationship": "", "phone": ""}'::jsonb,
    allergies JSONB DEFAULT '[]'::jsonb,
    chronic_conditions JSONB DEFAULT '[]'::jsonb,
    status TEXT DEFAULT 'Outpatient',
    assigned_doctor_id TEXT DEFAULT '',
    assigned_doctor_name TEXT DEFAULT '',
    assigned_bed TEXT DEFAULT '',
    ward TEXT DEFAULT '',
    vitals JSONB DEFAULT '{}'::jsonb,
    registration_date TEXT DEFAULT '',
    recent_diagnosis TEXT DEFAULT '',
    insurance_provider TEXT DEFAULT '',
    insurance_policy_no TEXT DEFAULT '',
    total_billed NUMERIC(12,2) DEFAULT 0,
    pending_balance NUMERIC(12,2) DEFAULT 0,
    discharge_date TEXT DEFAULT '',
    discharge_summary TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Beds Table
CREATE TABLE IF NOT EXISTS public.beds (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    bed_number TEXT NOT NULL,
    ward_type TEXT NOT NULL,
    floor TEXT DEFAULT '',
    status TEXT DEFAULT 'Available',
    patient_id TEXT DEFAULT NULL,
    patient_name TEXT DEFAULT NULL,
    admitted_at TEXT DEFAULT NULL,
    nurse_in_charge TEXT DEFAULT NULL,
    oxygen_equipped BOOLEAN DEFAULT true,
    ventilator_equipped BOOLEAN DEFAULT false,
    daily_rate NUMERIC(10,2) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 8. Pharmacy Inventory Table
CREATE TABLE IF NOT EXISTS public.pharmacy_items (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    generic_name TEXT DEFAULT '',
    category TEXT NOT NULL,
    batch_no TEXT DEFAULT '',
    stock_qty INTEGER DEFAULT 0,
    reorder_level INTEGER DEFAULT 10,
    unit_price NUMERIC(10,2) DEFAULT 0,
    mrp NUMERIC(10,2) DEFAULT 0,
    expiry_date TEXT DEFAULT '',
    supplier TEXT DEFAULT '',
    rack_location TEXT DEFAULT '',
    requires_prescription BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 9. Invoices Table
CREATE TABLE IF NOT EXISTS public.invoices (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    patient_id TEXT NOT NULL,
    patient_name TEXT NOT NULL,
    abha_id TEXT DEFAULT '',
    invoice_date TEXT NOT NULL,
    type TEXT NOT NULL,
    items JSONB DEFAULT '[]'::jsonb,
    subtotal NUMERIC(12,2) DEFAULT 0,
    tax_amount NUMERIC(12,2) DEFAULT 0,
    discount NUMERIC(12,2) DEFAULT 0,
    total_amount NUMERIC(12,2) DEFAULT 0,
    paid_amount NUMERIC(12,2) DEFAULT 0,
    payment_method TEXT DEFAULT 'Pending',
    status TEXT DEFAULT 'Unpaid',
    insurance_claim_status TEXT DEFAULT NULL,
    transaction_ref TEXT DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 10. Lab Tests Table
CREATE TABLE IF NOT EXISTS public.lab_tests (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    barcode TEXT DEFAULT '',
    patient_id TEXT NOT NULL,
    patient_name TEXT NOT NULL,
    patient_age INTEGER DEFAULT 0,
    patient_gender TEXT DEFAULT '',
    test_name TEXT NOT NULL,
    category TEXT NOT NULL,
    ordered_by_doctor TEXT DEFAULT '',
    ordered_at TEXT NOT NULL,
    sample_type TEXT DEFAULT '',
    status TEXT DEFAULT 'Ordered',
    technician_name TEXT DEFAULT '',
    parameters JSONB DEFAULT '[]'::jsonb,
    critical_alert BOOLEAN DEFAULT false,
    doctor_approved_at TEXT DEFAULT NULL,
    approved_by TEXT DEFAULT NULL,
    cost NUMERIC(10,2) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 11. Equipment Expenses Table (Accountant CapEx & Maintenance Ledger)
CREATE TABLE IF NOT EXISTS public.equipment_expenses (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    equipment_name TEXT NOT NULL,
    category TEXT NOT NULL,
    department TEXT DEFAULT '',
    vendor TEXT DEFAULT '',
    quantity INTEGER DEFAULT 1,
    amount NUMERIC(12,2) DEFAULT 0,
    purchase_date TEXT NOT NULL,
    payment_method TEXT DEFAULT 'Bank Transfer',
    status TEXT DEFAULT 'Paid',
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 12. System Event Logs Table
CREATE TABLE IF NOT EXISTS public.system_events (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    module TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    severity TEXT NOT NULL,
    actor TEXT NOT NULL,
    patient_id TEXT DEFAULT NULL,
    timestamp TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 13. Immutable Clinical & Access Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    actor_email TEXT NOT NULL DEFAULT '',
    actor_role TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL,
    resource_table TEXT NOT NULL,
    resource_id TEXT DEFAULT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==============================================================================
-- INDEXES FOR FAST MULTI-TENANT QUERIES
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_members_user ON public.hospital_members(user_id);
CREATE INDEX IF NOT EXISTS idx_members_tenant ON public.hospital_members(tenant_id);
CREATE INDEX IF NOT EXISTS idx_patients_tenant ON public.patients(tenant_id);
CREATE INDEX IF NOT EXISTS idx_staff_tenant ON public.staff(tenant_id);
CREATE INDEX IF NOT EXISTS idx_beds_tenant ON public.beds(tenant_id);
CREATE INDEX IF NOT EXISTS idx_pharmacy_tenant ON public.pharmacy_items(tenant_id);
CREATE INDEX IF NOT EXISTS idx_invoices_tenant ON public.invoices(tenant_id);
CREATE INDEX IF NOT EXISTS idx_doctors_tenant ON public.doctors(tenant_id);
CREATE INDEX IF NOT EXISTS idx_lab_tests_tenant ON public.lab_tests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_equipment_tenant ON public.equipment_expenses(tenant_id);
CREATE INDEX IF NOT EXISTS idx_system_events_created ON public.system_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created ON public.audit_logs(tenant_id, created_at DESC);

-- ==============================================================================
-- SERVER-SIDE AUTHORIZATION HELPERS (SECURITY DEFINER)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.is_platform_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.platform_admins pa
        WHERE pa.user_id::text = auth.uid()::text
    );
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_member(target_tenant_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.hospital_members hm
        INNER JOIN public.tenants t ON t.id::text = hm.tenant_id::text
        WHERE hm.tenant_id::text = target_tenant_id::text
          AND hm.user_id::text = auth.uid()::text
          AND hm.is_active = true
          AND lower(t.status) = 'active'
    );
$$;

CREATE OR REPLACE FUNCTION public.has_tenant_role(target_tenant_id TEXT, allowed_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.hospital_members hm
        INNER JOIN public.tenants t ON t.id::text = hm.tenant_id::text
        WHERE hm.tenant_id::text = target_tenant_id::text
          AND hm.user_id::text = auth.uid()::text
          AND hm.is_active = true
          AND lower(t.status) = 'active'
          AND hm.role = ANY(allowed_roles)
    );
$$;

-- ==============================================================================
-- STRICT ROW LEVEL SECURITY (RLS) POLICIES
-- Zero public/anon cross-tenant access; suspended hospitals are blocked server-side.
-- ==============================================================================
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospital_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pharmacy_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Drop legacy open policies if upgrading from development schema
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'tenants', 'staff', 'doctors', 'patients', 'beds',
        'pharmacy_items', 'invoices', 'lab_tests', 'system_events'
    ]
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Allow public all on %I" ON public.%I;', tbl, tbl);
    END LOOP;
END $$;

-- Tenants: super admins can manage all; verified members can read their own hospital
DROP POLICY IF EXISTS "tenants_select" ON public.tenants;
DROP POLICY IF EXISTS "tenants_superadmin_write" ON public.tenants;
CREATE POLICY "tenants_select" ON public.tenants
    FOR SELECT USING (
        public.is_platform_super_admin()
        OR EXISTS (
            SELECT 1 FROM public.hospital_members hm
            WHERE hm.tenant_id::text = id::text AND hm.user_id::text = auth.uid()::text AND hm.is_active = true
        )
    );
CREATE POLICY "tenants_superadmin_write" ON public.tenants
    FOR ALL USING (public.is_platform_super_admin())
    WITH CHECK (public.is_platform_super_admin());

-- Platform Admins: users can only inspect their own row; managed via SQL/service_role
DROP POLICY IF EXISTS "platform_admins_self_select" ON public.platform_admins;
CREATE POLICY "platform_admins_self_select" ON public.platform_admins
    FOR SELECT USING (user_id::text = auth.uid()::text);

-- Hospital Members: members see own rows; hospital admins manage own tenant; super admin sees all
DROP POLICY IF EXISTS "hospital_members_select" ON public.hospital_members;
DROP POLICY IF EXISTS "hospital_members_admin_write" ON public.hospital_members;
CREATE POLICY "hospital_members_select" ON public.hospital_members
    FOR SELECT USING (
        user_id::text = auth.uid()::text
        OR public.is_platform_super_admin()
        OR public.has_tenant_role(tenant_id::text, ARRAY['admin'])
    );
CREATE POLICY "hospital_members_admin_write" ON public.hospital_members
    FOR ALL USING (
        public.is_platform_super_admin()
        OR public.has_tenant_role(tenant_id::text, ARRAY['admin'])
    )
    WITH CHECK (
        public.is_platform_super_admin()
        OR (public.has_tenant_role(tenant_id::text, ARRAY['admin']) AND role <> 'super_admin')
    );

-- Staff & Doctors: readable by active hospital members; writable by admin/hr/accountant/doctor (for doctors)
DROP POLICY IF EXISTS "staff_tenant_select" ON public.staff;
DROP POLICY IF EXISTS "staff_role_write" ON public.staff;
CREATE POLICY "staff_tenant_select" ON public.staff
    FOR SELECT USING (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text));
CREATE POLICY "staff_role_write" ON public.staff
    FOR ALL USING (public.is_platform_super_admin() OR public.has_tenant_role(tenant_id::text, ARRAY['admin', 'hr_manager', 'accountant', 'doctor']))
    WITH CHECK (public.is_platform_super_admin() OR public.has_tenant_role(tenant_id::text, ARRAY['admin', 'hr_manager', 'accountant', 'doctor']));

DROP POLICY IF EXISTS "doctors_tenant_select" ON public.doctors;
DROP POLICY IF EXISTS "doctors_role_write" ON public.doctors;
CREATE POLICY "doctors_tenant_select" ON public.doctors
    FOR SELECT USING (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text));
CREATE POLICY "doctors_role_write" ON public.doctors
    FOR ALL USING (public.is_platform_super_admin() OR public.has_tenant_role(tenant_id::text, ARRAY['admin', 'doctor', 'hr_manager']))
    WITH CHECK (public.is_platform_super_admin() OR public.has_tenant_role(tenant_id::text, ARRAY['admin', 'doctor', 'hr_manager']));

-- Clinical & Operational Tables: strictly isolated to active members of that tenant
DROP POLICY IF EXISTS "patients_tenant_isolation" ON public.patients;
CREATE POLICY "patients_tenant_isolation" ON public.patients
    FOR ALL USING (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text))
    WITH CHECK (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text));

DROP POLICY IF EXISTS "beds_tenant_isolation" ON public.beds;
CREATE POLICY "beds_tenant_isolation" ON public.beds
    FOR ALL USING (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text))
    WITH CHECK (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text));

DROP POLICY IF EXISTS "pharmacy_tenant_isolation" ON public.pharmacy_items;
CREATE POLICY "pharmacy_tenant_isolation" ON public.pharmacy_items
    FOR ALL USING (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text))
    WITH CHECK (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text));

DROP POLICY IF EXISTS "lab_tests_tenant_isolation" ON public.lab_tests;
CREATE POLICY "lab_tests_tenant_isolation" ON public.lab_tests
    FOR ALL USING (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text))
    WITH CHECK (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text));

-- Financial Tables: invoices & equipment_expenses scoped by tenant and finance/frontdesk roles
DROP POLICY IF EXISTS "invoices_tenant_select" ON public.invoices;
DROP POLICY IF EXISTS "invoices_role_write" ON public.invoices;
CREATE POLICY "invoices_tenant_select" ON public.invoices
    FOR SELECT USING (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text));
CREATE POLICY "invoices_role_write" ON public.invoices
    FOR ALL USING (public.is_platform_super_admin() OR public.has_tenant_role(tenant_id::text, ARRAY['admin', 'accountant', 'receptionist', 'pharmacist', 'patient']))
    WITH CHECK (public.is_platform_super_admin() OR public.has_tenant_role(tenant_id::text, ARRAY['admin', 'accountant', 'receptionist', 'pharmacist', 'patient']));

DROP POLICY IF EXISTS "equipment_expenses_tenant_select" ON public.equipment_expenses;
DROP POLICY IF EXISTS "equipment_expenses_role_write" ON public.equipment_expenses;
CREATE POLICY "equipment_expenses_tenant_select" ON public.equipment_expenses
    FOR SELECT USING (public.is_platform_super_admin() OR public.has_tenant_role(tenant_id::text, ARRAY['admin', 'accountant']));
CREATE POLICY "equipment_expenses_role_write" ON public.equipment_expenses
    FOR ALL USING (public.is_platform_super_admin() OR public.has_tenant_role(tenant_id::text, ARRAY['admin', 'accountant']))
    WITH CHECK (public.is_platform_super_admin() OR public.has_tenant_role(tenant_id::text, ARRAY['admin', 'accountant']));

-- System Events & Immutable Audit Logs
DROP POLICY IF EXISTS "system_events_tenant_isolation" ON public.system_events;
CREATE POLICY "system_events_tenant_isolation" ON public.system_events
    FOR ALL USING (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text))
    WITH CHECK (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text));

DROP POLICY IF EXISTS "audit_logs_select" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_logs_insert" ON public.audit_logs;
CREATE POLICY "audit_logs_select" ON public.audit_logs
    FOR SELECT USING (public.is_platform_super_admin() OR public.has_tenant_role(tenant_id::text, ARRAY['admin']));
CREATE POLICY "audit_logs_insert" ON public.audit_logs
    FOR INSERT WITH CHECK (
        actor_user_id::text = auth.uid()::text
        AND (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text))
    );

-- ==============================================================================
-- 14. NURSE SHIFT HANDOVER & MEDICATION SCHEDULE TABLES (MULTI-PC SYNC)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.nurse_handover_notes (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    patient_name TEXT NOT NULL,
    bed_number TEXT NOT NULL,
    ward TEXT DEFAULT '',
    shift TEXT NOT NULL,
    outgoing_nurse TEXT NOT NULL,
    incoming_nurse TEXT DEFAULT '',
    current_condition TEXT NOT NULL,
    medical_background TEXT DEFAULT '',
    vitals_and_observations TEXT NOT NULL,
    instructions_for_next_shift TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.nurse_medication_schedules (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    patient_id TEXT NOT NULL,
    patient_name TEXT NOT NULL,
    bed_number TEXT NOT NULL,
    medicine_name TEXT NOT NULL,
    dosage TEXT NOT NULL,
    route TEXT DEFAULT 'Oral Tablet',
    time_slot TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Scheduled',
    administered_by TEXT DEFAULT NULL,
    administered_at TEXT DEFAULT NULL,
    notes TEXT DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.nurse_handover_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nurse_medication_schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "handover_notes_tenant_isolation" ON public.nurse_handover_notes;
CREATE POLICY "handover_notes_tenant_isolation" ON public.nurse_handover_notes
    FOR ALL USING (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text))
    WITH CHECK (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text));

DROP POLICY IF EXISTS "medication_schedules_tenant_isolation" ON public.nurse_medication_schedules;
CREATE POLICY "medication_schedules_tenant_isolation" ON public.nurse_medication_schedules
    FOR ALL USING (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text))
    WITH CHECK (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text));

-- ==============================================================================
-- 15. ENABLE SUPABASE REALTIME PUBLICATION FOR MULTI-COMPUTER LIVE SYNC
-- ==============================================================================
-- Enables instantaneous WebSocket broadcast across all hospital workstations:
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'patients'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.patients;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'beds'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.beds;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'invoices'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.invoices;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'lab_tests'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.lab_tests;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'pharmacy_items'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.pharmacy_items;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'nurse_handover_notes'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.nurse_handover_notes;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'nurse_medication_schedules'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.nurse_medication_schedules;
  END IF;
END $$;

-- ==============================================================================
-- 16. COMPOUND HIGH-PERFORMANCE MULTI-TENANT INDEXES (10,000+ TENANTS SCALE)
-- ==============================================================================
-- Optimizes B-Tree lookup performance so that queries with tenant_id filter
-- execute in sub-millisecond time regardless of overall database volume:
CREATE INDEX IF NOT EXISTS idx_patients_tenant_created ON public.patients (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_patients_tenant_status ON public.patients (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_invoices_tenant_created ON public.invoices (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_tenant_status ON public.invoices (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_beds_tenant_status ON public.beds (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_staff_tenant_role ON public.staff (tenant_id, role);
CREATE INDEX IF NOT EXISTS idx_pharmacy_tenant_name ON public.pharmacy_items (tenant_id, name);
CREATE INDEX IF NOT EXISTS idx_lab_tests_tenant_created ON public.lab_tests (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created ON public.audit_logs (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_handover_tenant_timestamp ON public.nurse_handover_notes (tenant_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_medication_tenant_created ON public.nurse_medication_schedules (tenant_id, created_at DESC);

-- ==============================================================================
-- 17. DATABASE-LEVEL AUTOMATED AUDIT TRAIL TRIGGER FUNCTION
-- ==============================================================================
-- Guaranteed immutable audit recording at the PostgreSQL engine level,
-- completely preventing client-side bypass or tampering:
CREATE OR REPLACE FUNCTION public.fn_audit_log_trigger()
RETURNS TRIGGER AS $$
DECLARE
    v_tenant_id TEXT;
    v_actor_id UUID;
    v_actor_email TEXT;
    v_actor_role TEXT;
    v_resource_id TEXT;
    v_action TEXT;
    v_metadata JSONB;
BEGIN
    v_actor_id := auth.uid();
    v_action := TG_OP;

    IF TG_OP = 'DELETE' THEN
        v_resource_id := OLD.id::text;
        v_tenant_id := OLD.tenant_id::text;
        v_metadata := jsonb_build_object('deleted_record', row_to_json(OLD));
    ELSE
        v_resource_id := NEW.id::text;
        v_tenant_id := NEW.tenant_id::text;
        v_metadata := jsonb_build_object('operation', TG_OP);
    END IF;

    -- Lookup actor details from hospital_members or platform_admins if available
    IF v_actor_id IS NOT NULL THEN
        SELECT email, role INTO v_actor_email, v_actor_role 
        FROM public.hospital_members 
        WHERE user_id = v_actor_id AND tenant_id = v_tenant_id 
        LIMIT 1;

        IF v_actor_role IS NULL THEN
            SELECT email, 'super_admin' INTO v_actor_email, v_actor_role
            FROM public.platform_admins
            WHERE user_id = v_actor_id
            LIMIT 1;
        END IF;
    END IF;

    -- Insert immutable audit record
    INSERT INTO public.audit_logs (
        tenant_id,
        actor_user_id,
        actor_email,
        actor_role,
        action,
        resource_table,
        resource_id,
        metadata
    ) VALUES (
        COALESCE(v_tenant_id, 'hosp-default'),
        v_actor_id,
        COALESCE(v_actor_email, 'system@hospital.internal'),
        COALESCE(v_actor_role, 'system'),
        v_action || '_' || upper(TG_TABLE_NAME),
        TG_TABLE_NAME,
        v_resource_id,
        v_metadata
    );

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Attach audit triggers to clinical and financial tables
DROP TRIGGER IF EXISTS trg_audit_patients ON public.patients;
CREATE TRIGGER trg_audit_patients
AFTER INSERT OR UPDATE OR DELETE ON public.patients
FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_trigger();

DROP TRIGGER IF EXISTS trg_audit_invoices ON public.invoices;
CREATE TRIGGER trg_audit_invoices
AFTER INSERT OR UPDATE OR DELETE ON public.invoices
FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_trigger();

DROP TRIGGER IF EXISTS trg_audit_beds ON public.beds;
CREATE TRIGGER trg_audit_beds
AFTER INSERT OR UPDATE OR DELETE ON public.beds
FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_trigger();

DROP TRIGGER IF EXISTS trg_audit_staff ON public.staff;
CREATE TRIGGER trg_audit_staff
AFTER INSERT OR UPDATE OR DELETE ON public.staff
FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_trigger();

DROP TRIGGER IF EXISTS trg_audit_pharmacy ON public.pharmacy_items;
CREATE TRIGGER trg_audit_pharmacy
AFTER INSERT OR UPDATE OR DELETE ON public.pharmacy_items
FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_trigger();

DROP TRIGGER IF EXISTS trg_audit_lab_tests ON public.lab_tests;
CREATE TRIGGER trg_audit_lab_tests
AFTER INSERT OR UPDATE OR DELETE ON public.lab_tests
FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_trigger();

DROP TRIGGER IF EXISTS trg_audit_handover ON public.nurse_handover_notes;
CREATE TRIGGER trg_audit_handover
AFTER INSERT OR UPDATE OR DELETE ON public.nurse_handover_notes
FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_trigger();

DROP TRIGGER IF EXISTS trg_audit_medication ON public.nurse_medication_schedules;
CREATE TRIGGER trg_audit_medication
AFTER INSERT OR UPDATE OR DELETE ON public.nurse_medication_schedules
FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_trigger();
