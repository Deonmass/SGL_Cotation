// Configuration de l'API Google Sheets
export const API_CONFIG = {
  BASIC_PATH: 'https://script.google.com/macros/s/AKfycbxwBMP2OxKTmqun4hf9Xm-4iRuWYgEhmlCJnH0QywvryDSUu0Nt2hVKGwo5USQEuQ8/exec',
  ACTIONS: {
    READ: 'read',
    WRITE: 'write',
    UPDATE: 'update',
    DELETE: 'delete'
  }
}

// Types pour les réponses de l'API
export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

// Types pour les différentes feuilles
export interface SheetData {
  [key: string]: any
}

/**
 * Construit l'URL complète pour l'appel API
 * @param path - Nom de la feuille à accéder
 * @param action - Action à effectuer (read, write, update, delete)
 * @param additionalParams - Paramètres additionnels
 * @returns URL complète de l'API
 */
export function buildApiUrl(
  path: string, 
  action: keyof typeof API_CONFIG.ACTIONS = 'READ',
  additionalParams?: Record<string, string>
): string {
  const params = new URLSearchParams({
    path: path,
    action: API_CONFIG.ACTIONS[action],
    ...additionalParams
  })
  
  return `${API_CONFIG.BASIC_PATH}?${params.toString()}`
}

/**
 * Effectue une lecture de données depuis une feuille spécifique
 * @param sheetName - Nom de la feuille à lire
 * @returns Promise avec les données lues
 */
export async function readSheetData(sheetName: string): Promise<ApiResponse<SheetData[]>> {
  try {
    const url = buildApiUrl(sheetName, 'READ')
    console.log(`Appel API pour lire la feuille "${sheetName}":`, url)
    
    const response = await fetch(url)
    
    if (!response.ok) {
      throw new Error(`Erreur HTTP: ${response.status} - ${response.statusText}`)
    }
    
    const data = await response.json()
    console.log(`Réponse brute de l'API pour "${sheetName}":`, data)
    
    // Gérer le format spécifique de votre Google Apps Script
    let processedData: SheetData[] = []
    
    if (data && data.data && Array.isArray(data.data)) {
      // Format spécifique : {"debugInfo": "...", "data": [...]}
      processedData = data.data
      console.log(`Données extraites de la propriété "data" pour "${sheetName}":`, processedData)
    } else if (Array.isArray(data)) {
      // Cas 1: La réponse est directement un tableau
      processedData = data
      console.log(`Données trouvées directement en tableau pour "${sheetName}":`, processedData)
    } else if (data && typeof data === 'object') {
      // Cas 2: La réponse est un objet, essayer de trouver les données
      // Chercher dans différentes propriétés possibles
      const possibleDataKeys = ['data', 'records', 'rows', 'items', 'result', sheetName.toLowerCase()]
      for (const key of possibleDataKeys) {
        if (data[key] && Array.isArray(data[key])) {
          processedData = data[key]
          console.log(`Données trouvées dans la propriété "${key}":`, data[key])
          break
        }
      }
    }
    
    // Nettoyer et formater les données
    const cleanedData = processedData.map((item: any) => {
      // Supprimer les propriétés vides ou invalides
      const cleanedItem: SheetData = {}
      
      // Conserver uniquement les propriétés valides
      Object.keys(item).forEach(key => {
        if (key && key !== ':' && item[key] !== null && item[key] !== undefined) {
          cleanedItem[key] = item[key]
        }
      })
      
      return cleanedItem
    })
    
    console.log(`Données nettoyées pour "${sheetName}":`, cleanedData)
    
    return {
      success: true,
      data: cleanedData
    }
  } catch (error) {
    console.error(`Erreur lors de la lecture de la feuille "${sheetName}":`, error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue'
    }
  }
}

/**
 * Effectue une écriture de données dans une feuille spécifique
 * @param sheetName - Nom de la feuille où écrire
 * @param data - Données à écrire
 * @returns Promise avec le résultat de l'opération
 */
export async function writeSheetData(
  sheetName: string, 
  data: SheetData | SheetData[]
): Promise<ApiResponse> {
  try {
    const url = buildApiUrl(sheetName, 'WRITE')
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data)
    })
    
    if (!response.ok) {
      throw new Error(`Erreur HTTP: ${response.status} - ${response.statusText}`)
    }
    
    const result = await response.json()
    
    return {
      success: true,
      data: result,
      message: `Données écrites avec succès dans la feuille "${sheetName}"`
    }
  } catch (error) {
    console.error(`Erreur lors de l'écriture dans la feuille "${sheetName}":`, error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue'
    }
  }
}

/**
 * Met à jour des données existantes dans une feuille
 * @param sheetName - Nom de la feuille à mettre à jour
 * @param data - Données à mettre à jour
 * @param rowId - Identifiant de la ligne à mettre à jour
 * @returns Promise avec le résultat de l'opération
 */
export async function updateSheetData(
  sheetName: string,
  data: SheetData,
  rowId: string | number
): Promise<ApiResponse> {
  try {
    const url = buildApiUrl(sheetName, 'UPDATE', { rowId: String(rowId) })
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data)
    })
    
    if (!response.ok) {
      throw new Error(`Erreur HTTP: ${response.status} - ${response.statusText}`)
    }
    
    const result = await response.json()
    
    return {
      success: true,
      data: result,
      message: `Données mises à jour avec succès dans la feuille "${sheetName}"`
    }
  } catch (error) {
    console.error(`Erreur lors de la mise à jour de la feuille "${sheetName}":`, error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue'
    }
  }
}

/**
 * Supprime des données d'une feuille
 * @param sheetName - Nom de la feuille où supprimer
 * @param rowId - Identifiant de la ligne à supprimer
 * @returns Promise avec le résultat de l'opération
 */
export async function deleteSheetData(
  sheetName: string,
  rowId: string | number
): Promise<ApiResponse> {
  try {
    const url = buildApiUrl(sheetName, 'DELETE', { rowId: String(rowId) })
    const response = await fetch(url, {
      method: 'DELETE'
    })
    
    if (!response.ok) {
      throw new Error(`Erreur HTTP: ${response.status} - ${response.statusText}`)
    }
    
    const result = await response.json()
    
    return {
      success: true,
      data: result,
      message: `Données supprimées avec succès de la feuille "${sheetName}"`
    }
  } catch (error) {
    console.error(`Erreur lors de la suppression dans la feuille "${sheetName}":`, error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue'
    }
  }
}

/**
 * Classe utilitaire pour interagir avec l'API Google Sheets
 */
export class GoogleSheetsApi {
  private static instance: GoogleSheetsApi
  
  public static getInstance(): GoogleSheetsApi {
    if (!GoogleSheetsApi.instance) {
      GoogleSheetsApi.instance = new GoogleSheetsApi()
    }
    return GoogleSheetsApi.instance
  }
  
  /**
   * Récupère tous les bureaux
   */
  async getBureaux(): Promise<ApiResponse<SheetData[]>> {
    return readSheetData('BUREAU')
  }
  
  /**
   * Récupère tous les services
   */
  async getServices(): Promise<ApiResponse<SheetData[]>> {
    return readSheetData('SERVICES')
  }
  
  /**
   * Récupère tous les agents
   */
  async getAgents(): Promise<ApiResponse<SheetData[]>> {
    return readSheetData('USERS')
  }
  
  /**
   * Récupère tous les clients
   */
  async getClients(): Promise<ApiResponse<SheetData[]>> {
    return readSheetData('CLIENTS')
  }
  
  /**
   * Récupère tous les documents d'expédition
   */
  async getShippingDocuments(): Promise<ApiResponse<SheetData[]>> {
    return readSheetData('SHIPPING_DOCUMENTS')
  }
  
  /**
   * Récupère tous les dossiers
   */
  async getDossiers(): Promise<ApiResponse<SheetData[]>> {
    return readSheetData('DOSSIERS')
  }
  
  /**
   * Ajoute un nouvel agent
   */
  async addAgent(agentData: SheetData): Promise<ApiResponse> {
    return writeSheetData('USERS', agentData)
  }
  
  /**
   * Met à jour un agent existant
   */
  async updateAgent(agentId: string | number, agentData: SheetData): Promise<ApiResponse> {
    return updateSheetData('USERS', agentData, agentId)
  }
  
  /**
   * Supprime un agent
   */
  async deleteAgent(agentId: string | number): Promise<ApiResponse> {
    return deleteSheetData('USERS', agentId)
  }
  
  /**
   * Ajoute un nouveau service
   */
  async addService(serviceData: SheetData): Promise<ApiResponse> {
    return writeSheetData('SERVICES', serviceData)
  }
  
  /**
   * Met à jour un service existant
   */
  async updateService(serviceId: string | number, serviceData: SheetData): Promise<ApiResponse> {
    return updateSheetData('SERVICES', serviceData, serviceId)
  }
  
  /**
   * Supprime un service
   */
  async deleteService(serviceId: string | number): Promise<ApiResponse> {
    return deleteSheetData('SERVICES', serviceId)
  }
  
  /**
   * Ajoute un nouveau client
   */
  async addClient(clientData: SheetData): Promise<ApiResponse> {
    return writeSheetData('CLIENTS', clientData)
  }
  
  /**
   * Met à jour un client existant
   */
  async updateClient(clientId: string | number, clientData: SheetData): Promise<ApiResponse> {
    return updateSheetData('CLIENTS', clientData, clientId)
  }
  
  /**
   * Supprime un client
   */
  async deleteClient(clientId: string | number): Promise<ApiResponse> {
    return deleteSheetData('CLIENTS', clientId)
  }
  
  /**
   * Ajoute un nouveau document d'expédition
   */
  async addShippingDocument(docData: SheetData): Promise<ApiResponse> {
    return writeSheetData('SHIPPING_DOCUMENTS', docData)
  }
  
  /**
   * Met à jour un document d'expédition existant
   */
  async updateShippingDocument(docId: string | number, docData: SheetData): Promise<ApiResponse> {
    return updateSheetData('SHIPPING_DOCUMENTS', docData, docId)
  }
  
  /**
   * Supprime un document d'expédition
   */
  async deleteShippingDocument(docId: string | number): Promise<ApiResponse> {
    return deleteSheetData('SHIPPING_DOCUMENTS', docId)
  }
}

// Export de l'instance par défaut
export const googleSheetsApi = GoogleSheetsApi.getInstance()
