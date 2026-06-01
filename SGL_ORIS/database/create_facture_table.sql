-- Création de la table facture
CREATE TABLE facture (
    ID INT PRIMARY KEY IDENTITY(1,1),
    numero_dossier VARCHAR(50) NOT NULL,
    termes_facturation VARCHAR(255),
    statut VARCHAR(50) DEFAULT NULL,
    date_facturation DATE,
    delai_facturation_jours INT,
    numero_facture VARCHAR(50) UNIQUE,
    montant_facture_usd DECIMAL(18, 2),
    date_validation DATE,
    date_transmission_client DATE,
    notes_facturation TEXT,
    pdf VARBINARY(MAX),
    created_at DATETIME DEFAULT GETDATE(),
    updated_at DATETIME DEFAULT GETDATE()
);

-- Ajout des contraintes et indexes
ALTER TABLE facture 
ADD CONSTRAINT chk_statut 
CHECK (statut IN ('En attente', 'Validée', 'Transmise', 'Payée', 'Annulée'));

ALTER TABLE facture 
ADD CONSTRAINT chk_delai_facturation 
CHECK (delai_facturation_jours >= 0);

ALTER TABLE facture 
ADD CONSTRAINT chk_montant_facture 
CHECK (montant_facture_usd >= 0);

-- Index pour améliorer les performances
CREATE INDEX idx_facture_numero_dossier ON facture(numero_dossier);
CREATE INDEX idx_facture_statut ON facture(statut);
CREATE INDEX idx_facture_date_facturation ON facture(date_facturation);
CREATE INDEX idx_facture_numero_facture ON facture(numero_facture);

-- Trigger pour mettre à jour updated_at automatiquement
CREATE TRIGGER tr_facture_update_timestamp
ON facture
AFTER UPDATE
AS
BEGIN
    UPDATE facture
    SET updated_at = GETDATE()
    WHERE ID IN (SELECT ID FROM inserted);
END;
