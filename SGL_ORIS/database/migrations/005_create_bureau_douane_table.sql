-- Création de la table "bureau_douane"
CREATE TABLE IF NOT EXISTS bureau_douane (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    designation_point_entree TEXT,
    mode_transport TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TEXT
);

-- Ajout d'index pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_bureau_douane_designation ON bureau_douane(designation);
CREATE INDEX IF NOT EXISTS idx_bureau_douane_point_entree ON bureau_douane(designation_point_entree);
CREATE INDEX IF NOT EXISTS idx_bureau_douane_mode_transport ON bureau_douane(mode_transport);

-- Ajout de commentaires
COMMENT ON TABLE bureau_douane IS 'Table des bureaux de douane';
COMMENT ON COLUMN bureau_douane.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN bureau_douane.designation IS 'Nom du bureau de douane';
COMMENT ON COLUMN bureau_douane.designation_point_entree IS 'Point d\'entrée associé';
COMMENT ON COLUMN bureau_douane.mode_transport IS 'Mode de transport';
COMMENT ON COLUMN bureau_douane.created_at IS 'Date de création';
COMMENT ON COLUMN bureau_douane.created_by IS 'Créé par (texte)';
