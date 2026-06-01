import React, { useState, useEffect } from 'react'
import { createClient } from '@supabase/supabase-js'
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

const RecapTarifModal: React.FC<RecapTarifModalProps> = ({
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
  
  // États pour le drag and drop
  const [isDragging, setIsDragging] = useState(false)
  const [modalPosition, setModalPosition] = useState({ x: 0, y: 0 })
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  
  // États pour le plein écran et redimensionnement
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isResizing, setIsResizing] = useState(false)
  const [modalSize, setModalSize] = useState({ width: '95%', height: '98vh' })
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, width: 0, height: 0 })
  const [resizeDirection, setResizeDirection] = useState('')
  
  // États pour les données locales
  const [localDeboursData, setLocalDeboursData] = useState<DeboursItem[]>([])
  const [localPrestationData, setLocalPrestationData] = useState<PrestationItem[]>([])
  const [isUpdating, setIsUpdating] = useState(false)
  
  // États pour les données des sélections (chargées mais non utilisées actuellement)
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

  // Fonctions pour le drag and drop
  const handleMouseDown = (e: React.MouseEvent) => {
    // Empêcher le drag si on clique sur un bouton
    if ((e.target as HTMLElement).closest('button')) {
      return
    }
    
    setIsDragging(true)
    setDragStart({
      x: e.clientX - modalPosition.x,
      y: e.clientY - modalPosition.y
    })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return
    
    const newX = e.clientX - dragStart.x
    const newY = e.clientY - dragStart.y
    
    setModalPosition({ x: newX, y: newY })
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  // Fonctions pour le plein écran
  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen)
    if (!isFullscreen) {
      setModalPosition({ x: 0, y: 0 })
      setModalSize({ width: '100vw', height: '100vh' })
    } else {
      setModalSize({ width: '95%', height: '98vh' })
    }
  }

  // Fonctions pour le redimensionnement
  const handleResizeStart = (e: React.MouseEvent, direction: string) => {
    e.preventDefault()
    e.stopPropagation()
    
    setIsResizing(true)
    setResizeDirection(direction)
    setResizeStart({
      x: e.clientX,
      y: e.clientY,
      width: 0,
      height: 0
    })
    
    // Obtenir les dimensions actuelles du modal
    const modal = e.currentTarget.closest('[data-modal-container]') as HTMLElement
    if (modal) {
      const rect = modal.getBoundingClientRect()
      setResizeStart(prev => ({
        ...prev,
        width: rect.width,
        height: rect.height
      }))
    }
  }

  const handleResizeMove = (e: MouseEvent) => {
    if (!isResizing) return
    
    const deltaX = e.clientX - resizeStart.x
    const deltaY = e.clientY - resizeStart.y
    
    let newWidth = resizeStart.width
    let newHeight = resizeStart.height
    
    // Redimensionner selon la direction
    if (resizeDirection.includes('right')) {
      newWidth = Math.max(600, resizeStart.width + deltaX)
    }
    if (resizeDirection.includes('left')) {
      newWidth = Math.max(600, resizeStart.width - deltaX)
    }
    if (resizeDirection.includes('bottom')) {
      newHeight = Math.max(400, resizeStart.height + deltaY)
    }
    if (resizeDirection.includes('top')) {
      newHeight = Math.max(400, resizeStart.height - deltaY)
    }
    
    setModalSize({
      width: `${newWidth}px`,
      height: `${newHeight}px`
    })
  }

  const handleResizeEnd = () => {
    setIsResizing(false)
    setResizeDirection('')
  }

  // Effet pour gérer les événements de drag et resize
  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const newX = e.clientX - dragStart.x
        const newY = e.clientY - dragStart.y
        
        setModalPosition({ x: newX, y: newY })
      }
      
      if (isResizing) {
        handleResizeMove(e)
      }
    }

    const handleGlobalMouseUp = () => {
      if (isDragging) {
        setIsDragging(false)
      }
      if (isResizing) {
        handleResizeEnd()
      }
    }

    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleGlobalMouseMove)
      document.addEventListener('mouseup', handleGlobalMouseUp)
    }

    return () => {
      document.removeEventListener('mousemove', handleGlobalMouseMove)
      document.removeEventListener('mouseup', handleGlobalMouseUp)
    }
  }, [isDragging, isResizing, dragStart, resizeStart, resizeDirection])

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
    const item = newData[index]
    
    if (item && field === 'DÉBOURS') {
      // Remplir automatiquement les données du libellé sélectionné (uniquement les libellés avec catégorie != prestation)
      const selectedLibelle = libelles.find(libelle => 
        libelle.charge === value && 
        libelle.Categorie?.toLowerCase() !== 'prestation'
      )
      if (selectedLibelle) {
        item.DÉBOURS = value as string
        item.UOM = selectedLibelle.uom || ''
        item.PU_ACHAT = selectedLibelle.montant_achat || 0
        item.PU_VENTE = selectedLibelle.montant_vente || 0
        // Recalculer TTC et Marge
        const qty = item.QTÉ || 1
        const puAchat = item.PU_ACHAT || 0
        const puVente = item.PU_VENTE || 0
        const tva = item.TVA || false
        
        const ttcAchat = qty * puAchat * (tva ? 1.18 : 1)
        const ttcVente = qty * puVente * (tva ? 1.18 : 1)
        const marge = ttcVente - ttcAchat
        
        item.TTC_ACHAT = ttcAchat
        item.TTC_VENTE = ttcVente
        item.MARGE = marge
      } else {
        item.DÉBOURS = value as string
      }
    } else if (item && (field === 'CATÉGORIE' || field === 'UOM')) {
      if (field === 'CATÉGORIE') {
        item.CATÉGORIE = value as string
      } else if (field === 'UOM') {
        item.UOM = value as string
      }
    } else {
      // Gérer les autres champs qui peuvent être de différents types
      if (field === 'TVA') {
        item.TVA = value as boolean
      } else if (field === 'QTÉ') {
        item.QTÉ = value as number
      } else if (field === 'PU_ACHAT') {
        item.PU_ACHAT = value as number
      } else if (field === 'PU_VENTE') {
        item.PU_VENTE = value as number
      } else if (field === 'TTC_ACHAT') {
        item.TTC_ACHAT = value as number
      } else if (field === 'TTC_VENTE') {
        item.TTC_VENTE = value as number
      } else if (field === 'MARGE') {
        item.MARGE = value as number
      } else if (field === 'DÉBOURS') {
        item.DÉBOURS = value as string
      } else if (field === 'CATÉGORIE') {
        item.CATÉGORIE = value as string
      } else if (field === 'UOM') {
        item.UOM = value as string
      }
      
      // Recalculer les TTC et Marge si nécessaire
      if (field === 'QTÉ' || field === 'PU_ACHAT' || field === 'PU_VENTE' || field === 'TVA') {
        const qty = parseFloat(item.QTÉ.toString()) || 0
        const puAchat = parseFloat(item.PU_ACHAT.toString()) || 0
        const puVente = parseFloat(item.PU_VENTE.toString()) || 0
        const tva = item.TVA
        
        const ttcAchat = qty * puAchat * (tva ? 1.18 : 1)
        const ttcVente = qty * puVente * (tva ? 1.18 : 1)
        const marge = ttcVente - ttcAchat
        
        item.TTC_ACHAT = ttcAchat
        item.TTC_VENTE = ttcVente
        item.MARGE = marge
      }
    }
    
    setLocalDeboursData(newData)
  }

  // Fonctions pour gérer les changements dans les prestations
  const handlePrestationFieldChange = (index: number, field: keyof PrestationItem, value: string | number | boolean) => {
    const newData = [...localPrestationData]
    const item = newData[index]
    
    if (item && field === 'PRESTATION') {
      // Remplir automatiquement les données du libellé sélectionné (uniquement les libellés avec catégorie = prestation)
      const selectedLibelle = libelles.find(libelle => 
        libelle.charge === value && 
        libelle.Categorie?.toLowerCase() === 'prestation'
      )
      if (selectedLibelle) {
        item.PRESTATION = value as string
        item.UOM = selectedLibelle.uom || ''
        item.PU_ACHAT = selectedLibelle.montant_achat || 0
        item.PU_VENTE = selectedLibelle.montant_vente || 0
        // Recalculer TTC et Marge
        const qty = item.QTÉ || 1
        const puAchat = item.PU_ACHAT || 0
        const puVente = item.PU_VENTE || 0
        const tva = item.TVA || false
        
        const ttcAchat = qty * puAchat * (tva ? 1.18 : 1)
        const ttcVente = qty * puVente * (tva ? 1.18 : 1)
        const marge = ttcVente - ttcAchat
        
        item.TTC_ACHAT = ttcAchat
        item.TTC_VENTE = ttcVente
        item.MARGE = marge
      } else {
        item.PRESTATION = value as string
      }
    } else if (item && (field === 'CATÉGORIE' || field === 'UOM')) {
      if (field === 'CATÉGORIE') {
        item.CATÉGORIE = value as string
      } else if (field === 'UOM') {
        item.UOM = value as string
      }
    } else {
      // Gérer les autres champs qui peuvent être de différents types
      if (field === 'TVA') {
        item.TVA = value as boolean
      } else if (field === 'QTÉ') {
        item.QTÉ = value as number
      } else if (field === 'PU_ACHAT') {
        item.PU_ACHAT = value as number
      } else if (field === 'PU_VENTE') {
        item.PU_VENTE = value as number
      } else if (field === 'TTC_ACHAT') {
        item.TTC_ACHAT = value as number
      } else if (field === 'TTC_VENTE') {
        item.TTC_VENTE = value as number
      } else if (field === 'MARGE') {
        item.MARGE = value as number
      } else if (field === 'PRESTATION') {
        item.PRESTATION = value as string
      } else if (field === 'CATÉGORIE') {
        item.CATÉGORIE = value as string
      } else if (field === 'UOM') {
        item.UOM = value as string
      }
      
      // Recalculer les TTC et Marge si nécessaire
      if (field === 'QTÉ' || field === 'PU_ACHAT' || field === 'PU_VENTE' || field === 'TVA') {
        const qty = parseFloat(item.QTÉ.toString()) || 0
        const puAchat = parseFloat(item.PU_ACHAT.toString()) || 0
        const puVente = parseFloat(item.PU_VENTE.toString()) || 0
        const tva = item.TVA
        
        const ttcAchat = qty * puAchat * (tva ? 1.18 : 1)
        const ttcVente = qty * puVente * (tva ? 1.18 : 1)
        const marge = ttcVente - ttcAchat
        
        item.TTC_ACHAT = ttcAchat
        item.TTC_VENTE = ttcVente
        item.MARGE = marge
      }
    }
    
    setLocalPrestationData(newData)
  }

  // Fonction pour ajouter une ligne de débours
  const handleAddDeboursLine = () => {
    const newDebours: DeboursItem = {
      num: (localDeboursData || []).length + 1,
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
      num: (localPrestationData || []).length + 1,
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
        
        // Utiliser directement les données locales déjà mises à jour (pas de rechargement depuis la base)
        // Notifier le composant parent des nouvelles données pour rafraîchir le tableau en arrière-plan
        if (onRefreshData) {
          onRefreshData()
        }
        
        // Émettre un événement de rafraîchissement global
        eventBus.emit('grille-updated', { 
          id: formData?.id, 
          code: formData?.code, 
          modifiedFields: updatedData 
        })
        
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
          
          // Utiliser directement les données locales déjà mises à jour (pas de rechargement depuis la base)
          // Notifier le composant parent des nouvelles données pour rafraîchir le tableau en arrière-plan
          if (onRefreshData) {
            onRefreshData()
          }
          
          // Émettre un événement de rafraîchissement global
          eventBus.emit('grille-updated', { 
            id: formData?.id, 
            code: formData?.code, 
            modifiedFields: updatedData 
          })
          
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

  if (!isOpen) return null

  // Fonction pour formater les nombres avec des espaces comme séparateurs de milliers
  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(num)
  }

  // Fonction pour obtenir le symbole de la devise
  const getCurrencySymbol = (currency: string) => {
    const symbols: { [key: string]: string } = {
      'EUR': '€',
      'USD': '$',
      'GBP': '£',
      'JPY': '¥',
      'CHF': 'CHF',
      'CAD': 'C$',
      'AUD': 'A$',
      'XOF': 'CFA',
      'XAF': 'FCFA',
      'MAD': 'DH',
      'TND': 'DT',
      'DZD': 'DA',
      'MUR': 'Rs',
      'ZAR': 'R',
      'INR': '₹',
      'CNY': '¥',
      'KRW': '₩',
      'BRL': 'R$',
      'MXN': '$',
      'ARS': '$',
      'CLP': '$',
      'COP': '$',
      'PEN': 'S/',
      'UYU': '$',
      'VEB': 'Bs',
      'BOB': 'Bs',
      'PYG': 'Gs',
      'NGN': '₦',
      'GHS': '₵',
      'KES': 'KSh',
      'TZS': 'TSh',
      'UGX': 'USh',
      'RWF': 'RF',
      'BIF': 'FBu',
      'DJF': 'Fdj',
      'ETB': 'Br',
      'SOS': 'S',
      'SCR': '₨',
      'MVR': 'Rf',
      'LKR': 'Rs',
      'NPR': 'Rs',
      'PKR': 'Rs',
      'BDT': 'Tk',
      'BTN': 'Nu.',
      'AFN': '؋',
      'IRR': '﷼',
      'IQD': 'ع.د',
      'JOD': 'د.ا',
      'KWD': 'د.ك',
      'BHD': 'د.ب',
      'QAR': 'ر.ق',
      'SAR': 'ر.س',
      'AED': 'د.إ',
      'OMR': 'ر.ع',
      'YER': 'ر.ي'
    }
    return symbols[currency] || currency || ''
  }

  // Fonction pour formater avec symbole de devise
  const formatCurrency = (num: number, currency: string) => {
    const symbol = getCurrencySymbol(currency)
    const formattedNumber = new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(num)
    return `${symbol} ${formattedNumber}`
  }

  const totalAchat = (localDeboursData || []).reduce((sum, debours) => sum + (debours.TTC_ACHAT || 0), 0)
  const totalVente = (localDeboursData || []).reduce((sum, debours) => sum + (debours.TTC_VENTE || 0), 0)
  const totalPrestations = (localPrestationData || []).reduce((sum, prestation) => sum + (prestation.TTC_VENTE || 0), 0)
  const totalFacturer = totalVente + totalPrestations
  const margeGlobale = totalFacturer - totalAchat
  const pourcentageMarge = totalAchat > 0 ? (margeGlobale / totalAchat) * 100 : 0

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
      zIndex: 1100
    }}>
      <div style={{
        backgroundColor: '#f8f9fa',
        borderRadius: '8px',
        width: modalSize.width,
        height: modalSize.height,
        maxWidth: isFullscreen ? '100vw' : '1400px',
        maxHeight: isFullscreen ? '100vh' : '98vh',
        overflowY: 'auto',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
        position: 'relative',
        transform: `translate(${modalPosition.x}px, ${modalPosition.y}px)`,
        transition: isDragging || isResizing ? 'none' : 'transform 0.2s ease',
        resize: 'none'
      }}
      data-modal-container="true">
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, #8b0000 0%, #801d1d 50%, #930707 100%)',
          color: 'white',
          padding: '20px 24px',
          borderTopLeftRadius: '8px',
          borderTopRightRadius: '8px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          position: 'sticky',
          top: '0',
          zIndex: '10',
          cursor: isDragging ? 'grabbing' : 'grab',
          userSelect: 'none'
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
              <i 
                className="fas fa-grip-horizontal" 
                style={{ 
                  fontSize: '16px', 
                  opacity: 0.7,
                  cursor: isDragging ? 'grabbing' : 'grab'
                }}
              />
              <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '600' }}>
                MODIFICATION TARIFAIRE
              </h2>
              {formData?.code && (
                <span style={{
                  background: 'rgba(255, 255, 255, 0.2)',
                  padding: '4px 8px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: '500'
                }}>
                  {formData.code}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {formData?.bureau && (
                <span style={{
                  background: 'rgba(255, 255, 255, 0.2)',
                  padding: '4px 8px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: '500'
                }}>
                  {formData.bureau}
                </span>
              )}
              <p style={{ margin: 0, fontSize: '14px', opacity: 0.9 }}>
                {formData?.service_vendu || 'Service'} - {formData?.client || 'Client'}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={toggleFullscreen}
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                border: 'none',
                borderRadius: '4px',
                padding: '8px 16px',
                color: 'white',
                fontSize: '14px',
                fontWeight: '500',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
              title={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
            >
              <i className={`fas ${isFullscreen ? 'fa-compress' : 'fa-expand'}`}></i>
            </button>
            <button
              onClick={handleSaveModifications}
              disabled={isUpdating}
              style={{
                background: isUpdating ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.2)',
                border: 'none',
                borderRadius: '4px',
                padding: '8px 16px',
                color: 'white',
                fontSize: '14px',
                fontWeight: '500',
                cursor: isUpdating ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                opacity: isUpdating ? 0.7 : 1
              }}
            >
              {isUpdating ? (
                <>
                  <i className="fas fa-spinner fa-spin"></i>
                  <span>Sauvegarde...</span>
                </>
              ) : (
                <>
                  <i className="fas fa-save"></i>
                  <span>Sauvegarder</span>
                </>
              )}
            </button>
            <button
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                border: 'none',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontSize: '18px',
                color: 'white'
              }}
            >
              ×
            </button>
          </div>
        </div>

        {/* Content */}
        <div style={{ 
          background: '#ffffff',
          padding: '24px',
          minHeight: '100%'
        }}>
          {/* Tableau des débours */}
          <div style={{
            borderRadius: '8px',
            padding: '20px',
            marginBottom: '24px'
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
                  {!(localDeboursData || []).length ? (
                    <tr>
                      <td colSpan={11} style={{ textAlign: 'center', padding: '20px', color: '#6c757d' }}>
                        <div style={{ fontSize: '14px' }}>
                          <i className="fas fa-inbox" style={{ fontSize: '36px', marginBottom: '8px', display: 'block', color: '#dee2e6' }}></i>
                          Aucun débours ajouté
                        </div>
                      </td>
                    </tr>
                  ) : (
                    (localDeboursData || []).map((debours, index) => (
                      <tr key={debours.num} style={{ borderBottom: '1px solid #dee2e6' }}>
                        <td style={{ padding: '8px', textAlign: 'center' }}>
                          <span style={{ background: '#e9ecef', padding: '2px 6px', borderRadius: '3px', fontSize: '10px' }}>
                            {debours.num}
                          </span>
                        </td>
                        <td style={{ padding: '8px' }}>
                          <select
                            value={debours.DÉBOURS}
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
                              .filter(libelle => 
                                libelle.Categorie?.toLowerCase() !== 'prestation' &&
                                !localDeboursData.some((debours, i) => debours.DÉBOURS === libelle.charge && i !== index)
                              )
                              .map(libelle => (
                                <option key={libelle.id} value={libelle.charge}>
                                  {libelle.charge}
                                </option>
                              ))}
                          </select>
                        </td>
                        <td style={{ padding: '8px' }}>
                          <select
                            value={debours.CATÉGORIE}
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
                            <option value="Débours avec facture">Débours avec facture</option>
                            <option value="FAO">FAO</option>
                            <option value="Débours exceptionnels">Débours exceptionnels</option>
                          </select>
                        </td>
                        <td style={{ padding: '8px' }}>
                          <select
                            value={debours.UOM}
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
                            checked={debours.TVA}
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
                            value={debours.QTÉ}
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
                            value={debours.PU_ACHAT}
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
                            value={debours.PU_VENTE}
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
                          {formatCurrency(debours.TTC_ACHAT, formData?.devise || '')}
                        </td>
                        <td style={{ padding: '8px', textAlign: 'right', fontSize: '12px' }}>
                          {formatCurrency(debours.TTC_VENTE, formData?.devise || '')}
                        </td>
                        <td style={{ padding: '8px', textAlign: 'right', fontSize: '12px', color: debours.MARGE >= 0 ? '#28a745' : '#dc3545' }}>
                          {formatCurrency(debours.MARGE, formData?.devise || '')}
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
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr style={{ background: '#f8f9fa', fontWeight: '600' }}>
                    <td colSpan={8} style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>SOUS-TOTAL DÉBOURS</td>
                    <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatCurrency(totalAchat, formData?.devise || '')}</td>
                    <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatCurrency(totalVente, formData?.devise || '')}</td>
                    <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatCurrency(totalVente - totalAchat, formData?.devise || '')}</td>
                  </tr>
                </tfoot>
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
                  {!(localPrestationData || []).length ? (
                    <tr>
                      <td colSpan={12} style={{ textAlign: 'center', padding: '20px', color: '#6c757d' }}>
                        <div style={{ fontSize: '14px' }}>
                          <i className="fas fa-inbox" style={{ fontSize: '36px', marginBottom: '8px', display: 'block', color: '#dee2e6' }}></i>
                          Aucune prestation ajoutée
                        </div>
                      </td>
                    </tr>
                  ) : (
                    (localPrestationData || []).map((prestation, index) => (
                      <tr key={prestation.num}>
                        <td style={{ padding: '8px' }}>
                          <span style={{ background: '#e9ecef', padding: '2px 6px', borderRadius: '3px', fontSize: '10px' }}>
                            {prestation.num}
                          </span>
                        </td>
                        <td style={{ padding: '8px' }}>
                          <select
                            value={prestation.PRESTATION}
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
                              .filter(libelle => 
                                libelle.Categorie?.toLowerCase() === 'prestation' &&
                                !localPrestationData.some((prestation, i) => prestation.PRESTATION === libelle.charge && i !== index)
                              )
                              .map(libelle => (
                                <option key={libelle.id} value={libelle.charge}>
                                  {libelle.charge}
                                </option>
                              ))}
                          </select>
                        </td>
                        <td style={{ padding: '8px' }}>
                          <select
                            value={prestation.CATÉGORIE}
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
                            value={prestation.UOM}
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
                            checked={prestation.TVA}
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
                            value={prestation.QTÉ}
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
                            value={prestation.PU_ACHAT}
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
                            value={prestation.PU_VENTE}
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
                          {formatCurrency(prestation.TTC_ACHAT, formData?.devise || '')}
                        </td>
                        <td style={{ padding: '8px', textAlign: 'right', fontSize: '12px' }}>
                          {formatCurrency(prestation.TTC_VENTE, formData?.devise || '')}
                        </td>
                        <td style={{ padding: '8px', textAlign: 'right', fontSize: '12px', color: prestation.MARGE >= 0 ? '#28a745' : '#dc3545' }}>
                          {formatCurrency(prestation.MARGE, formData?.devise || '')}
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
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr style={{fontWeight: '600' }}>
                    <td colSpan={8} style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>SOUS-TOTAL PRESTATIONS</td>
                    <td style={{ padding: '6px', textAlign: 'right', fontWeight: '600' }}>{formatCurrency((localPrestationData || []).reduce((sum, prestation) => sum + (prestation.TTC_ACHAT || 0), 0), formData?.devise || '')}</td>
                    <td style={{ padding: '6px', textAlign: 'right', fontWeight: '600' }}>{formatCurrency(totalPrestations, formData?.devise || '')}</td>
                    <td style={{ padding: '6px', textAlign: 'right', fontWeight: '600' }}>{formatCurrency(totalPrestations - (localPrestationData || []).reduce((sum, prestation) => sum + (prestation.TTC_ACHAT || 0), 0), formData?.devise || '')}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Carte des totaux - Récapitulatif financier */}
          <div style={{
            borderRadius: '8px',
            padding: '20px',
            marginBottom: '24px'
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
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: '0',
              marginBottom: '24px',
              border: '1px solid #dee2e6',
              borderRadius: '8px',
              overflow: 'hidden'
            }}>
              {/* Première ligne - 4 colonnes */}
              <div style={{
                background: '#ffffff',
                borderRight: '1px solid #dee2e6',
                borderBottom: '1px solid #dee2e6',
                padding: '15px',
                textAlign: 'center',
                transition: 'all 0.3s ease',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f1f3f5'
                e.currentTarget.style.transform = 'scale(1.02)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#ffffff'
                e.currentTarget.style.transform = 'scale(1)'
              }}>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                  TOTAL DÉBOURS ACHAT
                </div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#007bff' }}>
                  {formatCurrency(totalAchat, formData?.devise || '')}
                </div>
              </div>
              
              <div style={{
                background: '#ffffff',
                borderRight: '1px solid #dee2e6',
                borderBottom: '1px solid #dee2e6',
                padding: '15px',
                textAlign: 'center',
                transition: 'all 0.3s ease',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f1f3f5'
                e.currentTarget.style.transform = 'scale(1.02)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#ffffff'
                e.currentTarget.style.transform = 'scale(1)'
              }}>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                  TOTAL DÉBOURS VENTE
                </div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#28a745' }}>
                  {formatCurrency(totalVente, formData?.devise || '')}
                </div>
              </div>
              
              <div style={{
                background: '#ffffff',
                borderRight: '1px solid #dee2e6',
                borderBottom: '1px solid #dee2e6',
                padding: '15px',
                textAlign: 'center',
                transition: 'all 0.3s ease',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f1f3f5'
                e.currentTarget.style.transform = 'scale(1.02)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#ffffff'
                e.currentTarget.style.transform = 'scale(1)'
              }}>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                  MARGE DÉBOURS
                </div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#dc3545' }}>
                  {formatCurrency(totalVente - totalAchat, formData?.devise || '')}
                </div>
              </div>
              
              <div style={{
                background: '#ffffff',
                borderBottom: '1px solid #dee2e6',
                padding: '15px',
                textAlign: 'center',
                transition: 'all 0.3s ease',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f1f3f5'
                e.currentTarget.style.transform = 'scale(1.02)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#ffffff'
                e.currentTarget.style.transform = 'scale(1)'
              }}>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                  PRESTATIONS
                </div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#6f42c1' }}>
                  {formatCurrency(totalPrestations, formData?.devise || '')}
                </div>
              </div>
              
              {/* Deuxième ligne - 4 colonnes */}
              <div style={{
                background: '#ffffff',
                borderRight: '1px solid #dee2e6',
                padding: '15px',
                textAlign: 'center',
                transition: 'all 0.3s ease',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f1f3f5'
                e.currentTarget.style.transform = 'scale(1.02)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#ffffff'
                e.currentTarget.style.transform = 'scale(1)'
              }}>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                  TOTAL TVA
                </div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#000000' }}>
                  {formatCurrency(
                    (localDeboursData || []).reduce((sum, debours) => sum + ((debours.TTC_VENTE || 0) - (debours.TTC_ACHAT || 0)), 0) +
                    (localPrestationData || []).reduce((sum, prestation) => sum + ((prestation.TTC_VENTE || 0) - (prestation.TTC_ACHAT || 0)), 0),
                    formData?.devise || ''
                  )}
                </div>
              </div>
              
              <div style={{
                background: '#ffffff',
                borderRight: '1px solid #dee2e6',
                padding: '15px',
                textAlign: 'center',
                transition: 'all 0.3s ease',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f1f3f5'
                e.currentTarget.style.transform = 'scale(1.02)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#ffffff'
                e.currentTarget.style.transform = 'scale(1)'
              }}>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                  MARGE GLOBALE
                </div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#000000' }}>
                  {formatCurrency(margeGlobale, formData?.devise || '')}
                </div>
              </div>
              
              <div style={{
                background: '#ffffff',
                borderRight: '1px solid #dee2e6',
                padding: '15px',
                textAlign: 'center',
                transition: 'all 0.3s ease',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f1f3f5'
                e.currentTarget.style.transform = 'scale(1.02)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#ffffff'
                e.currentTarget.style.transform = 'scale(1)'
              }}>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                  % MARGE
                </div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#000000' }}>
                  {pourcentageMarge.toFixed(2).replace('.', ',')}%
                </div>
              </div>
              
              <div style={{
                background: 'linear-gradient(135deg, #8b0000 0%, #9b2b2b 50%, #930707 100%)',
                border: 'none',
                padding: '15px',
                textAlign: 'center',
                color: 'white',
                transition: 'all 0.3s ease',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'linear-gradient(135deg, #9b2b2b 0%, #ab3b3b 50%, #a31717 100%)'
                e.currentTarget.style.transform = 'scale(1.02)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'linear-gradient(135deg, #8b0000 0%, #9b2b2b 50%, #930707 100%)'
                e.currentTarget.style.transform = 'scale(1)'
              }}>
                <div style={{ fontSize: '12px', marginBottom: '5px', opacity: 0.9 }}>
                  TOTAL À FACTURER
                </div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#ffffff' }}>
                  {formatCurrency(totalFacturer, formData?.devise || '')}
                </div>
              </div>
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
        </div>
      </div>
      
      {/* Handles de redimensionnement */}
      {!isFullscreen && (
        <>
          {/* Coin supérieur gauche */}
          <div
            style={{
              position: 'absolute',
              top: '0',
              left: '0',
              width: '10px',
              height: '10px',
              cursor: 'nw-resize',
              zIndex: 1001
            }}
            onMouseDown={(e) => handleResizeStart(e, 'top-left')}
          />
          
          {/* Coin supérieur droit */}
          <div
            style={{
              position: 'absolute',
              top: '0',
              right: '0',
              width: '10px',
              height: '10px',
              cursor: 'ne-resize',
              zIndex: 1001
            }}
            onMouseDown={(e) => handleResizeStart(e, 'top-right')}
          />
          
          {/* Coin inférieur gauche */}
          <div
            style={{
              position: 'absolute',
              bottom: '0',
              left: '0',
              width: '10px',
              height: '10px',
              cursor: 'sw-resize',
              zIndex: 1001
            }}
            onMouseDown={(e) => handleResizeStart(e, 'bottom-left')}
          />
          
          {/* Coin inférieur droit */}
          <div
            style={{
              position: 'absolute',
              bottom: '0',
              right: '0',
              width: '10px',
              height: '10px',
              cursor: 'se-resize',
              zIndex: 1001
            }}
            onMouseDown={(e) => handleResizeStart(e, 'bottom-right')}
          />
          
          {/* Bord droit */}
          <div
            style={{
              position: 'absolute',
              top: '10px',
              right: '0',
              width: '5px',
              height: 'calc(100% - 20px)',
              cursor: 'e-resize',
              zIndex: 1001
            }}
            onMouseDown={(e) => handleResizeStart(e, 'right')}
          />
          
          {/* Bord inférieur */}
          <div
            style={{
              position: 'absolute',
              bottom: '0',
              left: '10px',
              width: 'calc(100% - 20px)',
              height: '5px',
              cursor: 's-resize',
              zIndex: 1001
            }}
            onMouseDown={(e) => handleResizeStart(e, 'bottom')}
          />
          
          {/* Bord gauche */}
          <div
            style={{
              position: 'absolute',
              top: '10px',
              left: '0',
              width: '5px',
              height: 'calc(100% - 20px)',
              cursor: 'w-resize',
              zIndex: 1001
            }}
            onMouseDown={(e) => handleResizeStart(e, 'left')}
          />
        </>
      )}
    </div>
  )
}

export default RecapTarifModal
