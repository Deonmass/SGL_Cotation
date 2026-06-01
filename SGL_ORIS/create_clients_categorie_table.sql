-- Création de la table clients_categorie
-- Table pour stocker les catégories des clients

CREATE TABLE IF NOT EXISTS clients_categorie (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Index pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_clients_categorie_nom ON clients_categorie(nom);

-- Insertion des catégories par défaut
INSERT INTO clients_categorie (nom) VALUES 
('Organisations Internationales'),
('Transport et logistique'),
('Transitaire'),
('Compagnie Maritime'),
('Agence de developpement'),
('Gouvernemental'),
('Aide Humanitaire'),
('Autre')
ON CONFLICT (nom) DO NOTHING;

COMMENT ON TABLE clients_categorie IS 'Table des catégories de clients avec auto-incrémentation';
