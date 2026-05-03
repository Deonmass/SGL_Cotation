-- Ensure storage bucket exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('cotation_docs_filles', 'cotation_docs_filles', true)
ON CONFLICT (id) DO NOTHING;

-- Read files
DROP POLICY IF EXISTS "cotation_docs_filles_select" ON storage.objects;
CREATE POLICY "cotation_docs_filles_select"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'cotation_docs_filles');

-- Upload files
DROP POLICY IF EXISTS "cotation_docs_filles_insert" ON storage.objects;
CREATE POLICY "cotation_docs_filles_insert"
ON storage.objects
FOR INSERT
TO public
WITH CHECK (bucket_id = 'cotation_docs_filles');

-- Update files
DROP POLICY IF EXISTS "cotation_docs_filles_update" ON storage.objects;
CREATE POLICY "cotation_docs_filles_update"
ON storage.objects
FOR UPDATE
TO public
USING (bucket_id = 'cotation_docs_filles')
WITH CHECK (bucket_id = 'cotation_docs_filles');

-- Delete files
DROP POLICY IF EXISTS "cotation_docs_filles_delete" ON storage.objects;
CREATE POLICY "cotation_docs_filles_delete"
ON storage.objects
FOR DELETE
TO public
USING (bucket_id = 'cotation_docs_filles');
