import { supabase } from '../lib/supabase'

export interface Client {
  id?: string
  nom: string
  pays_sige?: string
  categorie?: string
  statut?: boolean
  adresse_facturation?: string
  created_at?: string
  updated_at?: string
}

// Service pour gérer les opérations CRUD sur la table clients
export class ClientsService {
  // Récupérer tous les clients
  static async getAllClients(): Promise<Client[]> {
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .order('nom', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des clients:', error)
      throw error
    }
  }

  // Récupérer un client par son ID
  static async getClientById(id: string): Promise<Client | null> {
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .eq('id', id)
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la récupération du client:', error)
      throw error
    }
  }

  // Créer un nouveau client
  static async createClient(client: Omit<Client, 'id' | 'created_at' | 'updated_at'>): Promise<Client> {
    try {
      const { data, error } = await supabase
        .from('clients')
        .insert([{
          ...client,
          id: crypto.randomUUID(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }])
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création du client:', error)
      throw error
    }
  }

  // Mettre à jour un client
  static async updateClient(id: string, client: Partial<Client>): Promise<Client> {
    try {
      const { data, error } = await supabase
        .from('clients')
        .update({
          ...client,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour du client:', error)
      throw error
    }
  }

  // Supprimer un client
  static async deleteClient(id: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('clients')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression du client:', error)
      throw error
    }
  }

  // Rechercher des clients par nom
  static async searchClientsByNom(searchTerm: string): Promise<Client[]> {
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .ilike('nom', `%${searchTerm}%`)
        .order('nom', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des clients:', error)
      throw error
    }
  }

  // Rechercher des clients par pays
  static async searchClientsByPays(searchTerm: string): Promise<Client[]> {
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .ilike('pays_sige', `%${searchTerm}%`)
        .order('pays_sige', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des clients par pays:', error)
      throw error
    }
  }

  // Récupérer les clients actifs uniquement
  static async getActiveClients(): Promise<Client[]> {
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .eq('statut', true)
        .order('nom', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des clients actifs:', error)
      throw error
    }
  }
}
