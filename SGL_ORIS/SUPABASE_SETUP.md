# Configuration Supabase

## Connexion configurée

- **URL**: https://wxrmgrklaatbgcqutdve.supabase.co
- **Statut**: ✅ Configuré et prêt à utiliser

## Fichiers de configuration

### 1. Variables d'environnement (`.env`)
```
VITE_SUPABASE_URL=https://wxrmgrklaatbgcqutdve.supabase.co
VITE_SUPABASE_ANON_KEY=votre_clé_anonyme
```

### 2. Client Supabase (`src/lib/supabase.ts`)
```typescript
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
```

## Utilisation de base

### Import
```typescript
import { supabase } from './lib/supabase'
```

### Authentification
```typescript
// Connexion
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'user@example.com',
  password: 'password'
})

// Inscription
const { data, error } = await supabase.auth.signUp({
  email: 'user@example.com',
  password: 'password'
})

// Déconnexion
const { error } = await supabase.auth.signOut()

// Utilisateur actuel
const { data: { user } } = await supabase.auth.getUser()
```

### Opérations CRUD
```typescript
// Lire des données
const { data, error } = await supabase
  .from('ma_table')
  .select('*')

// Insérer des données
const { data, error } = await supabase
  .from('ma_table')
  .insert([{ nom: 'John', email: 'john@example.com' }])

// Mettre à jour des données
const { data, error } = await supabase
  .from('ma_table')
  .update({ nom: 'Jane' })
  .eq('id', 1)

// Supprimer des données
const { error } = await supabase
  .from('ma_table')
  .delete()
  .eq('id', 1)
```

## Test de connexion

Accédez à `/test-supabase` dans votre application pour tester la connexion et l'authentification Supabase.

## Prochaines étapes

1. **Créer les tables** dans votre dashboard Supabase
2. **Configurer les politiques RLS** (Row Level Security)
3. **Implémenter l'authentification** dans vos composants
4. **Créer des services** pour vos opérations de base de données

## Exemples de tables suggérées

```sql
-- Table pour les utilisateurs
CREATE TABLE users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT UNIQUE,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Table pour les dossiers
CREATE TABLE dossiers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reference TEXT UNIQUE,
  client_id UUID REFERENCES users(id),
  status TEXT DEFAULT 'ouvert',
  created_at TIMESTAMP DEFAULT NOW()
);

-- Table pour les documents
CREATE TABLE documents (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  dossier_id UUID REFERENCES dossiers(id),
  type TEXT,
  url TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);
```

## Sécurité

N'oubliez pas de configurer les politiques RLS dans Supabase pour sécuriser vos données :

```sql
-- Activer RLS
ALTER TABLE dossiers ENABLE ROW LEVEL SECURITY;

-- Politique pour que les utilisateurs ne voient que leurs dossiers
CREATE POLICY "Les utilisateurs peuvent voir leurs dossiers" ON dossiers
  FOR SELECT USING (auth.uid() = client_id);
```
