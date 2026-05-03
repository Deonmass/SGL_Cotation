-- =====================================================
-- Cotation schema migration
-- =====================================================

-- sequences
CREATE SEQUENCE IF NOT EXISTS public.regions_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.services_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.ports_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.points_entree_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.bureau_douane_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.entrepot_aeroportuaire_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.terminaux_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.compagnie_aerienne_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.lignes_maritimes_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.shipping_documents_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.transporteurs_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.clients_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.client_poc_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.clients_categorie_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.categorie_nature_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.uom_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.libelle_id_seq;
CREATE SEQUENCE IF NOT EXISTS public.categorie_libelle_id_seq;

-- regions
CREATE TABLE IF NOT EXISTS public.regions (
  id bigint PRIMARY KEY DEFAULT nextval('public.regions_id_seq'::regclass),
  designation text,
  ville text,
  created_at timestamptz DEFAULT now(),
  created_by text,
  adresse text
);

-- services
CREATE TABLE IF NOT EXISTS public.services (
  id bigint PRIMARY KEY DEFAULT nextval('public.services_id_seq'::regclass),
  code text UNIQUE,
  name text,
  created_at timestamptz DEFAULT now(),
  created_by text
);

-- ports
CREATE TABLE IF NOT EXISTS public.ports (
  id bigint PRIMARY KEY DEFAULT nextval('public.ports_id_seq'::regclass),
  designation text,
  pays text,
  ville text,
  created_at timestamptz DEFAULT now(),
  created_by text
);

-- points_entree
CREATE TABLE IF NOT EXISTS public.points_entree (
  id bigint PRIMARY KEY DEFAULT nextval('public.points_entree_id_seq'::regclass),
  designation text,
  ville text,
  created_at timestamptz DEFAULT now(),
  created_by text,
  region text
);

-- bureau_douane
CREATE TABLE IF NOT EXISTS public.bureau_douane (
  id bigint PRIMARY KEY DEFAULT nextval('public.bureau_douane_id_seq'::regclass),
  designation text,
  designation_point_entree text,
  mode_transport text,
  created_at timestamptz DEFAULT now(),
  created_by text,
  point_entree text
);

-- entrepot_aeroportuaire
CREATE TABLE IF NOT EXISTS public.entrepot_aeroportuaire (
  id bigint PRIMARY KEY DEFAULT nextval('public.entrepot_aeroportuaire_id_seq'::regclass),
  designation text,
  created_at timestamptz DEFAULT now(),
  created_by text
);

-- terminaux
CREATE TABLE IF NOT EXISTS public.terminaux (
  id bigint PRIMARY KEY DEFAULT nextval('public.terminaux_id_seq'::regclass),
  designation text,
  mode_transport text,
  point_entree text,
  region text,
  created_at timestamptz DEFAULT now(),
  created_by text
);

ALTER TABLE public.terminaux
  ADD COLUMN IF NOT EXISTS mode_transport text;

ALTER TABLE public.terminaux
  ADD COLUMN IF NOT EXISTS point_entree text;

ALTER TABLE public.terminaux
  ADD COLUMN IF NOT EXISTS region text;

-- compagnie_aerienne
CREATE TABLE IF NOT EXISTS public.compagnie_aerienne (
  id bigint PRIMARY KEY DEFAULT nextval('public.compagnie_aerienne_id_seq'::regclass),
  designation text,
  created_at timestamptz DEFAULT now(),
  created_by text
);

-- lignes_maritimes
CREATE TABLE IF NOT EXISTS public.lignes_maritimes (
  id bigint PRIMARY KEY DEFAULT nextval('public.lignes_maritimes_id_seq'::regclass),
  designation text,
  created_at timestamptz DEFAULT now(),
  created_by text
);

-- shipping_documents
CREATE TABLE IF NOT EXISTS public.shipping_documents (
  id bigint PRIMARY KEY DEFAULT nextval('public.shipping_documents_id_seq'::regclass),
  designation text,
  mode_transport text,
  created_at timestamptz DEFAULT now(),
  created_by text
);

-- transporteurs
CREATE TABLE IF NOT EXISTS public.transporteurs (
  id bigint PRIMARY KEY DEFAULT nextval('public.transporteurs_id_seq'::regclass),
  designation text,
  created_at timestamptz DEFAULT now(),
  created_by text
);

-- clients
CREATE TABLE IF NOT EXISTS public.clients (
  id integer PRIMARY KEY DEFAULT nextval('public.clients_id_seq'::regclass),
  nom varchar,
  pays_sige varchar,
  categorie varchar,
  statut boolean,
  adresse_facturation text,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz DEFAULT CURRENT_TIMESTAMP
);

-- client_poc
CREATE TABLE IF NOT EXISTS public.client_poc (
  id integer PRIMARY KEY DEFAULT nextval('public.client_poc_id_seq'::regclass),
  nom_complet varchar,
  email varchar,
  contact varchar,
  fonction varchar,
  id_client integer,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.client_poc
  DROP CONSTRAINT IF EXISTS client_poc_id_client_fkey;

ALTER TABLE public.client_poc
  ADD CONSTRAINT client_poc_id_client_fkey
  FOREIGN KEY (id_client) REFERENCES public.clients(id);

-- clients_categorie
CREATE TABLE IF NOT EXISTS public.clients_categorie (
  id integer PRIMARY KEY DEFAULT nextval('public.clients_categorie_id_seq'::regclass),
  nom varchar UNIQUE,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz DEFAULT CURRENT_TIMESTAMP
);

-- categorie_nature
CREATE TABLE IF NOT EXISTS public.categorie_nature (
  id bigint PRIMARY KEY DEFAULT nextval('public.categorie_nature_id_seq'::regclass),
  nature text,
  created_at timestamptz DEFAULT now(),
  created_by text
);

-- uom
CREATE TABLE IF NOT EXISTS public.uom (
  id integer PRIMARY KEY DEFAULT nextval('public.uom_id_seq'::regclass),
  uom varchar UNIQUE,
  symbole varchar UNIQUE,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  created_by varchar,
  updated_at timestamptz DEFAULT CURRENT_TIMESTAMP
);

-- libelle
CREATE TABLE IF NOT EXISTS public.libelle (
  id integer PRIMARY KEY DEFAULT nextval('public.libelle_id_seq'::regclass),
  charge varchar,
  uom varchar,
  montant_achat numeric DEFAULT 0,
  montant_vente numeric DEFAULT 0,
  mode_transport varchar,
  mouvement varchar,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  created_by varchar,
  updated_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  charge_eng text,
  "Categorie" text,
  tva boolean,
  terminaux_id bigint
);

ALTER TABLE public.libelle
  ADD COLUMN IF NOT EXISTS tva boolean;

ALTER TABLE public.libelle
  ADD COLUMN IF NOT EXISTS terminaux_id bigint;

ALTER TABLE public.libelle
  ADD COLUMN IF NOT EXISTS terminaux_ids jsonb DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'libelle_terminaux_id_fkey'
  ) THEN
    ALTER TABLE public.libelle
      ADD CONSTRAINT libelle_terminaux_id_fkey
      FOREIGN KEY (terminaux_id)
      REFERENCES public.terminaux(id);
  END IF;
END $$;

-- categorie_libelle
CREATE TABLE IF NOT EXISTS public.categorie_libelle (
  id integer PRIMARY KEY DEFAULT nextval('public.categorie_libelle_id_seq'::regclass),
  categorie varchar UNIQUE,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  created_by varchar,
  updated_at timestamptz DEFAULT CURRENT_TIMESTAMP
);

-- AGENTS: permissions dédiées au projet Cotation
ALTER TABLE public."AGENTS"
  ADD COLUMN IF NOT EXISTS permission_cotation text;
