-- Suivi douane (prédédouanement / dédouanement) — JSON sur le dossier
ALTER TABLE public.dossier
  ADD COLUMN IF NOT EXISTS suivi_douane text;

COMMENT ON COLUMN public.dossier.suivi_douane IS 'JSON: prededouanement (regime, procedure, titreExo, values, regularisation)';
