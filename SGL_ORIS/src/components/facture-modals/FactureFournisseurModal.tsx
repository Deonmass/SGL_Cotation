import React, { useState } from 'react';
import { factureFournisseurService, FactureFournisseur } from '../../services/factureFournisseurService';

interface FactureFournisseurModalProps {
  isOpen: boolean;
  onClose: () => void;
  numeroDossier?: string;
  onSuccess?: () => void;
}

interface FormData {
  date_reception_facture: string;
  numero_facture: string;
  fournisseur: string;
  categorie_type_fournisseur: string;
  centre_cout: string;
  type_facture: string;
  categorie_charge: string;
  motif_description: string;
  montant: string;
  devise: string;
  validite: string;
  echeance: string;
  mode_paiement: string;
  facture_attachee: boolean;
  isGeneralCollapsed: boolean;
  isCategoryCollapsed: boolean;
  isReferenceCollapsed: boolean;
  isFinancialCollapsed: boolean;
  isPaymentCollapsed: boolean;
  isDocumentCollapsed: boolean;
}

const FactureFournisseurModal: React.FC<FactureFournisseurModalProps> = ({ isOpen, onClose, numeroDossier, onSuccess }) => {
  const [formData, setFormData] = useState<FormData>({
    date_reception_facture: '',
    numero_facture: '',
    fournisseur: '',
    categorie_type_fournisseur: '',
    centre_cout: '',
    type_facture: '',
    categorie_charge: '',
    motif_description: '',
    montant: '',
    devise: 'USD',
    validite: '',
    echeance: '',
    mode_paiement: '',
    facture_attachee: false,
    isGeneralCollapsed: false,
    isCategoryCollapsed: false,
    isReferenceCollapsed: false,
    isFinancialCollapsed: false,
    isPaymentCollapsed: false,
    isDocumentCollapsed: false
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleInputChange = (field: keyof FormData, value: string | boolean) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      if (!numeroDossier) {
        alert('Numéro de dossier requis');
        return;
      }

      // Préparer les données pour l'insertion
      const factureData: Omit<FactureFournisseur, 'id' | 'created_at' | 'updated_at'> = {
        numero_dossier: numeroDossier,
        date_reception_facture: formData.date_reception_facture,
        numero_facture: formData.numero_facture,
        fournisseur: formData.fournisseur,
        categorie_type_fournisseur: formData.categorie_type_fournisseur,
        centre_cout: formData.centre_cout,
        type_facture: formData.type_facture,
        categorie_charge: formData.categorie_charge,
        motif_description: formData.motif_description,
        montant: parseFloat(formData.montant) || 0,
        devise: formData.devise,
        validite: formData.validite || undefined,
        echeance: formData.echeance || undefined,
        mode_paiement: formData.mode_paiement || undefined,
        facture_attachee: formData.facture_attachee,
        created_by: 'Utilisateur actuel' // TODO: Récupérer l'utilisateur connecté
      };

      // Insérer la facture dans la base de données
      const createdFacture = await factureFournisseurService.create(factureData);
      console.log('📄 Facture créée avec succès:', createdFacture);
      
      // Mettre à jour les débours avec les informations de facture
      try {
        console.log('🔄 Début de la mise à jour des débours...');
        const updatedDebours = await factureFournisseurService.updateDeboursWithFacture(
          numeroDossier!,
          formData.numero_facture,
          parseFloat(formData.montant) || 0
        );
        console.log('✅ Débours mis à jour avec succès:', updatedDebours);
        
        if (updatedDebours) {
          alert('Facture enregistrée et débours mis à jour avec succès!');
        } else {
          alert('Facture enregistrée mais aucun débours disponible à mettre à jour');
        }
      } catch (updateError) {
        console.error('❌ Erreur lors de la mise à jour des débours:', updateError);
        alert('Facture enregistrée mais erreur lors de la mise à jour des débours: ' + updateError.message);
      }
      
      // Réinitialiser le formulaire
      setFormData({
        date_reception_facture: '',
        numero_facture: '',
        fournisseur: '',
        categorie_type_fournisseur: '',
        centre_cout: '',
        type_facture: '',
        categorie_charge: '',
        motif_description: '',
        montant: '',
        devise: 'USD',
        validite: '',
        echeance: '',
        mode_paiement: '',
        facture_attachee: false,
        isGeneralCollapsed: false,
        isCategoryCollapsed: false,
        isReferenceCollapsed: false,
        isFinancialCollapsed: false,
        isPaymentCollapsed: false,
        isDocumentCollapsed: false
      });
      
      // Fermer le modal
      onClose();
      
      // Notifier le parent du succès
      if (onSuccess) {
        onSuccess();
      }
      
    } catch (error) {
      console.error('Erreur lors de l\'enregistrement de la facture:', error);
      alert('Erreur lors de l\'enregistrement de la facture');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        backgroundColor: 'white',
        padding: '20px',
        borderRadius: '8px',
        minWidth: '900px',
        maxWidth: '1200px',
        maxHeight: '90vh',
        overflowY: 'auto'
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          position: 'sticky',
          top: '0',
          backgroundColor: 'white',
          zIndex: '10',
          paddingBottom: '10px',
          borderBottom: '1px solid #e9ecef'
        }}>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '600' }}>
            Facture Fournisseur
          </h2>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '24px',
              cursor: 'pointer',
              color: '#6c757d'
            }}
          >
            ×
          </button>
        </div>

        {numeroDossier && (
          <div style={{
            backgroundColor: '#f8f9fa',
            padding: '10px',
            borderRadius: '4px',
            marginBottom: '20px',
            fontSize: '14px'
          }}>
            <strong>Numéro dossier:</strong> {numeroDossier}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* 1. Informations générales */}
          <div>
            <div 
              style={{ 
                fontSize: '16px', 
                fontWeight: '600', 
                marginBottom: '12px', 
                color: '#8B0000',
                borderBottom: '2px solid #8B0000',
                paddingBottom: '8px',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
              onClick={() => handleInputChange('isGeneralCollapsed', !formData.isGeneralCollapsed)}
            >
              <span>1. Informations générales</span>
              <span style={{ fontSize: '12px', transition: 'transform 0.3s' }}>
                {formData.isGeneralCollapsed ? '▶' : '▼'}
              </span>
            </div>
            <div style={{ 
              display: formData.isGeneralCollapsed ? 'none' : 'block',
              marginTop: '12px'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                    Date de réception facture *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date_reception_facture}
                    onChange={(e) => handleInputChange('date_reception_facture', e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                    Numéro facture *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.numero_facture}
                    onChange={(e) => handleInputChange('numero_facture', e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                    placeholder="Entrez le numéro de facture"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                    Fournisseur *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.fournisseur}
                    onChange={(e) => handleInputChange('fournisseur', e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                    placeholder="Nom du fournisseur"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                    Catégorie / Type fournisseur
                  </label>
                  <select
                    value={formData.categorie_type_fournisseur}
                    onChange={(e) => handleInputChange('categorie_type_fournisseur', e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="">Sélectionner...</option>
                    <option value="Lignes maritimes">Lignes maritimes</option>
                    <option value="Lignes aériennes">Lignes aériennes</option>
                    <option value="Ports">Ports</option>
                    <option value="Transporteurs">Transporteurs</option>
                    <option value="Entrepôtaires">Entrepôtaires</option>
                    <option value="Autres">Autres</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Affectation organisationnelle */}
          <div>
            <div 
              style={{ 
                fontSize: '16px', 
                fontWeight: '600', 
                marginBottom: '12px', 
                color: '#8B0000',
                borderBottom: '2px solid #8B0000',
                paddingBottom: '8px',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
              onClick={() => handleInputChange('isReferenceCollapsed', !formData.isReferenceCollapsed)}
            >
              <span>2. Affectation organisationnelle</span>
              <span style={{ fontSize: '12px', transition: 'transform 0.3s' }}>
                {formData.isReferenceCollapsed ? '▶' : '▼'}
              </span>
            </div>
            <div style={{ 
              display: formData.isReferenceCollapsed ? 'none' : 'block',
              marginTop: '12px'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                    Centre de coût *
                  </label>
                  <select
                    required
                    value={formData.centre_cout}
                    onChange={(e) => handleInputChange('centre_cout', e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="">Sélectionner...</option>
                    <option value="Matadi">Matadi</option>
                    <option value="Kinshasa">Kinshasa</option>
                    <option value="Lubumbashi">Lubumbashi</option>
                    <option value="Kasumbalesa">Kasumbalesa</option>
                    <option value="Bunia">Bunia</option>
                    <option value="Goma">Goma</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Typologie de la facture */}
          <div>
            <div 
              style={{ 
                fontSize: '16px', 
                fontWeight: '600', 
                marginBottom: '12px', 
                color: '#8B0000',
                borderBottom: '2px solid #8B0000',
                paddingBottom: '8px',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
              onClick={() => handleInputChange('isCategoryCollapsed', !formData.isCategoryCollapsed)}
            >
              <span>3. Typologie de la facture</span>
              <span style={{ fontSize: '12px', transition: 'transform 0.3s' }}>
                {formData.isCategoryCollapsed ? '▶' : '▼'}
              </span>
            </div>
            <div style={{ 
              display: formData.isCategoryCollapsed ? 'none' : 'block',
              marginTop: '12px'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                    Type de facture *
                  </label>
                  <select
                    required
                    value={formData.type_facture}
                    onChange={(e) => handleInputChange('type_facture', e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="">Sélectionner...</option>
                    <option value="Opérationnel">Opérationnel</option>
                    <option value="Frais généraux">Frais généraux</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                    Catégorie de charge *
                  </label>
                  <select
                    required
                    value={formData.categorie_charge}
                    onChange={(e) => handleInputChange('categorie_charge', e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="">Sélectionner...</option>
                    <option value="Surestaries">Surestaries</option>
                    <option value="Transport">Transport</option>
                    <option value="Charges locales">Charges locales</option>
                    <option value="Frais portuaires">Frais portuaires</option>
                    <option value="Entrepôt sous douane">Entrepôt sous douane</option>
                    <option value="Terminaux sous douane">Terminaux sous douane</option>
                    <option value="Droits de douane">Droits de douane</option>
                    <option value="Autres">Autres</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* 4. Référence opérationnelle */}
          <div>
            <div 
              style={{ 
                fontSize: '16px', 
                fontWeight: '600', 
                marginBottom: '12px', 
                color: '#8B0000',
                borderBottom: '2px solid #8B0000',
                paddingBottom: '8px',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
              onClick={() => handleInputChange('isReferenceCollapsed', !formData.isReferenceCollapsed)}
            >
              <span>4. Référence opérationnelle</span>
              <span style={{ fontSize: '12px', transition: 'transform 0.3s' }}>
                {formData.isReferenceCollapsed ? '▶' : '▼'}
              </span>
            </div>
            <div style={{ 
              display: formData.isReferenceCollapsed ? 'none' : 'block',
              marginTop: '12px'
            }}>
              <div>
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                  Motif / Description de la dépense *
                </label>
                <textarea
                  required
                  value={formData.motif_description}
                  onChange={(e) => handleInputChange('motif_description', e.target.value)}
                  style={{
                    padding: '8px 12px',
                    border: '1px solid #ced4da',
                    borderRadius: '4px',
                    fontSize: '14px',
                    width: '100%',
                    boxSizing: 'border-box',
                    minHeight: '80px',
                    resize: 'vertical'
                  }}
                  placeholder="Décrivez la nature de la dépense..."
                />
              </div>
            </div>
          </div>

          {/* 5. Données financières */}
          <div>
            <div 
              style={{ 
                fontSize: '16px', 
                fontWeight: '600', 
                marginBottom: '12px', 
                color: '#8B0000',
                borderBottom: '2px solid #8B0000',
                paddingBottom: '8px',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
              onClick={() => handleInputChange('isFinancialCollapsed', !formData.isFinancialCollapsed)}
            >
              <span>5. Données financières</span>
              <span style={{ fontSize: '12px', transition: 'transform 0.3s' }}>
                {formData.isFinancialCollapsed ? '▶' : '▼'}
              </span>
            </div>
            <div style={{ 
              display: formData.isFinancialCollapsed ? 'none' : 'block',
              marginTop: '12px'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                    Montant *
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={formData.montant}
                    onChange={(e) => handleInputChange('montant', e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                    Devise *
                  </label>
                  <select
                    required
                    value={formData.devise}
                    onChange={(e) => handleInputChange('devise', e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="CDF">CDF</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* 6. Conditions & paiement */}
          <div>
            <div 
              style={{ 
                fontSize: '16px', 
                fontWeight: '600', 
                marginBottom: '12px', 
                color: '#8B0000',
                borderBottom: '2px solid #8B0000',
                paddingBottom: '8px',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
              onClick={() => handleInputChange('isPaymentCollapsed', !formData.isPaymentCollapsed)}
            >
              <span>6. Conditions & paiement</span>
              <span style={{ fontSize: '12px', transition: 'transform 0.3s' }}>
                {formData.isPaymentCollapsed ? '▶' : '▼'}
              </span>
            </div>
            <div style={{ 
              display: formData.isPaymentCollapsed ? 'none' : 'block',
              marginTop: '12px'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                    Validité
                  </label>
                  <input
                    type="date"
                    value={formData.validite}
                    onChange={(e) => handleInputChange('validite', e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                    Échéance
                  </label>
                  <input
                    type="date"
                    value={formData.echeance}
                    onChange={(e) => handleInputChange('echeance', e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: '500', color: '#495057' }}>
                    Mode de paiement requis
                  </label>
                  <select
                    value={formData.mode_paiement}
                    onChange={(e) => handleInputChange('mode_paiement', e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="">Sélectionner...</option>
                    <option value="Cash">Cash</option>
                    <option value="Banque">Banque</option>
                    <option value="Autre">Autre</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* 7. Documents */}
          <div>
            <div 
              style={{ 
                fontSize: '16px', 
                fontWeight: '600', 
                marginBottom: '12px', 
                color: '#8B0000',
                borderBottom: '2px solid #8B0000',
                paddingBottom: '8px',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
              onClick={() => handleInputChange('isDocumentCollapsed', !formData.isDocumentCollapsed)}
            >
              <span>7. Documents</span>
              <span style={{ fontSize: '12px', transition: 'transform 0.3s' }}>
                {formData.isDocumentCollapsed ? '▶' : '▼'}
              </span>
            </div>
            <div style={{ 
              display: formData.isDocumentCollapsed ? 'none' : 'block',
              marginTop: '12px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
                  <input
                    type="checkbox"
                    checked={formData.facture_attachee}
                    onChange={(e) => handleInputChange('facture_attachee', e.target.checked)}
                    style={{ transform: 'scale(1.2)' }}
                  />
                  Facture attachée
                </label>
                {!formData.facture_attachee && (
                  <span style={{ color: '#dc3545', fontSize: '13px' }}>
                    Veuillez joindre la facture
                  </span>
                )}
              </div>
              {!formData.facture_attachee && (
                <div style={{ marginTop: '12px' }}>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    style={{
                      padding: '8px 12px',
                      border: '1px solid #ced4da',
                      borderRadius: '4px',
                      fontSize: '14px',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Boutons d'action */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', paddingTop: '20px', borderTop: '1px solid #e9ecef' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '10px 20px',
                border: '1px solid #ced4da',
                borderRadius: '4px',
                backgroundColor: 'white',
                color: '#6c757d',
                fontSize: '14px',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                padding: '10px 20px',
                border: 'none',
                borderRadius: '4px',
                backgroundColor: isSubmitting ? '#6c757d' : '#007bff',
                color: 'white',
                fontSize: '14px',
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s'
              }}
            >
              {isSubmitting ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default FactureFournisseurModal;
