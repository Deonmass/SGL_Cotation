CREATE TABLE IF NOT EXISTS public.headers (
  id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  designation_fr text,
  designation_en text,
  "Mode transport" text,
  service text,
  "Type du champs" text,
  option text,
  created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  created_by text
);
