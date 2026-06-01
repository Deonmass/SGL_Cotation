-- Création de la table "services"
CREATE TABLE IF NOT EXISTS services (
    id BIGSERIAL PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TEXT
);

-- Ajout d'un index sur le champ code pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_services_code ON services(code);

-- Ajout d'un index sur le champ name pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_services_name ON services(name);

-- Ajout d'un commentaire sur la table
COMMENT ON TABLE services IS 'Table des services de l\'entreprise';

-- Ajout de commentaires sur les colonnes
COMMENT ON COLUMN services.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN services.code IS 'Code unique du service';
COMMENT ON COLUMN services.name IS 'Nom du service';
COMMENT ON COLUMN services.created_at IS 'Date de création de l\'enregistrement';
COMMENT ON COLUMN services.created_by IS 'Créé par (texte)';

-- Insertion des données initiales
INSERT INTO services (code, name, created_by) VALUES
('AFR', 'Air Freight', NOW()),
('CCI', 'Custom Clearance Import', NOW()),
('CCE', 'Custom Clearance Export', NOW()),
('OFR', 'Ocean Freight', NOW()),
('WHS', 'Warehouse', NOW()),
('DOM', 'Domestic', NOW()),
('MOV', 'Moving', NOW()),
('COI', 'Container Inspection', NOW()),
('SAP', 'Service Administratif Ponctuel', NOW());
