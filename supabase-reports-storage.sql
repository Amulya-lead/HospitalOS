-- ============================================================================
-- HospitalOS: Public Supabase Storage Bucket for Direct WhatsApp PDF Links
-- Run once in Supabase Dashboard -> SQL Editor
-- Allows the app (.exe, localhost, or web) to upload generated PDF reports
-- & prescriptions so patients receive a direct clickable PDF URL in WhatsApp.
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('reports', 'reports', true, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 10485760;

DROP POLICY IF EXISTS "reports_public_read" ON storage.objects;
CREATE POLICY "reports_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated, service_role
  USING (bucket_id = 'reports');

DROP POLICY IF EXISTS "reports_public_upload" ON storage.objects;
CREATE POLICY "reports_public_upload" ON storage.objects
  FOR INSERT TO anon, authenticated, service_role
  WITH CHECK (bucket_id = 'reports');

DROP POLICY IF EXISTS "reports_public_update" ON storage.objects;
CREATE POLICY "reports_public_update" ON storage.objects
  FOR UPDATE TO anon, authenticated, service_role
  USING (bucket_id = 'reports')
  WITH CHECK (bucket_id = 'reports');
