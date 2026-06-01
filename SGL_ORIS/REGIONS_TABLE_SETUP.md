# Table "regions" - Setup et Utilisation

## Structure de la table

```sql
CREATE TABLE IF NOT EXISTS regions (
    id BIGSERIAL PRIMARY KEY,           -- Auto-increment
    designation TEXT NOT NULL,           -- Nom de la région
    ville TEXT,                          -- Ville associée
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),  -- Date de création
    created_by TIMESTAMP WITH TIME ZONE  -- Créé par (timestamp)
);
```

## Fichiers créés

### 1. Migration SQL
- **Fichier**: `database/migrations/001_create_regions_table.sql`
- **Contenu**: Structure de la table avec index et commentaires

### 2. Service TypeScript
- **Fichier**: `src/services/regionsService.ts`
- **Contenu**: Service complet avec toutes les opérations CRUD

### 3. Composant React
- **Fichier**: `src/pages/RegionsManagement.tsx`
- **Contenu**: Interface complète pour gérer les régions

### 4. Route
- **URL**: `/regions`
- **Accès**: Via la navigation ou directement

## Instructions pour créer la table

### Option 1: Via le dashboard Supabase
1. Allez dans votre dashboard Supabase: https://wxrmgrklaatbgcqutdve.supabase.co
2. Cliquez sur "Table Editor" dans le menu de gauche
3. Cliquez sur "Create a new table"
4. Collez le code SQL du fichier `database/migrations/001_create_regions_table.sql`
5. Exécutez le script

### Option 2: Via l'éditeur SQL
1. Dans le dashboard Supabase, allez dans "SQL Editor"
2. Cliquez sur "New query"
3. Copiez-collez le contenu du fichier de migration
4. Cliquez sur "Run"

## Fonctionnalités du service

### Opérations disponibles
- ✅ **Lire toutes les régions**: `RegionsService.getAllRegions()`
- ✅ **Lire par ID**: `RegionsService.getRegionById(id)`
- ✅ **Créer**: `RegionsService.createRegion(region)`
- ✅ **Mettre à jour**: `RegionsService.updateRegion(id, region)`
- ✅ **Supprimer**: `RegionsService.deleteRegion(id)`
- ✅ **Rechercher**: `RegionsService.searchRegionsByDesignation(term)`
- ✅ **Rechercher par ville**: `RegionsService.searchRegionsByVille(term)`

### Interface utilisateur
- ✅ Formulaire d'ajout/modification
- ✅ Tableau avec toutes les régions
- ✅ Barre de recherche
- ✅ Actions (modifier/supprimer)
- ✅ Gestion des erreurs
- ✅ Chargement avec indicateurs

## Utilisation

### Accéder à la page de gestion
```bash
npm run dev
# Puis allez sur: http://localhost:5173/regions
```

### Exemple d'utilisation dans le code
```typescript
import { RegionsService, Region } from '../services/regionsService'

// Créer une nouvelle région
const newRegion: Omit<Region, 'id' | 'created_at'> = {
  designation: 'Région Nord',
  ville: 'Lille',
  created_by: 'admin'
}

const created = await RegionsService.createRegion(newRegion)

// Récupérer toutes les régions
const allRegions = await RegionsService.getAllRegions()

// Rechercher des régions
const searchResults = await RegionsService.searchRegionsByDesignation('Nord')
```

## Prochaines étapes

1. **Créer la table** dans Supabase en utilisant le SQL fourni
2. **Tester l'interface** en accédant à `/regions`
3. **Personnaliser** les champs selon vos besoins
4. **Ajouter la navigation** au sidebar si nécessaire
5. **Configurer les permissions** RLS si besoin

## Sécurité (RLS)

Pour activer la sécurité au niveau des lignes:

```sql
-- Activer RLS
ALTER TABLE regions ENABLE ROW LEVEL SECURITY;

-- Politique pour permettre la lecture à tous les utilisateurs authentifiés
CREATE POLICY "Allow read access to authenticated users" ON regions
  FOR SELECT USING (auth.role() = 'authenticated');

-- Politique pour permettre l'insertion aux utilisateurs authentifiés
CREATE POLICY "Allow insert access to authenticated users" ON regions
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Politique pour permettre la mise à jour aux utilisateurs authentifiés
CREATE POLICY "Allow update access to authenticated users" ON regions
  FOR UPDATE USING (auth.role() = 'authenticated');

-- Politique pour permettre la suppression aux utilisateurs authentifiés
CREATE POLICY "Allow delete access to authenticated users" ON regions
  FOR DELETE USING (auth.role() = 'authenticated');
```
