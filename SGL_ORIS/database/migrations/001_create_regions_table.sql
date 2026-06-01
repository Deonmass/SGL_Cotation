-- Création de la table "regions"
CREATE TABLE IF NOT EXISTS regions (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    ville TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TEXT
);

-- Ajout d'un index sur le champ designation pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_regions_designation ON regions(designation);

-- Ajout d'un index sur le champ ville pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_regions_ville ON regions(ville);

-- Ajout d'un commentaire sur la table
COMMENT ON TABLE regions IS 'Table des régions géographiques';

-- Ajout de commentaires sur les colonnes
COMMENT ON COLUMN regions.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN regions.designation IS 'Nom de la région';
COMMENT ON COLUMN regions.ville IS 'Ville associée à la région';
COMMENT ON COLUMN regions.created_at IS 'Date de création de l\'enregistrement';
COMMENT ON COLUMN regions.created_by IS 'Créé par (texte)';
