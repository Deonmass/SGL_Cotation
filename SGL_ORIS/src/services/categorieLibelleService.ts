import { supabase } from '../lib/supabase'

export interface CategorieLibelle {
  id: number
  categorie: string
  created_at?: string
  created_by?: string
  updated_at?: string
}

export interface CreateCategorieLibelleRequest {
  categorie: string
  created_by?: string
}

export interface UpdateCategorieLibelleRequest {
  categorie: string
}

class CategorieLibelleService {
  static async getAllCategories(): Promise<CategorieLibelle[]> {
    try {
      const { data, error } = await supabase
        .from('categorie_libelle')
        .select('*')
        .order('id', { ascending: true })

      if (error) {
        console.error('Erreur lors de la récupération des catégories:', error)
        throw new Error(error.message)
      }

      console.log('Catégories chargées:', data)
      return data || []
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async getCategorieById(id: number): Promise<CategorieLibelle | null> {
    try {
      const { data, error } = await supabase
        .from('categorie_libelle')
        .select('*')
        .eq('id', id)
        .single()

      if (error) {
        console.error('Erreur lors de la récupération de la catégorie:', error)
        throw new Error(error.message)
      }

      return data || null
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async createCategorie(categorie: CreateCategorieLibelleRequest): Promise<CategorieLibelle> {
    try {
      const { data, error } = await supabase
        .from('categorie_libelle')
        .insert([{
          ...categorie,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }])
        .select()
        .single()

      if (error) {
        console.error('Erreur lors de la création de la catégorie:', error)
        throw new Error(error.message)
      }

      if (!data) {
        throw new Error('Erreur lors de la création de la catégorie: aucune donnée retournée')
      }

      return data
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async updateCategorie(id: number, categorie: UpdateCategorieLibelleRequest): Promise<CategorieLibelle> {
    try {
      const { data, error } = await supabase
        .from('categorie_libelle')
        .update({
          ...categorie,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single()

      if (error) {
        console.error('Erreur lors de la mise à jour de la catégorie:', error)
        throw new Error(error.message)
      }

      if (!data) {
        throw new Error('Erreur lors de la mise à jour de la catégorie: aucune donnée retournée')
      }

      return data
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async deleteCategorie(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('categorie_libelle')
        .delete()
        .eq('id', id)

      if (error) {
        console.error('Erreur lors de la suppression de la catégorie:', error)
        throw new Error(error.message)
      }
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async searchCategories(searchTerm: string): Promise<CategorieLibelle[]> {
    try {
      const { data, error } = await supabase
        .from('categorie_libelle')
        .select('*')
        .ilike('categorie', `%${searchTerm}%`)
        .order('id', { ascending: true })

      if (error) {
        console.error('Erreur lors de la recherche des catégories:', error)
        throw new Error(error.message)
      }

      return data || []
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }

  static async checkDuplicateCategorie(categorie: string, excludeId?: number): Promise<boolean> {
    try {
      let query = supabase
        .from('categorie_libelle')
        .select('id')
        .ilike('categorie', categorie)

      if (excludeId) {
        query = query.neq('id', excludeId)
      }

      const { data, error } = await query

      if (error) {
        console.error('Erreur lors de la vérification du doublon:', error)
        throw new Error(error.message)
      }

      return (data && data.length > 0) || false
    } catch (error) {
      console.error('Erreur inattendue:', error)
      throw error
    }
  }
}

export { CategorieLibelleService }
