import { supabase } from '../lib/supabase'

export interface ShippingDocument {
  id?: number
  designation: string
  mode_transport?: string
  created_at?: string
  created_by?: string
}

export class ShippingDocumentsService {
  static async getAllShippingDocuments(): Promise<ShippingDocument[]> {
    try {
      const { data, error } = await supabase
        .from('shipping_documents')
        .select('*')
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la récupération des shipping documents:', error)
      throw error
    }
  }

  static async createShippingDocument(shippingDoc: Omit<ShippingDocument, 'id' | 'created_at'>): Promise<ShippingDocument> {
    try {
      const { insertShippingDocuments } = await import('./shippingDocumentsInsert')
      const mode = String(shippingDoc.mode_transport || '').trim()
      if (!mode) throw new Error('mode_transport requis')
      const { inserted, ids } = await insertShippingDocuments([{
        designation: String(shippingDoc.designation || '').trim(),
        mode_transport: mode,
        created_by: shippingDoc.created_by || null,
      }])
      if (inserted === 0) {
        const { data: existing, error: findErr } = await supabase
          .from('shipping_documents')
          .select('*')
          .ilike('designation', String(shippingDoc.designation || '').trim())
          .eq('mode_transport', mode)
          .limit(1)
          .maybeSingle()
        if (findErr) throw findErr
        if (existing) return existing as ShippingDocument
        throw new Error('Document déjà existant ou insertion impossible')
      }
      const { data, error } = await supabase
        .from('shipping_documents')
        .select('*')
        .eq('id', ids[0])
        .single()
      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la création du shipping document:', error)
      throw error
    }
  }

  static async updateShippingDocument(id: number, shippingDoc: Partial<ShippingDocument>): Promise<ShippingDocument> {
    try {
      const { data, error } = await supabase
        .from('shipping_documents')
        .update({
          ...shippingDoc,
          created_by: shippingDoc.created_by || ''
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Erreur lors de la mise à jour du shipping document:', error)
      throw error
    }
  }

  static async deleteShippingDocument(id: number): Promise<void> {
    try {
      const { error } = await supabase
        .from('shipping_documents')
        .delete()
        .eq('id', id)

      if (error) throw error
    } catch (error) {
      console.error('Erreur lors de la suppression du shipping document:', error)
      throw error
    }
  }

  static async searchShippingDocuments(searchTerm: string): Promise<ShippingDocument[]> {
    try {
      const { data, error } = await supabase
        .from('shipping_documents')
        .select('*')
        .or(`designation.ilike.%${searchTerm}%,mode_transport.ilike.%${searchTerm}%`)
        .order('designation', { ascending: true })

      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erreur lors de la recherche des shipping documents:', error)
      throw error
    }
  }
}
