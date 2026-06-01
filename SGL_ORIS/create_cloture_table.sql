-- Création de la table cloture
CREATE TABLE IF NOT EXISTS cloture (
    id SERIAL PRIMARY KEY,
    numero_dossier VARCHAR(255) NOT NULL,
    date_cloture DATE,
    statut_cloture VARCHAR(100),
    notes_cloture TEXT,
    document_supplementaire TEXT,
    debours DECIMAL(15, 2),
    prestation DECIMAL(15, 2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Ajout d'un index sur le numéro de dossier pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_cloture_numero_dossier ON cloture(numero_dossier);

-- Ajout d'un commentaire sur la table
COMMENT ON TABLE cloture IS 'Table pour suivre la clôture des dossiers';

-- Ajout de commentaires sur les colonnes
COMMENT ON COLUMN cloture.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN cloture.numero_dossier IS 'Numéro du dossier associé';
COMMENT ON COLUMN cloture.date_cloture IS 'Date de clôture du dossier';
COMMENT ON COLUMN cloture.statut_cloture IS 'Statut de la clôture (ex: terminé, annulé, en attente)';
COMMENT ON COLUMN cloture.notes_cloture IS 'Notes ou commentaires sur la clôture';
COMMENT ON COLUMN cloture.document_supplementaire IS 'Référence aux documents supplémentaires';
COMMENT ON COLUMN cloture.debours IS 'Montant des débours';
COMMENT ON COLUMN cloture.prestation IS 'Montant des prestations';
