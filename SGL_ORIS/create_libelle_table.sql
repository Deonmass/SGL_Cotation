-- Création de la table libelle
CREATE TABLE IF NOT EXISTS libelle (
    id SERIAL PRIMARY KEY,
    charge VARCHAR(255) NOT NULL,
    charge_eng VARCHAR(255),
    uom VARCHAR(50) NOT NULL,
    Categorie VARCHAR(255),
    montant_achat DECIMAL(15, 2) NOT NULL DEFAULT 0,
    montant_vente DECIMAL(15, 2) NOT NULL DEFAULT 0,
    mode_transport VARCHAR(100),
    mouvement VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_libelle_charge ON libelle(charge);

-- Commentaires sur la table
COMMENT ON TABLE libelle IS 'Table des libellés de charges et frais';
COMMENT ON COLUMN libelle.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN libelle.charge IS 'Description de la charge ou du service';
COMMENT ON COLUMN libelle.charge_eng IS 'Description de la charge ou du service en anglais';
COMMENT ON COLUMN libelle.uom IS 'Unité de mesure (UOM)';
COMMENT ON COLUMN libelle.Categorie IS 'Catégorie du libellé';
COMMENT ON COLUMN libelle.montant_achat IS 'Montant d''achat ou coût';
COMMENT ON COLUMN libelle.montant_vente IS 'Montant de vente ou prix';
COMMENT ON COLUMN libelle.mode_transport IS 'Mode de transport utilisé';
COMMENT ON COLUMN libelle.mouvement IS 'Type de mouvement (Entrée/Sortie)';
COMMENT ON COLUMN libelle.created_at IS 'Date de création';
COMMENT ON COLUMN libelle.created_by IS 'Utilisateur ayant créé l''enregistrement';
COMMENT ON COLUMN libelle.updated_at IS 'Date de dernière mise à jour';

-- Insertion des données initiales
INSERT INTO libelle (charge, charge_eng, uom, Categorie, montant_achat, montant_vente, mode_transport, mouvement, created_by) VALUES
    ('Transport routier', 'Road transport', 'U', 'Logistique', 100.00, 150.00, 'Road', 'Import', 'System'),
    ('Transport maritime', 'Sea transport', 'L', 'Logistique', 500.00, 800.00, 'Sea', 'Import', 'System'),
    ('Transport aérien', 'Air transport', 'h', 'Logistique', 1000.00, 1500.00, 'Air', 'Import', 'System'),
    ('Manutention portuaire', 'Port handling', 'U', 'Terminal', 50.00, 75.00, 'Sea', 'Import', 'System'),
    ('Douane import', 'Customs import', 'U', 'Droit et Taxe', 200.00, 300.00, 'All', 'Import', 'System'),
    ('Stockage entrepôt', 'Warehouse storage', 'm³', 'Logistique', 25.00, 40.00, 'All', 'Domestic', 'System'),
    ('Livraison locale', 'Local delivery', 'km', 'Logistique', 30.00, 50.00, 'Road', 'Export', 'System'),
    ('Frais de dossier', 'Administrative fees', 'U', 'Formalités administratives', 15.00, 25.00, 'All', 'Domestic', 'System'),
    ('Assurance transport', 'Transport insurance', 'U', 'Droit et Taxe', 75.00, 120.00, 'All', 'Import', 'System'),
    ('Conteneur 20ft', '20ft container', 'Ctr 20', 'Terminal', 300.00, 450.00, 'Road', 'Import', 'System')
ON CONFLICT DO NOTHING;
