-- Création de la table CLIENT_POC pour les personnes de contact
-- Structure: ID auto increment, Nom_complet, email, contact, fonction, ID client

-- Suppression de la table existante si elle existe
DROP TABLE IF EXISTS CLIENT_POC;

-- Création de la table CLIENT_POC
CREATE TABLE CLIENT_POC (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom_complet VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    contact VARCHAR(50),
    fonction VARCHAR(255),
    id_client BIGINT NOT NULL, -- Changé de UUID à BIGINT pour correspondre à la table CLIENTS (auto increment)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Contrainte de clé étrangère vers la table CLIENTS
    FOREIGN KEY (id_client) REFERENCES CLIENTS(id) ON DELETE CASCADE
);

-- Index pour optimiser les recherches
CREATE INDEX idx_client_poc_id_client ON CLIENT_POC(id_client);
CREATE INDEX idx_client_poc_email ON CLIENT_POC(email);
CREATE INDEX idx_client_poc_nom ON CLIENT_POC(nom_complet);

-- Commentaires sur la table
COMMENT ON TABLE CLIENT_POC IS 'Table des personnes de contact pour chaque client';
COMMENT ON COLUMN CLIENT_POC.id IS 'Identifiant auto-incrémenté';
COMMENT ON COLUMN CLIENT_POC.nom_complet IS 'Nom complet de la personne de contact';
COMMENT ON COLUMN CLIENT_POC.email IS 'Email de la personne de contact';
COMMENT ON COLUMN CLIENT_POC.contact IS 'Numéro de téléphone';
COMMENT ON COLUMN CLIENT_POC.fonction IS 'Fonction ou poste occupé';
COMMENT ON COLUMN CLIENT_POC.id_client IS 'Référence au client associé (type BIGINT pour correspondre aux auto increment)';
