-- Création de la table UOM (Unités de Mesure)
CREATE TABLE IF NOT EXISTS uom (
    id SERIAL PRIMARY KEY,
    uom VARCHAR(100) NOT NULL UNIQUE,
    symbole VARCHAR(20) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_uom_uom ON uom(uom);
CREATE INDEX IF NOT EXISTS idx_uom_symbole ON uom(symbole);

-- Insertion des données initiales
INSERT INTO uom (uom, symbole, created_by) VALUES
    ('Unité', 'Unt', 'System'),
    ('Kilogramme', 'kg', 'System'),
    ('Tonne', 't', 'System'),
    ('Mètre carré', 'm2', 'System'),
    ('Mètre cube', 'm³', 'System'),
    ('Jour', 'j', 'System'),
    ('Conteneur', 'Ctr', 'System'),
    ('Conteneur 40ft', 'Ctr 40', 'System'),
    ('Conteneur 20ft', 'Ctr 20', 'System'),
    ('Conteneur/Jour', 'Ctr/jr', 'System'),
    ('Forfait', 'FF', 'System')
ON CONFLICT (uom) DO NOTHING;

-- Commentaires sur la table
COMMENT ON TABLE uom IS 'Table des unités de mesure (UOM)';
COMMENT ON COLUMN uom.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN uom.uom IS 'Nom de l''unité de mesure (ex: Kilogramme)';
COMMENT ON COLUMN uom.symbole IS 'Symbole de l''unité (ex: kg)';
COMMENT ON COLUMN uom.created_at IS 'Date de création';
COMMENT ON COLUMN uom.created_by IS 'Utilisateur ayant créé l''enregistrement';
COMMENT ON COLUMN uom.updated_at IS 'Date de dernière mise à jour';
