-- Création de la table "entrepot_aeroportuaire"
CREATE TABLE IF NOT EXISTS entrepot_aeroportuaire (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TEXT
);

-- Ajout d'un index sur le champ designation pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_entrepot_aeroportuaire_designation ON entrepot_aeroportuaire(designation);

-- Ajout d'un commentaire sur la table
COMMENT ON TABLE entrepot_aeroportuaire IS 'Table des entrepôts aéroportuaires';

-- Ajout de commentaires sur les colonnes
COMMENT ON COLUMN entrepot_aeroportuaire.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN entrepot_aeroportuaire.designation IS 'Nom de l\'entrepôt aéroportuaire';
COMMENT ON COLUMN entrepot_aeroportuaire.created_at IS 'Date de création';
COMMENT ON COLUMN entrepot_aeroportuaire.created_by IS 'Créé par (texte)';
