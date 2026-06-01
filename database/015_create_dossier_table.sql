create table if not exists public.dossier (
  "ID" serial not null,
  "Numero dossier" text null,
  "Numéro de grille" text null,
  "Numéro cotation" text null,
  "date ouverture dosser" text null,
  "Date début estimé des opérations" date null,
  "ETA" date null,
  "ATA" date null,
  "Scope of work" text null,
  "Mode de transport" text null,
  "Service" text null,
  "statut" text null,
  "created at" text null,
  "created by" text null,
  "updated" text null,
  constraint dossier_pkey primary key ("ID")
);

alter table public.dossier add column if not exists "Numero dossier" text null;
alter table public.dossier add column if not exists "Numéro de grille" text null;
alter table public.dossier add column if not exists "Numéro cotation" text null;
alter table public.dossier add column if not exists "date ouverture dosser" text null;
alter table public.dossier add column if not exists "Date début estimé des opérations" date null;
alter table public.dossier add column if not exists "ETA" date null;
alter table public.dossier add column if not exists "ATA" date null;
alter table public.dossier add column if not exists "Scope of work" text null;
alter table public.dossier add column if not exists "Mode de transport" text null;
alter table public.dossier add column if not exists "Service" text null;
alter table public.dossier add column if not exists "statut" text null;
alter table public.dossier add column if not exists "created at" text null;
alter table public.dossier add column if not exists "created by" text null;
alter table public.dossier add column if not exists "updated" text null;
