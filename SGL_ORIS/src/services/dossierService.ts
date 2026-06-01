import { supabase } from '../lib/supabase'
import { grilleFacturationService } from './grilleFacturationService'

export interface Dossier {
  ID?: number
  "Numero dossier": string
  "Numéro de grille": string
  "date ouverture": string
  "Date début estimé des opérations": string
  "date preadvise"?: string | null
  ETA?: string | null
  ATA?: string | null
  "Scope of work": string
  "Mode de transport:": string
  "Type de transport maritime"?: string
  "details cargo": string // JSON
  documentation: string // JSON
  "Informations expéditeur": string // JSON
  "Informations destinataire": string // JSON
  "Information du fournisseur": string // JSON
  "Planning et coordination": string // JSON
}

export const DossierService = {
  // Créer un nouveau dossier
  async createDossier(dossierData: Omit<Dossier, 'ID'>) {
    try {
      console.log('🔗 DossierService.createDossier appelé avec:', dossierData)
      console.log('🔗 URL Supabase:', import.meta.env.VITE_SUPABASE_URL)
      console.log('🔗 Clé Supabase présente:', !!import.meta.env.VITE_SUPABASE_ANON_KEY)
      
      const { data, error } = await supabase
        .from('dossier')
        .insert([dossierData])
        .select()

      console.log('📥 Réponse Supabase - data:', data)
      console.log('📥 Réponse Supabase - error:', error)

      if (error) {
        console.error('❌ Erreur Supabase détaillée:', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        })
        throw error
      }
      
      console.log('✅ Dossier créé avec succès, ID:', data?.[0]?.ID)
      return data?.[0]
    } catch (error) {
      console.error('❌ Erreur lors de la création du dossier:', error)
      throw error
    }
  },

  // Mettre à jour un dossier
  async updateDossier(id: number, updates: Partial<Dossier>) {
    try {
      const { data, error } = await supabase
        .from('dossier')
        .update(updates)
        .eq('ID', id)
        .select()

      if (error) throw error
      return data?.[0]
    } catch (error) {
      console.error('Erreur lors de la mise à jour du dossier:', error)
      throw error
    }
  },

  // Récupérer un dossier par numéro
  async getDossierByNumero(numeroDossier: string) {
    try {
      const { data, error } = await supabase
        .from('dossier')
        .select('*')
        .eq('"Numero dossier"', numeroDossier)
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la récupération du dossier:', error)
      throw error
    }
  },

  // Récupérer tous les dossiers
  async getAllDossiers() {
    try {
      const { data, error } = await supabase
        .from('dossier')
        .select('*')
        .order('ID', { ascending: false })

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la récupération des dossiers:', error)
      throw error
    }
  },

  // Récupérer tous les dossiers avec les données de la grille associée
  async getAllDossiersWithGrille(region?: string, year?: string) {
    try {
      // Récupérer tous les dossiers
      let query = supabase
        .from('dossier')
        .select('*')
        .order('ID', { ascending: false })

      // Si une région est spécifiée, filtrer par région via la grille
      if (region && region !== '') {
        // D'abord récupérer les codes de grille pour cette région
        const { data: grillesByRegion, error: grillesError } = await supabase
          .from('grille_facturation')
          .select('code')
          .eq('bureau', region)
          .order('created_at', { ascending: false })

        if (grillesError) {
          console.warn('Erreur lors de la récupération des grilles par région:', grillesError)
        }

        // Ensuite filtrer les dossiers par ces codes de grille
        if (grillesByRegion && grillesByRegion.length > 0) {
          const grilleCodes = grillesByRegion.map(g => g.code)
          query = query.in('"Numéro de grille"', grilleCodes)
        } else {
          // Si aucune grille trouvée pour cette région, retourner vide
          return []
        }
      }

      // Si une année est spécifiée et différente de "Tout", filtrer par année
      if (year && year !== '' && year !== 'Tout') {
        // Filtrer les dossiers par année de création
        const yearStart = new Date(parseInt(year), 0, 1).toISOString()
        const yearEnd = new Date(parseInt(year), 11, 31, 23, 59, 59, 999).toISOString()
        query = query.gte('"date ouverture"', yearStart).lte('"date ouverture"', yearEnd)
      }

      const { data: dossiers, error: dossiersError } = await query

      if (dossiersError) throw dossiersError

      // Pour chaque dossier, récupérer les données de la grille si numéro de grille existe
      const dossiersWithGrille = await Promise.all(
        dossiers.map(async (dossier) => {
          let grilleData = null
          
          if (dossier["Numéro de grille"]) {
            try {
              grilleData = await grilleFacturationService.getGrilleByCode(dossier["Numéro de grille"])
            } catch (error) {
              console.warn(`Erreur lors de la récupération de la grille ${dossier["Numéro de grille"]}:`, error)
            }
          }

          return {
            ...dossier,
            grilleData
          }
        })
      )

      return dossiersWithGrille
    } catch (error) {
      console.error('Erreur lors de la récupération des dossiers avec grille:', error)
      throw error
    }
  },

  // Supprimer un dossier
  async deleteDossier(id: number) {
    try {
      const { error } = await supabase
        .from('dossier')
        .delete()
        .eq('ID', id)

      if (error) throw error
      return true
    } catch (error) {
      console.error('Erreur lors de la suppression du dossier:', error)
      throw error
    }
  }
}
