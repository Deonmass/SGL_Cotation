import { supabase } from '../lib/supabase'

export interface Service {
  id?: number
  code: string
  name: string
  created_at?: string
  created_by?: string
}

// Service pour gérer les opérations CRUD sur la table services
export class ServicesService {
  // Récupérer tous les services
  static async getAllServices(): Promise<Service[]> {
    try {
      const { data, error } = await supabase
        .from('services')
        .select('*')
        .order('code', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des services:', error)
      throw error
    }
  }

  // Récupérer un service par son ID
  static async getServiceById(id: number): Promise<Service | null> {
    try {
      const { data, error } = await supabase
        .from('services')
        .select('*')
        .eq('id', id)
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la récupération du service:', error)
      throw error
    }
  }

  // Récupérer un service par son code
  static async getServiceByCode(code: string): Promise<Service | null> {
    try {
      const { data, error } = await supabase
        .from('services')
        .select('*')
        .eq('code', code)
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la récupération du service par code:', error)
      throw error
    }
  }

  // Créer un nouveau service
  static async createService(service: Omit<Service, 'id' | 'created_at'>): Promise<Service> {
    try {
      const { data, error } = await supabase
        .from('services')
        .insert([{
          ...service,
          created_at: new Date().toISOString(),
          created_by: service.created_by || new Date().toISOString()
        }])
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création du service:', error)
      throw error
    }
  }

  // Mettre à jour un service
  static async updateService(id: number, service: Partial<Service>): Promise<Service> {
    try {
      const { data, error } = await supabase
        .from('services')
        .update({
          ...service,
          created_by: service.created_by || new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour du service:', error)
      throw error
    }
  }

  // Supprimer un service
  static async deleteService(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('services')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression du service:', error)
      throw error
    }
  }

  // Rechercher des services par code
  static async searchServicesByCode(searchTerm: string): Promise<Service[]> {
    try {
      const { data, error } = await supabase
        .from('services')
        .select('*')
        .ilike('code', `%${searchTerm}%`)
        .order('code', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des services:', error)
      throw error
    }
  }

  // Rechercher des services par nom
  static async searchServicesByName(searchTerm: string): Promise<Service[]> {
    try {
      const { data, error } = await supabase
        .from('services')
        .select('*')
        .ilike('name', `%${searchTerm}%`)
        .order('name', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des services par nom:', error)
      throw error
    }
  }

  // Vérifier si un code existe déjà
  static async checkCodeExists(code: string, excludeId?: number): Promise<boolean> {
    try {
      let query = supabase
        .from('services')
        .select('id')
        .eq('code', code)

      if (excludeId) {
        query = query.neq('id', excludeId)
      }

      const { data, error } = await query

      if (error) throw error
      return (data && data.length > 0) || false
    } catch (error) {
      console.error('Erreur lors de la vérification du code:', error)
      throw error
    }
  }
}
