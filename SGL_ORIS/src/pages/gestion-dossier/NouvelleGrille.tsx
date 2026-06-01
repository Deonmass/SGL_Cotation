import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast, ToastContainer } from '../../components/Toast'
import RecapModal from './RecapModal'
import { FacturationStorage } from '../../data/facturationStorage'
import { RegionsService, Region } from '../../services/regionsService'
import { ServicesService, Service } from '../../services/servicesService'
import { ClientsService, Client } from '../../services/clientsService'
import { CategorieNatureService, CategorieNature } from '../../services/categorieNatureService'
import { LibelleService, Libelle } from '../../services/libelleService'
import { UOMService, UOM } from '../../services/uomService'
import { grilleFacturationService } from '../../services/grilleFacturationService'
import '../../styles/gestion-dossier/NouvelleGrille.css'

interface GrilleFacturation {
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
  instruction_facturation: string
  validation_commercial: string | null
  validation_operation: string | null
  validation_finances: string | null
  validation_dg: string | null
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

export default function NouvelleGrille() {
  const navigate = useNavigate()
  const toast = useToast()
  
  const [searchTerm, setSearchTerm] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [regions, setRegions] = useState<Region[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [categoriesNature, setCategoriesNature] = useState<CategorieNature[]>([])
  const [libelles, setLibelles] = useState<Libelle[]>([])
  const [uoms, setUoms] = useState<UOM[]>([])
  const [refreshProgress, setRefreshProgress] = useState(0)
  const [showFilterBlock, setShowFilterBlock] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Set<string>>(new Set())
  const [showModal, setShowModal] = useState(false)
  const [isFormLocked, setIsFormLocked] = useState(false)
  const [currentStep, setCurrentStep] = useState(1) // Étape 1: Formulaire, Étape 2: Tableau
  const [modalData, setModalData] = useState<any>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showRecapModal, setShowRecapModal] = useState(false)
  const [generatedGrilleCode, setGeneratedGrilleCode] = useState<string>('')
  const [showGrilleInfo, setShowGrilleInfo] = useState(false)
  
  // Charger les régions, services, clients et catégories nature depuis la base de données
  useEffect(() => {
    const loadData = async () => {
      try {
        const [regionsData, servicesData, clientsData, categoriesNatureData, libellesData, uomsData] = await Promise.all([
          RegionsService.getAllRegions(),
          ServicesService.getAllServices(),
          ClientsService.getAllClients(),
          CategorieNatureService.getAllCategories(),
          LibelleService.getAllLibelles(),
          UOMService.getAllUOM()
        ])
        setRegions(regionsData)
        setServices(servicesData)
        setClients(clientsData)
        setCategoriesNature(categoriesNatureData)
        setLibelles(libellesData)
        setUoms(uomsData)
      } catch (error) {
        toast.error('Erreur', 'Impossible de charger les données')
      }
    }
    
    loadData()
  }, [])
  
  const [grilleData, setGrilleData] = useState<GrilleFacturation>({
    code: '',
    type_source: 'Cotation',
    reference_source: '',
    po_number: '',
    bureau: '',
    devise: '',
    service_vendu: '',
    gestionnaire_dossier: '',
    nature: '',
    categorie_nature: '',
    mouvement: '',
    client: '',
    instruction_facturation: '',
    validation_commercial: null,
    validation_operation: null,
    validation_finances: null,
    validation_dg: null
  })

  const generateCode = () => {
    const currentYear = new Date().getFullYear()
    const increment = Math.floor(Math.random() * 9000) + 1000
    return `GF${currentYear}${increment}`
  }

  const handleGrilleChange = (field: keyof GrilleFacturation, value: string) => {
    if (isFormLocked) return // Bloquer la modification si le formulaire est verrouillé
    
    setGrilleData(prev => ({
      ...prev,
      [field]: value
    }))
    
    // Effacer l'erreur si le champ est rempli
    if (value.trim() && fieldErrors.has(field)) {
      setFieldErrors(prev => {
        const newErrors = new Set(prev)
        newErrors.delete(field)
        return newErrors
      })
    }
  }

  const handleSearch = (term: string) => {
    setSearchTerm(term)
  }

  const handleClearSearch = () => {
    setSearchTerm('')
    toast.info('Recherche réinitialisée', 'Recherche')
  }

  const handleRefresh = () => {
    toast.info('Actualisation en cours...', 'Actualisation')
    setTimeout(() => {
      toast.success('Page actualisée', 'Actualisation')
    }, 1000)
  }

  const handleExportExcel = () => {
    toast.info('Exportation vers Excel en cours...', 'Export')
    setTimeout(() => {
      toast.success('Exportation vers Excel réussie', 'Export')
    }, 1500)
  }

  const handleNextStep = () => {
    // Valider les infos de la grille avant de passer à l'étape 2
    const errors = new Set<string>()
    
    if (!grilleData.type_source.trim()) {
      errors.add('type_source')
    }
    if (!grilleData.po_number.trim()) {
      errors.add('po_number')
    }
    if (!grilleData.bureau.trim()) {
      errors.add('bureau')
    }
    if (!grilleData.devise.trim()) {
      errors.add('devise')
    }
    if (!grilleData.service_vendu.trim()) {
      errors.add('service_vendu')
    }
    if (!grilleData.gestionnaire_dossier.trim()) {
      errors.add('gestionnaire_dossier')
    }
    if (!grilleData.categorie_nature.trim()) {
      errors.add('categorie_nature')
    }
    if (!grilleData.mouvement.trim()) {
      errors.add('mouvement')
    }
    if (!grilleData.nature.trim()) {
      errors.add('nature')
    }
    if (!grilleData.client.trim()) {
      errors.add('client')
    }
    if (!grilleData.instruction_facturation.trim()) {
      errors.add('instruction_facturation')
    }
    
    if (errors.size > 0) {
      setFieldErrors(errors)
      toast.error('Veuillez remplir tous les champs obligatoires', 'Erreur')
      return
    }
    
    setFieldErrors(new Set())
    setCurrentStep(2)
  }

  const handlePreviousStep = () => {
    setCurrentStep(1)
    toast.info('Retour au formulaire', 'Info')
  }

  const validateForm = () => {
    // Réinitialiser les erreurs
    setFieldErrors(new Set())
    
    // Valider les infos de la grille
    const errors = new Set<string>()
    
    if (!grilleData.type_source.trim()) {
      errors.add('type_source')
    }
    if (!grilleData.reference_source.trim()) {
      errors.add('reference_source')
    }
    if (!grilleData.bureau.trim()) {
      errors.add('bureau')
    }
    if (!grilleData.devise.trim()) {
      errors.add('devise')
    }
    if (!grilleData.service_vendu.trim()) {
      errors.add('service_vendu')
    }
    if (!grilleData.gestionnaire_dossier.trim()) {
      errors.add('gestionnaire_dossier')
    }
    if (!grilleData.categorie_nature.trim()) {
      errors.add('categorie_nature')
    }
    if (!grilleData.mouvement.trim()) {
      errors.add('mouvement')
    }
    if (!grilleData.nature.trim()) {
      errors.add('nature')
    }
    if (!grilleData.client.trim()) {
      errors.add('client')
    }
    if (!grilleData.instruction_facturation.trim()) {
      errors.add('instruction_facturation')
    }
    
    if (errors.size > 0) {
      setFieldErrors(errors)
      toast.error('Veuillez remplir tous les champs obligatoires', 'Erreur')
      return false
    }
    
    return true
  }

  const handleSave = async () => {
    if (validateForm()) {
      try {
        // Générer le numéro de grille (la fonction garantit maintenant l'unicité)
        const grilleCode = await grilleFacturationService.getNextGrilleNumber(grilleData.bureau)
        setGeneratedGrilleCode(grilleCode)
        setShowRecapModal(true)
      } catch (error) {
        toast.error('Erreur lors de la génération du numéro de grille', 'Erreur')
      }
    }
  }

  const handleQuickSave = async () => {
    if (validateForm()) {
      try {
        // Générer le numéro de grille (la fonction garantit maintenant l'unicité)
        const grilleCode = await grilleFacturationService.getNextGrilleNumber(grilleData.bureau)
        setGeneratedGrilleCode(grilleCode)
        setShowGrilleInfo(true)
        
        // Afficher le numéro de grille généré
        toast.success(`Numéro de grille généré: ${grilleCode}`, 'Succès')
      } catch (error) {
        toast.error('Erreur lors de la génération du numéro de grille', 'Erreur')
      }
    }
  }

  const handleModalSave = async () => {
    setIsSaving(true)
    try {
      // Utiliser le numéro de grille déjà généré
      const grilleCode = generatedGrilleCode
      
      // Préparer les données pour l'insertion
      const grilleToSave = {
        code: grilleCode,
        type_source: grilleData.type_source,
        reference_source: grilleData.reference_source,
        po_number: grilleData.po_number,
        bureau: grilleData.bureau,
        devise: grilleData.devise,
        service_vendu: grilleData.service_vendu,
        gestionnaire_dossier: grilleData.gestionnaire_dossier,
        nature: grilleData.nature,
        categorie_nature: grilleData.categorie_nature,
        mouvement: grilleData.mouvement,
        client: grilleData.client,
        instruction_facturation: grilleData.instruction_facturation,
        debours: deboursData,
        prestations: prestationData,
        validation_commercial: null,
        validation_operation: null,
        validation_finances: null,
        validation_dg: null
      }

      // Sauvegarder dans la base de données
      await grilleFacturationService.createGrille(grilleToSave)
      
      setIsSaving(false)
      setShowRecapModal(false)
      setShowGrilleInfo(false) // Fermer la section d'information
      
      // Afficher un toast de succès détaillé
      toast.success(`Grille ${grilleCode} sauvegardée avec succès`, 'Succès')
      
      // Attendre un peu pour que le toast soit visible avant la navigation
      setTimeout(() => {
        navigate('/grille-facturation')
      }, 1000)
    } catch (error) {
      setIsSaving(false)
      toast.error('Erreur lors de la sauvegarde de la grille', 'Erreur')
    }
  }

  const handleModalPDF = () => {
    // Simuler la génération PDF
    toast.info('Génération du PDF en cours...', 'Information')
    setTimeout(() => {
      toast.success('PDF généré avec succès', 'Succès')
    }, 1500)
  }

  const handleModalClose = () => {
    setShowRecapModal(false)
  }

  const handleUpdateForm = () => {
    setIsFormLocked(false)
    toast.info('Formulaire débloqué pour modification', 'Modification')
  }

  // Fonction pour mettre à jour la grille
  const handleUpdateGrille = async (updatedData: any) => {
    try {
      // Trouver l'ID de la grille à partir du code
      const grilleToUpdate = await grilleFacturationService.getGrilleByCode(generatedGrilleCode)
      if (!grilleToUpdate?.id) {
        throw new Error('Grille non trouvée')
      }
      
      await grilleFacturationService.updateGrille(grilleToUpdate.id, updatedData)
      
      // Mettre à jour les données locales
      setGrilleData(prev => ({
        ...prev,
        ...updatedData
      }))
      
      toast.success('Grille mise à jour avec succès', 'Succès')
    } catch (error) {
      toast.error('Erreur lors de la mise à jour', 'Erreur')
      throw error
    }
  }

  // Fonction pour rafraîchir les données (si besoin depuis une source externe)
  const handleRefreshData = () => {
    // Les données sont déjà mises à jour localement dans handleUpdateGrille
    // Cette fonction peut être utilisée pour forcer un rechargement complet si nécessaire
  }

  // Fonction pour mettre à jour les données du formulaire
  const handleUpdateFormData = (newData: any) => {
    setGrilleData(newData)
  }

  const [deboursData, setDeboursData] = useState<DeboursItem[]>([])
  const [prestationData, setPrestationData] = useState<PrestationItem[]>([])

  const handleDeboursFieldChange = (index: number, field: string, value: any) => {
    setDeboursData(prev => {
      const newData = [...prev]
      const item = newData[index]
      
      if (item && field === 'DÉBOURS') {
        // Remplir automatiquement les données du libellé sélectionné (uniquement les libellés avec catégorie != prestation)
        const selectedLibelle = libelles.find(libelle => 
          libelle.charge === value && 
          libelle.Categorie?.toLowerCase() !== 'prestation'
        )
        if (selectedLibelle) {
          item.DÉBOURS = value
          item.UOM = selectedLibelle.uom || ''
          item.PU_ACHAT = selectedLibelle.montant_achat || 0
          item.PU_VENTE = selectedLibelle.montant_vente || 0
          // Recalculer TVA, TTC et marge
          item.TTC_ACHAT = item.PU_ACHAT * item.QTÉ + (item.TVA ? item.PU_ACHAT * item.QTÉ * 0.16 : 0)
          item.TTC_VENTE = item.PU_VENTE * item.QTÉ + (item.TVA ? item.PU_VENTE * item.QTÉ * 0.16 : 0)
          item.MARGE = item.PU_VENTE - item.PU_ACHAT
        } else {
          item.DÉBOURS = value
        }
      } else if (item && (field === 'CATÉGORIE' || field === 'UOM')) {
        item[field] = value
      } else if (item && field === 'PU_ACHAT') {
        item.PU_ACHAT = parseFloat(value) || 0
        // Recalculer TVA, TTC et marge
        item.TTC_ACHAT = item.PU_ACHAT * item.QTÉ + (item.TVA ? item.PU_ACHAT * item.QTÉ * 0.16 : 0)
        item.MARGE = item.PU_VENTE - item.PU_ACHAT
      } else if (item && field === 'PU_VENTE') {
        item.PU_VENTE = parseFloat(value) || 0
        // Recalculer TVA, TTC et marge
        item.TTC_VENTE = item.PU_VENTE * item.QTÉ + (item.TVA ? item.PU_VENTE * item.QTÉ * 0.16 : 0)
        item.MARGE = item.PU_VENTE - item.PU_ACHAT
      } else if (field === 'QTÉ') {
        item.QTÉ = parseInt(value) || 1
        // Recalculer TVA, TTC et marge
        item.TTC_ACHAT = item.PU_ACHAT * item.QTÉ + (item.TVA ? item.PU_ACHAT * item.QTÉ * 0.16 : 0)
        item.TTC_VENTE = item.PU_VENTE * item.QTÉ + (item.TVA ? item.PU_VENTE * item.QTÉ * 0.16 : 0)
        item.MARGE = item.PU_VENTE - item.PU_ACHAT
      }
      
      return newData
    })
  }

  const handleDeboursTvaChange = (index: number, checked: boolean) => {
    setDeboursData(prev => {
      const newData = [...prev]
      const item = newData[index]
      
      if (item) {
        item.TVA = checked
        // Recalculer TTC et marge
        item.TTC_ACHAT = item.PU_ACHAT * item.QTÉ + (item.TVA ? item.PU_ACHAT * item.QTÉ * 0.16 : 0)
        item.TTC_VENTE = item.PU_VENTE * item.QTÉ + (item.TVA ? item.PU_VENTE * item.QTÉ * 0.16 : 0)
        item.MARGE = item.PU_VENTE - item.PU_ACHAT
      }
      
      return newData
    })
  }

  const handlePrestationFieldChange = (index: number, field: string, value: any) => {
    setPrestationData(prev => {
      const newData = [...prev]
      const item = newData[index]
      
      if (item && field === 'PRESTATION') {
        // Remplir automatiquement les données du libellé sélectionné (uniquement les libellés avec catégorie = prestation)
        const selectedLibelle = libelles.find(libelle => 
          libelle.charge === value && 
          libelle.Categorie?.toLowerCase() === 'prestation'
        )
        if (selectedLibelle) {
          item.PRESTATION = value
          item.UOM = selectedLibelle.uom || ''
          item.PU_ACHAT = selectedLibelle.montant_achat || 0
          item.PU_VENTE = selectedLibelle.montant_vente || 0
          // Recalculer TVA, TTC et marge
          item.TTC_ACHAT = item.PU_ACHAT * item.QTÉ + (item.TVA ? item.PU_ACHAT * item.QTÉ * 0.16 : 0)
          item.TTC_VENTE = item.PU_VENTE * item.QTÉ + (item.TVA ? item.PU_VENTE * item.QTÉ * 0.16 : 0)
          item.MARGE = item.PU_VENTE - item.PU_ACHAT
        } else {
          item.PRESTATION = value
        }
      } else if (item && (field === 'CATÉGORIE' || field === 'UOM')) {
        item[field] = value
      } else if (item && field === 'PU_ACHAT') {
        item.PU_ACHAT = parseFloat(value) || 0
        // Recalculer TVA, TTC et marge
        item.TTC_ACHAT = item.PU_ACHAT * item.QTÉ + (item.TVA ? item.PU_ACHAT * item.QTÉ * 0.16 : 0)
        item.MARGE = item.PU_VENTE - item.PU_ACHAT
      } else if (item && field === 'PU_VENTE') {
        item.PU_VENTE = parseFloat(value) || 0
        // Recalculer TVA, TTC et marge
        item.TTC_VENTE = item.PU_VENTE * item.QTÉ + (item.TVA ? item.PU_VENTE * item.QTÉ * 0.16 : 0)
        item.MARGE = item.PU_VENTE - item.PU_ACHAT
      } else if (field === 'QTÉ') {
        item.QTÉ = parseInt(value) || 1
        // Recalculer TVA, TTC et marge
        item.TTC_ACHAT = item.PU_ACHAT * item.QTÉ + (item.TVA ? item.PU_ACHAT * item.QTÉ * 0.16 : 0)
        item.TTC_VENTE = item.PU_VENTE * item.QTÉ + (item.TVA ? item.PU_VENTE * item.QTÉ * 0.16 : 0)
        item.MARGE = item.PU_VENTE - item.PU_ACHAT
      }
      
      return newData
    })
  }

  const handlePrestationTvaChange = (index: number, checked: boolean) => {
    setPrestationData(prev => {
      const newData = [...prev]
      const item = newData[index]
      
      if (item) {
        item.TVA = checked
        // Recalculer TTC et marge
        item.TTC_ACHAT = item.PU_ACHAT * item.QTÉ + (item.TVA ? item.PU_ACHAT * item.QTÉ * 0.16 : 0)
        item.TTC_VENTE = item.PU_VENTE * item.QTÉ + (item.TVA ? item.PU_VENTE * item.QTÉ * 0.16 : 0)
        item.MARGE = item.PU_VENTE - item.PU_ACHAT
      }
      
      return newData
    })
  }

  const handleApplyChanges = () => {
    setIsFormLocked(true)
    toast.success('Modifications appliquées avec succès', 'Succès')
  }

  const handleCancel = () => {
    navigate('/grille-facturation')
  }

  const handleCopyNumero = () => {
    const numero = generateCode()
    navigator.clipboard.writeText(numero)
    toast.success('Numéro copié dans le presse-papiers', 'Succès')
  }

  return (
    <>
      <style>{`
        .nouvelle-grille {
          padding: 20px;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }
        
        @keyframes slideInRight {
          from {
            transform: translateX(50px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        
        .form-container {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 30px;
          margin-bottom: 30px;
        }
        
        .form-section {
          background: white;
          padding: 25px;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        
        .section-title {
          font-size: 18px;
          font-weight: 600;
          color: #333;
          margin-bottom: 20px;
          display: flex;
          align-items: center;
          gap: 10px;
        }
        
        .form-group {
          margin-bottom: 20px;
        }
        
        .form-label {
          display: block;
          font-size: 14px;
          font-weight: 500;
          color: #333;
          margin-bottom: 8px;
        }
        
        .form-input, .form-select, .form-textarea {
          width: 100%;
          padding: 10px 12px;
          border: 1px solid #ddd;
          border-radius: 4px;
          font-size: 14px;
          transition: all 0.3s ease;
        }
        
        .form-input:focus, .form-select:focus, .form-textarea:focus {
          outline: none;
          border-color: #007bff;
          box-shadow: 0 0 0 2px rgba(0,123,255,0.25);
        }
        
        .form-textarea {
          resize: vertical;
          min-height: 80px;
        }
        
        .radio-group {
          display: flex;
          gap: 20px;
          flex-wrap: wrap;
        }
        
        .radio-item {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        
        .checkbox-group {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 12px;
        }
        
        .checkbox-item {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px;
          border: 1px solid #e9ecef;
          border-radius: 4px;
          transition: all 0.3s ease;
        }
        
        .checkbox-item:hover {
          background: #f8f9fa;
          border-color: #007bff;
        }
        
        .checkbox-item input[type="checkbox"] {
          margin: 0;
        }
        
        .action-buttons {
          display: flex;
          gap: 15px;
          justify-content: flex-end;
          padding: 20px;
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        
        .btn {
          padding: 10px 20px;
          border: none;
          border-radius: 4px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        
        .btn-primary {
          background: linear-gradient(135deg, #28a745 0%, #20c997 100%);
          color: white;
        }
        
        .btn-primary:hover {
          background: linear-gradient(135deg, #218838 0%, #1ea085 100%);
          transform: translateY(-2px);
          box-shadow: 0 4px 8px rgba(40, 167, 69, 0.3);
        }
        
        .btn-secondary {
          background: #6c757d;
          color: white;
        }
        
        .btn-secondary:hover {
          background: #5a6268;
          transform: translateY(-2px);
          box-shadow: 0 4px 8px rgba(108, 117, 125, 0.3);
        }
        
        .icon {
          color: #007bff;
        }
      `}</style>

      {/* En-tête de page fixe */}
      <div className="page-header" style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, backgroundColor: '#f8f9fa', padding: '15px 15px 15px 250px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                 
        <div style={{ alignItems: 'center', justifyContent: 'space-between', gap: '15px' }}>
          <button
            onClick={() => navigate('/grille-facturation')}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '5px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.3s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f8f9fa'
              e.currentTarget.style.transform = 'scale(1.1)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent'
              e.currentTarget.style.transform = 'scale(1)'
            }}
          >
            <i className="fas fa-arrow-left" style={{ fontSize: '24px', fontWeight: 'bold' }}></i>
          </button>
          <h1 style={{ margin: 0, color: '#2c3e50', fontSize: '22px', fontWeight: '100' }}>
            {grilleData.code ? `Grille ${grilleData.code}` : 'Nouvelle Grille'}
          </h1>

          


        </div>
      </div>

      <div className="">
        <div style={{ padding: '10px', paddingTop: '80px' }}>
          
         {/* Indicateur d'étapes */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
            padding: '10px',
            gap: '20px'
          }}>
            <div style={{
              display: 'flex',
              gap: '20px'
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}>
                <div style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  background: currentStep === 1 ? '#28a745' : '#6c757d',
                  color: 'white',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: '600'
                }}>
                  1
                </div>
                <span style={{
                  fontWeight: currentStep === 1 ? '400' : '400',
                  color: currentStep === 1 ? '#28a745' : '#6c757d'
                }}>
                  Formulaire
                </span>
              </div>
              
              
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}>
                <div style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  background: currentStep === 2 ? '#28a745' : '#6c757d',
                  color: 'white',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: '600'
                }}>
                  2
                </div>
                <span style={{
                  fontWeight: currentStep === 2 ? '400' : '400',
                  color: currentStep === 2 ? '#28a745' : '#6c757d'
                }}>
                  Débours opérationnel
                </span>
              </div>
            </div>

            {/* Boutons de navigation pour l'étape 1 */}
            {currentStep === 1 && (
              <div style={{
                display: 'flex',
                gap: '15px'
              }}>
                <button
                  onClick={() => navigate('/grille-facturation')}
                  style={{
                    padding: '10px 20px',
                    background: '#6c757d',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: '400',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#5a6268'
                    e.currentTarget.style.transform = 'translateY(-2px)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#6c757d'
                    e.currentTarget.style.transform = 'translateY(0)'
                  }}
                >
                  <i className="fas fa-times"></i>
                  <span>Annuler</span>
                </button>
                <button
                  onClick={handleNextStep}
                  style={{
                    padding: '10px 20px',
                    background: 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: '400',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'linear-gradient(135deg, #218838 0%, #1ea085 100%)'
                    e.currentTarget.style.transform = 'translateY(-2px)'
                    e.currentTarget.style.boxShadow = '0 4px 8px rgba(40, 167, 69, 0.4)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'linear-gradient(135deg, #28a745 0%, #20c997 100%)'
                    e.currentTarget.style.transform = 'translateY(0)'
                    e.currentTarget.style.boxShadow = 'none'
                  }}
                >
                  <span>Suivant</span>
                  <i className="fas fa-arrow-right"></i>
                </button>
              </div>
            )}

            {/* Boutons de navigation pour l'étape 2 */}
            {currentStep === 2 && (
              <div style={{
                display: 'flex',
                gap: '15px'
              }}>
                <button
                  onClick={handlePreviousStep}
                  style={{
                    padding: '10px 20px',
                    background: '#6c757d',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: '400',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <i className="fas fa-arrow-left"></i>
                  <span>Précédent</span>
                </button>
                <button
                  onClick={handleQuickSave}
                  disabled={isSaving}
                  style={{
                    padding: '10px 20px',
                    background: isSaving ? '#6c757d' : 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: '400',
                    cursor: isSaving ? 'not-allowed' : 'pointer',
                    transition: 'all 0.3s ease',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    opacity: isSaving ? 0.7 : 1
                  }}
                >
                  {isSaving ? (
                    <>
                      <i className="fas fa-spinner fa-spin"></i>
                      <span>Sauvegarde en cours...</span>
                    </>
                  ) : (
                    <>
                      <i className="fas fa-save"></i>
                      <span>Sauvegarder</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Section d'information du numéro de grille généré */}
          {showGrilleInfo && generatedGrilleCode && (
            <div style={{
              background: 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
              color: 'white',
              padding: '20px',
              borderRadius: '8px',
              marginBottom: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxShadow: '0 4px 6px rgba(40, 167, 69, 0.2)',
              animation: 'slideInRight 0.5s ease-out'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <div style={{
                  width: '50px',
                  height: '50px',
                  borderRadius: '50%',
                  background: 'rgba(255, 255, 255, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '24px'
                }}>
                  ✓
                </div>
                <div>
                  <div style={{ fontSize: '14px', opacity: 0.9, marginBottom: '5px' }}>
                    Numéro de grille généré avec succès
                  </div>
                  <div style={{ fontSize: '24px', fontWeight: '600' }}>
                    {generatedGrilleCode}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  onClick={handleModalSave}
                  disabled={isSaving}
                  style={{
                    padding: '12px 24px',
                    background: 'rgba(255, 255, 255, 0.2)',
                    color: 'white',
                    border: '1px solid rgba(255, 255, 255, 0.3)',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: '500',
                    cursor: isSaving ? 'not-allowed' : 'pointer',
                    transition: 'all 0.3s ease',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    opacity: isSaving ? 0.7 : 1
                  }}
                  onMouseEnter={(e) => {
                    if (!isSaving) {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.3)'
                      e.currentTarget.style.transform = 'translateY(-2px)'
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSaving) {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'
                      e.currentTarget.style.transform = 'translateY(0)'
                    }
                  }}
                >
                  {isSaving ? (
                    <>
                      <i className="fas fa-spinner fa-spin"></i>
                      <span>Enregistrement...</span>
                    </>
                  ) : (
                    <>
                      <i className="fas fa-check"></i>
                      <span>Enregistrer</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => setShowGrilleInfo(false)}
                  style={{
                    padding: '12px 16px',
                    background: 'rgba(255, 255, 255, 0.1)',
                    color: 'white',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: '500',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'
                  }}
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            </div>
          )}

          {/* Étape 1: Formulaire */}
          {currentStep === 1 && (
            <div style={{
              width: '100%',
              transition: 'all 0.5s ease-in-out'
            }}>
              <div style={{
                background: 'white',
                borderRadius: '8px',
                padding: '20px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                maxHeight: '80vh',
                overflowY: 'auto'
              }}>
            
            {/* Section Informations principales */}
            <div style={{
              marginBottom: '15px',
              padding: '15px',
              background: '#fff',
              borderRadius: '8px'
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '15px'
              }}>
                <h3 style={{
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#8b0000',
                  margin: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <i className="fas fa-info-circle" style={{ color: '#8b0000' }}></i>
                  Informations principales
                </h3>
              </div>
              <div style={{
                height: '1px',
                backgroundColor: '#8b0000',
                marginBottom: '15px'
              }}></div>
              
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: '8px'
              }}>
                
                {/* Type source */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: '#333',
                    marginBottom: '6px'
                  }}>
                    Type source <span style={{ color: '#8b0000' }}>*</span>
                  </label>
                  <select
                    value={grilleData.type_source}
                    onChange={(e) => handleGrilleChange('type_source', e.target.value)}
                    disabled={isFormLocked}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: fieldErrors.has('type_source') ? '2px solid #8b0000' : '2px solid #e9ecef',
                      borderRadius: '6px',
                      fontSize: '12px',
                      transition: 'all 0.3s ease',
                      backgroundColor: isFormLocked ? '#f1f3f4' : '#f8f9fa',
                      cursor: isFormLocked ? 'not-allowed' : 'pointer',
                      opacity: isFormLocked ? 0.7 : 1
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.backgroundColor = 'white'
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e9ecef'
                      e.currentTarget.style.backgroundColor = '#f8f9fa'
                      e.currentTarget.style.boxShadow = 'none'
                    }}
                  >
                    <option value="Cotation">Cotation</option>
                    <option value="Tender">Tender</option>
                  </select>
                </div>

                {/* Reference tender/cotation */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: '#333',
                    marginBottom: '6px'
                  }}>
                    {grilleData.type_source === 'Cotation' ? 'Reference cotation' : 'Reference tender'} <span style={{ color: '#8b0000' }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={grilleData.reference_source}
                    onChange={(e) => handleGrilleChange('reference_source', e.target.value)}
                    disabled={isFormLocked}
                    placeholder={grilleData.type_source === 'Cotation' ? 'Entrez la référence de la cotation' : 'Entrez la référence du tender'}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: fieldErrors.has('reference_source') ? '2px solid #8b0000' : '2px solid #e9ecef',
                      borderRadius: '6px',
                      fontSize: '12px',
                      transition: 'all 0.3s ease',
                      backgroundColor: isFormLocked ? '#f1f3f4' : '#f8f9fa',
                      cursor: isFormLocked ? 'not-allowed' : 'pointer',
                      opacity: isFormLocked ? 0.7 : 1
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.backgroundColor = 'white'
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e9ecef'
                      e.currentTarget.style.backgroundColor = '#f8f9fa'
                      e.currentTarget.style.boxShadow = 'none'
                    }}
                  />
                </div>

                {/* PO_number */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: '#333',
                    marginBottom: '6px'
                  }}>
                    PO_number
                  </label>
                  <input
                    type="text"
                    value={grilleData.po_number}
                    onChange={(e) => handleGrilleChange('po_number', e.target.value)}
                    disabled={isFormLocked}
                    placeholder="Entrez le numéro PO"
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: fieldErrors.has('po_number') ? '2px solid #8b0000' : '2px solid #e9ecef',
                      borderRadius: '6px',
                      fontSize: '12px',
                      transition: 'all 0.3s ease',
                      backgroundColor: isFormLocked ? '#f1f3f4' : '#f8f9fa',
                      cursor: isFormLocked ? 'not-allowed' : 'pointer',
                      opacity: isFormLocked ? 0.7 : 1
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.backgroundColor = 'white'
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e9ecef'
                      e.currentTarget.style.backgroundColor = '#f8f9fa'
                      e.currentTarget.style.boxShadow = 'none'
                    }}
                  />
                </div>

                {/* Bureau */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: '#333',
                    marginBottom: '6px'
                  }}>
                    Bureau <span style={{ color: '#8b0000' }}>*</span>
                  </label>
                  <select
                    value={grilleData.bureau}
                    onChange={(e) => handleGrilleChange('bureau', e.target.value)}
                    disabled={isFormLocked}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: fieldErrors.has('bureau') ? '2px solid #8b0000' : '2px solid #e9ecef',
                      borderRadius: '6px',
                      fontSize: '12px',
                      transition: 'all 0.3s ease',
                      backgroundColor: isFormLocked ? '#f1f3f4' : '#f8f9fa',
                      cursor: isFormLocked ? 'not-allowed' : 'pointer',
                      opacity: isFormLocked ? 0.7 : 1
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.backgroundColor = 'white'
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e9ecef'
                      e.currentTarget.style.backgroundColor = '#f8f9fa'
                      e.currentTarget.style.boxShadow = 'none'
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
              </div>
            </div>

            {/* Section Service et Gestion */}
            <div style={{
              marginBottom: '15px',
              padding: '15px',
              background: '#fff',
              borderRadius: '8px'
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '15px'
              }}>
                <h3 style={{
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#8b0000',
                  margin: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <i className="fas fa-cogs" style={{ color: '#8b0000' }}></i>
                  Service et Gestion
                </h3>
              </div>
              <div style={{
                height: '1px',
                backgroundColor: '#8b0000',
                marginBottom: '15px'
              }}></div>
              
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: '8px'
              }}>
                {/* Service vendu */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: '#333',
                    marginBottom: '6px'
                  }}>
                    Service vendu <span style={{ color: '#8b0000' }}>*</span>
                  </label>
                  <select
                    value={grilleData.service_vendu}
                    onChange={(e) => handleGrilleChange('service_vendu', e.target.value)}
                    disabled={isFormLocked}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: fieldErrors.has('service_vendu') ? '2px solid #8b0000' : '2px solid #e9ecef',
                      borderRadius: '6px',
                      fontSize: '12px',
                      transition: 'all 0.3s ease',
                      backgroundColor: isFormLocked ? '#f1f3f4' : '#f8f9fa',
                      cursor: isFormLocked ? 'not-allowed' : 'pointer',
                      opacity: isFormLocked ? 0.7 : 1
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.backgroundColor = 'white'
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e9ecef'
                      e.currentTarget.style.backgroundColor = '#f8f9fa'
                      e.currentTarget.style.boxShadow = 'none'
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

                {/* Gestionnaire dossier */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: '#333',
                    marginBottom: '6px'
                  }}>
                    Gestionnaire dossier <span style={{ color: '#8b0000' }}>*</span> <span style={{ color: '#8b0000' }}>*</span>
                  </label>
                  <select
                    value={grilleData.gestionnaire_dossier}
                    onChange={(e) => handleGrilleChange('gestionnaire_dossier', e.target.value)}
                    disabled={isFormLocked}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: fieldErrors.has('gestionnaire_dossier') ? '2px solid #8b0000' : '2px solid #e9ecef',
                      borderRadius: '6px',
                      fontSize: '12px',
                      transition: 'all 0.3s ease',
                      backgroundColor: isFormLocked ? '#f1f3f4' : '#f8f9fa',
                      cursor: isFormLocked ? 'not-allowed' : 'pointer',
                      opacity: isFormLocked ? 0.7 : 1
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.backgroundColor = 'white'
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e9ecef'
                      e.currentTarget.style.backgroundColor = '#f8f9fa'
                      e.currentTarget.style.boxShadow = 'none'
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

                {/* Devise */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: '#333',
                    marginBottom: '6px'
                  }}>
                    Devise <span style={{ color: '#8b0000' }}>*</span>
                  </label>
                  <select
                    value={grilleData.devise}
                    onChange={(e) => handleGrilleChange('devise', e.target.value)}
                    disabled={isFormLocked}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: fieldErrors.has('devise') ? '2px solid #8b0000' : '2px solid #e9ecef',
                      borderRadius: '6px',
                      fontSize: '12px',
                      transition: 'all 0.3s ease',
                      backgroundColor: isFormLocked ? '#f1f3f4' : '#f8f9fa',
                      cursor: isFormLocked ? 'not-allowed' : 'pointer',
                      opacity: isFormLocked ? 0.7 : 1
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.backgroundColor = 'white'
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e9ecef'
                      e.currentTarget.style.backgroundColor = '#f8f9fa'
                      e.currentTarget.style.boxShadow = 'none'
                    }}
                  >
                    <option value="">Sélectionner une devise</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section Client et Instructions */}
            <div style={{
              marginBottom: '15px',
              padding: '15px',
              background: '#fff',
              borderRadius: '8px'
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '15px'
              }}>
                <h3 style={{
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#8b0000',
                  margin: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <i className="fas fa-user-tie" style={{ color: '#8b0000' }}></i>
                  Client et Instructions
                </h3>
              </div>
              <div style={{
                height: '1px',
                backgroundColor: '#8b0000',
                marginBottom: '15px'
              }}></div>
              
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: '8px'
              }}>
                {/* Catégorie nature */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: '#333',
                    marginBottom: '6px'
                  }}>
                    Catégorie nature <span style={{ color: '#8b0000' }}>*</span>
                  </label>
                  <select
                    value={grilleData.categorie_nature}
                    onChange={(e) => handleGrilleChange('categorie_nature', e.target.value)}
                    disabled={isFormLocked}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: fieldErrors.has('categorie_nature') ? '2px solid #8b0000' : '2px solid #e9ecef',
                      borderRadius: '6px',
                      fontSize: '12px',
                      transition: 'all 0.3s ease',
                      backgroundColor: isFormLocked ? '#f1f3f4' : '#f8f9fa',
                      cursor: isFormLocked ? 'not-allowed' : 'pointer',
                      opacity: isFormLocked ? 0.7 : 1
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.backgroundColor = 'white'
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e9ecef'
                      e.currentTarget.style.backgroundColor = '#f8f9fa'
                      e.currentTarget.style.boxShadow = 'none'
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

                {/* Mouvement */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: '#333',
                    marginBottom: '6px'
                  }}>
                    Mouvement <span style={{ color: '#8b0000' }}>*</span>
                  </label>
                  <select
                    value={grilleData.mouvement}
                    onChange={(e) => handleGrilleChange('mouvement', e.target.value)}
                    disabled={isFormLocked}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: fieldErrors.has('mouvement') ? '2px solid #8b0000' : '2px solid #e9ecef',
                      borderRadius: '6px',
                      fontSize: '12px',
                      transition: 'all 0.3s ease',
                      backgroundColor: isFormLocked ? '#f1f3f4' : '#f8f9fa',
                      cursor: isFormLocked ? 'not-allowed' : 'pointer',
                      opacity: isFormLocked ? 0.7 : 1
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.backgroundColor = 'white'
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e9ecef'
                      e.currentTarget.style.backgroundColor = '#f8f9fa'
                      e.currentTarget.style.boxShadow = 'none'
                    }}
                  >
                    <option value="">Sélectionner un mouvement</option>
                    <option value="Import">Import</option>
                    <option value="Export">Export</option>
                    <option value="Domestique">Domestique</option>
                  </select>
                </div>

                {/* Client */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: '#333',
                    marginBottom: '6px'
                  }}>
                    Client <span style={{ color: '#8b0000' }}>*</span>
                  </label>
                  <select
                    value={grilleData.client}
                    onChange={(e) => handleGrilleChange('client', e.target.value)}
                    disabled={isFormLocked}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: fieldErrors.has('client') ? '2px solid #8b0000' : '2px solid #e9ecef',
                      borderRadius: '6px',
                      fontSize: '12px',
                      transition: 'all 0.3s ease',
                      backgroundColor: isFormLocked ? '#f1f3f4' : '#f8f9fa',
                      cursor: isFormLocked ? 'not-allowed' : 'pointer',
                      opacity: isFormLocked ? 0.7 : 1
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.backgroundColor = 'white'
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e9ecef'
                      e.currentTarget.style.backgroundColor = '#f8f9fa'
                      e.currentTarget.style.boxShadow = 'none'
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

                {/* Nature et Instruction de facturation */}
                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 2fr',
                    gap: '15px'
                  }}>
                    {/* Nature */}
                    <div>
                      <label style={{
                        display: 'block',
                        fontSize: '12px',
                        fontWeight: '600',
                        color: '#333',
                        marginBottom: '6px'
                      }}>
                        Description Nature <span style={{ color: '#8b0000' }}>*</span> 
                      </label>
                      <textarea
                        value={grilleData.nature}
                        onChange={(e) => handleGrilleChange('nature', e.target.value)}
                        disabled={isFormLocked}
                        style={{
                          width: '100%',
                          padding: '8px',
                          border: fieldErrors.has('nature') ? '2px solid #8b0000' : '2px solid #e9ecef',
                          borderRadius: '6px',
                          fontSize: '12px',
                          transition: 'all 0.3s ease',
                          backgroundColor: isFormLocked ? '#f1f3f4' : '#f8f9fa',
                          cursor: isFormLocked ? 'not-allowed' : 'text',
                          opacity: isFormLocked ? 0.7 : 1,
                          resize: 'vertical',
                          minHeight: '80px'
                        }}
                        onFocus={(e) => {
                          e.currentTarget.style.backgroundColor = 'white'
                        }}
                        onBlur={(e) => {
                          e.currentTarget.style.borderColor = '#e9ecef'
                          e.currentTarget.style.backgroundColor = '#f8f9fa'
                          e.currentTarget.style.boxShadow = 'none'
                        }}
                      />
                    </div>

                    {/* Instruction de facturation */}
                    <div>
                      <label style={{
                        display: 'block',
                        fontSize: '12px',
                        fontWeight: '600',
                        color: '#333',
                        marginBottom: '6px'
                      }}>
                        Instruction de facturation <span style={{ color: '#8b0000' }}>*</span>
                      </label>
                      <textarea
                        value={grilleData.instruction_facturation}
                        onChange={(e) => handleGrilleChange('instruction_facturation', e.target.value)}
                        disabled={isFormLocked}
                        style={{
                          width: '100%',
                          padding: '8px',
                          border: fieldErrors.has('instruction_facturation') ? '2px solid #8b0000' : '2px solid #e9ecef',
                          borderRadius: '6px',
                          fontSize: '12px',
                          transition: 'all 0.3s ease',
                          backgroundColor: isFormLocked ? '#f1f3f4' : '#f8f9fa',
                          cursor: isFormLocked ? 'not-allowed' : 'text',
                          opacity: isFormLocked ? 0.7 : 1,
                          resize: 'vertical',
                          minHeight: '80px'
                        }}
                        onFocus={(e) => {
                          e.currentTarget.style.backgroundColor = 'white'
                        }}
                        onBlur={(e) => {
                          e.currentTarget.style.borderColor = '#e9ecef'
                          e.currentTarget.style.backgroundColor = '#f8f9fa'
                          e.currentTarget.style.boxShadow = 'none'
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

                          </div>
            </div>
          )}

          {/* Étape 2: Tableau des débours */}
          {currentStep === 2 && (
            <div style={{
              width: '100%',
              transition: 'all 0.5s ease-in-out'
            }}>
              <div style={{
                background: 'white',
                borderRadius: '8px',
                padding: '20px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                maxHeight: '80vh',
                overflowY: 'auto'
              }}>

                {/* Titre et bouton d'ajout */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '20px',
                  paddingBottom: '10px',
                  borderBottom: '2px solid #8b0000'
                }}>
                  <h3 style={{
                    fontSize: '16px',
                    fontWeight: '600',
                    color: '#8b0000',
                    margin: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    <i className="fas fa-file-invoice-dollar" style={{ color: '#8b0000' }}></i>
                    Débours
                  </h3>
                  <button
                    onClick={() => {
                      const newDebours: DeboursItem = {
                        num: deboursData.length + 1,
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
                      setDeboursData(prev => [...prev, newDebours])
                    }}
                    style={{
                      padding: '8px 16px',
                      background: 'linear-gradient(135deg, #6c757d 0%, #495057 100%)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '5px',
                      fontSize: '12px',
                      fontWeight: '500',
                      cursor: 'pointer',
                      transition: 'all 0.3s ease',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'linear-gradient(135deg, #495057 0%, #343a40 100%)'
                      e.currentTarget.style.transform = 'translateY(-2px)'
                      e.currentTarget.style.boxShadow = '0 4px 8px rgba(108, 117, 125, 0.3)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'linear-gradient(135deg, #6c757d 0%, #495057 100%)'
                      e.currentTarget.style.transform = 'translateY(0)'
                      e.currentTarget.style.boxShadow = 'none'
                    }}
                  >
                    <i className="fas fa-plus" style={{ fontSize: '12px' }}></i>
                    <span>Ajouter une ligne</span>
                  </button>
                </div>

                {/* Tableau des débours */}
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px' }}>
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
                      {deboursData.length === 0 ? (
                        <tr>
                          <td colSpan={12} style={{ textAlign: 'center', padding: '20px', color: '#6c757d' }}>
                            <div style={{ fontSize: '14px' }}>
                              <i className="fas fa-inbox" style={{ fontSize: '36px', marginBottom: '8px', display: 'block', color: '#dee2e6' }}></i>
                              Aucun débours ajouté
                            </div>
                          </td>
                        </tr>
                      ) : (
                        deboursData.map((debours, index) => (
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
                                    !deboursData.some((debours, i) => debours.DÉBOURS === libelle.charge && i !== index)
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
                                onChange={(e) => handleDeboursTvaChange(index, e.target.checked)}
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
                                onChange={(e) => handleDeboursFieldChange(index, 'QTÉ', e.target.value)}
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
                                onChange={(e) => handleDeboursFieldChange(index, 'PU_ACHAT', e.target.value)}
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
                                onChange={(e) => handleDeboursFieldChange(index, 'PU_VENTE', e.target.value)}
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
                            <td style={{ padding: '8px', textAlign: 'right' }}>
                              <span style={{ fontSize: '11px', fontWeight: '500', color: '#495057' }}>
                                {debours.TTC_ACHAT.toFixed(2)}
                              </span>
                            </td>
                            <td style={{ padding: '8px', textAlign: 'right' }}>
                              <span style={{ fontSize: '11px', fontWeight: '500', color: '#495057' }}>
                                {debours.TTC_VENTE.toFixed(2)}
                              </span>
                            </td>
                            <td style={{ padding: '8px', textAlign: 'right' }}>
                              <span style={{ 
                                fontSize: '11px', 
                                fontWeight: '500', 
                                color: debours.MARGE >= 0 ? '#28a745' : '#dc3545' 
                              }}>
                                {debours.MARGE.toFixed(2)}
                              </span>
                            </td>
                            <td style={{ padding: '8px', textAlign: 'center' }}>
                              <button
                                onClick={() => {
                                  setDeboursData(prev => prev.filter(item => item.num !== debours.num))
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#dc3545',
                                  cursor: 'pointer',
                                  padding: '2px',
                                  borderRadius: '3px',
                                  transition: 'all 0.3s ease'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.backgroundColor = '#f8d7da'
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.backgroundColor = 'transparent'
                                }}
                              >
                                <i className="fas fa-trash" style={{ fontSize: '12px' }}></i>
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: '#f8f9fa' }}>
                        <td colSpan={8} style={{ 
                          padding: '8px', 
                          textAlign: 'right', 
                          fontSize: '12px', 
                          fontWeight: '600', 
                          color: '#8b0000' 
                        }}>
                          TOTAUX :
                        </td>
                        <td style={{ 
                          padding: '8px', 
                          textAlign: 'right', 
                          fontSize: '12px', 
                          fontWeight: '600', 
                          color: '#495057' 
                        }}>
                          {deboursData.reduce((sum, debours) => sum + debours.TTC_ACHAT, 0).toFixed(2)}
                        </td>
                        <td style={{ 
                          padding: '8px', 
                          textAlign: 'right', 
                          fontSize: '12px', 
                          fontWeight: '600', 
                          color: '#495057' 
                        }}>
                          {deboursData.reduce((sum, debours) => sum + debours.TTC_VENTE, 0).toFixed(2)}
                        </td>
                        <td style={{ 
                          padding: '8px', 
                          textAlign: 'right', 
                          fontSize: '12px', 
                          fontWeight: '600', 
                          color: deboursData.reduce((sum, debours) => sum + debours.MARGE, 0) >= 0 ? '#28a745' : '#dc3545' 
                        }}>
                          {deboursData.reduce((sum, debours) => sum + debours.MARGE, 0).toFixed(2)}
                        </td>
                        <td style={{ padding: '8px' }}></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Tableau des prestations */}
                <div style={{ marginTop: '0px' }}>
                  {/* Titre et bouton d'ajout pour prestations */}
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '20px',
                    paddingBottom: '10px',
                    borderBottom: '2px solid #8b0000'
                  }}>
                    <h3 style={{
                      fontSize: '16px',
                      fontWeight: '600',
                      color: '#8b0000',
                      margin: 0,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      <i className="fas fa-hand-holding-usd" style={{ color: '#8b0000' }}></i>
                      Prestations
                    </h3>
                    <button
                      onClick={() => {
                        const newPrestation: PrestationItem = {
                          num: prestationData.length + 1,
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
                        setPrestationData(prev => [...prev, newPrestation])
                      }}
                      style={{
                        padding: '8px 16px',
                        background: 'linear-gradient(135deg, #6c757d 0%, #495057 100%)',
                        color: 'white',
                        border: 'none',
                        borderRadius: '5px',
                        fontSize: '12px',
                        fontWeight: '500',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'linear-gradient(135deg, #495057 0%, #343a40 100%)'
                        e.currentTarget.style.transform = 'translateY(-2px)'
                        e.currentTarget.style.boxShadow = '0 4px 8px rgba(108, 117, 125, 0.3)'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'linear-gradient(135deg, #6c757d 0%, #495057 100%)'
                        e.currentTarget.style.transform = 'translateY(0)'
                        e.currentTarget.style.boxShadow = 'none'
                      }}
                    >
                      <i className="fas fa-plus" style={{ fontSize: '12px' }}></i>
                      <span>Ajouter une ligne</span>
                    </button>
                  </div>

                  {/* Tableau des prestations */}
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px' }}>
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
                        {prestationData.length === 0 ? (
                          <tr>
                            <td colSpan={12} style={{ textAlign: 'center', padding: '20px', color: '#6c757d' }}>
                              <div style={{ fontSize: '14px' }}>
                                <i className="fas fa-inbox" style={{ fontSize: '36px', marginBottom: '8px', display: 'block', color: '#dee2e6' }}></i>
                                Aucune prestation ajoutée
                              </div>
                            </td>
                          </tr>
                        ) : (
                          prestationData.map((prestation, index) => (
                            <tr key={prestation.num} style={{ borderBottom: '1px solid #dee2e6' }}>
                              <td style={{ padding: '8px', textAlign: 'center' }}>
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
                                      !prestationData.some((prestation, i) => prestation.PRESTATION === libelle.charge && i !== index)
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
                                  onChange={(e) => handlePrestationTvaChange(index, e.target.checked)}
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
                                  onChange={(e) => handlePrestationFieldChange(index, 'QTÉ', e.target.value)}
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
                                  onChange={(e) => handlePrestationFieldChange(index, 'PU_ACHAT', e.target.value)}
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
                                  onChange={(e) => handlePrestationFieldChange(index, 'PU_VENTE', e.target.value)}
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
                              <td style={{ padding: '8px', textAlign: 'right' }}>
                                <span style={{ fontSize: '11px', fontWeight: '500', color: '#495057' }}>
                                  {prestation.TTC_ACHAT.toFixed(2)}
                                </span>
                              </td>
                              <td style={{ padding: '8px', textAlign: 'right' }}>
                                <span style={{ fontSize: '11px', fontWeight: '500', color: '#495057' }}>
                                  {prestation.TTC_VENTE.toFixed(2)}
                                </span>
                              </td>
                              <td style={{ padding: '8px', textAlign: 'right' }}>
                                <span style={{ 
                                  fontSize: '11px', 
                                  fontWeight: '500', 
                                  color: prestation.MARGE >= 0 ? '#28a745' : '#dc3545' 
                                }}>
                                  {prestation.MARGE.toFixed(2)}
                                </span>
                              </td>
                              <td style={{ padding: '8px', textAlign: 'center' }}>
                                <button
                                  onClick={() => {
                                    setPrestationData(prev => prev.filter(item => item.num !== prestation.num))
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#dc3545',
                                    cursor: 'pointer',
                                    padding: '2px',
                                    borderRadius: '3px',
                                    transition: 'all 0.3s ease'
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.backgroundColor = '#f8d7da'
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.backgroundColor = 'transparent'
                                  }}
                                >
                                  <i className="fas fa-trash" style={{ fontSize: '12px' }}></i>
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot>
                        <tr style={{ background: '#f8f9fa' }}>
                          <td colSpan={8} style={{ 
                            padding: '8px', 
                            textAlign: 'right', 
                            fontSize: '12px', 
                            fontWeight: '600', 
                            color: '#8b0000' 
                          }}>
                            TOTAUX :
                          </td>
                          <td style={{ 
                            padding: '8px', 
                            textAlign: 'right', 
                            fontSize: '12px', 
                            fontWeight: '600', 
                            color: '#495057' 
                          }}>
                            {prestationData.reduce((sum, prestation) => sum + prestation.TTC_ACHAT, 0).toFixed(2)}
                          </td>
                          <td style={{ 
                            padding: '8px', 
                            textAlign: 'right', 
                            fontSize: '12px', 
                            fontWeight: '600', 
                            color: '#495057' 
                          }}>
                            {prestationData.reduce((sum, prestation) => sum + prestation.TTC_VENTE, 0).toFixed(2)}
                          </td>
                          <td style={{ 
                            padding: '8px', 
                            textAlign: 'right', 
                            fontSize: '12px', 
                            fontWeight: '600', 
                            color: prestationData.reduce((sum, prestation) => sum + prestation.MARGE, 0) >= 0 ? '#28a745' : '#dc3545' 
                          }}>
                            {prestationData.reduce((sum, prestation) => sum + prestation.MARGE, 0).toFixed(2)}
                          </td>
                          <td style={{ padding: '8px' }}></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Section Récapitulatif */}
                <div style={{ marginTop: '0px' }}>
                  {/* Titre récapitulatif */}
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '20px',
                    paddingBottom: '10px',
                    borderBottom: '2px solid #8b0000'
                  }}>
                    <h3 style={{
                      fontSize: '16px',
                      fontWeight: '600',
                      color: '#8b0000',
                      margin: 0,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      <i className="fas fa-file-alt" style={{ color: '#8b0000' }}></i>
                      Récapitulatif
                    </h3>
                  </div>

                  {/* Cartes de récapitulatif */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: '0',
                    marginBottom: '20px'
                  }}>
                    {/* Total Débours Achat */}
                    <div style={{
                      background: 'white',
                      padding: '15px',
                      borderRadius: '8px 0 0 8px',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                      border: '1px solid #e9ecef',
                      borderRight: 'none'
                    }}>
                      <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                        TOTAL DÉBOURS ACHAT
                      </div>
                      <div style={{ 
                        fontSize: '18px', 
                        fontWeight: '600', 
                        color: '#007bff' 
                      }}>
                        {deboursData.reduce((sum, debours) => sum + debours.TTC_ACHAT, 0).toFixed(2)}
                      </div>
                    </div>

                    {/* Total Débours Vente */}
                    <div style={{
                      background: 'white',
                      padding: '15px',
                      borderRadius: '0',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                      border: '1px solid #e9ecef',
                      borderLeft: 'none',
                      borderRight: 'none'
                    }}>
                      <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                        TOTAL DÉBOURS VENTE
                      </div>
                      <div style={{ 
                        fontSize: '18px', 
                        fontWeight: '600', 
                        color: '#28a745' 
                      }}>
                        {deboursData.reduce((sum, debours) => sum + debours.TTC_VENTE, 0).toFixed(2)}
                      </div>
                    </div>

                    {/* Marge Débours */}
                    <div style={{
                      background: 'white',
                      padding: '15px',
                      borderRadius: '0',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                      border: '1px solid #e9ecef',
                      borderLeft: 'none',
                      borderRight: 'none'
                    }}>
                      <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                        MARGE DÉBOURS
                      </div>
                      <div style={{ 
                        fontSize: '18px', 
                        fontWeight: '600', 
                        color: '#dc3545' 
                      }}>
                        {deboursData.reduce((sum, debours) => sum + debours.MARGE, 0).toFixed(2)}
                      </div>
                    </div>

                    {/* Prestations */}
                    <div style={{
                      background: 'white',
                      padding: '15px',
                      borderRadius: '0 8px 8px 0',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                      border: '1px solid #e9ecef',
                      borderLeft: 'none'
                    }}>
                      <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                        PRESTATIONS
                      </div>
                      <div style={{ 
                        fontSize: '18px', 
                        fontWeight: '600', 
                        color: '#6f42c1' 
                      }}>
                        {prestationData.reduce((sum, prestation) => sum + prestation.TTC_VENTE, 0).toFixed(2)}
                      </div>
                    </div>

                    {/* Total TVA */}
                    <div style={{
                      background: 'white',
                      padding: '15px',
                      borderRadius: '8px 0 0 8px',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                      border: '1px solid #e9ecef',
                      borderTop: 'none',
                      borderRight: 'none'
                    }}>
                      <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                        TOTAL TVA
                      </div>
                      <div style={{ 
                        fontSize: '18px', 
                        fontWeight: '600', 
                        color: '#212529' 
                      }}>
                        {(
                          deboursData.reduce((sum, debours) => sum + (debours.TTC_VENTE - debours.TTC_ACHAT), 0) +
                          prestationData.reduce((sum, prestation) => sum + (prestation.TTC_VENTE - prestation.TTC_ACHAT), 0)
                        ).toFixed(2)}
                      </div>
                    </div>

                    {/* Marge Globale */}
                    <div style={{
                      background: 'white',
                      padding: '15px',
                      borderRadius: '0',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                      border: '1px solid #e9ecef',
                      borderTop: 'none',
                      borderLeft: 'none',
                      borderRight: 'none'
                    }}>
                      <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                        MARGE GLOBALE
                      </div>
                      <div style={{ 
                        fontSize: '18px', 
                        fontWeight: '600', 
                        color: '#212529' 
                      }}>
                        {(
                          deboursData.reduce((sum, debours) => sum + debours.MARGE, 0) +
                          prestationData.reduce((sum, prestation) => sum + prestation.MARGE, 0)
                        ).toFixed(2)}
                      </div>
                    </div>

                    {/* % Marge */}
                    <div style={{
                      background: 'white',
                      padding: '15px',
                      borderRadius: '0',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                      border: '1px solid #e9ecef',
                      borderTop: 'none',
                      borderLeft: 'none',
                      borderRight: 'none'
                    }}>
                      <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                        % MARGE
                      </div>
                      <div style={{ 
                        fontSize: '18px', 
                        fontWeight: '600', 
                        color: '#212529' 
                      }}>
                        {(() => {
                          const totalVente = deboursData.reduce((sum, debours) => sum + debours.TTC_VENTE, 0) +
                                           prestationData.reduce((sum, prestation) => sum + prestation.TTC_VENTE, 0);
                          const totalMarge = deboursData.reduce((sum, debours) => sum + debours.MARGE, 0) +
                                          prestationData.reduce((sum, prestation) => sum + prestation.MARGE, 0);
                          return totalVente > 0 ? ((totalMarge / totalVente) * 100).toFixed(2) + '%' : '0.00%';
                        })()}
                      </div>
                    </div>

                    {/* Total à Facturer */}
                    <div style={{
                      background: '#8b0000',
                      padding: '15px',
                      borderRadius: '0 8px 8px 0',
                      boxShadow: '0 2px 4px rgba(139,0,0,0.2)',
                      border: '1px solid #8b0000',
                      borderTop: 'none',
                      borderLeft: 'none'
                    }}>
                      <div style={{ fontSize: '12px', color: '#ffffff', marginBottom: '5px' }}>
                        TOTAL À FACTURER
                      </div>
                      <div style={{ 
                        fontSize: '18px', 
                        fontWeight: '600', 
                        color: '#ffffff' 
                      }}>
                        {(
                          deboursData.reduce((sum, debours) => sum + debours.TTC_VENTE, 0) +
                          prestationData.reduce((sum, prestation) => sum + prestation.TTC_VENTE, 0)
                        ).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>

                
                              </div>
            </div>
          )}
        </div>
      </div>

      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
      
      {/* Modal Récapitulatif */}
      <RecapModal
        isOpen={showRecapModal}
        onClose={handleModalClose}
        onPDF={handleModalPDF}
        onSave={handleModalSave}
        formData={grilleData}
        deboursData={deboursData}
        prestationData={prestationData}
        grilleCode={generatedGrilleCode}
        isSaving={isSaving}
        onUpdateGrille={handleUpdateGrille}
        onRefreshData={handleRefreshData}
        onUpdateFormData={handleUpdateFormData}
      />
    </>
  )
}
