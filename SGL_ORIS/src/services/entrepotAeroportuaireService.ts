import { supabase } from '../lib/supabase'

export interface EntrepotAeroportuaire {
  id?: number
  designation: string
  created_at?: string
  created_by?: string
}

export class EntrepotAeroportuaireService {
  static async getAllEntrepotAeroportuaire(): Promise<EntrepotAeroportuaire[]> {
    try {
      const { data, error } = await supabase
        .from('entrepot_aeroportuaire')
        .select('*')
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des entrepôts aéroportuaires:', error)
      throw error
    }
  }

  static async createEntrepotAeroportuaire(entrepot: Omit<EntrepotAeroportuaire, 'id' | 'created_at'>): Promise<EntrepotAeroportuaire> {
    try {
      const { data, error } = await supabase
        .from('entrepot_aeroportuaire')
        .insert([{
          ...entrepot,
          created_at: new Date().toISOString(),
          created_by: entrepot.created_by || ''
        }])
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création de l\'entrepôt aéroportuaire:', error)
      throw error
    }
  }

  static async updateEntrepotAeroportuaire(id: number, entrepot: Partial<EntrepotAeroportuaire>): Promise<EntrepotAeroportuaire> {
    try {
      const { data, error } = await supabase
        .from('entrepot_aeroportuaire')
        .update({
          ...entrepot,
          created_by: entrepot.created_by || ''
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour de l\'entrepôt aéroportuaire:', error)
      throw error
    }
  }

  static async deleteEntrepotAeroportuaire(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('entrepot_aeroportuaire')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression de l\'entrepôt aéroportuaire:', error)
      throw error
    }
  }

  static async searchEntrepotAeroportuaire(searchTerm: string): Promise<EntrepotAeroportuaire[]> {
    try {
      const { data, error } = await supabase
        .from('entrepot_aeroportuaire')
        .select('*')
        .ilike('designation', `%${searchTerm}%`)
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des entrepôts aéroportuaires:', error)
      throw error
    }
  }
}
