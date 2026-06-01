# Structure des Pages et Styles Réorganisée

## 📁 Organisation des Répertoires

### 📂 Pages
```
src/pages/
├── navigation/                    # Pages de navigation principale
│   ├── Accueil.tsx              # Page d'accueil
│   └── index.ts                 # Export des pages navigation
├── gestion-dossier/             # Pages de gestion des dossiers
│   ├── GrilleFacturation.tsx    # Grille de facturation
│   ├── NouveauDossier.tsx       # Création nouveau dossier
│   ├── NouvelleGrille.tsx       # Nouvelle grille
│   ├── OuvertureDossier.tsx     # Ouverture dossier
│   ├── Prealertes.tsx           # Préalertes
│   ├── DossierEncours.tsx       # Dossiers en cours
│   ├── DocumentsDossier.tsx     # Documents dossier
│   └── index.ts                 # Export des pages gestion-dossier
├── configuration/               # Pages de configuration
│   ├── ConfigurationTerminaux.tsx
│   ├── ConfigurationEntrepotAeroportuaire.tsx
│   ├── ConfigurationLignesMaritimes.tsx
│   ├── ConfigurationCompagnieAerienne.tsx
│   ├── ConfigurationTransporteurs.tsx
│   ├── ConfigurationPorts.tsx
│   ├── ConfigurationPointsEntree.tsx
│   ├── ConfigurationBureauDouane.tsx
│   ├── ConfigurationShippingDocuments.tsx
│   └── index.ts                 # Export des pages configuration
├── parametres/                  # Pages des paramètres
│   ├── ParametresAgents.tsx     # Gestion agents
│   ├── ParametresBureau.tsx     # Gestion bureau/régions
│   ├── ParametresClients.tsx     # Gestion clients
│   ├── ParametresServices.tsx   # Gestion services
│   ├── ParametresShippingDocuments.tsx
│   ├── RegionsManagement.tsx    # Management régions
│   ├── ServicesManagement.tsx   # Management services
│   ├── Statistiques.tsx         # Statistiques
│   └── index.ts                 # Export des pages parametres
├── documents-internes/          # Pages documents internes (à créer)
│   └── index.ts
├── tarif-fournisseurs/          # Pages tarif fournisseurs (à créer)
│   └── index.ts
└── archive/                     # Pages archivées
    ├── ListeDossier_backup.tsx  # Backup liste dossiers
    └── index.ts
```

### 📂 Styles
```
src/styles/
├── global.css                   # Styles globaux
├── utilities.css                # Classes utilitaires
├── variables.css                # Variables CSS
├── navigation/                  # Styles pages navigation
│   └── index.ts
├── gestion-dossier/             # Styles pages gestion-dossier
│   ├── GrilleFacturation.css
│   ├── NouvelleGrille.css
│   └── index.ts
├── documents-internes/          # Styles documents internes
│   └── index.ts
├── configuration/               # Styles configuration
│   └── index.ts
├── tarif-fournisseurs/          # Styles tarif fournisseurs
│   └── index.ts
└── parametres/                  # Styles paramètres
    └── index.ts
```

## 🎯 Catégories du Sidebar

### 1. NAVIGATION
- 🏠 Accueil
- 📊 Dashboard

### 2. GESTION DOSSIER
- 📊 Grille de Facturation
- ➕ Ouverture dossier
- 🔔 Pré alertes
- 📁 Dossier encours
- 📄 Documents dossier

### 3. DOCUMENTS INTERNES
- 📋 POD
- 📋 BT
- 🚛 Pick up order
- 📋 Fiche de pointage

### 4. CONFIGURATION
- ⚓ Terminaux
- 🏢 Entrepôt Aéroportuaire
- 🚢 Lignes Maritimes
- ✈️ Compagnie Aérienne
- 🚚 Transporteurs
- 🌊 Ports
- 🚪 Points d'entrée
- 🏢 Bureau douane
- 📄 Shipping Documents
- 👥 Clients
- 🔔 Services
- 🏢 Régions

### 5. TARIF FOURNISSEURS
- 📋 Douane
- 🚚 Logistique
- 🌍 Transport Internationale
- 🛣️ Transport interville
- 🚚 Transport Intérieur
- 🏢 Entrepôt sous douane
- 🏢 Entrepôt Libre pratique
- 📋 Achats Administratif

### 6. PARAMETTRES
- 👥 Utilisateurs
- 🔐 Permissions

## 🔄 Import Standards

### Import de pages
```typescript
// Import depuis une catégorie spécifique
import { Accueil } from './pages/navigation'
import { GrilleFacturation, NouveauDossier } from './pages/gestion-dossier'
import { ParametresClients } from './pages/parametres'
import { ConfigurationPorts } from './pages/configuration'
```

### Import de styles
```typescript
// Import de styles organisés
import '../../styles/gestion-dossier/GrilleFacturation.css'
import '../../styles/parametres/clients.css'
```

## 📝 Conventions

### Nommage des fichiers
- **Pages** : PascalCase (ex: `ParametresClients.tsx`)
- **Styles** : PascalCase.css (ex: `GrilleFacturation.css`)
- **Index** : Toujours `index.ts` pour les exports

### Structure des index
```typescript
// pages/gestion-dossier/index.ts
export { default as GrilleFacturation } from './GrilleFacturation'
export { default as NouveauDossier } from './NouveauDossier'
// ...
```

### Chemins relatifs
- **Pages vers composants** : `../../components/`
- **Pages vers styles** : `../../styles/[categorie]/`
- **Pages vers data** : `../../data/`

## 🚀 Avantages

1. **📁 Organisation claire** : Chaque catégorie a son répertoire
2. **🔍 Maintenance facile** : Pages et styles regroupés par fonction
3. **📦 Imports optimisés** : Imports groupés par catégorie
4. **🎯 Scalabilité** : Ajout facile de nouvelles pages
5. **📋 Documentation** : Structure explicite et documentée

## 📝 Notes

- Les répertoires `documents-internes` et `tarif-fournisseurs` sont prêts pour les futures pages
- Les styles sont organisés par catégorie pour une meilleure maintenabilité
- Les imports dans `App.tsx` sont maintenant groupés par catégorie
- Les chemins relatifs sont mis à jour pour la nouvelle structure
