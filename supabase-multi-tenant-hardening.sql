-- ==============================================================================
-- HOSPITAL OS: PHASE 2 MULTI-TENANT HARDENING & ZERO-LEAKAGE RLS MIGRATION
-- ==============================================================================
-- Safe, idempotent migration to enforce database-level isolation for 1,000+
-- concurrent hospitals on shared PostgreSQL (Supabase).
-- ==============================================================================

-- 1. Drop permissive anon/public policies introduced during troubleshooting
DO $$
DECLARE
    tbl TEXT;
    all_tables TEXT[] := ARRAY[
        'tenants',
        'hospital_members',
        'staff',
        'doctors',
        'patients',
        'beds',
        'pharmacy_items',
        'invoices',
        'lab_tests',
        'equipment_expenses',
        'system_events',
        'audit_logs',
        'nurse_handover_notes',
        'nurse_medication_schedules'
    ];
BEGIN
    FOREACH tbl IN ARRAY all_tables
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('DROP POLICY IF EXISTS "allow_anon_authenticated_all_%I" ON public.%I;', tbl, tbl);
        EXECUTE format('DROP POLICY IF EXISTS "Allow public all on %I" ON public.%I;', tbl, tbl);
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon;', tbl);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated, service_role;', tbl);
    END LOOP;
END $$;

-- 2. Enforce strict RLS on nurse_handover_notes & nurse_medication_schedules
DROP POLICY IF EXISTS "nurse_handover_tenant_isolation" ON public.nurse_handover_notes;
CREATE POLICY "nurse_handover_tenant_isolation" ON public.nurse_handover_notes
    FOR ALL TO authenticated
    USING (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text))
    WITH CHECK (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text));

DROP POLICY IF EXISTS "nurse_mar_tenant_isolation" ON public.nurse_medication_schedules;
CREATE POLICY "nurse_mar_tenant_isolation" ON public.nurse_medication_schedules
    FOR ALL TO authenticated
    USING (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text))
    WITH CHECK (public.is_platform_super_admin() OR public.is_tenant_member(tenant_id::text));

-- 3. Prevent tenant_id mutation after row creation (Immutable Hospital Identity)
CREATE OR REPLACE FUNCTION public.prevent_tenant_id_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF OLD.tenant_id IS DISTINCT FROM NEW.tenant_id THEN
        RAISE EXCEPTION 'SECURITY_VIOLATION: tenant_id is immutable once created (% -> %)', OLD.tenant_id, NEW.tenant_id;
    END IF;
    IF to_jsonb(NEW) ? 'updated_at' THEN
        NEW.updated_at := timezone('utc'::text, now());
    END IF;
    RETURN NEW;
END;
$$;

DO $$
DECLARE
    tbl TEXT;
    tenant_tables TEXT[] := ARRAY[
        'hospital_members',
        'staff',
        'doctors',
        'patients',
        'beds',
        'pharmacy_items',
        'invoices',
        'lab_tests',
        'equipment_expenses',
        'system_events',
        'nurse_handover_notes',
        'nurse_medication_schedules'
    ];
BEGIN
    FOREACH tbl IN ARRAY tenant_tables
    LOOP
        EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone(''utc''::text, now());', tbl);
        EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;', tbl);
        EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS idempotency_key TEXT;', tbl);
        EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_immutable_tenant ON public.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE TRIGGER trg_%I_immutable_tenant BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.prevent_tenant_id_mutation();',
            tbl, tbl
        );
    END LOOP;
END $$;

-- 4. Composite Unique Constraints & Cross-Tenant Foreign Key Protection
-- Guarantees a child record in Hospital A can NEVER reference a parent in Hospital B
ALTER TABLE public.patients DROP CONSTRAINT IF EXISTS patients_tenant_id_id_key;
ALTER TABLE public.patients ADD CONSTRAINT patients_tenant_id_id_key UNIQUE (tenant_id, id);

ALTER TABLE public.doctors DROP CONSTRAINT IF EXISTS doctors_tenant_id_id_key;
ALTER TABLE public.doctors ADD CONSTRAINT doctors_tenant_id_id_key UNIQUE (tenant_id, id);

ALTER TABLE public.beds DROP CONSTRAINT IF EXISTS beds_tenant_id_id_key;
ALTER TABLE public.beds ADD CONSTRAINT beds_tenant_id_id_key UNIQUE (tenant_id, id);

ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_tenant_patient_fk;
ALTER TABLE public.invoices
    ADD CONSTRAINT invoices_tenant_patient_fk
    FOREIGN KEY (tenant_id, patient_id)
    REFERENCES public.patients(tenant_id, id)
    ON DELETE RESTRICT
    NOT VALID;

ALTER TABLE public.lab_tests DROP CONSTRAINT IF EXISTS lab_tests_tenant_patient_fk;
ALTER TABLE public.lab_tests
    ADD CONSTRAINT lab_tests_tenant_patient_fk
    FOREIGN KEY (tenant_id, patient_id)
    REFERENCES public.patients(tenant_id, id)
    ON DELETE RESTRICT
    NOT VALID;

ALTER TABLE public.nurse_medication_schedules DROP CONSTRAINT IF EXISTS nurse_mar_tenant_patient_fk;
ALTER TABLE public.nurse_medication_schedules
    ADD CONSTRAINT nurse_mar_tenant_patient_fk
    FOREIGN KEY (tenant_id, patient_id)
    REFERENCES public.patients(tenant_id, id)
    ON DELETE CASCADE
    NOT VALID;

-- 5. Idempotency & 1,000-Tenant Scale Composite Indexes
CREATE UNIQUE INDEX IF NOT EXISTS idx_patients_tenant_idempotency
    ON public.patients (tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_tenant_idempotency
    ON public.invoices (tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_lab_tests_tenant_idempotency
    ON public.lab_tests (tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_patients_tenant_updated ON public.patients (tenant_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_patients_tenant_status ON public.patients (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_beds_tenant_status ON public.beds (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_invoices_tenant_updated ON public.invoices (tenant_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_lab_tests_tenant_updated ON public.lab_tests (tenant_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_staff_tenant_role ON public.staff (tenant_id, role);

-- 6. Purge plaintext credential snapshot from system_events
DELETE FROM public.system_events WHERE id = 'hospitalos_shared_db_v1';

-- 7. Enable Supabase Realtime publication for live WebSocket push updates (zero polling)
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'tenants', 'staff', 'doctors', 'patients', 'beds',
        'pharmacy_items', 'invoices', 'lab_tests',
        'nurse_handover_notes', 'nurse_medication_schedules'
    ]
    LOOP
        BEGIN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
        EXCEPTION WHEN duplicate_object THEN
            NULL;
        END;
    END LOOP;
END $$;
