-- Création de la table "transporteurs"
CREATE TABLE IF NOT EXISTS transporteurs (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TEXT
);

-- Ajout d'un index sur le champ designation pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_transporteurs_designation ON transporteurs(designation);

-- Ajout d'un commentaire sur la table
COMMENT ON TABLE transporteurs IS 'Table des transporteurs';

-- Ajout de commentaires sur les colonnes
COMMENT ON COLUMN transporteurs.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN transporteurs.designation IS 'Nom du transporteur';
COMMENT ON COLUMN transporteurs.created_at IS 'Date de création';
COMMENT ON COLUMN transporteurs.created_by IS 'Créé par (texte)';
