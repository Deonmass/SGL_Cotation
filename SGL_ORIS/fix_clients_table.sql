-- Correction de la table CLIENTS pour ajouter l'auto increment
-- Ce script corrige le problème de l'ID qui ne se génère pas automatiquement

-- Option 1: Si la table existe déjà, ajouter une séquence et modifier la colonne
-- D'abord créer une séquence pour l'auto increment
CREATE SEQUENCE IF NOT EXISTS clients_id_seq;

-- Modifier la table pour utiliser la séquence comme valeur par défaut
ALTER TABLE clients ALTER COLUMN id SET DEFAULT nextval('clients_id_seq');

-- Option 2: Si la table n'existe pas, la recréer correctement
DROP TABLE IF EXISTS clients;
CREATE TABLE clients (
    id BIGINT PRIMARY KEY DEFAULT nextval('clients_id_seq'),
    nom VARCHAR(255) NOT NULL,
    pays_sige VARCHAR(255),
    adresse_facturation TEXT,
    categorie VARCHAR(255) DEFAULT 'National',
    statut BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- S'assurer que la séquence est bien synchronisée
SELECT setval('clients_id_seq', (SELECT COALESCE(MAX(id), 1) FROM clients));

-- Index pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_clients_nom ON clients(nom);
CREATE INDEX IF NOT EXISTS idx_clients_pays ON clients(pays_sige);

-- Commentaires
COMMENT ON TABLE clients IS 'Table des clients avec ID auto increment';
COMMENT ON COLUMN clients.id IS 'ID auto-généré de type BIGINT';
COMMENT ON COLUMN clients.nom IS 'Nom du client';
COMMENT ON COLUMN clients.pays_sige IS 'Pays du siège';
COMMENT ON COLUMN clients.adresse_facturation IS 'Adresse de facturation';
COMMENT ON COLUMN clients.categorie IS 'Catégorie (National/International)';
COMMENT ON COLUMN clients.statut IS 'Statut (Actif/Inactif)';
