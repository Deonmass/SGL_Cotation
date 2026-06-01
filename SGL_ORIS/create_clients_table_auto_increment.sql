-- Création de la table CLIENTS avec auto increment
-- Structure: ID auto increment, nom, pays_sige, categorie, statut, adresse_facturation

-- Suppression de la table existante si elle existe
DROP TABLE IF EXISTS CLIENTS;

-- Création de la table CLIENTS avec auto increment
CREATE TABLE CLIENTS (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(255) NOT NULL,
    pays_sige VARCHAR(255),
    categorie VARCHAR(255),
    statut BOOLEAN(TRUE),
    adresse_facturation TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Index pour optimiser les recherches
CREATE INDEX idx_clients_nom ON CLIENTS(nom);
CREATE INDEX idx_clients_pays ON CLIENTS(pays_sige);
CREATE INDEX idx_clients_categorie ON CLIENTS(categorie);

-- Commentaires sur la table
COMMENT ON TABLE CLIENTS IS 'Table des clients avec ID auto increment';
COMMENT ON COLUMN CLIENTS.id IS 'ID auto-incrémenté de type INT';
COMMENT ON COLUMN CLIENTS.nom IS 'Nom du client';
COMMENT ON COLUMN CLIENTS.pays_sige IS 'Pays du siège';
COMMENT ON COLUMN CLIENTS.categorie IS 'Catégorie (National/International)';
COMMENT ON COLUMN CLIENTS.statut IS 'Statut (Actif/Inactif)';
COMMENT ON COLUMN CLIENTS.adresse_facturation IS 'Adresse de facturation';

-- Message de confirmation
DO $$
BEGIN
    RAISE NOTICE 'Table CLIENTS créée avec succès';
    RAISE NOTICE 'ID auto increment configuré';
    RAISE NOTICE 'Indexes créés pour optimisation';
END $$;
