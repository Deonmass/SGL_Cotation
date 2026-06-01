-- Création de la table "categorie_nature"
CREATE TABLE IF NOT EXISTS categorie_nature (
    id BIGSERIAL PRIMARY KEY,
    nature TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TEXT
);

-- Ajout d'un index sur le champ nature pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_categorie_nature_nature ON categorie_nature(nature);

-- Ajout d'un commentaire sur la table
COMMENT ON TABLE categorie_nature IS 'Table des catégories de nature pour la grille de facturation';

-- Ajout de commentaires sur les colonnes
COMMENT ON COLUMN categorie_nature.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN categorie_nature.nature IS 'Nature de la catégorie';
COMMENT ON COLUMN categorie_nature.created_at IS 'Date de création de l''enregistrement';
COMMENT ON COLUMN categorie_nature.created_by IS 'Créé par (texte)';

-- Insertion des données par défaut
INSERT INTO categorie_nature (nature, created_by) VALUES
('Véhicule'),
('Produit pharmaceutique'),
('Appareil éléctronique'),
('Antenne'),
('Autre');
