import { supabase } from '../lib/supabase'
import { UOM } from './uomService'

export interface Libelle {
  id: number
  charge: string
  charge_eng?: string
  uom: string
  Categorie?: string
  montant_achat: number
  montant_vente: number
  mode_transport?: string
  mouvement: string
  created_at?: string
  created_by?: string
  updated_at?: string
}

export interface CreateLibelleRequest {
  charge: string
  charge_eng?: string
  uom: string
  Categorie?: string
  montant_achat: number
  montant_vente: number
  mode_transport?: string
  mouvement: string
  created_by?: string
}

export interface UpdateLibelleRequest {
  charge: string
  charge_eng?: string
  uom: string
  Categorie?: string
  montant_achat: number
  montant_vente: number
  mode_transport?: string
  mouvement: string
}

class LibelleService {
  static async getAllLibelles(): Promise<Libelle[]> {
    try {
      const { data, error } = await supabase
        .from('libelle')
        .select('*')
        .order('id', { ascending: true })

      if (error) {
        console.error('Erreur lors de la récupération des libellés:', error)
        throw new Error(error.message)
      }

      console.log('Libellés chargés:', data)
      return data || []
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async getLibelleById(id: number): Promise<Libelle | null> {
    try {
      const { data, error } = await supabase
        .from('libelle')
        .select('*')
        .eq('id', id)
        .single()

      if (error) {
        console.error('Erreur lors de la récupération du libellé:', error)
        throw new Error(error.message)
      }

      return data || null
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async createLibelle(libelle: CreateLibelleRequest): Promise<Libelle> {
    try {
      const { data, error } = await supabase
        .from('libelle')
        .insert([{
          ...libelle,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }])
        .select('*')
        .single()

      if (error) {
        console.error('Erreur lors de la création du libellé:', error)
        throw new Error(error.message)
      }

      if (!data) {
        throw new Error('Erreur lors de la création du libellé: aucune donnée retournée')
      }

      console.log('Libellé créé:', data)
      return data
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async updateLibelle(id: number, libelle: UpdateLibelleRequest): Promise<Libelle> {
    try {
      const { data, error } = await supabase
        .from('libelle')
        .update({
          ...libelle,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select('*')
        .single()

      if (error) {
        console.error('Erreur lors de la mise à jour du libellé:', error)
        throw new Error(error.message)
      }

      if (!data) {
        throw new Error('Erreur lors de la mise à jour du libellé: aucune donnée retournée')
      }

      console.log('Libellé mis à jour:', data)
      return data
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async deleteLibelle(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('libelle')
        .delete()
        .eq('id', id)

      if (error) {
        console.error('Erreur lors de la suppression du libellé:', error)
        throw new Error(error.message)
      }
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async searchLibelles(searchTerm: string): Promise<Libelle[]> {
    try {
      const { data, error } = await supabase
        .from('libelle')
        .select('*')
        .or(`charge.ilike.%${searchTerm}%`)
        .or(`charge_eng.ilike.%${searchTerm}%`)
        .or(`mode_transport.ilike.%${searchTerm}%`)
        .or(`mouvement.ilike.%${searchTerm}%`)
        .or(`uom.ilike.%${searchTerm}%`)
        .or(`Categorie.ilike.%${searchTerm}%`)
        .order('id', { ascending: true })

      if (error) {
        console.error('Erreur lors de la recherche des libellés:', error)
        throw new Error(error.message)
      }

      return data || []
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async getUOMs(): Promise<UOM[]> {
    try {
      const { data, error } = await supabase
        .from('uom')
        .select('*')
        .order('id', { ascending: true })

      if (error) {
        console.error('Erreur lors de la récupération des UOM:', error)
        throw new Error(error.message)
      }

      return data || []
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }
}

export { LibelleService }
