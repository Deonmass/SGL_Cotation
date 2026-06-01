-- Documentation dossier : JSON array des pièces (checklist)
-- Exemple: [{"id":"...","type":"FERI","numero":"123","dateReception":"2026-03-31","fichier":{}}]

ALTER TABLE public.dossier
  ADD COLUMN IF NOT EXISTS documentation text;

COMMENT ON COLUMN public.dossier.documentation IS 'JSON array: pièces checklist (type, numero, dateReception, fichier)';
