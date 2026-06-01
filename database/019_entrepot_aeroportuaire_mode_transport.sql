-- Mode de transport pour filtrer les entrepôts sous douane (ouverture dossier, configuration)
ALTER TABLE public.entrepot_aeroportuaire
ADD COLUMN IF NOT EXISTS "mode de transport" text;

COMMENT ON COLUMN public.entrepot_aeroportuaire."mode de transport" IS 'Mode de transport (Aérien, Maritime, Routier, etc.)';
