// Exemple d'utilisation de l'API Google Sheets
import { useState } from 'react'
import { googleSheetsApi, buildApiUrl, readSheetData } from './googleSheetsApi'

// Exemple 1: Utilisation de la classe GoogleSheetsApi (recommandé)
export async function exampleUsage() {
  try {
    // Lire tous les agents
    const agentsResponse = await googleSheetsApi.getAgents()
    if (agentsResponse.success) {
      console.log('Agents:', agentsResponse.data)
    } else {
      console.error('Erreur:', agentsResponse.error)
    }
    
    // Lire tous les bureaux
    const bureauxResponse = await googleSheetsApi.getBureaux()
    if (bureauxResponse.success) {
      console.log('Bureaux:', bureauxResponse.data)
    }
    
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
    } else {
      console.error('Erreur ajout agent:', addResponse.error)
    }
    
  } catch (error) {
    console.error('Erreur générale:', error)
  }
}

// Exemple 2: Utilisation directe des fonctions
export async function directUsageExample() {
  // Lecture directe avec construction d'URL manuelle
  const customUrl = buildApiUrl('SERVICES', 'READ')
  console.log('URL personnalisée:', customUrl)
  // Résultat: https://script.google.com/macros/s/AKfycbxwBMP2OxKTmqun4hf9Xm-4iRuWYgEhmlCJnH0QywvryDSUu0Nt2hVKGwo5USQEuQ8/exec?path=SERVICES&action=read
  
  // Lecture directe
  const servicesResponse = await readSheetData('SERVICES')
  if (servicesResponse.success) {
    console.log('Services:', servicesResponse.data)
  }
}

// Exemple 3: Utilisation dans un composant React
export const useGoogleSheets = () => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  const loadData = async (sheetName: string) => {
    setLoading(true)
    setError(null)
    
    try {
      let response
      
      switch (sheetName) {
        case 'agents':
          response = await googleSheetsApi.getAgents()
          break
        case 'bureaux':
          response = await googleSheetsApi.getBureaux()
          break
        case 'services':
          response = await googleSheetsApi.getServices()
          break
        case 'clients':
          response = await googleSheetsApi.getClients()
          break
        case 'dossiers':
          response = await googleSheetsApi.getDossiers()
          break
        default:
          throw new Error(`Feuille non reconnue: ${sheetName}`)
      }
      
      if (response.success) {
        return response.data
      } else {
        setError(response.error || 'Erreur inconnue')
        return null
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue')
      return null
    } finally {
      setLoading(false)
    }
  }
  
  return { loadData, loading, error }
}

// Exemple d'URL générées:
console.log('Exemples d\'URL générées:')
console.log('Lecture agents:', buildApiUrl('USERS', 'READ'))
console.log('Écriture agents:', buildApiUrl('USERS', 'WRITE'))
console.log('Mise à jour agent 123:', buildApiUrl('USERS', 'UPDATE', { rowId: '123' }))
console.log('Suppression agent 456:', buildApiUrl('USERS', 'DELETE', { rowId: '456' }))

/*
Exemples d'URL générées:

Lecture agents:
https://script.google.com/macros/s/AKfycbxwBMP2OxKTmqun4hf9Xm-4iRuWYgEhmlCJnH0QywvryDSUu0Nt2hVKGwo5USQEuQ8/exec?path=USERS&action=read

Écriture agents:
https://script.google.com/macros/s/AKfycbxwBMP2OxKTmqun4hf9Xm-4iRuWYgEhmlCJnH0QywvryDSUu0Nt2hVKGwo5USQEuQ8/exec?path=USERS&action=write

Mise à jour agent 123:
https://script.google.com/macros/s/AKfycbxwBMP2OxKTmqun4hf9Xm-4iRuWYgEhmlCJnH0QywvryDSUu0Nt2hVKGwo5USQEuQ8/exec?path=USERS&action=update&rowId=123

Suppression agent 456:
https://script.google.com/macros/s/AKfycbxwBMP2OxKTmqun4hf9Xm-4iRuWYgEhmlCJnH0QywvryDSUu0Nt2hVKGwo5USQEuQ8/exec?path=USERS&action=delete&rowId=456
*/
