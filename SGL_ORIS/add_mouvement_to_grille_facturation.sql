-- Ajout du champ "mouvement" à la table "grille_facturation"
ALTER TABLE grille_facturation 
ADD COLUMN IF NOT EXISTS mouvement TEXT;

-- Ajout d'un commentaire sur la nouvelle colonne
COMMENT ON COLUMN grille_facturation.mouvement IS 'Type de mouvement (ex: Import, Export, Transit, Local, Autre)';

-- Ajout d'un index sur le champ mouvement pour optimiser les recherches
CREATE INDEX IF NOT EXISTS idx_grille_facturation_mouvement ON grille_facturation(mouvement);
