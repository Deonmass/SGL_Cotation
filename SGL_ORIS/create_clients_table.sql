-- Création de la table CLIENTS avec les champs demandés
-- Structure: id, nom, pays_sige, adresse_facturation

-- Suppression de la table existante si elle existe
DROP TABLE IF EXISTS CLIENTS;

-- Création de la table CLIENTS
CREATE TABLE CLIENTS (
    id VARCHAR(255) PRIMARY KEY,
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
