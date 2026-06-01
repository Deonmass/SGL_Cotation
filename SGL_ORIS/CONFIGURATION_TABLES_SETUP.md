# Tables de Configuration - Setup et Utilisation

## Tables créées

### 1. Table "ports"
**Structure :**
```sql
CREATE TABLE IF NOT EXISTS ports (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    pays TEXT,
    ville TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TIMESTAMP WITH TIME ZONE
);
```

**Fichiers :**
- Migration : `database/migrations/003_create_ports_table.sql`
- Service : `src/services/portsService.ts`
- Page : `src/pages/ConfigurationPorts.tsx`
- Route : `/configuration/ports`

---

### 2. Table "points_entree"
**Structure :**
```sql
CREATE TABLE IF NOT EXISTS points_entree (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    ville TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TIMESTAMP WITH TIME ZONE
);
```

**Fichiers :**
- Migration : `database/migrations/004_create_points_entree_table.sql`
- Service : `src/services/pointsEntreeService.ts`
- Page : `src/pages/ConfigurationPointsEntree.tsx`
- Route : `/configuration/points-entree`

---

### 3. Table "bureau_douane"
**Structure :**
```sql
CREATE TABLE IF NOT EXISTS bureau_douane (
    id BIGSERIAL PRIMARY KEY,
    designation TEXT NOT NULL,
    designation_point_entree TEXT,
    mode_transport TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by TIMESTAMP WITH TIME ZONE
);
```

**Fichiers :**
- Migration : `database/migrations/005_create_bureau_douane_table.sql`
- Service : `src/services/bureauDouaneService.ts`
- Page : `src/pages/ConfigurationBureauDouane.tsx`
- Route : `/configuration/bureau-douane`

---

## Instructions pour créer les tables

### Étape 1 : Table Ports
1. Allez dans votre dashboard Supabase: https://wxrmgrklaatbgcqutdve.supabase.co
2. Cliquez sur "SQL Editor" dans le menu de gauche
3. Cliquez sur "New query"
4. Copiez-collez le contenu de `database/migrations/003_create_ports_table.sql`
5. Cliquez sur "Run"

### Étape 2 : Table Points d'Entrée
1. Créez une nouvelle query dans l'éditeur SQL
2. Copiez-collez le contenu de `database/migrations/004_create_points_entree_table.sql`
3. Cliquez sur "Run"

### Étape 3 : Table Bureau Douane
1. Créez une nouvelle query dans l'éditeur SQL
2. Copiez-collez le contenu de `database/migrations/005_create_bureau_douane_table.sql`
3. Cliquez sur "Run"

---

## Fonctionnalités communes

### Opérations CRUD disponibles
- ✅ **Lire toutes les données** : `getAllXxx()`
- ✅ **Lire par ID** : `getXxxById(id)`
- ✅ **Créer** : `createXxx(data)`
- ✅ **Mettre à jour** : `updateXxx(id, data)`
- ✅ **Supprimer** : `deleteXxx(id)`
- ✅ **Rechercher** : `searchXxx(term)`

### Interface utilisateur
- ✅ Formulaire d'ajout/modification
- ✅ Tableau avec toutes les données
- ✅ Barre de recherche
- ✅ Actions (modifier/supprimer)
- ✅ Modal de confirmation de suppression
- ✅ Gestion des erreurs
- ✅ Chargement avec indicateurs

---

## Accès aux pages

Une fois les tables créées, vous pouvez accéder aux pages via :

1. **Ports** : `http://localhost:5173/configuration/ports`
2. **Points d'entrée** : `http://localhost:5173/configuration/points-entree`
3. **Bureau douane** : `http://localhost:5173/configuration/bureau-douane`

Ou via le sidebar dans la catégorie CONFIGURATION.

---

## Caractéristiques spéciales

### Ports
- Recherche par designation, pays ou ville
- Champs : designation (obligatoire), pays, ville

### Points d'entrée
- Recherche par designation ou ville
- Champs : designation (obligatoire), ville

### Bureau douane
- Recherche par designation, point d'entrée ou mode de transport
- Champs : designation (obligatoire), designation_point_entree, mode_transport
- Mode de transport avec options prédéfinies (Aérien, Maritime, Terrestre, etc.)

---

## Sécurité (RLS)

Pour chaque table, vous pouvez activer la sécurité au niveau des lignes :

```sql
-- Activer RLS
ALTER TABLE ports ENABLE ROW LEVEL SECURITY;
ALTER TABLE points_entree ENABLE ROW LEVEL SECURITY;
ALTER TABLE bureau_douane ENABLE ROW LEVEL SECURITY;

-- Politiques pour les utilisateurs authentifiés
CREATE POLICY "Allow read access to authenticated users" ON ports
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Allow insert access to authenticated users" ON ports
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Allow update access to authenticated users" ON ports
  FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Allow delete access to authenticated users" ON ports
  FOR DELETE USING (auth.role() = 'authenticated');

-- Répéter pour points_entree et bureau_douane
```

---

## Test et validation

1. **Créez les tables** en utilisant les scripts SQL fournis
2. **Démarrez l'application** : `npm run dev`
3. **Testez chaque page** via les routes ou le sidebar
4. **Validez les fonctionnalités** CRUD
5. **Testez la recherche** et les filtres

Toutes les tables sont maintenant prêtes à être utilisées avec des interfaces complètes de gestion ! 🚀
