import { supabase } from '../lib/supabase'

export interface CompagnieAerienne {
  id?: number
  designation: string
  created_at?: string
  created_by?: string
}

export class CompagnieAerienneService {
  static async getAllCompagnieAerienne(): Promise<CompagnieAerienne[]> {
    try {
      const { data, error } = await supabase
        .from('compagnie_aerienne')
        .select('*')
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des compagnies aériennes:', error)
      throw error
    }
  }

  static async createCompagnieAerienne(compagnie: Omit<CompagnieAerienne, 'id' | 'created_at'>): Promise<CompagnieAerienne> {
    try {
      const { data, error } = await supabase
        .from('compagnie_aerienne')
        .insert([{
          ...compagnie,
          created_at: new Date().toISOString(),
          created_by: compagnie.created_by || ''
        }])
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création de la compagnie aérienne:', error)
      throw error
    }
  }

  static async updateCompagnieAerienne(id: number, compagnie: Partial<CompagnieAerienne>): Promise<CompagnieAerienne> {
    try {
      const { data, error } = await supabase
        .from('compagnie_aerienne')
        .update({
          ...compagnie,
          created_by: compagnie.created_by || ''
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la compagnie aérienne:', error)
      throw error
    }
  }

  static async deleteCompagnieAerienne(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('compagnie_aerienne')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression de la compagnie aérienne:', error)
      throw error
    }
  }

  static async searchCompagnieAerienne(searchTerm: string): Promise<CompagnieAerienne[]> {
    try {
      const { data, error } = await supabase
        .from('compagnie_aerienne')
        .select('*')
        .ilike('designation', `%${searchTerm}%`)
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des compagnies aériennes:', error)
      throw error
    }
  }
}
