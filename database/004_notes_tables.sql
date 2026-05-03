CREATE TABLE IF NOT EXISTS public.note_type (
  id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "Type_fr" text,
  "Type_eng" text,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  updated timestamptz DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.notes (
  "Id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  "Code additionnel" text,
  "Mode transport" text,
  "Type" text,
  "Note_fr" text,
  "Note_eng" text,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  updated timestamptz DEFAULT CURRENT_TIMESTAMP
);
