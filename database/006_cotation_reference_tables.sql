CREATE TABLE IF NOT EXISTS public."type de conteneur" (
  id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  designation text,
  creeted_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  creeted_by text,
  updated timestamptz DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public."Code_additionnel" (
  id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  designation text,
  creeted_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  creeted_by text,
  updated timestamptz DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public."Cotation_type_notes" (
  id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  designation_fr text,
  designation_eng text,
  creeted_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  creeted_by text,
  updated timestamptz DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public."Cotation_note" (
  id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  designation_fr text,
  designation_eng text,
  "type" text,
  "Mode transport" text,
  "Code additionnel" text,
  creeted_at timestamptz DEFAULT CURRENT_TIMESTAMP,
  creeted_by text,
  updated timestamptz DEFAULT CURRENT_TIMESTAMP
);
