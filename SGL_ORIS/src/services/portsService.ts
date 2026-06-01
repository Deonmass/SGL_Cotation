import { supabase } from '../lib/supabase'

export interface Port {
  id?: number
  designation: string
  pays?: string
  ville?: string
  created_at?: string
  created_by?: string
}

export class PortsService {
  static async getAllPorts(): Promise<Port[]> {
    try {
      const { data, error } = await supabase
        .from('ports')
        .select('*')
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des ports:', error)
      throw error
    }
  }

  static async createPort(port: Omit<Port, 'id' | 'created_at'>): Promise<Port> {
    try {
      const { data, error } = await supabase
        .from('ports')
        .insert([{
          ...port,
          created_at: new Date().toISOString(),
          created_by: port.created_by || new Date().toISOString()
        }])
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création du port:', error)
      throw error
    }
  }

  static async updatePort(id: number, port: Partial<Port>): Promise<Port> {
    try {
      const { data, error } = await supabase
        .from('ports')
        .update({
          ...port,
          created_by: port.created_by || new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour du port:', error)
      throw error
    }
  }

  static async deletePort(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('ports')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression du port:', error)
      throw error
    }
  }

  static async searchPorts(searchTerm: string): Promise<Port[]> {
    try {
      const { data, error } = await supabase
        .from('ports')
        .select('*')
        .or(`designation.ilike.%${searchTerm}%,pays.ilike.%${searchTerm}%,ville.ilike.%${searchTerm}%`)
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des ports:', error)
      throw error
    }
  }
}
