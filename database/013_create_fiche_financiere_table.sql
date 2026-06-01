create table if not exists public."fiche financière" (
  id serial not null,
  code text not null,
  type_source text null,
  reference_source text null,
  po_number text null,
  service_vendu text null,
  gestionnaire_dossier text null,
  nature text null,
  client text null,
  instruction_facturation text null,
  validation_commercial text null,
  validation_operation text null,
  validation_finances text null,
  validation_dg text null,
  created_at timestamp with time zone null default current_timestamp,
  updated_at timestamp with time zone null default current_timestamp,
  debours json null,
  prestations json null,
  hasfile text null,
  constraint fiche_financiere_pkey primary key (id)
) tablespace pg_default;

create index if not exists idx_fiche_financiere_code
on public."fiche financière" using btree (code) tablespace pg_default;
