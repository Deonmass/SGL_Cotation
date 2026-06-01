-- Création de la table "points_entree"
CREATE TABLE IF NOT EXISTS points_entree (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    ville TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TEXT
);

-- Ajout d'index pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_points_entree_designation ON points_entree(designation);
CREATE INDEX IF NOT EXISTS idx_points_entree_ville ON points_entree(ville);

-- Ajout de commentaires
COMMENT ON TABLE points_entree IS 'Table des points d\'entrée';
COMMENT ON COLUMN points_entree.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN points_entree.designation IS 'Nom du point d\'entrée';
COMMENT ON COLUMN points_entree.ville IS 'Ville du point d\'entrée';
COMMENT ON COLUMN points_entree.created_at IS 'Date de création';
COMMENT ON COLUMN points_entree.created_by IS 'Créé par (texte)';
