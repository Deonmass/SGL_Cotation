-- Création de la table categorie_libelle
CREATE TABLE IF NOT EXISTS categorie_libelle (
    id SERIAL PRIMARY KEY, -- Auto-increment starting from 1
    categorie VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_categorie_libelle_categorie ON categorie_libelle(categorie);

-- Commentaires sur la table
COMMENT ON TABLE categorie_libelle IS 'Table des catégories de libellés';
COMMENT ON COLUMN categorie_libelle.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN categorie_libelle.categorie IS 'Nom de la catégorie';
COMMENT ON COLUMN categorie_libelle.created_at IS 'Date de création';
COMMENT ON COLUMN categorie_libelle.created_by IS 'Utilisateur ayant créé l''enregistrement';
COMMENT ON COLUMN categorie_libelle.updated_at IS 'Date de dernière mise à jour';

-- Insertion des données initiales
INSERT INTO categorie_libelle (categorie, created_by) VALUES
    ('Droit et Taxe', 'System'),
    ('Terminal', 'System'),
    ('Logistique', 'System'),
    ('Formalités administratives', 'System'),
    ('Prestation', 'System')
ON CONFLICT DO NOTHING;
