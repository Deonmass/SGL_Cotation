import { supabase } from '../lib/supabase'

export interface Transporteur {
  id?: number
  designation: string
  created_at?: string
  created_by?: string
}

export class TransporteursService {
  static async getAllTransporteurs(): Promise<Transporteur[]> {
    try {
      const { data, error } = await supabase
        .from('transporteurs')
        .select('*')
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des transporteurs:', error)
      throw error
    }
  }

  static async createTransporteur(transporteur: Omit<Transporteur, 'id' | 'created_at'>): Promise<Transporteur> {
    try {
      const { data, error } = await supabase
        .from('transporteurs')
        .insert([{
          ...transporteur,
          created_at: new Date().toISOString(),
          created_by: transporteur.created_by || ''
        }])
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création du transporteur:', error)
      throw error
    }
  }

  static async updateTransporteur(id: number, transporteur: Partial<Transporteur>): Promise<Transporteur> {
    try {
      const { data, error } = await supabase
        .from('transporteurs')
        .update({
          ...transporteur,
          created_by: transporteur.created_by || ''
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour du transporteur:', error)
      throw error
    }
  }

  static async deleteTransporteur(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('transporteurs')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression du transporteur:', error)
      throw error
    }
  }

  static async searchTransporteurs(searchTerm: string): Promise<Transporteur[]> {
    try {
      const { data, error } = await supabase
        .from('transporteurs')
        .select('*')
        .ilike('designation', `%${searchTerm}%`)
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des transporteurs:', error)
      throw error
    }
  }
}
