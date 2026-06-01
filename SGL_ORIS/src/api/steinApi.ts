/**
 * Stein API - Configuration et méthodes pour interagir avec les Google Sheets via Stein
 * Documentation: https://docs.steinhq.com/
 * API URL: https://api.steinhq.com/v1/storages/69b29fc6affba40a625e2379
 */

// Configuration de l'API Stein
export const STEIN_CONFIG = {
  BASE_URL: 'https://api.steinhq.com/v1/storages/69b29fc6affba40a625e2379',
  // Noms des feuilles (sheets) dans Google Sheets
  SHEETS: {
    BUREAU: 'BUREAU',
    SERVICES: 'SERVICES',
    CLIENTS: 'CLIENTS',
    SHIPPING_DOCUMENTS: 'SHIPPING_DOCUMENTS',
    USERS: 'USERS', // Pour les agents
    OPEN_FILE: 'OPEN_FILE' // Pour les dossiers
  }
}

// Interface pour les données
export interface SteinData {
  [key: string]: any
}

// Interface pour la réponse de l'API
export interface SteinApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  updatedRange?: string
  clearedRowsCount?: number
}

/**
 * Classe principale pour interagir avec l'API Stein
 */
export class SteinApi {
  private baseUrl: string

  constructor() {
    this.baseUrl = STEIN_CONFIG.BASE_URL
  }

  /**
   * Effectue une requête fetch avec gestion des erreurs
   */
  private async makeRequest(url: string, options: RequestInit = {}): Promise<Response> {
    try {
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers
        },
        ...options
      })

      if (!response.ok) {
        throw new Error(`Erreur HTTP: ${response.status} - ${response.statusText}`)
      }

      return response
    } catch (error) {
      console.error('Erreur de requête Stein:', error)
      throw error
    }
  }

  /**
   * Lit les données d'une feuille spécifique avec pagination
   */
  async readSheetWithPagination(sheetName: string, limit: number = 200, offset: number = 0, sortBy?: string, sortOrder: 'asc' | 'desc' = 'desc', filterBy?: string, filterValue?: string): Promise<SteinApiResponse<SteinData[]>> {
    try {
      const url = `${this.baseUrl}/${sheetName}`
      console.log(`Lecture des données depuis Stein avec pagination: ${url}, limit: ${limit}, offset: ${offset}, sortBy: ${sortBy}, sortOrder: ${sortOrder}, filterBy: ${filterBy}, filterValue: ${filterValue}`)
      
      // Stein supporte les paramètres limit, offset, sort, order et les filtres
      let requestUrl = `${url}?limit=${limit}&offset=${offset}`
      if (sortBy) {
        requestUrl += `&sort=${sortBy}&order=${sortOrder}`
      }
      if (filterBy && filterValue) {
        requestUrl += `&${encodeURIComponent(filterBy)}=${encodeURIComponent(filterValue)}`
      }
      
      const response = await this.makeRequest(requestUrl)
      const data = await response.json()
      
      console.log(`Données reçues de ${sheetName} (pagination):`, data)
      
      return {
        success: true,
        data: Array.isArray(data) ? data : []
      }
    } catch (error) {
      console.error(`Erreur lors de la lecture de ${sheetName} (pagination):`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      }
    }
  }

  /**
   * Lit les données d'une feuille spécifique
   */
  async readSheet(sheetName: string, sortBy?: string, sortOrder: 'asc' | 'desc' = 'desc', filterBy?: string, filterValue?: string): Promise<SteinApiResponse<SteinData[]>> {
    try {
      const url = `${this.baseUrl}/${sheetName}`
      console.log(`Lecture des données depuis Stein: ${url}, sortBy: ${sortBy}, sortOrder: ${sortOrder}, filterBy: ${filterBy}, filterValue: ${filterValue}`)
      
      // Ajouter les paramètres de tri et filtre si spécifiés
      let requestUrl = url
      const params = new URLSearchParams()
      
      if (sortBy) {
        params.append('sort', sortBy)
        params.append('order', sortOrder)
      }
      if (filterBy && filterValue) {
        params.append(encodeURIComponent(filterBy), filterValue)
      }
      
      if (params.toString()) {
        requestUrl += `?${params.toString()}`
      }
      
      const response = await this.makeRequest(requestUrl)
      const data = await response.json()
      
      console.log(`Données reçues de ${sheetName}:`, data)
      
      return {
        success: true,
        data: Array.isArray(data) ? data : []
      }
    } catch (error) {
      console.error(`Erreur lors de la lecture de ${sheetName}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      }
    }
  }

  /**
   * Ajoute une ou plusieurs lignes à une feuille
   */
  async addRows(sheetName: string, rows: SteinData[]): Promise<SteinApiResponse> {
    try {
      const url = `${this.baseUrl}/${sheetName}`
      console.log(`URL de la requête: ${url}`)
      console.log(`Méthode: POST`)
      console.log(`Headers: Content-Type: application/json`)
      console.log(`Body (JSON.stringify):`, JSON.stringify(rows, null, 2))
      console.log(`Body (type):`, typeof rows)
      console.log(`Body (length):`, rows.length)
      console.log(`Body preview:`, rows[0])
      
      const response = await this.makeRequest(url, {
        method: 'POST',
        body: JSON.stringify(rows)
      })
      
      const result = await response.json()
      console.log(`Réponse brute de l'API:`, result)
      console.log(`Résultat ajout dans ${sheetName}:`, result)
      
      return {
        success: true,
        data: result,
        updatedRange: result.updatedRange
      }
    } catch (error) {
      console.error(`Erreur lors de l'ajout dans ${sheetName}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      }
    }
  }

  /**
   * Met à jour des lignes dans une feuille
   */
  async updateRows(sheetName: string, condition: SteinData, set: SteinData, limit?: number): Promise<SteinApiResponse> {
    try {
      const url = `${this.baseUrl}/${sheetName}`
      const payload: any = {
        condition,
        set
      }
      
      if (limit !== undefined) {
        payload.limit = limit
      }
      
      console.log(`Mise à jour dans ${sheetName}:`, payload)
      
      const response = await this.makeRequest(url, {
        method: 'PUT',
        body: JSON.stringify(payload)
      })
      
      const result = await response.json()
      console.log(`Résultat mise à jour dans ${sheetName}:`, result)
      
      return {
        success: true,
        data: result,
        updatedRange: result.updatedRange
      }
    } catch (error) {
      console.error(`Erreur lors de la mise à jour dans ${sheetName}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      }
    }
  }

  /**
   * Supprime des lignes dans une feuille
   */
  async deleteRows(sheetName: string, condition: SteinData, limit?: number): Promise<SteinApiResponse> {
    try {
      const url = `${this.baseUrl}/${sheetName}`
      const payload: any = {
        condition
      }
      
      if (limit !== undefined) {
        payload.limit = limit
      }
      
      console.log(`Suppression dans ${sheetName}:`, payload)
      
      const response = await this.makeRequest(url, {
        method: 'DELETE',
        body: JSON.stringify(payload)
      })
      
      const result = await response.json()
      console.log(`Résultat suppression dans ${sheetName}:`, result)
      
      return {
        success: true,
        data: result,
        clearedRowsCount: result.clearedRowsCount
      }
    } catch (error) {
      console.error(`Erreur lors de la suppression dans ${sheetName}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      }
    }
  }

  // ===== MÉTHODES SPÉCIFIQUES POUR CHAQUE FEUILLE =====

  /**
   * Méthodes pour les Bureaux
   */
  async getBureaux(): Promise<SteinApiResponse<SteinData[]>> {
    return this.readSheet(STEIN_CONFIG.SHEETS.BUREAU)
  }

  async addBureau(bureauData: SteinData): Promise<SteinApiResponse> {
    return this.addRows(STEIN_CONFIG.SHEETS.BUREAU, [bureauData])
  }

  async updateBureau(condition: SteinData, bureauData: SteinData): Promise<SteinApiResponse> {
    return this.updateRows(STEIN_CONFIG.SHEETS.BUREAU, condition, bureauData)
  }

  async deleteBureau(condition: SteinData): Promise<SteinApiResponse> {
    return this.deleteRows(STEIN_CONFIG.SHEETS.BUREAU, condition)
  }

  /**
   * Méthodes pour les Services
   */
  async getServices(): Promise<SteinApiResponse<SteinData[]>> {
    return this.readSheet(STEIN_CONFIG.SHEETS.SERVICES)
  }

  async addService(serviceData: SteinData): Promise<SteinApiResponse> {
    return this.addRows(STEIN_CONFIG.SHEETS.SERVICES, [serviceData])
  }

  async updateService(condition: SteinData, serviceData: SteinData): Promise<SteinApiResponse> {
    return this.updateRows(STEIN_CONFIG.SHEETS.SERVICES, condition, serviceData)
  }

  async deleteService(condition: SteinData): Promise<SteinApiResponse> {
    return this.deleteRows(STEIN_CONFIG.SHEETS.SERVICES, condition)
  }

  /**
   * Méthodes pour les Clients
   */
  async getClients(): Promise<SteinApiResponse<SteinData[]>> {
    return this.readSheet(STEIN_CONFIG.SHEETS.CLIENTS)
  }

  async addClient(clientData: SteinData): Promise<SteinApiResponse> {
    return this.addRows(STEIN_CONFIG.SHEETS.CLIENTS, [clientData])
  }

  async updateClient(condition: SteinData, clientData: SteinData): Promise<SteinApiResponse> {
    return this.updateRows(STEIN_CONFIG.SHEETS.CLIENTS, condition, clientData)
  }

  async deleteClient(condition: SteinData): Promise<SteinApiResponse> {
    return this.deleteRows(STEIN_CONFIG.SHEETS.CLIENTS, condition)
  }

  /**
   * Méthodes pour les Documents d'Expédition
   */
  async getShippingDocuments(): Promise<SteinApiResponse<SteinData[]>> {
    return this.readSheet(STEIN_CONFIG.SHEETS.SHIPPING_DOCUMENTS)
  }

  async addShippingDocument(docData: SteinData): Promise<SteinApiResponse> {
    return this.addRows(STEIN_CONFIG.SHEETS.SHIPPING_DOCUMENTS, [docData])
  }

  async updateShippingDocument(condition: SteinData, docData: SteinData): Promise<SteinApiResponse> {
    return this.updateRows(STEIN_CONFIG.SHEETS.SHIPPING_DOCUMENTS, condition, docData)
  }

  async deleteShippingDocument(condition: SteinData): Promise<SteinApiResponse> {
    return this.deleteRows(STEIN_CONFIG.SHEETS.SHIPPING_DOCUMENTS, condition)
  }

  /**
   * Méthodes pour les Agents (Users)
   */
  async getAgents(): Promise<SteinApiResponse<SteinData[]>> {
    return this.readSheet(STEIN_CONFIG.SHEETS.USERS)
  }

  async addAgent(agentData: SteinData): Promise<SteinApiResponse> {
    return this.addRows(STEIN_CONFIG.SHEETS.USERS, [agentData])
  }

  async updateAgent(condition: SteinData, agentData: SteinData): Promise<SteinApiResponse> {
    return this.updateRows(STEIN_CONFIG.SHEETS.USERS, condition, agentData)
  }

  async deleteAgent(condition: SteinData): Promise<SteinApiResponse> {
    return this.deleteRows(STEIN_CONFIG.SHEETS.USERS, condition)
  }

  /**
   * Méthodes pour les Dossiers (OPEN_FILE)
   */
  async getOpenFiles(): Promise<SteinApiResponse<SteinData[]>> {
    // Utiliser uniquement la requête spécifiée sans filtres additionnels
    return this.readSheet(STEIN_CONFIG.SHEETS.OPEN_FILE, undefined, 'desc')
  }

  async getOpenFilesWithPagination(limit: number = 200, offset: number = 0): Promise<SteinApiResponse<SteinData[]>> {
    // Utiliser uniquement la requête spécifiée sans filtres additionnels
    return this.readSheetWithPagination(STEIN_CONFIG.SHEETS.OPEN_FILE, limit, offset, undefined, 'desc')
  }

  async addOpenFile(fileData: SteinData[]): Promise<SteinApiResponse> {
    return this.addRows(STEIN_CONFIG.SHEETS.OPEN_FILE, fileData)
  }

  async updateOpenFile(condition: SteinData, fileData: SteinData): Promise<SteinApiResponse> {
    return this.updateRows(STEIN_CONFIG.SHEETS.OPEN_FILE, condition, fileData)
  }

  async deleteOpenFile(condition: SteinData): Promise<SteinApiResponse> {
    return this.deleteRows(STEIN_CONFIG.SHEETS.OPEN_FILE, condition)
  }
}

// Instance singleton pour utiliser dans toute l'application
export const steinApi = new SteinApi()

// Export des méthodes individuelles pour usage direct
export const {
  getBureaux,
  addBureau,
  updateBureau,
  deleteBureau,
  getServices,
  addService,
  updateService,
  deleteService,
  getClients,
  addClient,
  updateClient,
  deleteClient,
  getShippingDocuments,
  addShippingDocument,
  updateShippingDocument,
  deleteShippingDocument,
  getAgents,
  addAgent,
  updateAgent,
  deleteAgent,
  getOpenFiles,
  getOpenFilesWithPagination,
  addOpenFile,
  updateOpenFile,
  deleteOpenFile
} = steinApi
