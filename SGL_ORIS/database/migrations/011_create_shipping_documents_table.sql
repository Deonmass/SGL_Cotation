-- Création de la table "shipping_documents"
CREATE TABLE IF NOT EXISTS shipping_documents (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    mode_transport TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TEXT
);

-- Ajout d'index pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_shipping_documents_designation ON shipping_documents(designation);
CREATE INDEX IF NOT EXISTS idx_shipping_documents_mode_transport ON shipping_documents(mode_transport);

-- Ajout d'un commentaire sur la table
COMMENT ON TABLE shipping_documents IS 'Table des shipping documents';

-- Ajout de commentaires sur les colonnes
COMMENT ON COLUMN shipping_documents.id IS 'Identifiant unique auto-incrémenté';
COMMENT ON COLUMN shipping_documents.designation IS 'Nom du shipping document';
COMMENT ON COLUMN shipping_documents.mode_transport IS 'Mode de transport';
COMMENT ON COLUMN shipping_documents.created_at IS 'Date de création';
COMMENT ON COLUMN shipping_documents.created_by IS 'Créé par (texte)';
