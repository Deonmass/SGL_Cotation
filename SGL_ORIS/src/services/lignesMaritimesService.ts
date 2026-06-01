import { supabase } from '../lib/supabase'

export interface LigneMaritime {
  id?: number
  designation: string
  created_at?: string
  created_by?: string
}

export class LignesMaritimesService {
  static async getAllLignesMaritimes(): Promise<LigneMaritime[]> {
    try {
      const { data, error } = await supabase
        .from('lignes_maritimes')
        .select('*')
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des lignes maritimes:', error)
      throw error
    }
  }

  static async createLigneMaritime(ligne: Omit<LigneMaritime, 'id' | 'created_at'>): Promise<LigneMaritime> {
    try {
      const { data, error } = await supabase
        .from('lignes_maritimes')
        .insert([{
          ...ligne,
          created_at: new Date().toISOString(),
          created_by: ligne.created_by || ''
        }])
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création de la ligne maritime:', error)
      throw error
    }
  }

  static async updateLigneMaritime(id: number, ligne: Partial<LigneMaritime>): Promise<LigneMaritime> {
    try {
      const { data, error } = await supabase
        .from('lignes_maritimes')
        .update({
          ...ligne,
          created_by: ligne.created_by || ''
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la ligne maritime:', error)
      throw error
    }
  }

  static async deleteLigneMaritime(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('lignes_maritimes')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression de la ligne maritime:', error)
      throw error
    }
  }

  static async searchLignesMaritimes(searchTerm: string): Promise<LigneMaritime[]> {
    try {
      const { data, error } = await supabase
        .from('lignes_maritimes')
        .select('*')
        .ilike('designation', `%${searchTerm}%`)
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des lignes maritimes:', error)
      throw error
    }
  }
}
