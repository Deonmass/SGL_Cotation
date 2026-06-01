-- Ajout des colonnes statut et categorie à la table CLIENTS
-- Pour mettre à jour la structure existante

-- Ajout de la colonne statut
ALTER TABLE CLIENTS ADD COLUMN statut VARCHAR(50) DEFAULT 'Actif';

-- Ajout de la colonne categorie  
ALTER TABLE CLIENTS ADD COLUMN categorie VARCHAR(50) DEFAULT 'National';

-- Mise à jour des enregistrements existants avec des valeurs par défaut
UPDATE CLIENTS SET 
    statut = 'Actif',
    categorie = CASE 
        WHEN pays_sige = 'RDC' OR pays_sige = 'Congo' OR pays_sige = 'République Démocratique du Congo' THEN 'National'
        ELSE 'International'
    END
WHERE statut IS NULL OR categorie IS NULL;

-- Insertion de données supplémentaires pour tester
INSERT INTO CLIENTS (id, nom, pays_sige, adresse_facturation, statut, categorie) VALUES 
('CLI004', 'SGL Logistics RDC', 'RDC', 'Avenue des Aviateurs 123, Kinshasa', 'Actif', 'National'),
('CLI005', 'Global Shipping France', 'France', 'Port de Marseille 45, 13000 Marseille', 'Inactif', 'International'),
('CLI006', 'Trans Congo SA', 'RDC', 'Boulevard du 30 Juin 89, Kinshasa', 'Actif', 'National'),
('CLI007', 'Belgium Cargo', 'Belgique', 'Port d\\'Anvers 22, 2000 Anvers', 'Actif', 'International'),
('CLI008', 'Swiss Logistics', 'Suisse', 'Zurich Airport Building, 8058 Zürich', 'Actif', 'International');

-- Création d'index pour les nouvelles colonnes
CREATE INDEX idx_clients_statut ON CLIENTS(statut);
CREATE INDEX idx_clients_categorie ON CLIENTS(categorie);

-- Vérification de la structure
DESCRIBE CLIENTS;
