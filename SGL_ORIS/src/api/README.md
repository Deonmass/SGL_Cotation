# API Google Sheets

Cette API permet d'interagir facilement avec vos données Google Sheets via le script Google Apps Script.

## Configuration

L'API utilise le chemin de base suivant :
```
https://script.google.com/macros/s/AKfycbxwBMP2OxKTmqun4hf9Xm-4iRuWYgEhmlCJnH0QywvryDSUu0Nt2hVKGwo5USQEuQ8/exec
```

## Structure des URLs

Les URLs sont construites avec le format :
```
{BASIC_PATH}?path={FEUILLE}&action={ACTION}
```

### Actions disponibles
- `read` : Lecture de données
- `write` : Écriture de données  
- `update` : Mise à jour de données
- `delete` : Suppression de données

### Feuilles disponibles
- `USERS` : Agents/utilisateurs
- `BUREAU` : Bureaux
- `SERVICES` : Services
- `CLIENTS` : Clients
- `SHIPPING_DOCUMENTS` : Documents d'expédition
- `DOSSIERS` : Dossiers

## Utilisation

### 1. Importation

```typescript
import { googleSheetsApi } from './api/googleSheetsApi'
```

### 2. Lecture de données

```typescript
// Lire tous les agents
const agentsResponse = await googleSheetsApi.getAgents()
if (agentsResponse.success) {
  console.log('Agents:', agentsResponse.data)
} else {
  console.error('Erreur:', agentsResponse.error)
}
```

### 3. Écriture de données

```typescript
// Ajouter un nouvel agent
const newAgent = {
  code: 'AGENT001',
  user: 'Jean Dupont',
  email: 'jean.dupont@email.com',
  region: 'Kinshasa'
}

const addResponse = await googleSheetsApi.addAgent(newAgent)
if (addResponse.success) {
  console.log('Agent ajouté:', addResponse.message)
}
```

### 4. Mise à jour de données

```typescript
// Mettre à jour un agent existant
const updatedData = {
  user: 'Jean Dupont Modifié',
  email: 'jean.dupont@newemail.com'
}

const updateResponse = await googleSheetsApi.updateAgent('AGENT001', updatedData)
if (updateResponse.success) {
  console.log('Agent mis à jour:', updateResponse.message)
}
```

### 5. Suppression de données

```typescript
// Supprimer un agent
const deleteResponse = await googleSheetsApi.deleteAgent('AGENT001')
if (deleteResponse.success) {
  console.log('Agent supprimé:', deleteResponse.message)
}
```

## Fonctions disponibles

### GoogleSheetsApi (classe recommandée)

#### Lecture
- `getBureaux()` : Récupère tous les bureaux
- `getServices()` : Récupère tous les services
- `getAgents()` : Récupère tous les agents
- `getClients()` : Récupère tous les clients
- `getShippingDocuments()` : Récupère tous les documents d'expédition
- `getDossiers()` : Récupère tous les dossiers

#### Écriture
- `addAgent(data)` : Ajoute un nouvel agent
- `addDossier(data)` : Ajoute un nouveau dossier

#### Mise à jour
- `updateAgent(id, data)` : Met à jour un agent
- `updateDossier(id, data)` : Met à jour un dossier

#### Suppression
- `deleteAgent(id)` : Supprime un agent
- `deleteDossier(id)` : Supprime un dossier

### Fonctions directes

- `readSheetData(sheetName)` : Lecture générique
- `writeSheetData(sheetName, data)` : Écriture générique
- `updateSheetData(sheetName, data, rowId)` : Mise à jour générique
- `deleteSheetData(sheetName, rowId)` : Suppression générique
- `buildApiUrl(path, action, params)` : Construction d'URL

## Format des réponses

Toutes les fonctions retournent un objet avec le format :

```typescript
interface ApiResponse<T = any> {
  success: boolean    // true si l'opération a réussi
  data?: T          // données retournées (en cas de succès)
  error?: string     // message d'erreur (en cas d'échec)
  message?: string   // message de succès (en cas de succès)
}
```

## Exemples d'URL générées

```
Lecture agents:
https://script.google.com/macros/s/AKfycbxwBMP2OxKTmqun4hf9Xm-4iRuWYgEhmlCJnH0QywvryDSUu0Nt2hVKGwo5USQEuQ8/exec?path=USERS&action=read

Écriture agents:
https://script.google.com/macros/s/AKfycbxwBMP2OxKTmqun4hf9Xm-4iRuWYgEhmlCJnH0QywvryDSUu0Nt2hVKGwo5USQEuQ8/exec?path=USERS&action=write

Mise à jour agent 123:
https://script.google.com/macros/s/AKfycbxwBMP2OxKTmqun4hf9Xm-4iRuWYgEhmlCJnH0QywvryDSUu0Nt2hVKGwo5USQEuQ8/exec?path=USERS&action=update&rowId=123

Suppression agent 456:
https://script.google.com/macros/s/AKfycbxwBMP2OxKTmqun4hf9Xm-4iRuWYgEhmlCJnH0QywvryDSUu0Nt2hVKGwo5USQEuQ8/exec?path=USERS&action=delete&rowId=456
```

## Intégration dans React

Pour utiliser cette API dans un composant React :

```typescript
import { useState, useEffect } from 'react'
import { googleSheetsApi } from './api/googleSheetsApi'

function MonComposant() {
  const [agents, setAgents] = useState([])
  const [loading, setLoading] = useState(false)
  
  useEffect(() => {
    const loadAgents = async () => {
      setLoading(true)
      const response = await googleSheetsApi.getAgents()
      if (response.success) {
        setAgents(response.data)
      }
      setLoading(false)
    }
    
    loadAgents()
  }, [])
  
  return (
    <div>
      {loading ? 'Chargement...' : (
        <ul>
          {agents.map(agent => (
            <li key={agent.id}>{agent.user}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
```

## Notes importantes

1. **Gestion d'erreurs** : Toutes les fonctions gèrent les erreurs et retournent un format cohérent
2. **Logging** : Les erreurs sont loggées dans la console pour le débogage
3. **Singleton** : La classe `GoogleSheetsApi` utilise le pattern singleton pour une instance unique
4. **TypeScript** : L'API est entièrement typée avec TypeScript pour une meilleure sécurité
5. **Flexibilité** : Vous pouvez utiliser les fonctions directes ou la classe selon vos besoins
