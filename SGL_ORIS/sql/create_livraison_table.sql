-- Création de la table Livraison
CREATE TABLE livraison (
    id SERIAL PRIMARY KEY,
    id_dossier INTEGER REFERENCES dossier(ID) ON DELETE CASCADE,
    
    -- Informations de livraison
    date_livraison TIMESTAMP NOT NULL,
    lieu_livraison VARCHAR(255),
    site_livraison VARCHAR(255),
    nom_receptionnaire VARCHAR(255),
    fonction VARCHAR(100),
    
    -- Statut et quantité
    statut_livraison VARCHAR(100),
    quantite_livree VARCHAR(100),
    etat_marchandise VARCHAR(100),
    
    -- Commentaires et incidents
    commentaire TEXT,
    incident VARCHAR(100),
    detail_incident TEXT,
    documents TEXT,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index pour optimiser les performances
CREATE INDEX idx_livraison_dossier ON livraison(id_dossier);
CREATE INDEX idx_livraison_date ON livraison(date_livraison);

-- Trigger pour mettre à jour updated_at automatiquement
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_livraison_updated_at 
    BEFORE UPDATE ON livraison 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();
