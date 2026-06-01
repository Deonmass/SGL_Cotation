-- Checklist dossier : JSON des pièces (type, numero, dateReception, fichier)
-- Voir aussi database/016_add_dossier_documentation.sql

ALTER TABLE public.dossier
  ADD COLUMN IF NOT EXISTS documentation text;

COMMENT ON COLUMN public.dossier.documentation IS 'JSON array: pièces checklist (type, numero, dateReception, fichier)';
