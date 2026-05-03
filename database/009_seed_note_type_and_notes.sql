-- Seed de base pour les tables note_type et notes.
-- Ce script est idempotent (insertion seulement si la ligne n'existe pas deja).

INSERT INTO public.note_type ("Type_fr", "Type_eng")
SELECT 'Note', 'Note'
WHERE NOT EXISTS (
  SELECT 1 FROM public.note_type WHERE COALESCE("Type_fr", '') = 'Note'
);

INSERT INTO public.note_type ("Type_fr", "Type_eng")
SELECT 'Exclusions', 'Exclusions'
WHERE NOT EXISTS (
  SELECT 1 FROM public.note_type WHERE COALESCE("Type_fr", '') = 'Exclusions'
);

INSERT INTO public.note_type ("Type_fr", "Type_eng")
SELECT 'Documents requis', 'Required documents'
WHERE NOT EXISTS (
  SELECT 1 FROM public.note_type WHERE COALESCE("Type_fr", '') = 'Documents requis'
);

INSERT INTO public.note_type ("Type_fr", "Type_eng")
SELECT 'Comptes bancaires', 'Bank accounts'
WHERE NOT EXISTS (
  SELECT 1 FROM public.note_type WHERE COALESCE("Type_fr", '') = 'Comptes bancaires'
);

INSERT INTO public.notes ("Code additionnel", "Mode transport", "Type", "Note_fr", "Note_eng")
SELECT 'STANDARD', 'Maritime', 'Note',
       'Le devis est valide selon les conditions convenues.',
       'The quotation is valid under the agreed terms.'
WHERE NOT EXISTS (
  SELECT 1
  FROM public.notes
  WHERE COALESCE("Code additionnel", '') = 'STANDARD'
    AND COALESCE("Mode transport", '') = 'Maritime'
    AND COALESCE("Type", '') = 'Note'
    AND COALESCE("Note_fr", '') = 'Le devis est valide selon les conditions convenues.'
);

INSERT INTO public.notes ("Code additionnel", "Mode transport", "Type", "Note_fr", "Note_eng")
SELECT 'STANDARD', 'Aérien', 'Exclusions',
       'Les frais hors opération standard ne sont pas inclus.',
       'Charges outside standard operations are not included.'
WHERE NOT EXISTS (
  SELECT 1
  FROM public.notes
  WHERE COALESCE("Code additionnel", '') = 'STANDARD'
    AND COALESCE("Mode transport", '') = 'Aérien'
    AND COALESCE("Type", '') = 'Exclusions'
    AND COALESCE("Note_fr", '') = 'Les frais hors opération standard ne sont pas inclus.'
);

INSERT INTO public.notes ("Code additionnel", "Mode transport", "Type", "Note_fr", "Note_eng")
SELECT 'STANDARD', 'Routier', 'Documents requis',
       'BL, facture commerciale et liste de colisage sont requis.',
       'BL, commercial invoice and packing list are required.'
WHERE NOT EXISTS (
  SELECT 1
  FROM public.notes
  WHERE COALESCE("Code additionnel", '') = 'STANDARD'
    AND COALESCE("Mode transport", '') = 'Routier'
    AND COALESCE("Type", '') = 'Documents requis'
    AND COALESCE("Note_fr", '') = 'BL, facture commerciale et liste de colisage sont requis.'
);
