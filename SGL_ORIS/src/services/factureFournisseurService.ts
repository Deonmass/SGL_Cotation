import { supabase } from '../lib/supabase';

export interface FactureFournisseur {
  id?: number;
  numero_dossier: string;
  date_reception_facture: string;
  numero_facture: string;
  fournisseur: string;
  categorie_type_fournisseur: string;
  centre_cout: string;
  type_facture: string;
  categorie_charge: string;
  motif_description: string;
  montant: number;
  devise: string;
  validite?: string;
  echeance?: string;
  mode_paiement?: string;
  facture_attachee: boolean;
  facture_file_path?: string;
  created_at?: string;
  updated_at?: string;
  created_by?: string;
}

export const factureFournisseurService = {
  // Créer une nouvelle facture fournisseur
  async create(facture: Omit<FactureFournisseur, 'id' | 'created_at' | 'updated_at'>) {
    try {
      const { data, error } = await supabase
        .from('facturefournisseur')
        .insert([facture])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Erreur lors de la création de la facture fournisseur:', error);
      throw error;
    }
  },

  // Récupérer toutes les factures d'un dossier
  async getByNumeroDossier(numeroDossier: string) {
    try {
      const { data, error } = await supabase
        .from('facturefournisseur')
        .select('*')
        .eq('numero_dossier', numeroDossier)
        .order('date_reception_facture', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Erreur lors de la récupération des factures:', error);
      throw error;
    }
  },

  // Mettre à jour une facture
  async update(id: number, updates: Partial<FactureFournisseur>) {
    try {
      const { data, error } = await supabase
        .from('facturefournisseur')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la facture:', error);
      throw error;
    }
  },

  // Supprimer une facture
  async delete(id: number) {
    try {
      const { error } = await supabase
        .from('facturefournisseur')
        .delete()
        .eq('id', id);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Erreur lors de la suppression de la facture:', error);
      throw error;
    }
  },

  // Calculer le montant total des factures d'un dossier
  async getTotalByNumeroDossier(numeroDossier: string) {
    try {
      const { data, error } = await supabase
        .from('facturefournisseur')
        .select('montant, devise')
        .eq('numero_dossier', numeroDossier);

      if (error) throw error;
      
      if (!data || data.length === 0) {
        return { total: 0, devise: 'USD' };
      }

      // Grouper par devise
      const totalsByDevise = data.reduce((acc: Record<string, number>, item: any) => {
        const devise = item.devise || 'USD';
        acc[devise] = (acc[devise] || 0) + (item.montant || 0);
        return acc;
      }, {});

      return totalsByDevise;
    } catch (error) {
      console.error('Erreur lors du calcul du total:', error);
      throw error;
    }
  },

  // Mettre à jour les débours avec les informations de facture
  async updateDeboursWithFacture(numeroDossier: string, numeroFacture: string, montant: number) {
    try {
      console.log('🔍 Mise à jour des débours pour:', numeroDossier, 'Facture:', numeroFacture, 'Montant:', montant);
      
      // 1. D'abord, vérifier si une entrée cloture existe
      const { data: existingCloture, error: checkError } = await supabase
        .from('cloture')
        .select('id, debours')
        .eq('numero_dossier', numeroDossier);

      console.log('📊 Vérification entrée cloture:', existingCloture);

      if (checkError) {
        console.error('❌ Erreur vérification cloture:', checkError);
        throw checkError;
      }

      let deboursData = [];
      let clotureId = null;

      if (!existingCloture || existingCloture.length === 0) {
        console.warn('⚠️ Aucune entrée cloture trouvée - création avec données depuis grille');
        
        // Récupérer les données depuis la grille_facturation
        const { data: dossierData } = await supabase
          .from('dossier')
          .select('"Numéro de grille"')
          .eq('"Numero dossier"', numeroDossier)
          .single();

        if (dossierData?.["Numéro de grille"]) {
          const { data: grilleData } = await supabase
            .from('grille_facturation')
            .select('debours, prestations')
            .eq('code', dossierData["Numéro de grille"])
            .single();

          if (grilleData) {
            deboursData = typeof grilleData.debours === 'string' 
              ? JSON.parse(grilleData.debours) 
              : grilleData.debours || [];
            
            const prestationsData = typeof grilleData.prestations === 'string' 
              ? JSON.parse(grilleData.prestations) 
              : grilleData.prestations || [];

            console.log('📊 Débours récupérés depuis la grille:', deboursData);
            
            // Créer l'entrée cloture avec les données de la grille
            const { data: newCloture, error: createError } = await supabase
              .from('cloture')
              .insert({
                numero_dossier: numeroDossier,
                debours: JSON.stringify(deboursData),
                prestation: JSON.stringify(prestationsData)
              })
              .select()
              .single();

            if (createError) {
              console.error('❌ Erreur création cloture:', createError);
              throw createError;
            }

            clotureId = newCloture.id;
            console.log('✅ Entrée cloture créée avec ID:', clotureId);
          }
        }
      } else {
        // Utiliser l'entrée cloture existante
        clotureId = existingCloture[0].id;
        if (existingCloture[0].debours) {
          deboursData = typeof existingCloture[0].debours === 'string' 
            ? JSON.parse(existingCloture[0].debours) 
            : existingCloture[0].debours;
          console.log('� Débours parsés depuis cloture:', deboursData);
        }
      }

      if (deboursData.length === 0) {
        console.warn('⚠️ Toujours aucun débours trouvé');
        return null;
      }

      // 2. Trouver le premier débours non facturé et le mettre à jour
      let updated = false;
      const updatedDebours = deboursData.map((debours: any, index: number) => {
        console.log(`🔍 Débours ${index}:`, {
          hasNumeroFacture: !!debours.numero_facture,
          isFacture: !!debours.facture,
          DEBOURS: debours.DÉBOURS
        });
        
        if (!updated && !debours.numero_facture && debours.DÉBOURS) {
          updated = true;
          console.log('✅ Mise à jour du débours:', index, debours.DÉBOURS);
          return {
            ...debours,
            numero_facture: numeroFacture,
            C_PA: montant,
            facture: true
          };
        }
        return debours;
      });

      if (!updated) {
        console.warn('⚠️ Aucun débours disponible à mettre à jour');
        return null;
      }

      // 3. Mettre à jour la table cloture
      console.log('💾 Mise à jour des données de cloture...');
      
      const { error: updateError } = await supabase
        .from('cloture')
        .update({
          debours: JSON.stringify(updatedDebours),
          updated_at: new Date().toISOString()
        })
        .eq('id', clotureId);

      if (updateError) {
        console.error('❌ Erreur mise à jour cloture:', updateError);
        throw updateError;
      }

      console.log('✅ Débours mis à jour avec succès');
      return updatedDebours;
    } catch (error) {
      console.error('❌ Erreur lors de la mise à jour des débours:', error);
      throw error;
    }
  },

  // Fonction pour vérifier l'état actuel des débours
  async checkDeboursState(numeroDossier: string) {
    try {
      console.log('🔍 Vérification état des débours pour:', numeroDossier);
      
      const { data: clotureData, error } = await supabase
        .from('cloture')
        .select('debours')
        .eq('numero_dossier', numeroDossier)
        .single();

      if (error) {
        console.error('❌ Erreur récupération cloture:', error);
        return null;
      }

      const debours = typeof clotureData.debours === 'string' 
        ? JSON.parse(clotureData.debours) 
        : clotureData.debours;

      console.log('📊 État actuel des débours:', debours);
      return debours;
    } catch (error) {
      console.error('❌ Erreur vérification état:', error);
      return null;
    }
  }
};
