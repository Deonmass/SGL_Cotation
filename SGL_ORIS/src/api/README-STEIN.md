# Stein API Documentation

## Overview

Ce fichier documente l'API Stein pour interagir avec les Google Sheets via Stein. Stein permet de transformer n'importe quelle Google Sheet en base de données avec une API RESTful.

## Configuration

### API URL
```
https://api.steinhq.com/v1/storages/69b29fc6affba40a625e2379
```

### Feuilles disponibles
- `BUREAU` - Liste des bureaux
- `SERVICES` - Liste des services  
- `CLIENTS` - Liste des clients
- `SHIPPING_DOCUMENTS` - Liste des documents d'expédition
- `USERS` - Liste des agents/utilisateurs

## Structure de l'API

### Types de base

```typescript
interface SteinData {
  [key: string]: any
}

interface SteinApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  updatedRange?: string
  clearedRowsCount?: number
}
```

## Méthodes CRUD

### 1. Lire les données (GET)

**Endpoint**: `GET /{sheet_name}`

```typescript
// Exemple avec la classe SteinApi
const response = await steinApi.getBureaux()
if (response.success) {
  console.log(response.data) // Array of bureaux
}
```

**Response**:
```json
[
  {
    "code": "01",
    "name": "Kinshasa",
    "id": "row_id"
  },
  {
    "code": "02", 
    "name": "Goma",
    "id": "row_id"
  }
]
```

### 2. Ajouter des données (POST)

**Endpoint**: `POST /{sheet_name}`

**Body**: Array of objects

```typescript
// Ajouter un bureau
const response = await steinApi.addBureau({
  code: "03",
  name: "Lubumbashi"
})
```

**Request Body**:
```json
[
  {
    "code": "03",
    "name": "Lubumbashi"
  }
]
```

**Response**:
```json
{
  "updatedRange": "BUREAU!A6:B6"
}
```

### 3. Mettre à jour des données (PUT)

**Endpoint**: `PUT /{sheet_name}`

**Body**: Object with condition and set

```typescript
// Mettre à jour un bureau
const response = await steinApi.updateBureau(
  { code: "01" }, // condition
  { name: "Kinshasa Updated" } // set
)
```

**Request Body**:
```json
{
  "condition": {
    "code": "01"
  },
  "set": {
    "name": "Kinshasa Updated"
  }
}
```

**Response**:
```json
{
  "updatedRange": "BUREAU!A2:B2"
}
```

### 4. Supprimer des données (DELETE)

**Endpoint**: `DELETE /{sheet_name}`

**Body**: Object with condition

```typescript
// Supprimer un bureau
const response = await steinApi.deleteBureau({
  code: "01"
})
```

**Request Body**:
```json
{
  "condition": {
    "code": "01"
  }
}
```

**Response**:
```json
{
  "clearedRowsCount": 1
}
```

## Méthodes spécifiques par feuille

### Bureaux (BUREAU)

```typescript
// Lire
await steinApi.getBureaux()

// Ajouter
await steinApi.addBureau({ code: "01", name: "Kinshasa" })

// Mettre à jour
await steinApi.updateBureau({ code: "01" }, { name: "Nouveau nom" })

// Supprimer
await steinApi.deleteBureau({ code: "01" })
```

### Services (SERVICES)

```typescript
// Lire
await steinApi.getServices()

// Ajouter
await steinApi.addService({ code: "SV001", name: "Service A" })

// Mettre à jour
await steinApi.updateService({ code: "SV001" }, { name: "Service Updated" })

// Supprimer
await steinApi.deleteService({ code: "SV001" })
```

### Clients (CLIENTS)

```typescript
// Lire
await steinApi.getClients()

// Ajouter
await steinApi.addClient({ code: "CL001", name: "Client A" })

// Mettre à jour
await steinApi.updateClient({ code: "CL001" }, { name: "Client Updated" })

// Supprimer
await steinApi.deleteClient({ code: "CL001" })
```

### Documents d'expédition (SHIPPING_DOCUMENTS)

```typescript
// Lire
await steinApi.getShippingDocuments()

// Ajouter
await steinApi.addShippingDocument({ code: "DOC001", name: "Facture" })

// Mettre à jour
await steinApi.updateShippingDocument({ code: "DOC001" }, { name: "Facture Updated" })

// Supprimer
await steinApi.deleteShippingDocument({ code: "DOC001" })
```

### Agents/Utilisateurs (USERS)

```typescript
// Lire
await steinApi.getAgents()

// Ajouter
await steinApi.addAgent({ code: "AG001", name: "Agent A" })

// Mettre à jour
await steinApi.updateAgent({ code: "AG001" }, { name: "Agent Updated" })

// Supprimer
await steinApi.deleteAgent({ code: "AG001" })
```

## Exemple d'intégration dans React

### Hook personnalisé

```typescript
import { useState, useEffect } from 'react'
import { steinApi } from '../api/steinApi'

export function useSteinData(sheetName: string) {
  const [data, setData] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await steinApi.readSheet(sheetName)
        if (response.success && response.data) {
          setData(response.data)
        }
      } catch (error) {
        console.error('Erreur:', error)
      } finally {
        setLoading(false)
      }
    }
    
    loadData()
  }, [sheetName])

  return { data, loading }
}
```

### Utilisation dans un composant

```typescript
import { useState } from 'react'
import { steinApi } from '../api/steinApi'

export default function ParametresBureau() {
  const [bureaux, setBureaux] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const loadBureaux = async () => {
    try {
      const response = await steinApi.getBureaux()
      if (response.success && response.data) {
        setBureaux(response.data)
      }
    } catch (error) {
      console.error('Erreur:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (formData: any) => {
    try {
      const response = await steinApi.addBureau(formData)
      if (response.success) {
        await loadBureaux() // Recharger la liste
      }
    } catch (error) {
      console.error('Erreur:', error)
    }
  }

  // ... reste du composant
}
```

## Gestion des erreurs

L'API Stein retourne toujours un objet avec la structure:

```typescript
{
  success: boolean,
  data?: T,
  error?: string
}
```

Toujours vérifier `response.success` avant d'utiliser `response.data`.

## Avantages par rapport à SheetDB

1. **Plus simple** : Pas besoin de configuration complexe
2. **Plus direct** : Accès direct aux Google Sheets
3. **Plus rapide** : Moins de couches intermédiaires
4. **Plus fiable** : Moins de points de défaillance
5. **Documentation claire** : API RESTful standard

## Migration depuis SheetDB

### Remplacements directs

| SheetDB | Stein |
|-----------|--------|
| `https://sheetdb.io/api/v1/{id}?sheet={name}` | `https://api.steinhq.com/v1/storages/{id}/{name}` |
| `PATCH /code/{id}` | `PUT` avec `condition` et `set` |
| `POST` array | `POST` array |
| `DELETE /code/{id}` | `DELETE` avec `condition` |

### Exemple de migration

```typescript
// Avant (SheetDB)
const response = await fetch(`https://sheetdb.io/api/v1/2tclbtjcnv13e/code/${code}?sheet=BUREAU`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Nouveau nom' })
})

// Après (Stein)
const response = await steinApi.updateBureau(
  { code }, // condition
  { name: 'Nouveau nom' } // set
)
```

## Debug et Monitoring

Toutes les requêtes sont loggées dans la console:

```javascript
console.log('Lecture des données depuis Stein: https://api.steinhq.com/v1/storages/69b29fc6affba40a625e2379/BUREAU')
console.log('Données reçues de BUREAU:', data)
```

## Support

- Documentation officielle: https://docs.steinhq.com/
- API Stein: https://api.steinhq.com/v1/storages/69b29fc6affba40a625e2379
- GitHub: https://github.com/steinhq/
