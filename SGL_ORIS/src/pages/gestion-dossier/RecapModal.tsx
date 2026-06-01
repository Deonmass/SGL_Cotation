import React, { useState, useEffect } from 'react'
import { createClient } from '@supabase/supabase-js'
import { RegionsService, Region } from '../../services/regionsService'
import { ServicesService, Service } from '../../services/servicesService'
import { ClientsService, Client } from '../../services/clientsService'
import { CategorieNatureService, CategorieNature } from '../../services/categorieNatureService'
import { grilleFacturationService } from '../../services/grilleFacturationService'
import { eventBus } from '../../utils/eventBus'

interface DeboursItem {
  DÉBOURS: string
  CATÉGORIE: string
  UOM: string
  TVA: boolean
  QTÉ: number
  PU_ACHAT: number
  PU_VENTE: number
  TTC_ACHAT: number
  TTC_VENTE: number
}

interface PrestationItem {
  PRESTATION: string
  CATÉGORIE: string
  UOM: string
  TVA: boolean
  QTÉ: number
  PU_ACHAT: number
  PU_VENTE: number
  TTC_ACHAT: number
  TTC_VENTE: number
}

// Initialiser Supabase
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

interface RecapModalProps {
  isOpen: boolean
  onClose: () => void
  onPDF: () => void
  onSave: () => void
  formData: any
  deboursData: DeboursItem[]
  prestationData: PrestationItem[]
  grilleCode?: string
  isSaving?: boolean
  onUpdateGrille?: (updatedData: any) => Promise<void>
  onRefreshData?: () => void
  onUpdateFormData?: (newData: any) => void
  onOpenTarifModal?: () => void
  autoLoadGrille?: boolean // Nouvelle prop pour charger automatiquement les données
}

const RecapModal: React.FC<RecapModalProps> = ({
  isOpen,
  onClose,
  onPDF,
  onSave,
  formData,
  deboursData,
  prestationData,
  grilleCode,
  isSaving,
  onUpdateGrille,
  onRefreshData,
  onUpdateFormData,
  onOpenTarifModal,
  autoLoadGrille = false
}) => {
  // Vérifier si onRefreshData est disponible
  console.log('onRefreshData disponible:', !!onRefreshData, typeof onRefreshData)
  
  // Logging des données de validation pour diagnostiquer le problème
  console.log('Données de validation reçues:', {
    code: formData?.code,
    validation_commercial: formData?.validation_commercial,
    validation_operation: formData?.validation_operation,
    validation_finances: formData?.validation_finances,
    validation_dg: formData?.validation_dg
  })
  
  // États pour gérer le collapse des sections
  const [isInfosCollapsed, setIsInfosCollapsed] = useState(false)
  const [isDeboursCollapsed, setIsDeboursCollapsed] = useState(false)
  const [isPrestationsCollapsed, setIsPrestationsCollapsed] = useState(false)
  const [showToast, setShowToast] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [localValidations, setLocalValidations] = useState<Record<string, string>>({})
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false)
  const [confirmModal, setConfirmModal] = useState<{
    show: boolean
    validationType: 'commercial' | 'operation' | 'finances' | 'dg' | null
  }>({ show: false, validationType: null })
  
  // États pour les données chargées automatiquement
  const [loadedGrilleData, setLoadedGrilleData] = useState<any>(null)
  const [isLoadingGrille, setIsLoadingGrille] = useState(false)

  // Fonction pour charger les données de la grille à partir du numéro
  const loadGrilleData = async (code: string) => {
    if (!code) return
    
    setIsLoadingGrille(true)
    try {
      console.log('Chargement des données de la grille:', code)
      const grilleData = await grilleFacturationService.getGrilleByCode(code)
      if (grilleData) {
        console.log('Données de grille chargées:', grilleData)
        setLoadedGrilleData(grilleData)
        // Mettre à jour les données du formulaire si la fonction est disponible
        if (onUpdateFormData) {
          onUpdateFormData(grilleData)
        }
      } else {
        console.warn('Aucune donnée trouvée pour la grille:', code)
        setToastMessage('Aucune fiche trouvée pour ce numéro de grille')
        setShowToast(true)
      }
    } catch (error) {
      console.error('Erreur lors du chargement de la grille:', error)
      setToastMessage('Erreur lors du chargement de la fiche')
      setShowToast(true)
    } finally {
      setIsLoadingGrille(false)
    }
  }

  // Effet pour charger automatiquement les données si autoLoadGrille est true
  useEffect(() => {
    console.log('useEffect RecapModal déclenché:', {
      isOpen,
      autoLoadGrille,
      grilleCode,
      loadedGrilleData: !!loadedGrilleData
    })
    if (isOpen && autoLoadGrille && grilleCode && !loadedGrilleData) {
      console.log('Déclenchement du chargement automatique de la grille')
      loadGrilleData(grilleCode)
    }
  }, [isOpen, autoLoadGrille, grilleCode, loadedGrilleData])

  // Utiliser les données chargées si disponibles, sinon utiliser les formData
  const currentFormData = loadedGrilleData || formData
  console.log('currentFormData:', currentFormData)

  // Synchroniser localFormData avec les données chargées
  useEffect(() => {
    if (loadedGrilleData) {
      console.log('Mise à jour de localFormData avec les données chargées:', loadedGrilleData)
      setLocalFormData(loadedGrilleData)
      // Mettre à jour aussi les validations locales
      setLocalValidations({
        validation_commercial: loadedGrilleData.validation_commercial || '',
        validation_operation: loadedGrilleData.validation_operation || '',
        validation_finances: loadedGrilleData.validation_finances || '',
        validation_dg: loadedGrilleData.validation_dg || ''
      })
    } else {
      console.log('Mise à jour de localFormData avec formData:', formData)
      setLocalFormData(formData)
      // Mettre à jour les validations avec les formData
      setLocalValidations({
        validation_commercial: formData?.validation_commercial || '',
        validation_operation: formData?.validation_operation || '',
        validation_finances: formData?.validation_finances || '',
        validation_dg: formData?.validation_dg || ''
      })
    }
  }, [loadedGrilleData, formData])

  // Fonction pour formater la date au format YYYY-MM-DD
  const formatDateForDB = () => {
    const date = new Date()
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  // Fonction pour vérifier si une chaîne est une date valide
  const isValidDate = (dateString: string) => {
    console.log('isValidDate appelé avec:', dateString, typeof dateString)
    
    if (!dateString || typeof dateString !== 'string') {
      console.log('isValidDate: false - pas de dateString ou pas une string')
      return false
    }
    
    // Vérifier le format YYYY-MM-DD
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/
    if (!dateRegex.test(dateString.trim())) {
      console.log('isValidDate: false - format ne correspond pas au regex')
      return false
    }
    
    // Vérifier si la date est valide
    const date = new Date(dateString)
    const isValid = !isNaN(date.getTime())
    console.log('isValidDate: résultat:', isValid, 'date créée:', date)
    return isValid
  }

  // Fonction pour afficher un toast
  const showToastMessage = (message: string) => {
    setToastMessage(message)
    setShowToast(true)
    setTimeout(() => setShowToast(false), 3000)
  }

  // Fonction pour vérifier si une signature est autorisée selon l'ordre
  const canSign = (validationType: 'commercial' | 'operation' | 'finances' | 'dg') => {
    const validationOrder = ['commercial', 'operation', 'finances', 'dg']
    const currentIndex = validationOrder.indexOf(validationType)
    
    // Pour la première validation (commerciale), toujours autorisée
    if (currentIndex === 0) return true
    
    // Vérifier que toutes les validations précédentes sont signées
    for (let i = 0; i < currentIndex; i++) {
      const prevValidation = validationOrder[i]
      const hasValidSignature = 
        (localValidations[`validation_${prevValidation}`] && isValidDate(localValidations[`validation_${prevValidation}`])) ||
        (formData?.[`validation_${prevValidation}`] && isValidDate(formData[`validation_${prevValidation}`]))
      
      if (!hasValidSignature) {
        return false
      }
    }
    
    return true
  }

  // Fonction pour obtenir le nom de la validation précédente requise
  const getRequiredPreviousValidation = (validationType: 'commercial' | 'operation' | 'finances' | 'dg') => {
    const validationOrder = ['commercial', 'operation', 'finances', 'dg']
    const currentIndex = validationOrder.indexOf(validationType)
    
    if (currentIndex === 0) return null
    
    const previousValidation = validationOrder[currentIndex - 1]
    const validationNames = {
      commercial: 'Commerciale',
      operation: 'Opération', 
      finances: 'Finance',
      dg: 'Direction Régionale'
    }
    
    return validationNames[previousValidation as keyof typeof validationNames]
  }

  // Fonction pour gérer la signature
  const handleSignature = (validationType: 'commercial' | 'operation' | 'finances' | 'dg') => {
    // Vérifier si la signature est autorisée selon l'ordre
    if (!canSign(validationType)) {
      const requiredPrevious = getRequiredPreviousValidation(validationType)
      const validationNames = {
        commercial: 'Commerciale',
        operation: 'Opération', 
        finances: 'Finance',
        dg: 'Direction Régionale'
      }
      
      showToastMessage(`La validation ${validationNames[validationType]} nécessite la signature de la validation ${requiredPrevious} avant de pouvoir continuer.`)
      return
    }
    
    setConfirmModal({ show: true, validationType })
  }

  // Fonction pour confirmer la signature
  const confirmSignature = async () => {
    const { validationType } = confirmModal
    if (!validationType) return

    const validationNames = {
      commercial: 'Commerciale',
      operation: 'Opération', 
      finances: 'Finance',
      dg: 'Direction Régionale'
    }

    setConfirmModal({ show: false, validationType: null })

    try {
      const updateData: any = {
        updated_at: new Date().toISOString()
      }

      // Mettre à jour le champ de validation approprié avec la date du jour
      const fieldName = `validation_${validationType}`
      updateData[fieldName] = formatDateForDB()

      // Mettre à jour la grille dans la base de données
      console.log('Tentative de mise à jour de la grille:', formData?.code, 'avec champ:', fieldName, 'valeur:', formatDateForDB())
      const { error, data } = await supabase
        .from('grille_facturation')
        .update(updateData)
        .eq('code', formData?.code)
        .select()

      console.log('Résultat de la mise à jour:', { error, data })

      if (error) {
        console.error('Erreur détaillée de mise à jour:', error)
        throw error
      }

      if (!data || data.length === 0) {
        console.warn('Aucune ligne mise à jour, vérifier le code de la grille:', formData?.code)
      }

      // Mettre à jour l'état local immédiatement
      setLocalValidations((prev: any) => ({
        ...prev,
        [fieldName]: formatDateForDB()
      }))

      // Mettre à jour le formData local immédiatement pour le rafraîchissement de l'interface
      if (onUpdateFormData) {
        onUpdateFormData({
          ...formData,
          [fieldName]: formatDateForDB()
        })
      }

      // Mettre à jour également le localFormData si utilisé pour l'édition
      setLocalFormData((prev: any) => ({
        ...prev,
        [fieldName]: formatDateForDB()
      }))

      showToastMessage(`Signature ${validationNames[validationType]} enregistrée avec succès`)
      
      // Forcer le rechargement des données avec plusieurs tentatives
      console.log('Début du rafraîchissement des données...')
      
      // Utiliser eventBus comme alternative si onRefreshData ne fonctionne pas
      try {
        eventBus.emit('force-refresh-grilles')
        console.log('EventBus force-refresh-grilles émis')
      } catch (e) {
        console.log('EventBus non disponible:', e)
      }
      
      // Première tentative immédiate
      if (onRefreshData) {
        console.log('Appel à onRefreshData (première tentative)')
        onRefreshData()
      } else {
        console.warn('onRefreshData n\'est pas disponible')
      }
      
      // Deuxième tentative après 500ms
      setTimeout(() => {
        if (onRefreshData) {
          console.log('Appel à onRefreshData (deuxième tentative)')
          onRefreshData()
        }
        // Émettre à nouveau l'événement eventBus
        try {
          eventBus.emit('force-refresh-grilles')
        } catch (e) {
          console.log('EventBus non disponible:', e)
        }
      }, 500)
      
      // Troisième tentative après 1500ms pour s'assurer que la BDD est synchronisée
      setTimeout(() => {
        if (onRefreshData) {
          console.log('Appel à onRefreshData (troisième tentative)')
          onRefreshData()
        }
        // Émettre une dernière fois l'événement eventBus
        try {
          eventBus.emit('force-refresh-grilles')
        } catch (e) {
          console.log('EventBus non disponible:', e)
        }
      }, 1500)

    } catch (error) {
      console.error('Erreur complète lors de la signature:', error)
      showToastMessage(`Erreur lors de la signature ${validationNames[validationType]}: ${error instanceof Error ? error.message : 'Erreur inconnue'}`)
    }
  }
  
  // États pour gérer l'édition des informations générales
  const [isEditingInfos, setIsEditingInfos] = useState(false)
  const [editedFormData, setEditedFormData] = useState<any>({})
  const [localFormData, setLocalFormData] = useState<any>(formData)
  const [isUpdating, setIsUpdating] = useState(false)
  
  // États pour les données des sélections
  const [regions, setRegions] = useState<Region[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [categoriesNature, setCategoriesNature] = useState<CategorieNature[]>([])
  
  // Fonction pour démarrer l'édition des informations générales
  const handleStartEditing = () => {
    setIsEditingInfos(true)
    setEditedFormData({ ...localFormData })
    showToastMessage('Mode édition activé pour les informations générales')
  }
  
  // Fonction pour annuler les modifications
  const handleCancelEditing = () => {
    setIsEditingInfos(false)
    setEditedFormData({})
    showToastMessage('Modifications annulées')
  }
  
  // Fonction pour appliquer les modifications
  const handleApplyEditing = async () => {
    try {
      setIsUpdating(true)
      
      // Identifier les champs modifiés
      const modifiedFields: any = {}
      
      // Comparer les données originales avec les données éditées
      Object.keys(editedFormData).forEach(key => {
        // Ne pas inclure le code dans les modifications car il est généré automatiquement
        if (key !== 'code' && editedFormData[key] !== localFormData[key]) {
          modifiedFields[key] = editedFormData[key]
        }
      })
      
      // Vérifier s'il y a des modifications
      if (Object.keys(modifiedFields).length === 0) {
        showToastMessage('Aucune modification détectée')
        setIsEditingInfos(false)
        setIsUpdating(false)
        return
      }
      
      // Ajouter le code généré si le bureau a changé
      if (editedFormData.bureau !== localFormData.bureau) {
        modifiedFields.code = editedFormData.code
      }
      
      // Créer les nouvelles données complètes en fusionnant avec les données actuelles
      const newFormData = { ...localFormData, ...editedFormData }
      
      // Appeler la fonction de mise à jour si elle existe
      if (onUpdateGrille) {
        await onUpdateGrille(modifiedFields)
        showToastMessage('Modifications appliquées avec succès')
        // Mettre à jour les données locales et du parent
        setLocalFormData(newFormData)
        if (onUpdateFormData) {
          onUpdateFormData(newFormData)
        }
        // Émettre un événement de rafraîchissement global
        eventBus.emit('grille-updated', { id: localFormData?.id, code: localFormData?.code, modifiedFields })
        // Rafraîchir les données après la mise à jour
        if (onRefreshData) {
          onRefreshData()
        }
      } else {
        // Fallback: mise à jour directe via Supabase
        const { error } = await supabase
          .from('grille_facturation')
          .update(modifiedFields)
          .eq('id', localFormData?.id)
        
        if (error) {
          console.error('Erreur lors de la mise à jour:', error)
          showToastMessage('Erreur lors de la mise à jour')
        } else {
          showToastMessage('Modifications appliquées avec succès')
          // Mettre à jour les données locales et du parent
          setLocalFormData(newFormData)
          if (onUpdateFormData) {
            onUpdateFormData(newFormData)
          }
          // Émettre un événement de rafraîchissement global
          eventBus.emit('grille-updated', { id: localFormData?.id, code: localFormData?.code, modifiedFields })
          // Rafraîchir les données après la mise à jour
          if (onRefreshData) {
            onRefreshData()
          }
        }
      }
      
      setIsEditingInfos(false)
    } catch (error) {
      console.error('Erreur lors de l\'application des modifications:', error)
      showToastMessage('Erreur lors de la mise à jour')
    } finally {
      setIsUpdating(false)
    }
  }
  
  // Charger les données pour les sélections
  useEffect(() => {
    const loadData = async () => {
      try {
        const [regionsData, servicesData, clientsData, categoriesNatureData] = await Promise.all([
          RegionsService.getAllRegions(),
          ServicesService.getAllServices(),
          ClientsService.getAllClients(),
          CategorieNatureService.getAllCategories()
        ])
        setRegions(regionsData)
        setServices(servicesData)
        setClients(clientsData)
        setCategoriesNature(categoriesNatureData)
      } catch (error) {
        console.error('Erreur lors du chargement des données:', error)
      }
    }
    
    if (isEditingInfos) {
      loadData()
    }
  }, [isEditingInfos])

  // Synchroniser localFormData avec formData quand la prop change
  useEffect(() => {
    setLocalFormData(formData)
  }, [formData])

  // Réinitialiser le mode édition quand le modal se ferme
  useEffect(() => {
    if (!isOpen) {
      setIsEditingInfos(false)
      setEditedFormData({})
    }
  }, [isOpen])
  
  // Fonction pour gérer les changements de champs
  const handleFieldChange = (field: string, value: string) => {
    setEditedFormData((prev: any) => {
      const newData = { ...prev, [field]: value }
      
      // Si le bureau change, mettre à jour le code selon la nomenclature
      if (field === 'bureau') {
        const newCode = generateCodeForBureau(value, prev.code || localFormData.code)
        newData.code = newCode
      }
      
      return newData
    })
  }
  
  // Fonction pour générer un code selon la nomenclature pour un bureau donné
  const generateCodeForBureau = (bureauName: string, currentCode?: string): string => {
    // Obtenir l'ID de la région selon les noms exacts
    const regionMap: { [key: string]: number } = {
      'Région Ouest': 1,
      'Région Est': 2,
      'Région Sud': 3
    }
    const regionId = regionMap[bureauName] || 1
    
    // Si un code existe déjà, extraire l'année et le numéro séquentiel
    if (currentCode && currentCode.length >= 8) {
      const currentYear = currentCode.substring(2, 6) // FF{YYYY}{RR}{SSSS}
      const sequentialNumber = currentCode.substring(8) // {SSSS}
      return `FF${currentYear}${regionId.toString().padStart(2, '0')}${sequentialNumber}`
    }
    
    // Sinon, générer un nouveau code complet
    const currentYear = new Date().getFullYear()
    const randomSequential = Math.floor(Math.random() * 9000) + 1000
    return `FF${currentYear}${regionId.toString().padStart(2, '0')}${randomSequential.toString().padStart(4, '0')}`
  }

  if (!isOpen) return null

  // Fonction pour formater les nombres avec des espaces comme séparateurs de milliers
  const formatNumber = (num: number): string => {
    return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  }

  // Fonction pour obtenir l'ID de la région à partir de son nom
  const getRegionId = (regionName: string): string => {
    const regionMap: { [key: string]: number } = {
      'Ouest': 1,
      'Nord': 2,
      'Sud': 3,
      'Est': 4
    }
    return regionMap[regionName]?.toString() || '1'
  }

  // Fonction pour générer le numéro de facture
  const generateFactureNumber = (localFormData: any): string => {
    const currentYear = new Date().getFullYear().toString()
    const regionId = getRegionId(localFormData.region || 'Ouest')
    // Simuler un numéro séquentiel (à remplacer par le vrai numéro de la base de données)
    const sequentialNumber = '0001'
    return `FF${currentYear}${regionId}${sequentialNumber}`
  }

  // Calculer les totaux
  // Utiliser les données depuis localFormData (chargées automatiquement) ou depuis les props
  const currentDeboursData = localFormData?.debours || deboursData || []
  const currentPrestationData = localFormData?.prestations || prestationData || []
  
  console.log('Données utilisées:', {
    debours: currentDeboursData,
    prestations: currentPrestationData,
    localFormDataDebours: localFormData?.debours,
    propsDebours: deboursData
  })
  
  const totalAchat = currentDeboursData.reduce((sum: number, debours: DeboursItem) => sum + (debours.TTC_ACHAT || 0), 0)
  const totalVente = currentDeboursData.reduce((sum: number, debours: DeboursItem) => sum + (debours.TTC_VENTE || 0), 0)
  const totalPrestations = currentPrestationData.reduce((sum: number, prestation: PrestationItem) => sum + (prestation.TTC_VENTE || 0), 0)
  const margeDebours = totalVente - totalAchat
  const totalTVA = (
    currentDeboursData.reduce((sum: number, debours: DeboursItem) => sum + ((debours.TTC_VENTE || 0) - (debours.TTC_ACHAT || 0)), 0) +
    currentPrestationData.reduce((sum: number, prestation: PrestationItem) => sum + ((prestation.TTC_VENTE || 0) - (prestation.TTC_ACHAT || 0)), 0)
  )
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
      zIndex: 1000
    }}>
      <div style={{
        backgroundColor: '#f8f9fa',
        borderRadius: '8px',
        width: '95%',
        maxWidth: '1400px',
        maxHeight: '98vh',
        overflowY: 'auto',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
        position: 'relative'
      }}>
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, #8b0000 0%, #6d1b1b 50%, #930707 100%)',
          color: 'white',
          padding: '20px 24px',
          borderTopLeftRadius: '8px',
          borderTopRightRadius: '8px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          position: 'sticky',
          top: '0',
          zIndex: '10'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
              <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '600' }}>
                GRILLE DE FACTURATION
              </h2>
              {(editedFormData?.code || localFormData?.code) && (
                <span style={{
                  background: 'rgba(255, 255, 255, 0.2)',
                  padding: '4px 8px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: '500'
                }}>
                  {editedFormData?.code || localFormData.code}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {(editedFormData?.bureau || localFormData?.bureau) && (
                <span style={{
                  background: 'rgba(255, 255, 255, 0.2)',
                  padding: '4px 8px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: '500'
                }}>
                  {editedFormData?.bureau || localFormData.bureau}
                </span>
              )}
              <p style={{ margin: 0, fontSize: '14px', opacity: 0.9 }}>
                {editedFormData?.service_vendu || localFormData?.service_vendu || 'Service'} - {editedFormData?.client || localFormData?.client || 'Client'}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => {
                if (isGeneratingPDF) return // Empêcher les clics multiples
                
                setIsGeneratingPDF(true)
                
                // Importer html2canvas et jsPDF pour générer le PDF
                import('html2canvas').then(({ default: html2canvas }) => {
                  import('jspdf').then(({ default: jsPDF }) => {
                    const element = document.querySelector('.pdf-container') as HTMLElement
                    if (element) {
                      html2canvas(element, { 
                        scale: 2,
                        useCORS: true,
                        logging: false
                      }).then(canvas => {
                        const imgData = canvas.toDataURL('image/png', 1.0)
                        
                        // Format A4 sans marges (210mm x 297mm)
                        const pdf = new jsPDF({
                          orientation: 'portrait',
                          unit: 'mm',
                          format: 'a4'
                        })
                        
                        const a4Width = 210
                        const a4Height = 297
                        const margin = 10 // 10mm de marge
                        const usableWidth = a4Width - (margin * 2)
                        const usableHeight = a4Height - (margin * 2)
                        
                        // Ajouter une bordure noire de 1px autour du contenu
                        pdf.setDrawColor(0, 0, 0) // Noir
                        pdf.setLineWidth(0.1) // Ligne fine de 0.1mm
                        pdf.rect(margin, margin, usableWidth, usableHeight) // Dessiner le rectangle
                        
                        // Calculer les dimensions de l'image avec marges (légèrement réduites pour ne pas chevaucher la bordure)
                        const imgWidth = usableWidth - 0.5 // Réduire de 0.5mm
                        const imgHeight = (canvas.height * imgWidth) / canvas.width
                        let heightLeft = imgHeight
                        let position = margin + 0.25 // Centrer avec la bordure
                        
                        // Ajouter la première page avec marge
                        pdf.addImage(imgData, 'PNG', margin + 0.25, margin + 0.25, imgWidth, imgHeight)
                        heightLeft -= usableHeight
                        
                        // Ajouter les pages supplémentaires si nécessaire
                        while (heightLeft >= 0) {
                          position = margin + 0.25 - (imgHeight - heightLeft)
                          pdf.addPage()
                          // Redessiner la bordure sur chaque page
                          pdf.setDrawColor(0, 0, 0)
                          pdf.setLineWidth(0.1)
                          pdf.rect(margin, margin, usableWidth, usableHeight)
                          pdf.addImage(imgData, 'PNG', margin + 0.25, position, imgWidth, imgHeight)
                          heightLeft -= usableHeight
                        }
                        
                        // Générer un nom de fichier avec la date et le numéro de grille
                        const date = new Date().toISOString().split('T')[0]
                        const fileName = `Grille-Facturation-${formData?.code || date}.pdf`
                        
                        // Sauvegarder le PDF localement
                        pdf.save(fileName)
                        
                        // Afficher une confirmation (optionnel)
                        console.log(`PDF généré: ${fileName}`)
                        
                        // Réactiver le bouton après la génération
                        setIsGeneratingPDF(false)
                      }).catch(error => {
                        console.error('Erreur lors de la génération du PDF:', error)
                        setIsGeneratingPDF(false)
                      })
                    } else {
                      console.error('Élément non trouvé pour la génération PDF')
                      setIsGeneratingPDF(false)
                    }
                  }).catch(error => {
                    console.error('Erreur lors du chargement des librairies PDF:', error)
                    setIsGeneratingPDF(false)
                  })
                }).catch(error => {
                  console.error('Erreur lors du chargement de html2canvas:', error)
                  setIsGeneratingPDF(false)
                })
              }}
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                border: 'none',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isGeneratingPDF ? 'not-allowed' : 'pointer',
                fontSize: '18px',
                color: 'white',
                opacity: isGeneratingPDF ? 0.7 : 1
              }}
              title="Générer un PDF"
            >
              {isGeneratingPDF ? (
                <i className="fas fa-spinner fa-spin"></i>
              ) : (
                <i className="fas fa-file-pdf"></i>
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
        <div style={{ padding: '24px' }} className="pdf-container">
          <>
              {/* Tableaux unifiés */}
              <div style={{
                background: 'white',
                borderRadius: '8px',
                padding: '20px',
                marginBottom: '24px',
                border: '1px solid #e9ecef'
              }}>
                {/* Informations générales */}
                <div 
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'space-between',
                    margin: '0 0 16px 0', 
                    fontSize: '16px', 
                    fontWeight: '600', 
                    color: '#8b0000',
                    borderBottom: '2px solid #8b0000',
                    paddingBottom: '8px',
                    cursor: 'pointer'
                  }}
                  onClick={() => setIsInfosCollapsed(!isInfosCollapsed)}
                >
                  <span>Informations générales</span>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <div 
                      style={{ 
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'rgba(139, 0, 0, 0.1)',
                        transition: 'all 0.3s ease',
                        cursor: 'pointer',
                        position: 'relative'
                      }}
                    >
                      <span style={{ 
                        fontSize: '12px', 
                        color: '#8b0000',
                        fontWeight: '300',
                        transition: 'transform 0.3s ease'
                      }}>
                        {isInfosCollapsed ? '›' : '‹'}
                      </span>
                      <div style={{
                        position: 'absolute',
                        bottom: '30px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: '#333',
                        color: 'white',
                        padding: '6px 10px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        whiteSpace: 'nowrap',
                        opacity: 0,
                        transition: 'opacity 0.3s ease',
                        pointerEvents: 'none',
                        zIndex: 1000
                      }}>
                        {isInfosCollapsed ? 'Déplier' : 'Replier'}
                      </div>
                    </div>
                    <div 
                      style={{ 
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'rgba(139, 0, 0, 0.2)',
                        transition: 'all 0.3s ease',
                        cursor: 'pointer',
                        position: 'relative'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(139, 0, 0, 0.3)'
                        e.currentTarget.style.transform = 'scale(1.1)'
                        const tooltip = e.currentTarget.querySelector('div')
                        if (tooltip) tooltip.style.opacity = '1'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(139, 0, 0, 0.2)'
                        e.currentTarget.style.transform = 'scale(1)'
                        const tooltip = e.currentTarget.querySelector('div')
                        if (tooltip) tooltip.style.opacity = '0'
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleStartEditing()
                      }}
                    >
                      <svg 
                        style={{ 
                          fontSize: '12px', 
                          color: '#8b0000',
                          fontWeight: '300',
                          width: '12px',
                          height: '12px'
                        }} 
                        fill="currentColor" 
                        viewBox="0 0 20 20"
                      >
                        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.829-2.828z" />
                      </svg>
                      <div style={{
                        position: 'absolute',
                        bottom: '30px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: '#333',
                        color: 'white',
                        padding: '6px 10px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        whiteSpace: 'nowrap',
                        opacity: 0,
                        transition: 'opacity 0.3s ease',
                        pointerEvents: 'none',
                        zIndex: 1000
                      }}>
                        Modifier
                      </div>
                    </div>
                    {isEditingInfos && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleCancelEditing()
                          }}
                          style={{
                            padding: '4px 12px',
                            border: '1px solid #6c757d',
                            borderRadius: '4px',
                            backgroundColor: '#f8f9fa',
                            color: '#6c757d',
                            fontSize: '11px',
                            fontWeight: '500',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = '#e9ecef'
                            e.currentTarget.style.borderColor = '#5a6268'
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = '#f8f9fa'
                            e.currentTarget.style.borderColor = '#6c757d'
                          }}
                        >
                          Annuler
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleApplyEditing()
                          }}
                          disabled={isUpdating}
                          style={{
                            padding: '4px 12px',
                            border: '1px solid #8b0000',
                            borderRadius: '4px',
                            backgroundColor: isUpdating ? '#6c757d' : '#8b0000',
                            color: 'white',
                            fontSize: '11px',
                            fontWeight: '500',
                            cursor: isUpdating ? 'not-allowed' : 'pointer',
                            transition: 'all 0.2s ease',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            opacity: isUpdating ? 0.7 : 1
                          }}
                          onMouseEnter={(e) => {
                            if (!isUpdating) {
                              e.currentTarget.style.backgroundColor = '#9b2b2b'
                              e.currentTarget.style.borderColor = '#9b2b2b'
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!isUpdating) {
                              e.currentTarget.style.backgroundColor = '#8b0000'
                              e.currentTarget.style.borderColor = '#8b0000'
                            }
                          }}
                        >
                          {isUpdating ? (
                            <>
                              <i className="fas fa-spinner fa-spin" style={{ fontSize: '10px' }}></i>
                              <span>Mise à jour...</span>
                            </>
                          ) : (
                            <span>Appliquer</span>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {!isInfosCollapsed && (
                  <div style={{
                    animation: 'fadeIn 0.3s ease-in-out',
                    overflow: 'hidden'
                  }}>
                    {isEditingInfos ? (
                      <div>
                        {/* Champs éditables */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' }}>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              Numéro de grille (ID: {editedFormData?.id || localFormData?.id})
                            </label>
                            <input
                              type="text"
                              value={editedFormData?.code || ''}
                              onChange={(e) => handleFieldChange('code', e.target.value)}
                              disabled={true}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: '#f1f3f4',
                                fontSize: '14px',
                                minHeight: '40px',
                                width: '100%',
                                boxSizing: 'border-box',
                                cursor: 'not-allowed',
                                opacity: 0.7
                              }}
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              Type source
                            </label>
                            <select
                              value={editedFormData?.type_source || ''}
                              onChange={(e) => handleFieldChange('type_source', e.target.value)}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: 'white',
                                fontSize: '14px',
                                minHeight: '40px',
                                width: '100%',
                                boxSizing: 'border-box'
                              }}
                            >
                              <option value="Cotation">Cotation</option>
                              <option value="Tender">Tender</option>
                            </select>
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              Référence cotation
                            </label>
                            <input
                              type="text"
                              value={editedFormData?.reference_source || ''}
                              onChange={(e) => handleFieldChange('reference_source', e.target.value)}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: 'white',
                                fontSize: '14px',
                                minHeight: '40px',
                                width: '100%',
                                boxSizing: 'border-box'
                              }}
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              PO Number
                            </label>
                            <input
                              type="text"
                              value={editedFormData?.po_number || ''}
                              onChange={(e) => handleFieldChange('po_number', e.target.value)}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: 'white',
                                fontSize: '14px',
                                minHeight: '40px',
                                width: '100%',
                                boxSizing: 'border-box'
                              }}
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              Bureau
                            </label>
                            <select
                              value={editedFormData?.bureau || ''}
                              onChange={(e) => handleFieldChange('bureau', e.target.value)}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: 'white',
                                fontSize: '14px',
                                minHeight: '40px',
                                width: '100%',
                                boxSizing: 'border-box'
                              }}
                            >
                              <option value="">Sélectionner un bureau</option>
                              {regions.map((region) => (
                                <option key={region.id} value={region.designation}>
                                  {region.designation}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              Client
                            </label>
                            <select
                              value={editedFormData?.client || ''}
                              onChange={(e) => handleFieldChange('client', e.target.value)}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: 'white',
                                fontSize: '14px',
                                minHeight: '40px',
                                width: '100%',
                                boxSizing: 'border-box'
                              }}
                            >
                              <option value="">Sélectionner un client</option>
                              {clients.map((client) => (
                                <option key={client.id} value={client.nom}>
                                  {client.nom}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              Service vendu
                            </label>
                            <select
                              value={editedFormData?.service_vendu || ''}
                              onChange={(e) => handleFieldChange('service_vendu', e.target.value)}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: 'white',
                                fontSize: '14px',
                                minHeight: '40px',
                                width: '100%',
                                boxSizing: 'border-box'
                              }}
                            >
                              <option value="">Sélectionner un service</option>
                              {services.map((service) => (
                                <option key={service.id} value={service.name}>
                                  {service.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              Catégorie de nature
                            </label>
                            <select
                              value={editedFormData?.categorie_nature || ''}
                              onChange={(e) => handleFieldChange('categorie_nature', e.target.value)}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: 'white',
                                fontSize: '14px',
                                minHeight: '40px',
                                width: '100%',
                                boxSizing: 'border-box'
                              }}
                            >
                              <option value="">Sélectionner une catégorie</option>
                              {categoriesNature.map((categorie) => (
                                <option key={categorie.id} value={categorie.nature}>
                                  {categorie.nature}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              Gestionnaire dossier
                            </label>
                            <select
                              value={editedFormData?.gestionnaire_dossier || ''}
                              onChange={(e) => handleFieldChange('gestionnaire_dossier', e.target.value)}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: 'white',
                                fontSize: '14px',
                                minHeight: '40px',
                                width: '100%',
                                boxSizing: 'border-box'
                              }}
                            >
                              <option value="">Sélectionner un gestionnaire</option>
                              <option value="Mme Rita">Mme Rita</option>
                              <option value="M. Jean">M. Jean</option>
                              <option value="Mme Marie">Mme Marie</option>
                              <option value="M. Paul">M. Paul</option>
                              <option value="Mme Sophie">Mme Sophie</option>
                            </select>
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              Devise
                            </label>
                            <select
                              value={editedFormData?.devise || ''}
                              onChange={(e) => handleFieldChange('devise', e.target.value)}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: 'white',
                                fontSize: '14px',
                                minHeight: '40px',
                                width: '100%',
                                boxSizing: 'border-box'
                              }}
                            >
                              <option value="">Sélectionner une devise</option>
                              <option value="USD">USD</option>
                              <option value="EUR">EUR</option>
                            </select>
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              Mouvement
                            </label>
                            <select
                              value={editedFormData?.mouvement || ''}
                              onChange={(e) => handleFieldChange('mouvement', e.target.value)}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: 'white',
                                fontSize: '14px',
                                minHeight: '40px',
                                width: '100%',
                                boxSizing: 'border-box'
                              }}
                            >
                              <option value="">Sélectionner un mouvement</option>
                              <option value="Import">Import</option>
                              <option value="Export">Export</option>
                              <option value="Domestique">Domestique</option>
                            </select>
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              Description Nature
                            </label>
                            <textarea
                              value={editedFormData?.nature || ''}
                              onChange={(e) => handleFieldChange('nature', e.target.value)}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: 'white',
                                fontSize: '14px',
                                minHeight: '80px',
                                width: '100%',
                                boxSizing: 'border-box',
                                resize: 'vertical'
                              }}
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                              Instruction de facturation
                            </label>
                            <textarea
                              value={editedFormData?.instruction_facturation || ''}
                              onChange={(e) => handleFieldChange('instruction_facturation', e.target.value)}
                              style={{
                                padding: '8px 12px',
                                border: '1px solid #8b0000',
                                borderRadius: '4px',
                                backgroundColor: 'white',
                                fontSize: '14px',
                                minHeight: '80px',
                                width: '100%',
                                boxSizing: 'border-box',
                                resize: 'vertical'
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      Numéro de grille (ID: {localFormData?.id})
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '40px',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      {localFormData?.code || '-'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      Type source
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '40px',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      {localFormData?.type_source || '-'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      Référence cotation
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '40px',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      {localFormData?.reference_source || '-'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      PO Number
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '40px',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      {localFormData?.po_number || '-'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      Bureau
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '40px',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      {localFormData?.bureau || '-'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      Client
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '40px',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      {localFormData?.client || '-'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      Service vendu
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '40px',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      {localFormData?.service_vendu || '-'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      Catégorie de nature
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '40px',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      {localFormData?.categorie_nature || '-'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      Gestionnaire dossier
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '40px',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      {localFormData?.gestionnaire_dossier || '-'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      Devise
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '40px',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      {localFormData?.devise || '-'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      Mouvement
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '40px',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      {localFormData?.mouvement || '-'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      Description Nature
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '80px',
                      display: 'flex',
                      alignItems: 'flex-start'
                    }}>
                      {localFormData?.nature || '-'}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '12px', fontWeight: '500', color: '#6c757d' }}>
                      Instruction de facturation
                    </label>
                    <div style={{
                      padding: '8px 12px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      backgroundColor: '#f8f9fa',
                      fontSize: '14px',
                      minHeight: '80px',
                      display: 'flex',
                      alignItems: 'flex-start'
                    }}>
                      {localFormData?.instruction_facturation || '-'}
                    </div>
                  </div>
                </div>
                      )}
                  </div>
                )}

                {/* Tableau Débours Opérationnel */}
                <div 
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'space-between',
                    margin: '20px 0 16px 0', 
                    fontSize: '16px', 
                    fontWeight: '600', 
                    color: '#8b0000',
                    borderBottom: '2px solid #8b0000',
                    paddingBottom: '8px',
                    cursor: 'pointer'
                  }}
                  onClick={() => setIsDeboursCollapsed(!isDeboursCollapsed)}
                >
                  <span>Débours Opérationnel</span>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <div 
                      style={{ 
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'rgba(139, 0, 0, 0.1)',
                        transition: 'all 0.3s ease',
                        cursor: 'pointer',
                        position: 'relative'
                      }}
                    >
                      <span style={{ 
                        fontSize: '12px', 
                        color: '#8b0000',
                        fontWeight: '300',
                        transition: 'transform 0.3s ease'
                      }}>
                        {isDeboursCollapsed ? '›' : '‹'}
                      </span>
                      <div style={{
                        position: 'absolute',
                        bottom: '30px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: '#333',
                        color: 'white',
                        padding: '6px 10px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        whiteSpace: 'nowrap',
                        opacity: 0,
                        transition: 'opacity 0.3s ease',
                        pointerEvents: 'none',
                        zIndex: 1000
                      }}>
                        {isDeboursCollapsed ? 'Déplier' : 'Replier'}
                      </div>
                    </div>
                    <div 
                      style={{ 
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'rgba(139, 0, 0, 0.2)',
                        transition: 'all 0.3s ease',
                        cursor: 'pointer',
                        position: 'relative'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(139, 0, 0, 0.3)'
                        e.currentTarget.style.transform = 'scale(1.1)'
                        const tooltip = e.currentTarget.querySelector('div')
                        if (tooltip) tooltip.style.opacity = '1'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(139, 0, 0, 0.2)'
                        e.currentTarget.style.transform = 'scale(1)'
                        const tooltip = e.currentTarget.querySelector('div')
                        if (tooltip) tooltip.style.opacity = '0'
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (onOpenTarifModal) {
                          onOpenTarifModal()
                        } else {
                          showToastMessage('Ouverture de la modification des débours opérationnel')
                        }
                      }}
                    >
                      <svg 
                        style={{ 
                          fontSize: '12px', 
                          color: '#8b0000',
                          fontWeight: '300',
                          width: '12px',
                          height: '12px'
                        }} 
                        fill="currentColor" 
                        viewBox="0 0 20 20"
                      >
                        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.829-2.828z" />
                      </svg>
                      <div style={{
                        position: 'absolute',
                        bottom: '30px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: '#333',
                        color: 'white',
                        padding: '6px 10px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        whiteSpace: 'nowrap',
                        opacity: 0,
                        transition: 'opacity 0.3s ease',
                        pointerEvents: 'none',
                        zIndex: 1000
                      }}>
                        Modifier
                      </div>
                    </div>
                  </div>
                </div>
                {!isDeboursCollapsed && (
                  <div style={{
                    animation: 'fadeIn 0.3s ease-in-out',
                    overflow: 'hidden'
                  }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '11px'
                  }}>
                    <thead>
                      <tr style={{ background: '#f8f9fa' }}>
                        <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6' }}>DÉBOURS</th>
                        <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6' }}>CATÉGORIE</th>
                        <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>UOM</th>
                        <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>TVA</th>
                        <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>QTÉ</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>PU ACHAT</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>PU VENTE</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>TTC ACHAT</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>TTC VENTE</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>MARGE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentDeboursData.map((debours: DeboursItem, index: number) => (
                        <tr key={index}>
                          <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>{debours.DÉBOURS}</td>
                          <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>{debours.CATÉGORIE}</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>{debours.UOM}</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>{debours.TVA ? 'Oui' : 'Non'}</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>{debours.QTÉ}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>{formatNumber(debours.PU_ACHAT || 0)}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>{formatNumber(debours.PU_VENTE || 0)}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatNumber(debours.TTC_ACHAT || 0)}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatNumber(debours.TTC_VENTE || 0)}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatNumber((debours.TTC_VENTE || 0) - (debours.TTC_ACHAT || 0))}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: '#f8f9fa', fontWeight: '600' }}>
                        <td colSpan={7} style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>SOUS-TOTAL DÉBOURS</td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatNumber(totalAchat)}</td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatNumber(totalVente)}</td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatNumber(margeDebours)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                  </div>
                  )}

                {/* Tableau Prestations */}
                <div 
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'space-between',
                    margin: '24px 0 16px 0', 
                    fontSize: '16px', 
                    fontWeight: '600', 
                    color: '#8b0000',
                    borderBottom: '2px solid #8b0000',
                    paddingBottom: '8px',
                    cursor: 'pointer'
                  }}
                  onClick={() => setIsPrestationsCollapsed(!isPrestationsCollapsed)}
                >
                  <span>Prestations</span>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <div 
                      style={{ 
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'rgba(139, 0, 0, 0.1)',
                        transition: 'all 0.3s ease',
                        cursor: 'pointer',
                        position: 'relative'
                      }}
                    >
                      <span style={{ 
                        fontSize: '12px', 
                        color: '#8b0000',
                        fontWeight: '300',
                        transition: 'transform 0.3s ease'
                      }}>
                        {isPrestationsCollapsed ? '›' : '‹'}
                      </span>
                      <div style={{
                        position: 'absolute',
                        bottom: '30px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: '#333',
                        color: 'white',
                        padding: '6px 10px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        whiteSpace: 'nowrap',
                        opacity: 0,
                        transition: 'opacity 0.3s ease',
                        pointerEvents: 'none',
                        zIndex: 1000
                      }}>
                        {isPrestationsCollapsed ? 'Déplier' : 'Replier'}
                      </div>
                    </div>
                    <div 
                      style={{ 
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'rgba(139, 0, 0, 0.2)',
                        transition: 'all 0.3s ease',
                        cursor: 'pointer',
                        position: 'relative'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(139, 0, 0, 0.3)'
                        e.currentTarget.style.transform = 'scale(1.1)'
                        const tooltip = e.currentTarget.querySelector('div')
                        if (tooltip) tooltip.style.opacity = '1'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(139, 0, 0, 0.2)'
                        e.currentTarget.style.transform = 'scale(1)'
                        const tooltip = e.currentTarget.querySelector('div')
                        if (tooltip) tooltip.style.opacity = '0'
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (onOpenTarifModal) {
                          onOpenTarifModal()
                        } else {
                          showToastMessage('Ouverture de la modification des prestations')
                        }
                      }}
                    >
                      <svg 
                        style={{ 
                          fontSize: '12px', 
                          color: '#8b0000',
                          fontWeight: '300',
                          width: '12px',
                          height: '12px'
                        }} 
                        fill="currentColor" 
                        viewBox="0 0 20 20"
                      >
                        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.829-2.828z" />
                      </svg>
                      <div style={{
                        position: 'absolute',
                        bottom: '30px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: '#333',
                        color: 'white',
                        padding: '6px 10px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        whiteSpace: 'nowrap',
                        opacity: 0,
                        transition: 'opacity 0.3s ease',
                        pointerEvents: 'none',
                        zIndex: 1000
                      }}>
                        Modifier
                      </div>
                    </div>
                  </div>
                </div>
                {!isPrestationsCollapsed && (
                  <div style={{
                    animation: 'fadeIn 0.3s ease-in-out',
                    overflow: 'hidden'
                  }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '11px'
                  }}>
                    <thead>
                      <tr style={{ background: '#f8f9fa' }}>
                        <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6' }}>PRESTATION</th>
                        <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6' }}>CATÉGORIE</th>
                        <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>UOM</th>
                        <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>TVA</th>
                        <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>QTÉ</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>PU ACHAT</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>PU VENTE</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>TTC ACHAT</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>TTC VENTE</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>MARGE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentPrestationData.map((prestation: PrestationItem, index: number) => (
                        <tr key={index}>
                          <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>{prestation.PRESTATION}</td>
                          <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>{prestation.CATÉGORIE}</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>{prestation.UOM}</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>{prestation.TVA ? 'Oui' : 'Non'}</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>{prestation.QTÉ}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>{formatNumber(prestation.PU_ACHAT || 0)}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>{formatNumber(prestation.PU_VENTE || 0)}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatNumber(prestation.TTC_ACHAT || 0)}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatNumber(prestation.TTC_VENTE || 0)}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatNumber((prestation.TTC_VENTE || 0) - (prestation.TTC_ACHAT || 0))}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: '#f8f9fa', fontWeight: '600' }}>
                        <td colSpan={7} style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>SOUS-TOTAL PRESTATIONS</td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatNumber(currentPrestationData.reduce((sum: number, prestation: PrestationItem) => sum + (prestation.TTC_ACHAT || 0), 0))}</td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatNumber(currentPrestationData.reduce((sum: number, prestation: PrestationItem) => sum + (prestation.TTC_VENTE || 0), 0))}</td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{formatNumber(currentPrestationData.reduce((sum: number, prestation: PrestationItem) => sum + ((prestation.TTC_VENTE || 0) - (prestation.TTC_ACHAT || 0)), 0))}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                  </div>
                  )}
              </div>

              {/* Cartes de totaux */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gridTemplateRows: 'repeat(2, 1fr)',
                gap: '0',
                marginBottom: '0px',
                border: '1px solid #dee2e6',
                borderRadius: '8px',
                overflow: 'hidden'
              }}>
                <div style={{
                  background: '#ffffff',
                  borderRight: '1px solid #dee2e6',
                  borderBottom: '1px solid #dee2e6',
                  padding: '15px',
                  textAlign: 'center',
                  transition: 'all 0.3s ease',
                  cursor: 'pointer'
                }}>
                  <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                    TOTAL DÉBOURS ACHAT
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: '600', color: '#007bff' }}>
                    {formatNumber(totalAchat)}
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
                }}>
                  <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                    TOTAL DÉBOURS VENTE
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: '600', color: '#28a745' }}>
                    {formatNumber(totalVente)}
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
                }}>
                  <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                    MARGE DÉBOURS
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: '600', color: '#dc3545' }}>
                    {formatNumber(margeDebours)}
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
                    {formatNumber(totalPrestations)}
                  </div>
                </div>
                
                <div style={{
                  background: '#ffffff',
                  borderRight: '1px solid #dee2e6',
                  padding: '15px',
                  textAlign: 'center',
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
                    {formatNumber(totalTVA)}
                  </div>
                </div>
                <div style={{
                  background: '#ffffff',
                  borderRight: '1px solid #dee2e6',
                  padding: '15px',
                  textAlign: 'center',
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
                    {formatNumber(margeGlobale)}
                  </div>
                </div>
                <div style={{
                  background: '#ffffff',
                  borderRight: '1px solid #dee2e6',
                  padding: '15px',
                  textAlign: 'center',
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
                    {formatNumber(totalFacturer)}
                  </div>
                </div>
              </div>
            </>
        </div>

        {/* Bloc Validation */}
        <div style={{
          marginTop: '0px',
          padding: '20px',
          backgroundColor: '#fff',
          borderRadius: '8px',
          border: '1px solid #dee2e6'
        }}>
          <h3 style={{
            margin: '0 0 15px 0',
            fontSize: '16px',
            fontWeight: '600',
            color: '#2c3e50',
            textAlign: 'center'
          }}>
            VALIDATIONS
          </h3>
          
          <table style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '12px'
          }}>
            <thead>
              <tr style={{ backgroundColor: '#e9ecef' }}>
                <th style={{
                  padding: '10px',
                  textAlign: 'center',
                  border: '1px solid #dee2e6',
                  fontWeight: '600',
                  color: '#495057',
                  width: '200px',
                  minWidth: '200px',
                  maxWidth: '200px'
                }}>
                  Commerciale
                </th>
                <th style={{
                  padding: '10px',
                  textAlign: 'center',
                  border: '1px solid #dee2e6',
                  fontWeight: '600',
                  color: '#495057',
                  width: '200px',
                  minWidth: '200px',
                  maxWidth: '200px'
                }}>
                  Opération
                </th>
                <th style={{
                  padding: '10px',
                  textAlign: 'center',
                  border: '1px solid #dee2e6',
                  fontWeight: '600',
                  color: '#495057',
                  width: '200px',
                  minWidth: '200px',
                  maxWidth: '200px'
                }}>
                  Finance
                </th>
                <th style={{
                  padding: '10px',
                  textAlign: 'center',
                  border: '1px solid #dee2e6',
                  fontWeight: '600',
                  color: '#495057',
                  width: '200px',
                  minWidth: '200px',
                  maxWidth: '200px'
                }}>
                  Direction Régionale
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{
                  backgroundColor: '#fff',
                  padding: '20px 10px',
                  textAlign: 'center',
                  border: '1px solid #dee2e6',
                  verticalAlign: 'top',
                  height: '140px',
                  minHeight: '140px',
                  position: 'relative',
                  width: '200px',
                  minWidth: '200px',
                  maxWidth: '200px'
                }}>
                  {(localValidations.validation_commercial && isValidDate(localValidations.validation_commercial)) || (formData?.validation_commercial && isValidDate(formData.validation_commercial)) ? (
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      height: '100%',
                      pointerEvents: 'none'
                    }}>
                      <div style={{
                        fontFamily: 'cursive',
                        fontSize: '14px',
                        color: '#2c3e50',
                        fontStyle: 'italic',
                        flexGrow: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <div style={{
                          flexGrow: 1,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}>
                          <img 
                            src="/src/assets/signatures/mass.png" 
                            alt="Signature Commerciale"
                            style={{
                              width: '180px',
                              height: '90px',
                              objectFit: 'contain',
                              borderRadius: '2px'
                            }}
                          />
                        </div>
                      </div>
                      <div style={{
                        fontSize: '10px',
                        color: '#6c757d',
                        position: 'absolute',
                        bottom: '10px',
                        left: '0',
                        right: '0',
                        textAlign: 'center'
                      }}>
                        {new Date(localValidations.validation_commercial || formData.validation_commercial).toLocaleDateString('fr-FR')}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ 
                        color: '#ced4da', 
                        fontSize: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '60px'
                      }}>
                        En attente
                      </div>
                      <div style={{
                        position: 'absolute',
                        bottom: '10px',
                        left: '0',
                        right: '0',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center'
                      }}>
                        <button
                          onClick={() => handleSignature('commercial')}
                          disabled={!canSign('commercial')}
                          style={{
                            fontSize: '11px',
                            color: canSign('commercial') ? '#007bff' : '#6c757d',
                            backgroundColor: 'transparent',
                            border: canSign('commercial') ? '1px solid #007bff' : '1px solid #dee2e6',
                            borderRadius: '4px',
                            padding: '4px 8px',
                            cursor: canSign('commercial') ? 'pointer' : 'not-allowed',
                            transition: 'all 0.2s ease',
                            opacity: canSign('commercial') ? 1 : 0.6
                          }}
                          onMouseEnter={(e) => {
                            if (canSign('commercial')) {
                              e.currentTarget.style.backgroundColor = '#007bff'
                              e.currentTarget.style.color = 'white'
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (canSign('commercial')) {
                              e.currentTarget.style.backgroundColor = 'transparent'
                              e.currentTarget.style.color = '#007bff'
                            }
                          }}
                        >
                          Signer
                        </button>
                      </div>
                    </>
                  )}
                </td>
                <td style={{
                  backgroundColor: '#fff',
                  padding: '20px 10px',
                  textAlign: 'center',
                  border: '1px solid #dee2e6',
                  verticalAlign: 'top',
                  height: '140px',
                  minHeight: '140px',
                  position: 'relative',
                  width: '200px',
                  minWidth: '200px',
                  maxWidth: '200px'
                }}>
                  {(localValidations.validation_operation && isValidDate(localValidations.validation_operation)) || (formData?.validation_operation && isValidDate(formData.validation_operation)) ? (
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      height: '100%',
                      pointerEvents: 'none'
                    }}>
                      <div style={{
                        flexGrow: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <div style={{
                          flexGrow: 1,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}>
                          <img 
                            src="/src/assets/signatures/mass.png" 
                            alt="Signature Commerciale"
                            style={{
                              width: '180px',
                              height: '90px',
                              objectFit: 'contain',
                              borderRadius: '2px'
                            }}
                          />
                        </div>
                      </div>
                      <div style={{
                        fontSize: '10px',
                        color: '#6c757d',
                        position: 'absolute',
                        bottom: '10px',
                        left: '0',
                        right: '0',
                        textAlign: 'center'
                      }}>
                        {new Date(localValidations.validation_operation || formData.validation_operation).toLocaleDateString('fr-FR')}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ 
                        color: '#ced4da', 
                        fontSize: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '60px'
                      }}>
                        En attente
                      </div>
                      <div style={{
                        position: 'absolute',
                        bottom: '10px',
                        left: '0',
                        right: '0',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center'
                      }}>
                        <button
                          onClick={() => handleSignature('operation')}
                          disabled={!canSign('operation')}
                          style={{
                            fontSize: '11px',
                            color: canSign('operation') ? '#007bff' : '#6c757d',
                            backgroundColor: 'transparent',
                            border: canSign('operation') ? '1px solid #007bff' : '1px solid #dee2e6',
                            borderRadius: '4px',
                            padding: '4px 8px',
                            cursor: canSign('operation') ? 'pointer' : 'not-allowed',
                            transition: 'all 0.2s ease',
                            opacity: canSign('operation') ? 1 : 0.6
                          }}
                          onMouseEnter={(e) => {
                            if (canSign('operation')) {
                              e.currentTarget.style.backgroundColor = '#007bff'
                              e.currentTarget.style.color = 'white'
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (canSign('operation')) {
                              e.currentTarget.style.backgroundColor = 'transparent'
                              e.currentTarget.style.color = '#007bff'
                            }
                          }}
                        >
                          Signer
                        </button>
                      </div>
                    </>
                  )}
                </td>
                <td style={{
                  backgroundColor: '#fff',
                  padding: '20px 10px',
                  textAlign: 'center',
                  border: '1px solid #dee2e6',
                  verticalAlign: 'top',
                  height: '140px',
                  minHeight: '140px',
                  position: 'relative',
                  width: '200px',
                  minWidth: '200px',
                  maxWidth: '200px'
                }}>
                  {(localValidations.validation_finances && isValidDate(localValidations.validation_finances)) || (formData?.validation_finances && isValidDate(formData.validation_finances)) ? (
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      height: '100%',
                      pointerEvents: 'none'
                    }}>
                      <div style={{
                        flexGrow: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <div style={{
                          flexGrow: 1,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}>
                          <img 
                            src="/src/assets/signatures/mass.png" 
                            alt="Signature Commerciale"
                            style={{
                              width: '180px',
                              height: '90px',
                              objectFit: 'contain',
                              borderRadius: '2px'
                            }}
                          />
                        </div>
                      </div>
                      <div style={{
                        fontSize: '10px',
                        color: '#6c757d',
                        position: 'absolute',
                        bottom: '10px',
                        left: '0',
                        right: '0',
                        textAlign: 'center'
                      }}>
                        {new Date(localValidations.validation_finances || formData.validation_finances).toLocaleDateString('fr-FR')}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ 
                        color: '#ced4da', 
                        fontSize: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '60px'
                      }}>
                        En attente
                      </div>
                      <div style={{
                        position: 'absolute',
                        bottom: '10px',
                        left: '0',
                        right: '0',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center'
                      }}>
                        <button
                          onClick={() => handleSignature('finances')}
                          disabled={!canSign('finances')}
                          style={{
                            fontSize: '11px',
                            color: canSign('finances') ? '#007bff' : '#6c757d',
                            backgroundColor: 'transparent',
                            border: canSign('finances') ? '1px solid #007bff' : '1px solid #dee2e6',
                            borderRadius: '4px',
                            padding: '4px 8px',
                            cursor: canSign('finances') ? 'pointer' : 'not-allowed',
                            transition: 'all 0.2s ease',
                            opacity: canSign('finances') ? 1 : 0.6
                          }}
                          onMouseEnter={(e) => {
                            if (canSign('finances')) {
                              e.currentTarget.style.backgroundColor = '#007bff'
                              e.currentTarget.style.color = 'white'
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (canSign('finances')) {
                              e.currentTarget.style.backgroundColor = 'transparent'
                              e.currentTarget.style.color = '#007bff'
                            }
                          }}
                        >
                          Signer
                        </button>
                      </div>
                    </>
                  )}
                </td>
                <td style={{
                  backgroundColor: '#fff',
                  padding: '20px 10px',
                  textAlign: 'center',
                  border: '1px solid #dee2e6',
                  verticalAlign: 'top',
                  height: '140px',
                  minHeight: '140px',
                  position: 'relative',
                  width: '200px',
                  minWidth: '200px',
                  maxWidth: '200px'
                }}>
                  {(localValidations.validation_dg && isValidDate(localValidations.validation_dg)) || (formData?.validation_dg && isValidDate(formData.validation_dg)) ? (
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      height: '100%',
                      pointerEvents: 'none'
                    }}>
                      <div style={{
                        flexGrow: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <div style={{
                          flexGrow: 1,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}>
                          <img 
                            src="/src/assets/signatures/mass.png" 
                            alt="Signature Commerciale"
                            style={{
                              width: '180px',
                              height: '90px',
                              objectFit: 'contain',
                              borderRadius: '2px'
                            }}
                          />
                        </div>
                      </div>
                      <div style={{
                        fontSize: '10px',
                        color: '#6c757d',
                        position: 'absolute',
                        bottom: '10px',
                        left: '0',
                        right: '0',
                        textAlign: 'center'
                      }}>
                        {new Date(localValidations.validation_dg || formData.validation_dg).toLocaleDateString('fr-FR')}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ 
                        color: '#ced4da', 
                        fontSize: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '60px'
                      }}>
                        En attente
                      </div>
                      <div style={{
                        position: 'absolute',
                        bottom: '10px',
                        left: '0',
                        right: '0',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center'
                      }}>
                        <button
                          onClick={() => handleSignature('dg')}
                          disabled={!canSign('dg')}
                          style={{
                            fontSize: '11px',
                            color: canSign('dg') ? '#007bff' : '#6c757d',
                            backgroundColor: 'transparent',
                            border: canSign('dg') ? '1px solid #007bff' : '1px solid #dee2e6',
                            borderRadius: '4px',
                            padding: '4px 8px',
                            cursor: canSign('dg') ? 'pointer' : 'not-allowed',
                            transition: 'all 0.2s ease',
                            opacity: canSign('dg') ? 1 : 0.6
                          }}
                          onMouseEnter={(e) => {
                            if (canSign('dg')) {
                              e.currentTarget.style.backgroundColor = '#007bff'
                              e.currentTarget.style.color = 'white'
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (canSign('dg')) {
                              e.currentTarget.style.backgroundColor = 'transparent'
                              e.currentTarget.style.color = '#007bff'
                            }
                          }}
                        >
                          Signer
                        </button>
                      </div>
                    </>
                  )}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Toast */}
      {showToast && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          background: '#333',
          color: 'white',
          padding: '12px 20px',
          borderRadius: '8px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
          zIndex: '1000',
          animation: 'slideIn 0.3s ease-out'
        }}>
          {toastMessage}
        </div>
      )}

      {/* Modal de confirmation */}
      {confirmModal.show && (
        <div style={{
          position: 'fixed',
          top: '0',
          left: '0',
          right: '0',
          bottom: '0',
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: '2000'
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            padding: '32px',
            maxWidth: '500px',
            width: '90%',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            animation: 'fadeIn 0.3s ease-out'
          }}>
            <div style={{
              fontSize: '20px',
              fontWeight: '600',
              color: '#1f2937',
              marginBottom: '16px',
              textAlign: 'center'
            }}>
              Confirmation de Signature
            </div>
            <div style={{
              fontSize: '16px',
              color: '#4b5563',
              marginBottom: '24px',
              textAlign: 'center',
              lineHeight: '1.5'
            }}>
              Êtes-vous sûr de vouloir signer la validation {
                confirmModal.validationType === 'commercial' ? 'Commerciale' :
                confirmModal.validationType === 'operation' ? 'Opération' :
                confirmModal.validationType === 'finances' ? 'Finance' :
                'Direction Régionale'
              } pour la grille {formData?.code} ?
              <br /><br />
              <span style={{ color: '#dc2626', fontWeight: '500' }}>
                Cette action est irréversible.
              </span>
            </div>
            <div style={{
              display: 'flex',
              gap: '12px',
              justifyContent: 'center'
            }}>
              <button
                onClick={() => setConfirmModal({ show: false, validationType: null })}
                style={{
                  padding: '12px 24px',
                  border: '1px solid #d1d5db',
                  backgroundColor: 'white',
                  color: '#6b7280',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f9fafb'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'white'
                }}
              >
                Annuler
              </button>
              <button
                onClick={confirmSignature}
                style={{
                  padding: '12px 24px',
                  border: 'none',
                  backgroundColor: '#dc2626',
                  color: 'white',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#b91c1c'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#dc2626'
                }}
              >
                Confirmer la signature
              </button>
            </div>
          </div>
        </div>
      )}
      
      <style>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateX(100%);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
      `}</style>
    </div>
  )
}

export default RecapModal
