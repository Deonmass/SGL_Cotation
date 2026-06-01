import { supabase } from '../lib/supabase'

export interface PointEntree {
  id?: number
  designation: string
  ville?: string
  created_at?: string
  created_by?: string
}

export class PointsEntreeService {
  static async getAllPointsEntree(): Promise<PointEntree[]> {
    try {
      const { data, error } = await supabase
        .from('points_entree')
        .select('*')
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des points d\'entrée:', error)
      throw error
    }
  }

  static async createPointEntree(pointEntree: Omit<PointEntree, 'id' | 'created_at'>): Promise<PointEntree> {
    try {
      const { data, error } = await supabase
        .from('points_entree')
        .insert([{
          ...pointEntree,
          created_at: new Date().toISOString(),
          created_by: pointEntree.created_by || new Date().toISOString()
        }])
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création du point d\'entrée:', error)
      throw error
    }
  }

  static async updatePointEntree(id: number, pointEntree: Partial<PointEntree>): Promise<PointEntree> {
    try {
      const { data, error } = await supabase
        .from('points_entree')
        .update({
          ...pointEntree,
          created_by: pointEntree.created_by || new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour du point d\'entrée:', error)
      throw error
    }
  }

  static async deletePointEntree(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('points_entree')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression du point d\'entrée:', error)
      throw error
    }
  }

  static async searchPointsEntree(searchTerm: string): Promise<PointEntree[]> {
    try {
      const { data, error } = await supabase
        .from('points_entree')
        .select('*')
        .or(`designation.ilike.%${searchTerm}%,ville.ilike.%${searchTerm}%`)
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des points d\'entrée:', error)
      throw error
    }
  }
}
