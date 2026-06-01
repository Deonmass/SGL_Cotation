# Table "services" - Setup et Utilisation

## Structure de la table

```sql
CREATE TABLE IF NOT EXISTS services (
    id BIGSERIAL PRIMARY KEY,           -- Auto-increment
    code TEXT NOT NULL UNIQUE,            -- Code unique du service
    name TEXT NOT NULL,                  -- Nom du service
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),  -- Date de création
    created_by TIMESTAMP WITH TIME ZONE  -- Créé par (timestamp)
);
```

## Données initiales

| Code | Nom                          |
|------|------------------------------|
| AFR  | Air Freight                  |
| CCI  | Custom Clearance Import        |
| CCE  | Custom Clearance Export        |
| OFR  | Ocean Freight                |
| WHS  | Warehouse                   |
| DOM  | Domestic                    |
| MOV  | Moving                      |
| COI  | Container Inspection         |
| SAP  | Service Administratif Ponctuel|

## Fichiers créés

### 1. Migration SQL
- **Fichier**: `database/migrations/002_create_services_table.sql`
- **Contenu**: Structure de la table avec index, commentaires et données initiales

### 2. Service TypeScript
- **Fichier**: `src/services/servicesService.ts`
- **Contenu**: Service complet avec toutes les opérations CRUD

### 3. Composant React
- **Fichier**: `src/pages/ServicesManagement.tsx`
- **Contenu**: Interface complète pour gérer les services

### 4. Route
- **URL**: `/parametres/services`
- **Accès**: Via la navigation ou directement

## Instructions pour créer la table

### Option 1: Via le dashboard Supabase
1. Allez dans votre dashboard Supabase: https://wxrmgrklaatbgcqutdve.supabase.co
2. Cliquez sur "Table Editor" dans le menu de gauche
3. Cliquez sur "Create a new table"
4. Collez le code SQL du fichier `database/migrations/002_create_services_table.sql`
5. Exécutez le script

### Option 2: Via l'éditeur SQL
1. Dans le dashboard Supabase, allez dans "SQL Editor"
2. Cliquez sur "New query"
3. Copiez-collez le contenu du fichier de migration
4. Cliquez sur "Run"

## Fonctionnalités du service

### Opérations disponibles
- ✅ **Lire tous les services**: `ServicesService.getAllServices()`
- ✅ **Lire par ID**: `ServicesService.getServiceById(id)`
- ✅ **Lire par code**: `ServicesService.getServiceByCode(code)`
- ✅ **Créer**: `ServicesService.createService(service)`
- ✅ **Mettre à jour**: `ServicesService.updateService(id, service)`
- ✅ **Supprimer**: `ServicesService.deleteService(id)`
- ✅ **Rechercher par code**: `ServicesService.searchServicesByCode(term)`
- ✅ **Rechercher par nom**: `ServicesService.searchServicesByName(term)`
- ✅ **Vérifier unicité du code**: `ServicesService.checkCodeExists(code, excludeId?)`

### Interface utilisateur
- ✅ Formulaire d'ajout/modification
- ✅ Tableau avec tous les services
- ✅ Barre de recherche (par code ou nom)
- ✅ Actions (modifier/supprimer)
- ✅ Gestion des erreurs
- ✅ Chargement avec indicateurs
- ✅ Validation du code unique
- ✅ Code non modifiable après création

## Utilisation

### Accéder à la page de gestion
```bash
npm run dev
# Puis allez sur: http://localhost:5173/parametres/services
```

### Exemple d'utilisation dans le code
```typescript
import { ServicesService, Service } from '../services/servicesService'

// Créer un nouveau service
const newService: Omit<Service, 'id' | 'created_at'> = {
  code: 'NEW',
  name: 'New Service',
  created_by: 'admin'
}

const created = await ServicesService.createService(newService)

// Récupérer tous les services
const allServices = await ServicesService.getAllServices()

// Rechercher des services
const searchResults = await ServicesService.searchServicesByCode('AFR')
```

## Caractéristiques spéciales

### Validation du code
- Le code doit être unique
- Le code est automatiquement converti en majuscules
- Le code ne peut pas être modifié après création
- Longueur maximale: 10 caractères

### Recherche avancée
- Recherche par code (insensible à la casse)
- Recherche par nom (insensible à la casse)
- Combinaison des résultats avec déduplication

## Prochaines étapes

1. **Créer la table** dans Supabase en utilisant le SQL fourni
2. **Tester l'interface** en accédant à `/parametres/services`
3. **Personnaliser** les champs selon vos besoins
4. **Ajouter la navigation** au sidebar si nécessaire
5. **Configurer les permissions** RLS si besoin

## Sécurité (RLS)

Pour activer la sécurité au niveau des lignes:

```sql
-- Activer RLS
ALTER TABLE services ENABLE ROW LEVEL SECURITY;

-- Politique pour permettre la lecture à tous les utilisateurs authentifiés
CREATE POLICY "Allow read access to authenticated users" ON services
  FOR SELECT USING (auth.role() = 'authenticated');

-- Politique pour permettre l'insertion aux utilisateurs authentifiés
CREATE POLICY "Allow insert access to authenticated users" ON services
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Politique pour permettre la mise à jour aux utilisateurs authentifiés
CREATE POLICY "Allow update access to authenticated users" ON services
  FOR UPDATE USING (auth.role() = 'authenticated');

-- Politique pour permettre la suppression aux utilisateurs authentifiés
CREATE POLICY "Allow delete access to authenticated users" ON services
  FOR DELETE USING (auth.role() = 'authenticated');
```
