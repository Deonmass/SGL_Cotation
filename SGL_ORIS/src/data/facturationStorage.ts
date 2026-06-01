// Types pour le stockage des grilles de facturation
export interface DeboursItem {
  debours: string
  categorie: string
  type: { achat: number; vente: number }
  uom: string
  tva: boolean
  tvaAmount: number
  qnt: number
  puht: number
  ttc: number
  marge: number
}

export interface PrestationItem {
  prestation: string
  categorie: string
  uom: string
  tva: boolean
  tvaAmount: number
  qnt: number
  puht: number
  ttc: number
  marge: number
}

export interface DossierInfo {
  numero: string
  numeroQuotation: string
  typeDossier: string
  numeroCotationTender: string
  region: string
  serviceVendu: string
  gestionnaireDossier: string
  dateOuverture: string
  devise: string
  shipmentReference: string
  netWeight: string
  grossMass: string
  volume: string
  nbreConteneur: string
  client: string
  adresseClient: string
  instructionFacturation: string
}

export interface GrilleFacturation {
  id: string // Numéro de la grille (ex: FF2026010001)
  dossierInfo: DossierInfo
  deboursData: DeboursItem[]
  prestationData: PrestationItem[]
  dateCreation: string
  dateModification: string
  // Calculs financiers
  totalDeboursAchat: number
  totalDeboursVente: number
  totalPrestations: number
  totalAFacturer: number
  margeGlobale: number
  pourcentageMarge: number
}

// Classe de gestion du stockage local
export class FacturationStorage {
  private static readonly STORAGE_KEY = 'grilles_facturation'

  // Récupérer toutes les grilles
  static getAllGrilles(): GrilleFacturation[] {
    try {
      const data = localStorage.getItem(this.STORAGE_KEY)
      return data ? JSON.parse(data) : []
    } catch (error) {
      console.error('Erreur lors de la récupération des grilles:', error)
      return []
    }
  }

  // Récupérer une grille par son ID
  static getGrilleById(id: string): GrilleFacturation | null {
    const grilles = this.getAllGrilles()
    return grilles.find(grille => grille.id === id) || null
  }

  // Sauvegarder une nouvelle grille
  static saveGrille(grille: Omit<GrilleFacturation, 'id' | 'dateCreation' | 'dateModification'>): GrilleFacturation {
    const grilles = this.getAllGrilles()
    
    // Générer un nouvel ID (incrément automatique)
    const lastGrille = grilles[grilles.length - 1]
    const lastNumber = lastGrille ? parseInt(lastGrille.id.slice(-4)) : 0
    const newNumber = (lastNumber + 1).toString().padStart(4, '0')
    
    const currentYear = new Date().getFullYear()
    const regionCode = grille.dossierInfo.region === 'ouest' ? '01' : 
                     grille.dossierInfo.region === 'est' ? '02' : 
                     grille.dossierInfo.region === 'sud' ? '03' : '01'
    
    const id = `FF${currentYear}${regionCode}${newNumber}`
    
    const newGrille: GrilleFacturation = {
      id,
      ...grille,
      dateCreation: new Date().toISOString(),
      dateModification: new Date().toISOString()
    }
    
    grilles.push(newGrille)
    this.saveToLocalStorage(grilles)
    
    return newGrille
  }

  // Mettre à jour une grille existante
  static updateGrille(id: string, updates: Partial<GrilleFacturation>): boolean {
    const grilles = this.getAllGrilles()
    const index = grilles.findIndex(grille => grille.id === id)
    
    if (index === -1) return false
    
    grilles[index] = {
      ...grilles[index],
      ...updates,
      dateModification: new Date().toISOString()
    }
    
    this.saveToLocalStorage(grilles)
    return true
  }

  // Supprimer une grille
  static deleteGrille(id: string): boolean {
    const grilles = this.getAllGrilles()
    const filteredGrilles = grilles.filter(grille => grille.id !== id)
    
    if (filteredGrilles.length === grilles.length) return false
    
    this.saveToLocalStorage(filteredGrilles)
    return true
  }

  // Sauvegarder dans le localStorage
  private static saveToLocalStorage(grilles: GrilleFacturation[]): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(grilles))
    } catch (error) {
      console.error('Erreur lors de la sauvegarde des grilles:', error)
    }
  }

  // Vider toutes les données (pour le développement)
  static clearAll(): void {
    localStorage.removeItem(this.STORAGE_KEY)
  }

  // Exporter les données en JSON
  static exportToJSON(): string {
    const grilles = this.getAllGrilles()
    return JSON.stringify(grilles, null, 2)
  }

  // Importer des données depuis JSON
  static importFromJSON(jsonData: string): boolean {
    try {
      const grilles = JSON.parse(jsonData) as GrilleFacturation[]
      
      // Validation basique
      if (!Array.isArray(grilles)) return false
      
      this.saveToLocalStorage(grilles)
      return true
    } catch (error) {
      console.error('Erreur lors de l\'importation des données:', error)
      return false
    }
  }

  // Afficher les données JSON dans la console pour débogage
  static logStoredData(): void {
    const grilles = this.getAllGrilles()
    console.group('📊 Données de facturation stockées')
    console.log('Nombre de grilles:', grilles.length)
    
    grilles.forEach((grille, index) => {
      console.group(`📋 Grille ${index + 1}: ${grille.id}`)
      console.log('📅 Date création:', grille.dateCreation)
      console.log('👤 Client:', grille.dossierInfo.client)
      console.log('🌍 Région:', grille.dossierInfo.region)
      console.log('💰 Total à facturer:', grille.totalAFacturer)
      console.log('📈 Marge globale:', grille.margeGlobale)
      
      console.group('📦 Données Débours')
      console.log('Tableau JSON:', JSON.stringify(grille.deboursData, null, 2))
      console.log('Nombre d\'items:', grille.deboursData.length)
      console.log('Total achat:', grille.totalDeboursAchat)
      console.log('Total vente:', grille.totalDeboursVente)
      console.groupEnd()
      
      console.group('🎯 Données Prestations')
      console.log('Tableau JSON:', JSON.stringify(grille.prestationData, null, 2))
      console.log('Nombre d\'items:', grille.prestationData.length)
      console.log('Total prestations:', grille.totalPrestations)
      console.groupEnd()
      
      console.groupEnd()
    })
    
    console.groupEnd()
  }

  // Obtenir les données formatées pour affichage par étapes
  static getDataBySteps(grilleId: string): {
    step1: { dossierInfo: any; title: string; fields: any[] }
    step2: { deboursData: any[]; summary: any }
    step3: { prestationData: any[]; summary: any }
    summary: { financials: any }
  } | null {
    const grille = this.getGrilleById(grilleId)
    if (!grille) return null

    return {
      step1: {
        dossierInfo: grille.dossierInfo,
        title: 'Informations du dossier',
        fields: [
          { key: 'numero', label: 'Numéro dossier', value: grille.dossierInfo.numero },
          { key: 'numeroQuotation', label: 'Numéro quotation', value: grille.dossierInfo.numeroQuotation },
          { key: 'typeDossier', label: 'Type dossier', value: grille.dossierInfo.typeDossier },
          { key: 'numeroCotationTender', label: 'Numéro cotation tender', value: grille.dossierInfo.numeroCotationTender },
          { key: 'region', label: 'Région', value: grille.dossierInfo.region },
          { key: 'serviceVendu', label: 'Service vendu', value: grille.dossierInfo.serviceVendu },
          { key: 'gestionnaireDossier', label: 'Gestionnaire', value: grille.dossierInfo.gestionnaireDossier },
          { key: 'dateOuverture', label: 'Date ouverture', value: grille.dossierInfo.dateOuverture },
          { key: 'devise', label: 'Devise', value: grille.dossierInfo.devise },
          { key: 'client', label: 'Client', value: grille.dossierInfo.client },
          { key: 'adresseClient', label: 'Adresse', value: grille.dossierInfo.adresseClient },
          { key: 'instructionFacturation', label: 'Instructions', value: grille.dossierInfo.instructionFacturation }
        ]
      },
      step2: {
        deboursData: grille.deboursData,
        summary: {
          totalItems: grille.deboursData.length,
          totalAchat: grille.totalDeboursAchat,
          totalVente: grille.totalDeboursVente,
          margeTotale: grille.totalDeboursVente - grille.totalDeboursAchat,
          categories: [...new Set(grille.deboursData.map(item => item.categorie))],
          uomTypes: [...new Set(grille.deboursData.map(item => item.uom))]
        }
      },
      step3: {
        prestationData: grille.prestationData,
        summary: {
          totalItems: grille.prestationData.length,
          totalPrestations: grille.totalPrestations,
          categories: [...new Set(grille.prestationData.map(item => item.categorie))],
          uomTypes: [...new Set(grille.prestationData.map(item => item.uom))],
          avgMarge: grille.prestationData.length > 0 
            ? grille.prestationData.reduce((sum, item) => sum + item.marge, 0) / grille.prestationData.length 
            : 0
        }
      },
      summary: {
        financials: {
          totalDeboursAchat: grille.totalDeboursAchat,
          totalDeboursVente: grille.totalDeboursVente,
          totalPrestations: grille.totalPrestations,
          totalAFacturer: grille.totalAFacturer,
          margeGlobale: grille.margeGlobale,
          pourcentageMarge: grille.pourcentageMarge,
          dateCreation: grille.dateCreation,
          dateModification: grille.dateModification
        }
      }
    }
  }

  // Exporter les données d'une grille spécifique en JSON
  static exportGrilleToJSON(grilleId: string): string | null {
    const grille = this.getGrilleById(grilleId)
    if (!grille) return null
    
    return JSON.stringify(grille, null, 2)
  }
}
