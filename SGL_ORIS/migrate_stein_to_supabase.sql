-- Migration de l'API Stein vers Supabase pour la table CLIENTS
-- Structure: id, nom, pays_sige, adresse_facturation

-- 1. Créer la table dans Supabase si elle n'existe pas déjà
CREATE TABLE IF NOT EXISTS clients (
    id VARCHAR(255) PRIMARY KEY,
    nom VARCHAR(255) NOT NULL,
    pays_sige VARCHAR(255),
    adresse_facturation TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Créer une fonction pour migrer les données de Stein vers Supabase
CREATE OR REPLACE FUNCTION migrate_clients_from_stein()
RETURNS TABLE (
    operation TEXT,
    status TEXT,
    message TEXT,
    records_affected INTEGER DEFAULT 0
)
LANGUAGE plpgsql
AS $$
DECLARE
    stein_count INTEGER := 0;
    supabase_count INTEGER := 0;
    inserted_count INTEGER := 0;
    updated_count INTEGER := 0;
    error_count INTEGER := 0;
BEGIN
    -- Récupérer les données depuis l'API Stein
    -- Note: Remplacer 'YOUR_STEIN_API_URL' par votre URL réelle
    FOR stein_record IN 
        SELECT * FROM jsonb_array_elements(
            'https://api.steinhq.com/v1/YOUR_STEIN_API_ID/clients'
        )
    LOOP
        -- Insérer dans Supabase
        BEGIN
            INSERT INTO clients (id, nom, pays_sige, adresse_facturation) 
            VALUES (
                stein_record.value->>'id',
                stein_record.value->>'nom',
                stein_record.value->>'pays_sige',
                stein_record.value->>'adresse_facturation'
            )
            ON CONFLICT (id) DO UPDATE SET
                nom = EXCLUDED.nom,
                pays_sige = EXCLUDED.pays_sige,
                adresse_facturation = EXCLUDED.adresse_facturation,
                updated_at = NOW()
            WHERE clients.id = EXCLUDED.id;
            
            GET DIAGNOSTICS = @stein_insert;
            
            stein_count := stein_count + 1;
            inserted_count := inserted_count + CASE 
                WHEN @stein_insert.inserted THEN 1 
                ELSE 0 
            END;
            
            EXCEPTION WHEN OTHERS THEN
                GET STACKED DIAGNOSTICS = @stein_insert;
                error_count := error_count + 1;
            END;
        END;
    END LOOP;
    
    -- Récupérer les données depuis Supabase pour comparaison
    FOR supabase_record IN 
        SELECT id, nom, pays_sige, adresse_facturation FROM clients
    LOOP
        -- Mettre à jour dans Stein si nécessaire
        UPDATE jsonb_array_elements(
            'https://api.steinhq.com/v1/YOUR_STEIN_API_ID/clients'
        )
        SET value = jsonb_build_object(
            'id', supabase_record.id,
            'nom', supabase_record.nom,
            'pays_sige', supabase_record.pays_sige,
            'adresse_facturation', supabase_record.adresse_facturation
        )
        WHERE id = supabase_record.id;
        
        supabase_count := supabase_count + 1;
        
        -- Comparer et mettre à jour si les données sont différentes
        IF NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(
                'https://api.steinhq.com/v1/YOUR_STEIN_API_ID/clients'
            ) 
            WHERE value->>'id' = supabase_record.id
            AND (
                value->>'nom' != supabase_record.nom OR
                (value->>'pays_sige' IS DISTINCT FROM supabase_record.pays_sige) OR
                (value->>'adresse_facturation' IS DISTINCT FROM supabase_record.adresse_facturation)
            )
        ) THEN
            UPDATE clients SET
                nom = EXCLUDED.nom,
                pays_sige = EXCLUDED.pays_sige,
                adresse_facturation = EXCLUDED.adresse_facturation,
                updated_at = NOW()
            WHERE id = supabase_record.id;
            
            updated_count := updated_count + 1;
        END IF;
    END LOOP;
    
    -- Retourner un résumé de la migration
    RETURN QUERY SELECT 
        'Migration Stein vers Supabase' as operation,
        'Terminé' as status,
        'Migration réussie: ' || 
            stein_count || 0 || ' enregistrements lus depuis Stein, ' ||
            ' enregistrements insérés dans Supabase, ' ||
            ' enregistrements mis à jour dans Supabase, ' ||
            ' erreurs rencontrées: ' || error_count || 0 as message,
        COALESCE(inserted_count + updated_count, 0) as records_affected;
$$;

-- 3. Fonction pour synchroniser en continu (optionnel)
CREATE OR REPLACE FUNCTION sync_clients_to_supabase()
RETURNS TABLE (
    operation TEXT,
    status TEXT,
    message TEXT,
    records_affected INTEGER DEFAULT 0
)
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM migrate_clients_from_stein();
    RETURN QUERY SELECT 
        'Synchronisation continue' as operation,
        'Terminé' as status,
        'Synchronisation terminée avec succès' as message,
        1 as records_affected;
$$;

-- 4. Procédure de nettoyage (optionnel)
CREATE OR REPLACE FUNCTION cleanup_duplicate_clients()
RETURNS TABLE (
    operation TEXT,
    status TEXT,
    message TEXT,
    records_affected INTEGER DEFAULT 0
)
LANGUAGE plpgsql
AS $$
BEGIN
    -- Supprimer les doublons basés sur le nom
    DELETE FROM clients c1 
    USING clients c2 
    WHERE c1.id < c2.id 
    AND c1.nom = c2.nom 
    AND c1.created_at < c2.created_at;
    
    RETURN QUERY SELECT 
        'Nettoyage des doublons' as operation,
        'Terminé' as status,
        'Doublons supprimés: ' || ROW_COUNT() as message,
        ROW_COUNT() as records_affected;
$$;

-- 5. Vue pour faciliter les requêtes
CREATE OR REPLACE VIEW v_clients_with_stats AS
SELECT 
    c.*,
    CASE 
        WHEN c.created_at >= CURRENT_DATE - INTERVAL '30 days' THEN 'Nouveau'
        WHEN c.created_at >= CURRENT_DATE - INTERVAL '90 days' THEN 'Récent'
        ELSE 'Ancien'
    END as client_status,
    CASE 
        WHEN c.updated_at >= CURRENT_DATE - INTERVAL '7 days' THEN 'Actif'
        ELSE 'Inactif'
    END as activity_status
FROM clients c;

-- Utilisation
-- Pour exécuter la migration :
-- SELECT migrate_clients_from_stein();
-- SELECT sync_clients_to_supabase();
-- SELECT cleanup_duplicate_clients();

-- Pour synchroniser automatiquement (cron job) :
-- CREATE EXTENSION IF NOT EXISTS pg_cron;
-- SELECT cron.schedule('0 2 * * *', 'sync_clients_to_supabase()');
