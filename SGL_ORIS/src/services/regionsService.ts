import { supabase } from '../lib/supabase'

export interface Region {
  id?: number
  designation: string
  ville?: string
  adresse?: string
  created_at?: string
  created_by?: string
}

// Service pour gérer les opérations CRUD sur la table regions
export class RegionsService {
  // Récupérer toutes les régions
  static async getAllRegions(): Promise<Region[]> {
    try {
      const { data, error } = await supabase
        .from('regions')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des régions:', error)
      throw error
    }
  }

  // Récupérer une région par son ID
  static async getRegionById(id: number): Promise<Region | null> {
    try {
      const { data, error } = await supabase
        .from('regions')
        .select('*')
        .eq('id', id)
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la récupération de la région:', error)
      throw error
    }
  }

  // Créer une nouvelle région
  static async createRegion(region: Omit<Region, 'id' | 'created_at'>): Promise<Region> {
    try {
      const { data, error } = await supabase
        .from('regions')
        .insert([{
          ...region,
          created_at: new Date().toISOString(),
          created_by: new Date().toISOString()
        }])
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création de la région:', error)
      throw error
    }
  }

  // Mettre à jour une région
  static async updateRegion(id: number, region: Partial<Region>): Promise<Region> {
    try {
      const { data, error } = await supabase
        .from('regions')
        .update({
          ...region,
          created_by: region.created_by || new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la région:', error)
      throw error
    }
  }

  // Supprimer une région
  static async deleteRegion(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('regions')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression de la région:', error)
      throw error
    }
  }

  // Rechercher des régions par designation
  static async searchRegionsByDesignation(searchTerm: string): Promise<Region[]> {
    try {
      const { data, error } = await supabase
        .from('regions')
        .select('*')
        .ilike('designation', `%${searchTerm}%`)
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des régions:', error)
      throw error
    }
  }

  // Rechercher des régions par ville
  static async searchRegionsByVille(searchTerm: string): Promise<Region[]> {
    try {
      const { data, error } = await supabase
        .from('regions')
        .select('*')
        .ilike('ville', `%${searchTerm}%`)
        .order('ville', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des régions par ville:', error)
      throw error
    }
  }

  // Rechercher des régions par adresse
  static async searchRegionsByAdresse(searchTerm: string): Promise<Region[]> {
    try {
      const { data, error } = await supabase
        .from('regions')
        .select('*')
        .ilike('adresse', `%${searchTerm}%`)
        .order('adresse', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des régions par adresse:', error)
      throw error
    }
  }
}
