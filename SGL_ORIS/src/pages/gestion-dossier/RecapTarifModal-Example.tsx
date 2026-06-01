import React, { useState, useEffect } from 'react'
import { createClient } from '@supabase/supabase-js'
import ModalContainer from '../../components/ModalContainer'
import { LibelleService, Libelle } from '../../services/libelleService'
import { UOMService, UOM } from '../../services/uomService'
import { eventBus } from '../../utils/eventBus'

// Initialiser Supabase
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

interface RecapTarifModalProps {
  isOpen: boolean
  onClose: () => void
  formData: any
  deboursData: any[]
  prestationData: any[]
  onUpdateGrille?: (updatedData: any) => Promise<void>
  onRefreshData?: () => void
}

interface DeboursItem {
  num: number
  DÉBOURS: string
  CATÉGORIE: string
  UOM: string
  TVA: boolean
  QTÉ: number
  PU_ACHAT: number
  PU_VENTE: number
  TTC_ACHAT: number
  TTC_VENTE: number
  MARGE: number
}

interface PrestationItem {
  num: number
  PRESTATION: string
  CATÉGORIE: string
  UOM: string
  TVA: boolean
  QTÉ: number
  PU_ACHAT: number
  PU_VENTE: number
  TTC_ACHAT: number
  TTC_VENTE: number
  MARGE: number
}

const RecapTarifModalExample: React.FC<RecapTarifModalProps> = ({
  isOpen,
  onClose,
  formData,
  deboursData,
  prestationData,
  onUpdateGrille,
  onRefreshData
}) => {
  // États pour gérer le toast
  const [showToast, setShowToast] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  
  // États pour les données locales
  const [localDeboursData, setLocalDeboursData] = useState<DeboursItem[]>([])
  const [localPrestationData, setLocalPrestationData] = useState<PrestationItem[]>([])
  const [isUpdating, setIsUpdating] = useState(false)
  
  // États pour les données des sélections
  const [libelles, setLibelles] = useState<Libelle[]>([])
  const [uoms, setUoms] = useState<UOM[]>([])

  // Fonction pour afficher un toast
  const showToastMessage = (message: string) => {
    setToastMessage(message)
    setShowToast(true)
    setTimeout(() => {
      setShowToast(false)
    }, 3000)
  }

  // Charger les données pour les sélections
  useEffect(() => {
    const loadData = async () => {
      try {
        const [libellesData, uomsData] = await Promise.all([
          LibelleService.getAllLibelles(),
          UOMService.getAllUOM()
        ])
        setLibelles(libellesData)
        setUoms(uomsData)
      } catch (error) {
        console.error('Erreur lors du chargement des données:', error)
      }
    }
    
    if (isOpen) {
      loadData()
    }
  }, [isOpen])

  // Synchroniser les données locales avec les props
  useEffect(() => {
    setLocalDeboursData(deboursData.map((item, index) => ({
      num: index + 1,
      DÉBOURS: item.DÉBOURS || '',
      CATÉGORIE: item.CATÉGORIE || '',
      UOM: item.UOM || '',
      TVA: item.TVA || false,
      QTÉ: item.QTÉ || 1,
      PU_ACHAT: item.PU_ACHAT || 0,
      PU_VENTE: item.PU_VENTE || 0,
      TTC_ACHAT: item.TTC_ACHAT || 0,
      TTC_VENTE: item.TTC_VENTE || 0,
      MARGE: item.MARGE || 0
    })))
    
    setLocalPrestationData(prestationData.map((item, index) => ({
      num: index + 1,
      PRESTATION: item.PRESTATION || '',
      CATÉGORIE: item.CATÉGORIE || '',
      UOM: item.UOM || '',
      TVA: item.TVA || false,
      QTÉ: item.QTÉ || 1,
      PU_ACHAT: item.PU_ACHAT || 0,
      PU_VENTE: item.PU_VENTE || 0,
      TTC_ACHAT: item.TTC_ACHAT || 0,
      TTC_VENTE: item.TTC_VENTE || 0,
      MARGE: item.MARGE || 0
    })))
  }, [deboursData, prestationData, isOpen])

  // Fonctions pour gérer les changements dans les débours
  const handleDeboursFieldChange = (index: number, field: keyof DeboursItem, value: string | number | boolean) => {
    const newData = [...localDeboursData]
    newData[index] = { ...newData[index], [field]: value }
    
    // Recalculer les TTC et Marge si nécessaire
    if (field === 'QTÉ' || field === 'PU_ACHAT' || field === 'PU_VENTE' || field === 'TVA') {
      const qty = parseFloat(newData[index].QTÉ.toString()) || 0
      const puAchat = parseFloat(newData[index].PU_ACHAT.toString()) || 0
      const puVente = parseFloat(newData[index].PU_VENTE.toString()) || 0
      const tva = newData[index].TVA
      
      const ttcAchat = qty * puAchat * (tva ? 1.18 : 1)
      const ttcVente = qty * puVente * (tva ? 1.18 : 1)
      const marge = ttcVente - ttcAchat
      
      newData[index].TTC_ACHAT = ttcAchat
      newData[index].TTC_VENTE = ttcVente
      newData[index].MARGE = marge
    }
    
    setLocalDeboursData(newData)
  }

  // Fonctions pour gérer les changements dans les prestations
  const handlePrestationFieldChange = (index: number, field: keyof PrestationItem, value: string | number | boolean) => {
    const newData = [...localPrestationData]
    newData[index] = { ...newData[index], [field]: value }
    
    // Recalculer les TTC et Marge si nécessaire
    if (field === 'QTÉ' || field === 'PU_ACHAT' || field === 'PU_VENTE' || field === 'TVA') {
      const qty = parseFloat(newData[index].QTÉ.toString()) || 0
      const puAchat = parseFloat(newData[index].PU_ACHAT.toString()) || 0
      const puVente = parseFloat(newData[index].PU_VENTE.toString()) || 0
      const tva = newData[index].TVA
      
      const ttcAchat = qty * puAchat * (tva ? 1.18 : 1)
      const ttcVente = qty * puVente * (tva ? 1.18 : 1)
      const marge = ttcVente - ttcAchat
      
      newData[index].TTC_ACHAT = ttcAchat
      newData[index].TTC_VENTE = ttcVente
      newData[index].MARGE = marge
    }
    
    setLocalPrestationData(newData)
  }

  // Fonction pour ajouter une ligne de débours
  const handleAddDeboursLine = () => {
    const newDebours: DeboursItem = {
      num: localDeboursData.length + 1,
      DÉBOURS: '',
      CATÉGORIE: '',
      UOM: '',
      TVA: false,
      QTÉ: 1,
      PU_ACHAT: 0,
      PU_VENTE: 0,
      TTC_ACHAT: 0,
      TTC_VENTE: 0,
      MARGE: 0
    }
    setLocalDeboursData(prev => [...prev, newDebours])
  }

  // Fonction pour ajouter une ligne de prestation
  const handleAddPrestationLine = () => {
    const newPrestation: PrestationItem = {
      num: localPrestationData.length + 1,
      PRESTATION: '',
      CATÉGORIE: '',
      UOM: '',
      TVA: false,
      QTÉ: 1,
      PU_ACHAT: 0,
      PU_VENTE: 0,
      TTC_ACHAT: 0,
      TTC_VENTE: 0,
      MARGE: 0
    }
    setLocalPrestationData(prev => [...prev, newPrestation])
  }

  // Fonction pour supprimer une ligne de débours
  const handleDeleteDeboursLine = (index: number) => {
    const newData = localDeboursData.filter((_, i) => i !== index)
    // Renommer les numéros
    const renumberedData = newData.map((item, i) => ({ ...item, num: i + 1 }))
    setLocalDeboursData(renumberedData)
  }

  // Fonction pour supprimer une ligne de prestation
  const handleDeletePrestationLine = (index: number) => {
    const newData = localPrestationData.filter((_, i) => i !== index)
    // Renommer les numéros
    const renumberedData = newData.map((item, i) => ({ ...item, num: i + 1 }))
    setLocalPrestationData(renumberedData)
  }

  // Fonction pour sauvegarder les modifications
  const handleSaveModifications = async () => {
    try {
      setIsUpdating(true)
      
      // Préparer les données pour la mise à jour
      const updatedData = {
        debours: localDeboursData,
        prestations: localPrestationData
      }
      
      // Appeler la fonction de mise à jour si elle existe
      if (onUpdateGrille) {
        await onUpdateGrille(updatedData)
        showToastMessage('Modifications appliquées avec succès')
        
        // Émettre un événement de rafraîchissement global
        eventBus.emit('grille-updated', { 
          id: formData?.id, 
          code: formData?.code, 
          modifiedFields: updatedData 
        })
        
        // Rafraîchir les données après la mise à jour
        if (onRefreshData) {
          onRefreshData()
        }
        
        // Fermer le modal
        setTimeout(() => {
          onClose()
        }, 1000)
      } else {
        // Fallback: mise à jour directe via Supabase
        const { error } = await supabase
          .from('grille_facturation')
          .update(updatedData)
          .eq('id', formData?.id)
        
        if (error) {
          console.error('Erreur lors de la mise à jour:', error)
          showToastMessage('Erreur lors de la mise à jour')
        } else {
          showToastMessage('Modifications appliquées avec succès')
          
          // Émettre un événement de rafraîchissement global
          eventBus.emit('grille-updated', { 
            id: formData?.id, 
            code: formData?.code, 
            modifiedFields: updatedData 
          })
          
          // Rafraîchir les données après la mise à jour
          if (onRefreshData) {
            onRefreshData()
          }
          
          // Fermer le modal
          setTimeout(() => {
            onClose()
          }, 1000)
        }
      }
    } catch (error) {
      console.error('Erreur lors de l\'application des modifications:', error)
      showToastMessage('Erreur lors de la mise à jour')
    } finally {
      setIsUpdating(false)
    }
  }

  // Fonction pour formater les nombres avec des espaces comme séparateurs de milliers
  const formatNumber = (num: number): string => {
    return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  }

  // Calculer les totaux
  const totalAchat = localDeboursData.reduce((sum, debours) => sum + (debours.TTC_ACHAT || 0), 0)
  const totalVente = localDeboursData.reduce((sum, debours) => sum + (debours.TTC_VENTE || 0), 0)
  const totalPrestations = localPrestationData.reduce((sum, prestation) => sum + (prestation.TTC_VENTE || 0), 0)
  const totalFacturer = totalVente + totalPrestations
  const margeGlobale = totalFacturer - totalAchat
  const pourcentageMarge = totalAchat > 0 ? (margeGlobale / totalAchat) * 100 : 0

  // Composant pour une ligne de débours
  const DeboursRow = ({ item, index }: { item: DeboursItem; index: number }) => (
    <tr key={item.num} style={{ borderBottom: '1px solid #dee2e6' }}>
      <td style={{ padding: '8px', textAlign: 'center' }}>
        <span style={{ background: '#e9ecef', padding: '2px 6px', borderRadius: '3px', fontSize: '10px' }}>
          {item.num}
        </span>
      </td>
      <td style={{ padding: '8px' }}>
        <select
          value={item.DÉBOURS}
          onChange={(e) => handleDeboursFieldChange(index, 'DÉBOURS', e.target.value)}
          style={{
            width: '100%',
            padding: '4px',
            border: '1px solid #ced4da',
            borderRadius: '3px',
            fontSize: '11px'
          }}
        >
          <option value="">- Sélectionner -</option>
          {libelles
            .filter(libelle => libelle.Categorie?.toLowerCase() !== 'prestation')
            .map(libelle => (
              <option key={libelle.id} value={libelle.charge}>
                {libelle.charge}
              </option>
            ))}
        </select>
      </td>
      <td style={{ padding: '8px' }}>
        <select
          value={item.CATÉGORIE}
          onChange={(e) => handleDeboursFieldChange(index, 'CATÉGORIE', e.target.value)}
          style={{
            width: '100%',
            padding: '4px',
            border: '1px solid #ced4da',
            borderRadius: '3px',
            fontSize: '11px'
          }}
        >
          <option value="">- Catégorie -</option>
          <option value="Débours avec Facture">Débours avec Facture</option>
          <option value="FAO">FAO</option>
          <option value="Débours exceptionnels">Débours exceptionnels</option>
        </select>
      </td>
      <td style={{ padding: '8px' }}>
        <select
          value={item.UOM}
          onChange={(e) => handleDeboursFieldChange(index, 'UOM', e.target.value)}
          style={{
            width: '100%',
            padding: '4px',
            border: '1px solid #ced4da',
            borderRadius: '3px',
            fontSize: '11px'
          }}
        >
          <option value="">- UOM -</option>
          {uoms.map(uom => (
            <option key={uom.id} value={uom.symbole}>
              {uom.symbole}
            </option>
          ))}
        </select>
      </td>
      <td style={{ padding: '8px', textAlign: 'center' }}>
        <input
          type="checkbox"
          checked={item.TVA}
          onChange={(e) => handleDeboursFieldChange(index, 'TVA', e.target.checked)}
          style={{
            width: '14px',
            height: '14px',
            cursor: 'pointer'
          }}
        />
      </td>
      <td style={{ padding: '8px' }}>
        <input
          type="number"
          value={item.QTÉ}
          onChange={(e) => handleDeboursFieldChange(index, 'QTÉ', parseFloat(e.target.value) || 0)}
          min="0"
          step="1"
          style={{
            width: '60px',
            padding: '4px',
            border: '1px solid #ced4da',
            borderRadius: '3px',
            fontSize: '11px',
            textAlign: 'center'
          }}
        />
      </td>
      <td style={{ padding: '8px' }}>
        <input
          type="number"
          value={item.PU_ACHAT}
          onChange={(e) => handleDeboursFieldChange(index, 'PU_ACHAT', parseFloat(e.target.value) || 0)}
          min="0"
          step="0.01"
          style={{
            width: '80px',
            padding: '4px',
            border: '1px solid #ced4da',
            borderRadius: '3px',
            fontSize: '11px',
            textAlign: 'center'
          }}
        />
      </td>
      <td style={{ padding: '8px' }}>
        <input
          type="number"
          value={item.PU_VENTE}
          onChange={(e) => handleDeboursFieldChange(index, 'PU_VENTE', parseFloat(e.target.value) || 0)}
          min="0"
          step="0.01"
          style={{
            width: '80px',
            padding: '4px',
            border: '1px solid #ced4da',
            borderRadius: '3px',
            fontSize: '11px',
            textAlign: 'center'
          }}
        />
      </td>
      <td style={{ padding: '8px', textAlign: 'right', fontSize: '12px' }}>
        ${formatNumber(item.TTC_ACHAT)}
      </td>
      <td style={{ padding: '8px', textAlign: 'right', fontSize: '12px' }}>
        ${formatNumber(item.TTC_VENTE)}
      </td>
      <td style={{ padding: '8px', textAlign: 'right', fontSize: '12px', color: item.MARGE >= 0 ? '#28a745' : '#dc3545' }}>
        ${formatNumber(item.MARGE)}
      </td>
      <td style={{ padding: '8px', textAlign: 'center' }}>
        <button
          onClick={() => handleDeleteDeboursLine(index)}
          style={{
            background: '#dc3545',
            color: 'white',
            border: 'none',
            borderRadius: '3px',
            padding: '4px 8px',
            fontSize: '10px',
            cursor: 'pointer'
          }}
        >
          <i className="fas fa-trash"></i>
        </button>
      </td>
    </tr>
  )

  // Composant pour une ligne de prestation
  const PrestationRow = ({ item, index }: { item: PrestationItem; index: number }) => (
    <tr key={item.num} style={{ borderBottom: '1px solid #dee2e6' }}>
      <td style={{ padding: '8px', textAlign: 'center' }}>
        <span style={{ background: '#e9ecef', padding: '2px 6px', borderRadius: '3px', fontSize: '10px' }}>
          {item.num}
        </span>
      </td>
      <td style={{ padding: '8px' }}>
        <select
          value={item.PRESTATION}
          onChange={(e) => handlePrestationFieldChange(index, 'PRESTATION', e.target.value)}
          style={{
            width: '100%',
            padding: '4px',
            border: '1px solid #ced4da',
            borderRadius: '3px',
            fontSize: '11px'
          }}
        >
          <option value="">- Sélectionner -</option>
          {libelles
            .filter(libelle => libelle.Categorie?.toLowerCase() === 'prestation')
            .map(libelle => (
              <option key={libelle.id} value={libelle.charge}>
                {libelle.charge}
              </option>
            ))}
        </select>
      </td>
      <td style={{ padding: '8px' }}>
        <select
          value={item.CATÉGORIE}
          onChange={(e) => handlePrestationFieldChange(index, 'CATÉGORIE', e.target.value)}
          style={{
            width: '100%',
            padding: '4px',
            border: '1px solid #ced4da',
            borderRadius: '3px',
            fontSize: '11px'
          }}
        >
          <option value="">- Catégorie -</option>
          <option value="Prestation principale">Prestation principale</option>
          <option value="Prestation complémentaire">Prestation complémentaire</option>
          <option value="Service additionnel">Service additionnel</option>
        </select>
      </td>
      <td style={{ padding: '8px' }}>
        <select
          value={item.UOM}
          onChange={(e) => handlePrestationFieldChange(index, 'UOM', e.target.value)}
          style={{
            width: '100%',
            padding: '4px',
            border: '1px solid #ced4da',
            borderRadius: '3px',
            fontSize: '11px'
          }}
        >
          <option value="">- UOM -</option>
          {uoms.map(uom => (
            <option key={uom.id} value={uom.symbole}>
              {uom.symbole}
            </option>
          ))}
        </select>
      </td>
      <td style={{ padding: '8px', textAlign: 'center' }}>
        <input
          type="checkbox"
          checked={item.TVA}
          onChange={(e) => handlePrestationFieldChange(index, 'TVA', e.target.checked)}
          style={{
            width: '14px',
            height: '14px',
            cursor: 'pointer'
          }}
        />
      </td>
      <td style={{ padding: '8px' }}>
        <input
          type="number"
          value={item.QTÉ}
          onChange={(e) => handlePrestationFieldChange(index, 'QTÉ', parseFloat(e.target.value) || 0)}
          min="0"
          step="1"
          style={{
            width: '60px',
            padding: '4px',
            border: '1px solid #ced4da',
            borderRadius: '3px',
            fontSize: '11px',
            textAlign: 'center'
          }}
        />
      </td>
      <td style={{ padding: '8px' }}>
        <input
          type="number"
          value={item.PU_ACHAT}
          onChange={(e) => handlePrestationFieldChange(index, 'PU_ACHAT', parseFloat(e.target.value) || 0)}
          min="0"
          step="0.01"
          style={{
            width: '80px',
            padding: '4px',
            border: '1px solid #ced4da',
            borderRadius: '3px',
            fontSize: '11px',
            textAlign: 'center'
          }}
        />
      </td>
      <td style={{ padding: '8px' }}>
        <input
          type="number"
          value={item.PU_VENTE}
          onChange={(e) => handlePrestationFieldChange(index, 'PU_VENTE', parseFloat(e.target.value) || 0)}
          min="0"
          step="0.01"
          style={{
            width: '80px',
            padding: '4px',
            border: '1px solid #ced4da',
            borderRadius: '3px',
            fontSize: '11px',
            textAlign: 'center'
          }}
        />
      </td>
      <td style={{ padding: '8px', textAlign: 'right', fontSize: '12px' }}>
        ${formatNumber(item.TTC_ACHAT)}
      </td>
      <td style={{ padding: '8px', textAlign: 'right', fontSize: '12px' }}>
        ${formatNumber(item.TTC_VENTE)}
      </td>
      <td style={{ padding: '8px', textAlign: 'right', fontSize: '12px', color: item.MARGE >= 0 ? '#28a745' : '#dc3545' }}>
        ${formatNumber(item.MARGE)}
      </td>
      <td style={{ padding: '8px', textAlign: 'center' }}>
        <button
          onClick={() => handleDeletePrestationLine(index)}
          style={{
            background: '#dc3545',
            color: 'white',
            border: 'none',
            borderRadius: '3px',
            padding: '4px 8px',
            fontSize: '10px',
            cursor: 'pointer'
          }}
        >
          <i className="fas fa-trash"></i>
        </button>
      </td>
    </tr>
  )

  return (
    <ModalContainer
      isOpen={isOpen}
      onClose={onClose}
      title="MODIFICATION TARIFAIRE"
      subtitle={`${formData?.bureau || ''} ${formData?.service_vendu || ''} - ${formData?.client || ''}`}
      badge={formData?.code}
      onSave={handleSaveModifications}
      isUpdating={isUpdating}
      showFullscreenButton={true}
      showSaveButton={true}
      showResizeHandles={true}
      modalOptions={{
        initialWidth: '95%',
        initialHeight: '98vh',
        minWidth: 800,
        minHeight: 600
      }}
      containerStyle={{
        padding: 0
      }}
    >
      {/* Carte des totaux */}
      <div style={{
        background: 'white',
        borderRadius: '8px',
        padding: '20px',
        marginBottom: '24px',
        border: '1px solid #e9ecef'
      }}>
        <h3 style={{
          fontSize: '16px',
          fontWeight: '600',
          color: '#8b0000',
          margin: '0 0 16px 0',
          borderBottom: '2px solid #8b0000',
          paddingBottom: '8px'
        }}>
          Récapitulatif financier
        </h3>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px'
        }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Total Achat</div>
            <div style={{ fontSize: '18px', fontWeight: '600', color: '#ffc107' }}>
              ${formatNumber(totalAchat)}
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Total Vente</div>
            <div style={{ fontSize: '18px', fontWeight: '600', color: '#28a745' }}>
              ${formatNumber(totalVente + totalPrestations)}
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Marge Globale</div>
            <div style={{ fontSize: '18px', fontWeight: '600', color: '#dc3545' }}>
              ${formatNumber(margeGlobale)} ({pourcentageMarge.toFixed(1)}%)
            </div>
          </div>
        </div>
      </div>

      {/* Tableau des débours */}
      <div style={{
        background: 'white',
        borderRadius: '8px',
        padding: '20px',
        marginBottom: '24px',
        border: '1px solid #e9ecef'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          margin: '0 0 16px 0',
          fontSize: '16px',
          fontWeight: '600',
          color: '#8b0000',
          borderBottom: '2px solid #8b0000',
          paddingBottom: '8px'
        }}>
          <span>Débours Opérationnel</span>
          <button
            onClick={handleAddDeboursLine}
            style={{
              padding: '6px 12px',
              background: '#28a745',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              fontSize: '12px',
              fontWeight: '500',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <i className="fas fa-plus"></i>
            Ajouter une ligne
          </button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8f9fa', borderBottom: '2px solid #dee2e6' }}>
                <th style={{ padding: '8px', textAlign: 'left', fontSize: '12px', color: '#495057', fontWeight: '600' }}>N°</th>
                <th style={{ padding: '8px', textAlign: 'left', fontSize: '12px', color: '#495057', fontWeight: '600' }}>DÉBOURS</th>
                <th style={{ padding: '8px', textAlign: 'left', fontSize: '12px', color: '#495057', fontWeight: '600' }}>CATÉGORIE</th>
                <th style={{ padding: '8px', textAlign: 'left', fontSize: '12px', color: '#495057', fontWeight: '600' }}>UOM</th>
                <th style={{ padding: '8px', textAlign: 'center', fontSize: '12px', color: '#495057', fontWeight: '600' }}>TVA</th>
                <th style={{ padding: '8px', textAlign: 'center', fontSize: '12px', color: '#495057', fontWeight: '600' }}>QTÉ</th>
                <th style={{ padding: '8px', textAlign: 'center', fontSize: '12px', color: '#495057', fontWeight: '600' }}>PU ACHAT</th>
                <th style={{ padding: '8px', textAlign: 'center', fontSize: '12px', color: '#495057', fontWeight: '600' }}>PU VENTE</th>
                <th style={{ padding: '8px', textAlign: 'right', fontSize: '12px', color: '#495057', fontWeight: '600' }}>TTC ACHAT</th>
                <th style={{ padding: '8px', textAlign: 'right', fontSize: '12px', color: '#495057', fontWeight: '600' }}>TTC VENTE</th>
                <th style={{ padding: '8px', textAlign: 'right', fontSize: '12px', color: '#495057', fontWeight: '600' }}>MARGE</th>
                <th style={{ padding: '8px', textAlign: 'center', fontSize: '12px', color: '#495057', fontWeight: '600' }}></th>
              </tr>
            </thead>
            <tbody>
              {localDeboursData.length === 0 ? (
                <tr>
                  <td colSpan={12} style={{ textAlign: 'center', padding: '20px', color: '#6c757d' }}>
                    <div style={{ fontSize: '14px' }}>
                      <i className="fas fa-inbox" style={{ fontSize: '36px', marginBottom: '8px', display: 'block', color: '#dee2e6' }}></i>
                      Aucun débours ajouté
                    </div>
                  </td>
                </tr>
              ) : (
                localDeboursData.map((debours, index) => (
                  <DeboursRow key={debours.num} item={debours} index={index} />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tableau des prestations */}
      <div style={{
        background: 'white',
        borderRadius: '8px',
        padding: '20px',
        marginBottom: '24px',
        border: '1px solid #e9ecef'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          margin: '0 0 16px 0',
          fontSize: '16px',
          fontWeight: '600',
          color: '#8b0000',
          borderBottom: '2px solid #8b0000',
          paddingBottom: '8px'
        }}>
          <span>Prestations</span>
          <button
            onClick={handleAddPrestationLine}
            style={{
              padding: '6px 12px',
              background: '#28a745',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              fontSize: '12px',
              fontWeight: '500',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <i className="fas fa-plus"></i>
            Ajouter une ligne
          </button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8f9fa', borderBottom: '2px solid #dee2e6' }}>
                <th style={{ padding: '8px', textAlign: 'left', fontSize: '12px', color: '#495057', fontWeight: '600' }}>N°</th>
                <th style={{ padding: '8px', textAlign: 'left', fontSize: '12px', color: '#495057', fontWeight: '600' }}>PRESTATION</th>
                <th style={{ padding: '8px', textAlign: 'left', fontSize: '12px', color: '#495057', fontWeight: '600' }}>CATÉGORIE</th>
                <th style={{ padding: '8px', textAlign: 'left', fontSize: '12px', color: '#495057', fontWeight: '600' }}>UOM</th>
                <th style={{ padding: '8px', textAlign: 'center', fontSize: '12px', color: '#495057', fontWeight: '600' }}>TVA</th>
                <th style={{ padding: '8px', textAlign: 'center', fontSize: '12px', color: '#495057', fontWeight: '600' }}>QTÉ</th>
                <th style={{ padding: '8px', textAlign: 'center', fontSize: '12px', color: '#495057', fontWeight: '600' }}>PU ACHAT</th>
                <th style={{ padding: '8px', textAlign: 'center', fontSize: '12px', color: '#495057', fontWeight: '600' }}>PU VENTE</th>
                <th style={{ padding: '8px', textAlign: 'right', fontSize: '12px', color: '#495057', fontWeight: '600' }}>TTC ACHAT</th>
                <th style={{ padding: '8px', textAlign: 'right', fontSize: '12px', color: '#495057', fontWeight: '600' }}>TTC VENTE</th>
                <th style={{ padding: '8px', textAlign: 'right', fontSize: '12px', color: '#495057', fontWeight: '600' }}>MARGE</th>
                <th style={{ padding: '8px', textAlign: 'center', fontSize: '12px', color: '#495057', fontWeight: '600' }}></th>
              </tr>
            </thead>
            <tbody>
              {localPrestationData.length === 0 ? (
                <tr>
                  <td colSpan={12} style={{ textAlign: 'center', padding: '20px', color: '#6c757d' }}>
                    <div style={{ fontSize: '14px' }}>
                      <i className="fas fa-inbox" style={{ fontSize: '36px', marginBottom: '8px', display: 'block', color: '#dee2e6' }}></i>
                      Aucune prestation ajoutée
                    </div>
                  </td>
                </tr>
              ) : (
                localPrestationData.map((prestation, index) => (
                  <PrestationRow key={prestation.num} item={prestation} index={index} />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Toast notification */}
      {showToast && (
        <div style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          background: '#28a745',
          color: 'white',
          padding: '12px 20px',
          borderRadius: '6px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
          zIndex: 1201,
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <i className="fas fa-check-circle"></i>
          {toastMessage}
        </div>
      )}
    </ModalContainer>
  )
}

export default RecapTarifModalExample
