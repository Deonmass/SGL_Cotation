-- Création de la table de grille de facturation
CREATE TABLE grille_facturation (
    id SERIAL PRIMARY KEY,
    code TEXT NOT NULL,
    type_source TEXT,
    PO_number TEXT,
    bureau TEXT,
    devise TEXT,
    service_vendu TEXT,
    gestionnaire_dossier TEXT,
    nature TEXT,
    categorie_nature TEXT,
    client TEXT,
    instruction_facturation TEXT,
    validation_commercial TEXT DEFAULT NULL,
    validation_operation TEXT DEFAULT NULL,
    validation_finances TEXT DEFAULT NULL,
    validation_DG TEXT DEFAULT NULL
);

-- Ajout d'index pour optimiser les performances
CREATE INDEX idx_grille_facturation_code ON grille_facturation(code);
CREATE INDEX idx_grille_facturation_client ON grille_facturation(client);
CREATE INDEX idx_grille_facturation_bureau ON grille_facturation(bureau);
CREATE INDEX idx_grille_facturation_type_source ON grille_facturation(type_source);
