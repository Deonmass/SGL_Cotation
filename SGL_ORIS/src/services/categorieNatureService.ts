import { supabase } from '../lib/supabase'

export interface CategorieNature {
  id?: number
  nature: string
  created_at?: string
  created_by?: string
}

// Service pour gérer les opérations CRUD sur la table categorie_nature
export class CategorieNatureService {
  // Récupérer toutes les catégories de nature
  static async getAllCategories(): Promise<CategorieNature[]> {
    try {
      const { data, error } = await supabase
        .from('categorie_nature')
        .select('*')
        .order('nature', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des catégories de nature:', error)
      throw error
    }
  }

  // Récupérer une catégorie par son ID
  static async getCategorieById(id: number): Promise<CategorieNature | null> {
    try {
      const { data, error } = await supabase
        .from('categorie_nature')
        .select('*')
        .eq('id', id)
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la récupération de la catégorie de nature:', error)
      throw error
    }
  }

  // Créer une nouvelle catégorie de nature
  static async createCategorie(categorie: Omit<CategorieNature, 'id' | 'created_at'>): Promise<CategorieNature> {
    try {
      const { data, error } = await supabase
        .from('categorie_nature')
        .insert([{
          ...categorie,
          created_at: new Date().toISOString(),
          created_by: new Date().toISOString()
        }])
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création de la catégorie de nature:', error)
      throw error
    }
  }

  // Mettre à jour une catégorie de nature
  static async updateCategorie(id: number, categorie: Partial<CategorieNature>): Promise<CategorieNature> {
    try {
      const { data, error } = await supabase
        .from('categorie_nature')
        .update({
          ...categorie,
          created_by: categorie.created_by || new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la catégorie de nature:', error)
      throw error
    }
  }

  // Supprimer une catégorie de nature
  static async deleteCategorie(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('categorie_nature')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression de la catégorie de nature:', error)
      throw error
    }
  }

  // Rechercher des catégories par nature
  static async searchCategoriesByNature(searchTerm: string): Promise<CategorieNature[]> {
    try {
      const { data, error } = await supabase
        .from('categorie_nature')
        .select('*')
        .ilike('nature', `%${searchTerm}%`)
        .order('nature', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des catégories de nature:', error)
      throw error
    }
  }
}
