-- Table pour les factures fournisseurs
CREATE TABLE facturefournisseur (
    id SERIAL PRIMARY KEY,
    numero_dossier VARCHAR(50),
    
    -- Informations générales
    date_reception_facture DATE,
    numero_facture VARCHAR(100),
    fournisseur VARCHAR(200),
    categorie_type_fournisseur VARCHAR(100),
    
    -- Affectation organisationnelle
    centre_cout VARCHAR(50), -- Matadi / Kinshasa / Lubumbashi / Kasumbalesa / Bunia / Goma
    
    -- Typologie de la facture
    type_facture VARCHAR(50), -- Opérationnel / Frais généraux
    categorie_charge VARCHAR(100), -- Surestaries / Transport / Charges locales / etc.
    
    -- Référence opérationnelle
    motif_description TEXT,
    
    -- Données financières
    montant DECIMAL(15, 2),
    devise VARCHAR(10), -- USD, EUR, CDF, etc.
    
    -- Conditions & paiement
    validite DATE,
    echeance DATE,
    mode_paiement VARCHAR(20), -- Cash / Banque / Autre
    
    -- Documents
    facture_attachee BOOLEAN DEFAULT FALSE,
    facture_file_path VARCHAR(500), -- Chemin vers le fichier uploadé
    
    -- Métadonnées
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    
    -- Index
    INDEX idx_numero_dossier (numero_dossier),
    INDEX idx_date_reception (date_reception_facture),
    INDEX idx_fournisseur (fournisseur),
    INDEX idx_centre_cout (centre_cout)
);

-- Trigger pour mettre à jour updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_facturefournisseur_updated_at 
    BEFORE UPDATE ON facturefournisseur 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();
