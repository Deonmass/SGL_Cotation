-- Création de la table "compagnie_aerienne"
CREATE TABLE IF NOT EXISTS compagnie_aerienne (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TEXT
);

-- Ajout d'un index sur le champ designation pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_compagnie_aerienne_designation ON compagnie_aerienne(designation);

-- Ajout d'un commentaire sur la table
COMMENT ON TABLE compagnie_aerienne IS 'Table des compagnies aériennes';

-- Ajout de commentaires sur les colonnes
COMMENT ON COLUMN compagnie_aerienne.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN compagnie_aerienne.designation IS 'Nom de la compagnie aérienne';
COMMENT ON COLUMN compagnie_aerienne.created_at IS 'Date de création';
COMMENT ON COLUMN compagnie_aerienne.created_by IS 'Créé par (texte)';
