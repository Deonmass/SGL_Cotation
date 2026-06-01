-- Création de la table "terminaux"
CREATE TABLE IF NOT EXISTS terminaux (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TEXT
);

-- Ajout d'un index sur le champ designation pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_terminaux_designation ON terminaux(designation);

-- Ajout d'un commentaire sur la table
COMMENT ON TABLE terminaux IS 'Table des terminaux';

-- Ajout de commentaires sur les colonnes
COMMENT ON COLUMN terminaux.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN terminaux.designation IS 'Nom du terminal';
COMMENT ON COLUMN terminaux.created_at IS 'Date de création';
COMMENT ON COLUMN terminaux.created_by IS 'Créé par (texte)';
