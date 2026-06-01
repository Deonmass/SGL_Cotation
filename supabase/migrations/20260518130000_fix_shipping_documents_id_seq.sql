-- Corrige la séquence id après imports manuels (erreur shipping_documents_pkey)
DO $$
DECLARE
  seq_name text;
  max_id bigint;
BEGIN
  seq_name := pg_get_serial_sequence('public.shipping_documents', 'id');
  IF seq_name IS NULL THEN
    RETURN;
  END IF;
  SELECT COALESCE(MAX(id), 0) INTO max_id FROM public.shipping_documents;
  IF max_id = 0 THEN
    PERFORM setval(seq_name, 1, false);
  ELSE
    PERFORM setval(seq_name, max_id, true);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.ensure_shipping_documents_id_seq()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  seq_name text;
  max_id bigint;
BEGIN
  seq_name := pg_get_serial_sequence('shipping_documents', 'id');
  IF seq_name IS NULL THEN
    RETURN;
  END IF;
  SELECT COALESCE(MAX(id), 0) INTO max_id FROM shipping_documents;
  IF max_id = 0 THEN
    PERFORM setval(seq_name, 1, false);
  ELSE
    PERFORM setval(seq_name, max_id, true);
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.ensure_shipping_documents_id_seq() TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_shipping_documents_id_seq() TO service_role;
