-- Suppression complète de la table CLIENTS
-- ATTENTION: Cette opération est IRREVERSIBLE et supprimera toutes les données

-- D'abord supprimer les dépendances (tables avec clés étrangères)
DROP TABLE IF EXISTS client_poc CASCADE;

-- Ensuite supprimer la table clients
DROP TABLE IF EXISTS clients CASCADE;

-- Supprimer les séquences associées si elles existent
DROP SEQUENCE IF EXISTS clients_id_seq CASCADE;

-- Vérifier que tout a été supprimé
SELECT 
    tablename 
FROM 
    pg_tables 
WHERE 
    schemaname = 'public' 
    AND tablename IN ('clients', 'client_poc');

-- Message de confirmation
DO $$
BEGIN
    RAISE NOTICE 'Table CLIENTS et CLIENT_POC supprimées avec succès';
    RAISE NOTICE 'Toutes les données ont été perdues';
    RAISE NOTICE 'Vous pouvez maintenant recréer les tables avec la structure correcte';
END $$;
