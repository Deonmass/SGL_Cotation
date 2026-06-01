import { supabase } from '../lib/supabase'

export interface GrilleFacturation {
  id?: number
  code: string
  type_source: 'Cotation' | 'Tender'
  reference_source: string
  po_number: string
  bureau: string
  devise: string
  service_vendu: string
  gestionnaire_dossier: string
  nature: string
  categorie_nature: string
  mouvement: string
  client: string
  fournisseur: string
  provenance: string
  destination: string
  transporteur: string
  statut: string
  priorite: string
  date_arrivee: string
  instruction_facturation: string
  debours: any[]
  prestations: any[]
  validation_commercial?: string | null
  validation_operation?: string | null
  validation_finances?: string | null
  validation_dg?: string | null
  created_at?: string
  updated_at?: string
  hasfile?: string | null | undefined // Peut contenir le numéro du dossier
}

class GrilleFacturationService {
  async createGrille(grille: Omit<GrilleFacturation, 'id' | 'created_at' | 'updated_at'>): Promise<GrilleFacturation> {
    const { data, error } = await supabase
      .from('grille_facturation')
      .insert({
        ...grille,
        debours: JSON.stringify(grille.debours),
        prestations: JSON.stringify(grille.prestations),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single()

    if (error) {
      throw new Error(`Erreur lors de la création de la grille: ${error.message}`)
    }

    return data
  }

  async updateGrille(id: number, grille: Partial<GrilleFacturation>): Promise<GrilleFacturation> {
    const updateData: any = {
      ...grille,
      updated_at: new Date().toISOString()
    }

    // Convertir les tableaux en JSON s'ils existent
    if (grille.debours) {
      updateData.debours = JSON.stringify(grille.debours)
    }
    if (grille.prestations) {
      updateData.prestations = JSON.stringify(grille.prestations)
    }

    const { data, error } = await supabase
      .from('grille_facturation')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      throw new Error(`Erreur lors de la mise à jour de la grille: ${error.message}`)
    }

    return data
  }

  async updateGrilleByCode(code: string, grille: Partial<GrilleFacturation>): Promise<GrilleFacturation> {
    const updateData: any = {
      ...grille,
      updated_at: new Date().toISOString()
    }

    // Convertir les tableaux en JSON s'ils existent
    if (grille.debours) {
      updateData.debours = JSON.stringify(grille.debours)
    }
    if (grille.prestations) {
      updateData.prestations = JSON.stringify(grille.prestations)
    }

    const { data, error } = await supabase
      .from('grille_facturation')
      .update(updateData)
      .eq('code', code)
      .select()
      .single()

    if (error) {
      throw new Error(`Erreur lors de la mise à jour de la grille: ${error.message}`)
    }

    return data
  }

  async getGrilleById(id: number): Promise<GrilleFacturation | null> {
    const { data, error } = await supabase
      .from('grille_facturation')
      .select('*')
      .eq('id', id)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        return null
      }
      throw new Error(`Erreur lors de la récupération de la grille: ${error.message}`)
    }

    // Parser les champs JSON
    if (data.debours && typeof data.debours === 'string') {
      data.debours = JSON.parse(data.debours)
    }
    if (data.prestations && typeof data.prestations === 'string') {
      data.prestations = JSON.parse(data.prestations)
    }

    return data
  }

  async getGrilleByCode(code: string): Promise<GrilleFacturation | null> {
    const { data, error } = await supabase
      .from('grille_facturation')
      .select('*')
      .eq('code', code)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        return null
      }
      throw new Error(`Erreur lors de la récupération de la grille par code: ${error.message}`)
    }

    // Parser les champs JSON
    if (data.debours && typeof data.debours === 'string') {
      data.debours = JSON.parse(data.debours)
    }
    if (data.prestations && typeof data.prestations === 'string') {
      data.prestations = JSON.parse(data.prestations)
    }

    return data
  }

  async getAllGrilles(): Promise<GrilleFacturation[]> {
    const { data, error } = await supabase
      .from('grille_facturation')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Erreur lors de la récupération des grilles: ${error.message}`)
    }

    // Parser les champs JSON pour chaque grille
    return data.map(grille => {
      if (grille.debours && typeof grille.debours === 'string') {
        grille.debours = JSON.parse(grille.debours)
      }
      if (grille.prestations && typeof grille.prestations === 'string') {
        grille.prestations = JSON.parse(grille.prestations)
      }
      return grille
    })
  }

  async deleteGrille(id: number): Promise<void> {
    const { error } = await supabase
      .from('grille_facturation')
      .delete()
      .eq('id', id)

    if (error) {
      throw new Error(`Erreur lors de la suppression de la grille: ${error.message}`)
    }
  }

  async getNextGrilleNumber(regionName: string): Promise<string> {
    // Obtenir l'ID de la région selon les noms exacts utilisés dans le formulaire
    const regionMap: { [key: string]: number } = {
      'Région Ouest': 1,
      'Région Est': 2,
      'Région Sud': 3
    }
    const regionId = regionMap[regionName] || 1
    const currentYear = new Date().getFullYear()

    // Récupérer tous les numéros existants pour cette région et cette année
    const { data: existingGrilles, error } = await supabase
      .from('grille_facturation')
      .select('code')
      .like('code', `FF${currentYear}${regionId.toString().padStart(2, '0')}%`)

    if (error) {
      throw new Error(`Erreur lors de la génération du numéro de grille: ${error.message}`)
    }

    // Extraire les numéros séquentiels existants
    const existingNumbers = existingGrilles
      .map(grille => {
        const match = grille.code.match(new RegExp(`FF${currentYear}${regionId.toString().padStart(2, '0')}(\\d{4})`))
        return match ? parseInt(match[1]) : 0
      })
      .filter(num => num > 0)

    // Trouver le prochain numéro disponible
    let sequentialNumber = 1
    while (existingNumbers.includes(sequentialNumber)) {
      sequentialNumber++
    }

    return `FF${currentYear}${regionId.toString().padStart(2, '0')}${sequentialNumber.toString().padStart(4, '0')}`
  }
}

export const grilleFacturationService = new GrilleFacturationService()
export default grilleFacturationService
