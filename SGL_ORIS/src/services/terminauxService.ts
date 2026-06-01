import { supabase } from '../lib/supabase'

export interface Terminal {
  id?: number
  designation: string
  created_at?: string
  created_by?: string
}

export class TerminauxService {
  static async getAllTerminaux(): Promise<Terminal[]> {
    try {
      const { data, error } = await supabase
        .from('terminaux')
        .select('*')
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des terminaux:', error)
      throw error
    }
  }

  static async createTerminal(terminal: Omit<Terminal, 'id' | 'created_at'>): Promise<Terminal> {
    try {
      const { data, error } = await supabase
        .from('terminaux')
        .insert([{
          ...terminal,
          created_at: new Date().toISOString(),
          created_by: terminal.created_by || ''
        }])
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création du terminal:', error)
      throw error
    }
  }

  static async updateTerminal(id: number, terminal: Partial<Terminal>): Promise<Terminal> {
    try {
      const { data, error } = await supabase
        .from('terminaux')
        .update({
          ...terminal,
          created_by: terminal.created_by || ''
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour du terminal:', error)
      throw error
    }
  }

  static async deleteTerminal(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('terminaux')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression du terminal:', error)
      throw error
    }
  }

  static async searchTerminaux(searchTerm: string): Promise<Terminal[]> {
    try {
      const { data, error } = await supabase
        .from('terminaux')
        .select('*')
        .ilike('designation', `%${searchTerm}%`)
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des terminaux:', error)
      throw error
    }
  }
}
