-- Bureau de douane : région à la place du point d'entrée / mode transport
ALTER TABLE public.bureau_douane
ADD COLUMN IF NOT EXISTS region text;

ALTER TABLE public.bureau_douane
DROP COLUMN IF EXISTS designation_point_entree,
DROP COLUMN IF EXISTS point_entree,
DROP COLUMN IF EXISTS mode_transport;
