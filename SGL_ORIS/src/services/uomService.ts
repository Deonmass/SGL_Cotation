import { supabase } from '../lib/supabase'

export interface UOM {
  id: number
  uom: string
  symbole: string
  created_at?: string
  created_by?: string
  updated_at?: string
}

export interface CreateUOMRequest {
  uom: string
  symbole: string
  created_by?: string
}

export interface UpdateUOMRequest {
  uom: string
  symbole: string
}

class UOMService {
  static async getAllUOM(): Promise<UOM[]> {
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

  static async getUOMById(id: number): Promise<UOM | null> {
    try {
      const { data, error } = await supabase
        .from('uom')
        .select('*')
        .eq('id', id)
        .single()

      if (error) {
        console.error('Erreur lors de la récupération du UOM:', error)
        throw new Error(error.message)
      }

      return data || null
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async createUOM(uom: CreateUOMRequest): Promise<UOM> {
    try {
      const { data, error } = await supabase
        .from('uom')
        .insert([{
          ...uom,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }])
        .select()
        .single()

      if (error) {
        console.error('Erreur lors de la création du UOM:', error)
        throw new Error(error.message)
      }

      if (!data) {
        throw new Error('Erreur lors de la création du UOM: aucune donnée retournée')
      }

      return data
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async updateUOM(id: number, uom: UpdateUOMRequest): Promise<UOM> {
    try {
      const { data, error } = await supabase
        .from('uom')
        .update({
          ...uom,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single()

      if (error) {
        console.error('Erreur lors de la mise à jour du UOM:', error)
        throw new Error(error.message)
      }

      if (!data) {
        throw new Error('Erreur lors de la mise à jour du UOM: aucune donnée retournée')
      }

      return data
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async deleteUOM(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('uom')
        .delete()
        .eq('id', id)

      if (error) {
        console.error('Erreur lors de la suppression du UOM:', error)
        throw new Error(error.message)
      }
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async searchUOM(searchTerm: string): Promise<UOM[]> {
    try {
      const { data, error } = await supabase
        .from('uom')
        .select('*')
        .or(`uom.ilike.%${searchTerm}%`)
        .or(`symbole.ilike.%${searchTerm}%`)
        .order('id', { ascending: true })

      if (error) {
        console.error('Erreur lors de la recherche des UOM:', error)
        throw new Error(error.message)
      }

      return data || []
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async checkDuplicateUOM(uom: string, symbole: string, excludeId?: number): Promise<{ uom: boolean; symbole: boolean }> {
    try {
      let query = supabase
        .from('uom')
        .select('uom, symbole')

      // Vérifier les doublons en excluant l'ID actuel (pour les mises à jour)
      if (excludeId) {
        query = query.neq('id', excludeId)
      }

      const { data: uomData, error: uomError } = await query

      if (uomError) {
        console.error('Erreur lors de la vérification des doublons UOM:', uomError)
        throw new Error(uomError.message)
      }

      const duplicateUOM = uomData?.some(item => 
        item.uom.toLowerCase() === uom.toLowerCase()
      ) || false

      const duplicateSymbole = uomData?.some(item => 
        item.symbole.toLowerCase() === symbole.toLowerCase()
      ) || false

      return {
        uom: duplicateUOM,
        symbole: duplicateSymbole
      }
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }
}

export { UOMService }
