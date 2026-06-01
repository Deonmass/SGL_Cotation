-- Création de la table "lignes_maritimes"
CREATE TABLE IF NOT EXISTS lignes_maritimes (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TEXT
);

-- Ajout d'un index sur le champ designation pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_lignes_maritimes_designation ON lignes_maritimes(designation);

-- Ajout d'un commentaire sur la table
COMMENT ON TABLE lignes_maritimes IS 'Table des lignes maritimes';

-- Ajout de commentaires sur les colonnes
COMMENT ON COLUMN lignes_maritimes.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN lignes_maritimes.designation IS 'Nom de la ligne maritime';
COMMENT ON COLUMN lignes_maritimes.created_at IS 'Date de création';
COMMENT ON COLUMN lignes_maritimes.created_by IS 'Créé par (texte)';
