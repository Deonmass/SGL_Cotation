import { supabase } from '../lib/supabase'
import { PointsEntreeService, PointEntree } from './pointsEntreeService'

export interface BureauDouane {
  id?: number
  designation: string
  point_entree?: number
  designation_point_entree?: string // Garder pour compatibilité temporaire
  mode_transport?: string
  created_at?: string
  created_by?: string
}

export class BureauDouaneService {
  static async getAllBureauDouane(): Promise<BureauDouane[]> {
    try {
      const { data, error } = await supabase
        .from('bureau_douane')
        .select('*')
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des bureaux de douane:', error)
      throw error
    }
  }

  static async createBureauDouane(bureauDouane: Omit<BureauDouane, 'id' | 'created_at'>): Promise<BureauDouane> {
    try {
      const { data, error } = await supabase
        .from('bureau_douane')
        .insert([{
          ...bureauDouane,
          created_at: new Date().toISOString(),
          created_by: bureauDouane.created_by || new Date().toISOString()
        }])
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création du bureau de douane:', error)
      throw error
    }
  }

  static async updateBureauDouane(id: number, bureauDouane: Partial<BureauDouane>): Promise<BureauDouane> {
    try {
      const { data, error } = await supabase
        .from('bureau_douane')
        .update({
          ...bureauDouane,
          created_by: bureauDouane.created_by || new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour du bureau de douane:', error)
      throw error
    }
  }

  static async deleteBureauDouane(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('bureau_douane')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression du bureau de douane:', error)
      throw error
    }
  }

  static async searchBureauDouane(searchTerm: string): Promise<BureauDouane[]> {
    try {
      const { data, error } = await supabase
        .from('bureau_douane')
        .select('*')
        .or(`designation.ilike.%${searchTerm}%,designation_point_entree.ilike.%${searchTerm}%,mode_transport.ilike.%${searchTerm}%`)
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des bureaux de douane:', error)
      throw error
    }
  }

  static async getPointsEntreeForSelect(): Promise<PointEntree[]> {
    try {
      const pointsEntree = await PointsEntreeService.getAllPointsEntree()
      return pointsEntree
    } catch (error) {
      console.error('Erreur lors de la récupération des points d\'entrée pour le select:', error)
      throw error
    }
  }
}
