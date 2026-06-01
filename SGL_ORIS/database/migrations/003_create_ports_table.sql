-- Création de la table "ports"
CREATE TABLE IF NOT EXISTS ports (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    pays TEXT,
    ville TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TEXT
);

-- Ajout d'index pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_ports_designation ON ports(designation);
CREATE INDEX IF NOT EXISTS idx_ports_pays ON ports(pays);
CREATE INDEX IF NOT EXISTS idx_ports_ville ON ports(ville);

-- Ajout de commentaires
COMMENT ON TABLE ports IS 'Table des ports maritimes';
COMMENT ON COLUMN ports.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN ports.designation IS 'Nom du port';
COMMENT ON COLUMN ports.pays IS 'Pays du port';
COMMENT ON COLUMN ports.ville IS 'Ville du port';
COMMENT ON COLUMN ports.created_at IS 'Date de création';
COMMENT ON COLUMN ports.created_by IS 'Créé par (texte)';
