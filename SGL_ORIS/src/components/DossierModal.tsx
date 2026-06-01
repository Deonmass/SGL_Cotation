import React, { useState, useEffect } from 'react'
import { useToast, ToastContainer } from './Toast'
import { ShippingDocumentsService } from '../services/shippingDocumentsService'
import { ServicesService, Service } from '../services/servicesService'
import { DossierService, Dossier } from '../services/dossierService'
import Tabs from './Tabs'
import './DossierModal.css'

interface DossierModalProps {
  isOpen: boolean
  onClose: () => void
  grilleData: any
}

export default function DossierModal({ isOpen, onClose, grilleData }: DossierModalProps) {
  const [activeTab, setActiveTab] = useState<'info' | 'cargo' | 'expedition' | 'documentation' | 'pre-advise'>('info')
  const [transportMode, setTransportMode] = useState<string>('')
  const [isTransportValidated, setIsTransportValidated] = useState<boolean>(false)
  const [dateOuverture, setDateOuverture] = useState<string>(new Date().toISOString().split('T')[0])
  const [dateDebutEstime, setDateDebutEstime] = useState<string>('')
  const [eta, setEta] = useState<string>('')
  const [dossierNumber, setDossierNumber] = useState<string>('')
  const [isDossierGenerated, setIsDossierGenerated] = useState<boolean>(false)
  const [isGeneratingDossier, setIsGeneratingDossier] = useState<boolean>(false)
  const [showCopyAlert, setShowCopyAlert] = useState<boolean>(false)
  const [scopeOfWork, setScopeOfWork] = useState<string>('')
  const toast = useToast()
  const [maritimeOption, setMaritimeOption] = useState<string>('')
  
  // États pour les informations expéditeur et destinataire
  const [expediteurInfo, setExpediteurInfo] = useState({
    nom: '',
    telephone: '',
    email: '',
    adresse: ''
  })
  const [destinataireInfo, setDestinataireInfo] = useState({
    nom: '',
    telephone: '',
    email: '',
    adresse: ''
  })
  const [colis, setColis] = useState<Array<{
    id: string;
    longueur: number;
    largeur: number;
    hauteur: number;
    nbrColis: number;
    poids: number;
    typeEmballage: string;
    cbm: number;
  }>>([])
  const [conteneurs, setConteneurs] = useState<Array<{
    id: string;
    taille: string;
    type: string;
    numero: string;
    poids: number;
    volume: number;
  }>>([])
  const [documents, setDocuments] = useState<Array<{
    id: string;
    type: string;
    numero: string;
    dateReception: string;
    fichier: File | null;
  }>>([])
  const [documentTypes, setDocumentTypes] = useState<Array<{
    id: number;
    designation: string;
    mode_transport?: string;
  }>>([])
  const [loadingDocuments, setLoadingDocuments] = useState(false)

  // Charger les types de documents depuis Supabase
  const loadDocumentTypes = async () => {
    setLoadingDocuments(true)
    try {
      const data = await ShippingDocumentsService.getAllShippingDocuments()
      setDocumentTypes(data.filter(doc => doc.id !== undefined).map(doc => ({
        id: doc.id!,
        designation: doc.designation,
        mode_transport: doc.mode_transport
      })))
    } catch (error) {
      console.error('Erreur lors du chargement des types de documents:', error)
    } finally {
      setLoadingDocuments(false)
    }
  }

  // Charger les types de documents au montage du composant
  useEffect(() => {
    if (isOpen) {
      loadDocumentTypes()
    }
  }, [isOpen])

  // Initialize ETA from grilleData
  useEffect(() => {
    if (grilleData?.debours?.[0]?.ETA) {
      setEta(grilleData.debours[0].ETA)
    }
  }, [grilleData])

  // Calculer les totaux comme dans RecapModal
  const totalAchat = grilleData?.debours?.reduce((sum: number, debours: any) => sum + (debours.TTC_ACHAT || 0), 0) || 0
  const totalVente = grilleData?.debours?.reduce((sum: number, debours: any) => sum + (debours.TTC_VENTE || 0), 0) || 0
  const totalPrestations = grilleData?.prestations?.reduce((sum: number, prestation: any) => sum + (prestation.TTC_VENTE || 0), 0) || 0
  const totalFacturer = totalVente + totalPrestations
  const margeTotale = totalFacturer - totalAchat

  // Calculer le temps restant
  const calculateTempsRestant = () => {
    if (!dateOuverture || !dateDebutEstime) return 'N/A'
    
    const ouverture = new Date(dateOuverture)
    const debut = new Date(dateDebutEstime)
    const aujourdHui = new Date()
    
    // Si la date de début est passée
    if (debut <= aujourdHui) {
      const joursEcoules = Math.floor((aujourdHui.getTime() - ouverture.getTime()) / (1000 * 60 * 60 * 24))
      return `${joursEcoules} jours écoulés`
    }
    
    // Temps restant jusqu'à la date de début
    const joursRestants = Math.floor((debut.getTime() - aujourdHui.getTime()) / (1000 * 60 * 60 * 24))
    
    if (joursRestants === 0) return 'Aujourd\'hui'
    if (joursRestants === 1) return 'Demain'
    if (joursRestants < 0) return 'Date passée'
    
    return `${joursRestants} jours restants`
  }

  // Calculer les totaux des colis
  const calculateColisTotals = () => {
    const totalColis = colis.reduce((sum, item) => sum + item.nbrColis, 0)
    const totalPoids = colis.reduce((sum, item) => sum + (item.poids * item.nbrColis), 0)
    const totalVolume = colis.reduce((sum, item) => sum + item.cbm, 0)
    
    return { totalColis, totalPoids, totalVolume }
  }

  // Calculer les totaux des conteneurs
  const calculateConteneurTotals = () => {
    const totalConteneurs = conteneurs.length
    const totalPoids = conteneurs.reduce((sum, item) => sum + item.poids, 0)
    const totalVolume = conteneurs.reduce((sum, item) => sum + item.volume, 0)
    
    return { totalConteneurs, totalPoids, totalVolume }
  }

  // Ajouter une ligne de colis
  const addColis = () => {
    const newColis = {
      id: Date.now().toString(),
      longueur: 0,
      largeur: 0,
      hauteur: 0,
      nbrColis: 0,
      poids: 0,
      typeEmballage: 'carton',
      cbm: 0
    }
    setColis([...colis, newColis])
  }

  // Ajouter un conteneur
  const addConteneur = () => {
    const newConteneur = {
      id: Date.now().toString(),
      taille: '20',
      type: 'Dry',
      numero: '',
      poids: 0,
      volume: 0
    }
    setConteneurs([...conteneurs, newConteneur])
  }

  // Ajouter un document
  const addDocument = () => {
    const newDocument = {
      id: Date.now().toString(),
      type: '',
      numero: '',
      dateReception: new Date().toISOString().split('T')[0],
      fichier: null
    }
    setDocuments([...documents, newDocument])
  }

  // Mettre à jour un colis
  const updateColis = (id: string, field: string, value: any) => {
    setColis(colis.map(item => {
      if (item.id === id) {
        const updated = { ...item, [field]: value }
        // Recalculer CBM si les dimensions ou nombre de colis changent
        if (['longueur', 'largeur', 'hauteur', 'nbrColis'].includes(field)) {
          updated.cbm = (updated.longueur * updated.largeur * updated.hauteur * updated.nbrColis) / 1000000
        }
        return updated
      }
      return item
    }))
  }

  // Mettre à jour un conteneur
  const updateConteneur = (id: string, field: string, value: any) => {
    setConteneurs(conteneurs.map(item => {
      if (item.id === id) {
        const updated = { ...item, [field]: value }
        // Ne plus calculer automatiquement le volume selon la taille du conteneur
        return updated
      }
      return item
    }))
  }

  // Mettre à jour un document
  const updateDocument = (id: string, field: string, value: any) => {
    setDocuments(documents.map(item => {
      if (item.id === id) {
        return { ...item, [field]: value }
      }
      return item
    }))
  }

  // Gérer le fichier
  const handleFileChange = (id: string, file: File) => {
    updateDocument(id, 'fichier', file)
  }

  // Supprimer un colis
  const deleteColis = (id: string) => {
    setColis(colis.filter(item => item.id !== id))
  }

  // Supprimer un conteneur
  const deleteConteneur = (id: string) => {
    setConteneurs(conteneurs.filter(item => item.id !== id))
  }

  // Supprimer un document
  const deleteDocument = (id: string) => {
    setDocuments(documents.filter(item => item.id !== id))
  }

  // Filtrer les types de documents disponibles pour chaque ligne
  const getAvailableDocumentTypes = (currentDocId: string) => {
    const usedTypes = documents
      .filter(doc => doc.id !== currentDocId && doc.type)
      .map(doc => doc.type)
    
    // Filtrer par mode de transport sélectionné
    return documentTypes
      .filter(type => !usedTypes.includes(type.designation))
      .filter(type => {
        // Si aucun mode de transport n'est sélectionné, retourner tous les types
        if (!transportMode) return true
        
        // Filtrer les documents qui correspondent au mode de transport
        return type.mode_transport === transportMode
      })
  }

  // Vérifier si tous les champs obligatoires sont remplis et si les tableaux ont des données
  const isFormValid = () => {
    // Champs obligatoires
    const hasDateOuverture = dateOuverture && dateOuverture.trim() !== ''
    const hasDateDebutEstime = dateDebutEstime && dateDebutEstime.trim() !== ''
    const hasTransportMode = transportMode && transportMode.trim() !== ''
    
    // Vérifier si au moins une ligne de données existe dans le tableau correspondant
    let hasTableData = false
    if (transportMode === 'aerien' || transportMode === 'route') {
      hasTableData = colis.length > 0
    } else if (transportMode === 'maritime') {
      if (maritimeOption === 'FCL') {
        hasTableData = conteneurs.length > 0
      } else if (maritimeOption === 'LCL' || maritimeOption === 'RORO') {
        hasTableData = colis.length > 0
      }
    }
    
    // Vérifier si le tableau de documentation a des données
    const hasDocumentation = documents.length > 0
    
    return hasDateOuverture && hasDateDebutEstime && hasTransportMode && hasTableData && hasDocumentation
  }

  // Générer le numéro de dossier avec requête directe à la base pour le code service
  const generateDossierNumber = async () => {
    const date = new Date()
    const year = date.getFullYear()
    
    // Obtenir le vrai code du service par requête directe à la base de données
    let serviceCode = ''
    try {
      if (grilleData.service_vendu) {
        const services = await ServicesService.searchServicesByName(grilleData.service_vendu)
        const exactMatch = services.find((service: Service) => service.name === grilleData.service_vendu)
        serviceCode = exactMatch?.code || (grilleData.service_vendu || '').substring(0, 3).toUpperCase()
      } else {
        serviceCode = (grilleData.service_vendu || '').substring(0, 3).toUpperCase()
      }
    } catch (error) {
      console.error('Erreur lors de la récupération du code service:', error)
      serviceCode = (grilleData.service_vendu || '').substring(0, 3).toUpperCase()
    }
    
    // Obtenir les initiales du client (3 premières lettres en majuscules)
    const clientInitials = (grilleData.client || '').substring(0, 3).toUpperCase()
    
    // Obtenir le code région selon la logique exacte de NouvelleGrille
    const regionMap: { [key: string]: number } = {
      'Région Ouest': 1,
      'Région Est': 2,
      'Région Sud': 3
    }
    const regionId = regionMap[grilleData.bureau] || 1
    const regionCode = regionId.toString().padStart(2, '0')
    
    // Générer un numéro séquentiel pour le dossier (simulé pour l'instant)
    // TODO: Implémenter la vraie logique séquentielle comme dans getNextGrilleNumber
    const incrementNumber = Math.floor(Math.random() * 10000).toString().padStart(4, '0')
    
    // Format : CodeService + InitialesClient + Année + Région + Incrémentation
    // Comme NouvelleGrille utilise "FF" pour grille, on utilise le code service pour dossier
    return `${serviceCode}${clientInitials}${year}${regionCode}${incrementNumber}`
  }

  // Handler pour la génération du numéro de dossier
  const handleGenerateDossierNumber = async (e: React.MouseEvent) => {
    e.stopPropagation() // Empêcher la fermeture du modal
    
    try {
      setIsGeneratingDossier(true)
      
      console.log('🚀 Début de la génération du dossier...')
      console.log('📋 Données grille:', grilleData)
      
      // 1. Générer le numéro de dossier (async)
      const generatedNumber = await generateDossierNumber()
      console.log('📝 Numéro généré:', generatedNumber)
      
      // 2. Mettre à jour l'état local
      setDossierNumber(generatedNumber)
      setIsDossierGenerated(true)
      
      // 3. Préparer les données pour la base de données avec formats JSON
      const detailsCargoJson = JSON.stringify(
        transportMode === 'maritime' && maritimeOption === 'FCL' ? conteneurs : colis
      )
      
      const documentationJson = JSON.stringify(documents)
      
      // Informations expéditeur (format JSON)
      const expediteurJson = JSON.stringify({
        "Nom de l'expéditeur": expediteurInfo.nom || grilleData?.client || '',
        "Téléphone": expediteurInfo.telephone,
        "Email": expediteurInfo.email,
        "Adresse complète": expediteurInfo.adresse
      })
      
      // Informations destinataire (format JSON)
      const destinataireJson = JSON.stringify({
        "Nom du destinataire": destinataireInfo.nom,
        "Téléphone": destinataireInfo.telephone,
        "Email": destinataireInfo.email,
        "Adresse complète": destinataireInfo.adresse
      })
      
      // Information du fournisseur (format JSON)
      const fournisseurJson = JSON.stringify({
        "Nom du fournisseur": '',
        "Téléphone": '',
        "Email": '',
        "Adresse complète": ''
      })
      
      // Planning et coordination (format JSON)
      const planningJson = JSON.stringify({
        "Date de prise en charge": dateDebutEstime,
        "Date de mise en FOB": '',
        "compagnieX": transportMode === 'maritime' ? 'Compagnie maritime' : 
                    transportMode === 'aerien' ? 'Compagnie Aerien' : 
                    transportMode === 'routier' ? 'Transporteur' : ''
      })
      
      // 4. Créer l'objet dossier pour la base de données
      const dossierData: Omit<Dossier, 'ID'> = {
        "Numero dossier": generatedNumber,
        "Numéro de grille": grilleData?.code || '',
        "date ouverture": dateOuverture,
        "Date début estimé des opérations": dateDebutEstime,
        "date preadvise": dateDebutEstime || new Date().toISOString().split('T')[0], // Utiliser date début estimé comme date preadvise
        ETA: eta || null, // Utiliser null au lieu de chaîne vide
        ATA: null, // Utiliser null au lieu de chaîne vide
        "Scope of work": scopeOfWork || '',
        "Mode de transport:": transportMode,
        "Type de transport maritime": transportMode === 'maritime' ? maritimeOption : '',
        "details cargo": detailsCargoJson,
        documentation: documentationJson,
        "Informations expéditeur": expediteurJson,
        "Informations destinataire": destinataireJson,
        "Information du fournisseur": fournisseurJson,
        "Planning et coordination": planningJson
      }
      
      console.log('📦 Données du dossier préparées:', dossierData)
      console.log('🔗 Configuration Supabase:', {
        url: import.meta.env.VITE_SUPABASE_URL,
        hasKey: !!import.meta.env.VITE_SUPABASE_ANON_KEY
      })
      
      // 5. Enregistrer dans la base de données
      console.log('💾 Tentative d\'enregistrement dans la base de données...')
      const savedDossier = await DossierService.createDossier(dossierData)
      
      console.log('✅ Dossier créé avec succès:', savedDossier)
      
      // 6. Notification de succès
      toast.addToast(
        'Succès',
        `Dossier ${generatedNumber} créé et enregistré avec succès!`,
        'success',
        3000
      )
      
    } catch (error) {
      console.error('Erreur lors de la génération du numéro de dossier:', error)
      toast.addToast(
        'Erreur',
        'Erreur lors de la création du dossier',
        'error',
        3000
      )
    } finally {
      setIsGeneratingDossier(false)
    }
  }

  // Handler pour l'enregistrement du dossier
  const handleSaveDossier = async (e: React.MouseEvent) => {
    e.stopPropagation() // Empêcher la fermeture du modal
    
    try {
      // 1. Collecter toutes les données du dossier
      const dossierData = {
        grilleId: grilleData.id,
        dateOuverture,
        dateDebutEstime,
        eta,
        transportMode,
        maritimeOption,
        colis,
        conteneurs,
        documents,
        dossierNumber,
        isDossierGenerated,
        timestamp: new Date().toISOString()
      }
      
      // 2. Actions d'enregistrement
      console.log('Actions d\'enregistrement du dossier:')
      console.log('- Données complètes:', dossierData)
      console.log('- Numéro dossier:', dossierNumber || 'Non généré')
      
      // TODO: Ajouter les vrais appels API ici
      console.log('✅ Dossier enregistré avec succès!')
      
    } catch (error) {
      console.error('Erreur lors de l\'enregistrement du dossier:', error)
    }
  }

  const handleTransportChange = (value: string) => {
    if (!isTransportValidated) {
      setTransportMode(value)
      // Reset maritime option when transport mode changes
      setMaritimeOption('')
    }
  }

  const handleValidateTransport = () => {
    if (transportMode) {
      setIsTransportValidated(true)
    }
  }

  const handleMaritimeChange = (value: string) => {
    if (!isTransportValidated) {
      setMaritimeOption(value)
    }
  }

  const handleResetTransport = () => {
    setTransportMode('')
    setIsTransportValidated(false)
    setMaritimeOption('')
  }

  // Réinitialiser toutes les données du modal
  const resetModalData = () => {
    setActiveTab('info')
    setTransportMode('')
    setIsTransportValidated(false)
    setDateOuverture(new Date().toISOString().split('T')[0])
    setDateDebutEstime('')
    setEta('')
    setDossierNumber('')
    setIsDossierGenerated(false)
    setIsGeneratingDossier(false)
    setShowCopyAlert(false)
    setScopeOfWork('')
    setMaritimeOption('')
    setColis([])
    setConteneurs([])
    setDocuments([])
  }

  // Gérer le changement d'onglet avec validation
  const handleTabChange = (tabId: string) => {
    // Empêcher l'accès à l'onglet cargo si aucun transport sélectionné
    if (tabId === 'cargo' && !transportMode) {
      return
    }
    // Empêcher l'accès à l'onglet pre-advise si scope différent de door-to-door
    if (tabId === 'pre-advise' && scopeOfWork !== 'door-to-door') {
      return
    }
    setActiveTab(tabId as 'info' | 'cargo' | 'documentation' | 'pre-advise')
  }

  // Effet pour rediriger vers l'onglet info si l'onglet actif devient invalide
  useEffect(() => {
    if (activeTab === 'cargo' && !transportMode) {
      setActiveTab('info')
    }
    if (activeTab === 'pre-advise' && scopeOfWork !== 'door-to-door') {
      setActiveTab('info')
    }
  }, [transportMode, scopeOfWork, activeTab])

  // Gérer la fermeture du modal avec réinitialisation
  const handleCloseModal = () => {
    resetModalData()
    onClose()
  }

  // Copier le numéro de dossier dans le presse-papiers
  const handleCopyDossierNumber = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(dossierNumber)
      
      // Afficher une alerte visuelle temporaire
      setShowCopyAlert(true)
      setTimeout(() => setShowCopyAlert(false), 2000)
      
      // Afficher un toast de confirmation
      toast.addToast(
        'Copie réussie',
        `Numéro de dossier "${dossierNumber}" copié avec succès!`,
        'success',
        3000
      )
      
      console.log('Numéro de dossier copié:', dossierNumber)
    } catch (error) {
      console.error('Erreur lors de la copie du numéro de dossier:', error)
      toast.addToast(
        'Erreur de copie',
        'Erreur lors de la copie du numéro de dossier',
        'error',
        3000
      )
    }
  }

  if (!isOpen || !grilleData) return null

  return (
    <>
      <div className="modal-overlay" onClick={handleCloseModal}>
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div className="modal-title-container">
              <h2 className="modal-title">
                Grille : {grilleData.code}
              </h2>
              <div className="modal-badges">
                <span className="badge-service">{grilleData.service_vendu}</span>
                <span className="badge-region">{grilleData.bureau}</span>
              </div>
            </div>
            <div className="modal-header-actions">
              {/* Bouton de génération dans le header */}
              {isFormValid() && (
                <button 
                  className="generate-dossier-btn-header" 
                  onClick={handleGenerateDossierNumber}
                  disabled={isGeneratingDossier}
                  title="Générer le numéro de dossier"
                >
                  {isGeneratingDossier ? (
                    <>
                      <i className="fas fa-spinner fa-spin"></i>
                      génération...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-file-invoice"></i>
                      générer le numéro de dossier
                    </>
                  )}
                </button>
              )}
              
              {/* Label avec numéro généré - visible seulement si numéro généré */}
              {isDossierGenerated && (
                <div className="dossier-number-label" title={`Numéro de dossier: ${dossierNumber}`}>
                  <span className="dossier-number-text">{dossierNumber}</span>
                  <button 
                    className="copy-dossier-btn" 
                    onClick={handleCopyDossierNumber}
                    title="Copier le numéro de dossier"
                  >
                    <i className="fas fa-copy"></i>
                  </button>
                  {/* Alerte visuelle de copie */}
                  {showCopyAlert && (
                    <div className="copy-alert">
                      <i className="fas fa-check-circle"></i>
                      Copié!
                    </div>
                  )}
                </div>
              )}
              
              {/* Bouton de fermeture */}
              <button className="modal-close" onClick={handleCloseModal}>
                ×
              </button>
            </div>
          </div>

          {/* Tabs Content */}
          <div className="modal-body">
          <div className="modal-content-split">
            {/* Bloc gauche - 30% */}
            <div className="left-block">
              <div className="info-table-container">
                <table className="info-table">
                  <tbody>
                    <tr>
                      <td className="label-cell">Numéro de grille:</td>
                      <td className="value-cell">{grilleData.code}</td>
                    </tr>
                    <tr>
                      <td className="label-cell">Type source:</td>
                      <td className="value-cell">{grilleData.type_source}</td>
                    </tr>
                    <tr>
                      <td className="label-cell">Référence cotation:</td>
                      <td className="value-cell">{grilleData.reference_source}</td>
                    </tr>
                    <tr>
                      <td className="label-cell">PO Number:</td>
                      <td className="value-cell">{grilleData.po_number}</td>
                    </tr>
                    <tr>
                      <td className="label-cell">Client:</td>
                      <td className="value-cell">{grilleData.client}</td>
                    </tr>
                    <tr>
                      <td className="label-cell">Service vendu:</td>
                      <td className="value-cell">{grilleData.service_vendu}</td>
                    </tr>
                    <tr>
                      <td className="label-cell">Région (bureau):</td>
                      <td className="value-cell">{grilleData.bureau}</td>
                    </tr>
                    <tr>
                      <td className="label-cell">Devise:</td>
                      <td className="value-cell">{grilleData.devise}</td>
                    </tr>
                    <tr>
                      <td className="label-cell">Gestionnaire dossier:</td>
                      <td className="value-cell">{grilleData.gestionnaire_dossier}</td>
                    </tr>
                    <tr>
                      <td className="label-cell">Mouvement:</td>
                      <td className="value-cell">{grilleData.mouvement}</td>
                    </tr>
                    <tr>
                      <td className="label-cell">Instruction facturation:</td>
                      <td className="value-cell">{grilleData.instruction_facturation}</td>
                    </tr>
                    <tr>
                      <td className="label-cell">Catégorie nature:</td>
                      <td className="value-cell">{grilleData.categorie_nature}</td>
                    </tr>
                    <tr>
                      <td className="label-cell">Nature:</td>
                      <td className="value-cell">{grilleData.nature}</td>
                    </tr>
                    <tr className="total-row">
                      <td className="label-cell total-label">Total à facturer:</td>
                      <td className="value-cell total-value">
                        {totalFacturer.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} {grilleData.devise || 'XOF'}
                      </td>
                    </tr>
                    <tr className="total-row2">
                      <td className="label-cell total-label">Débours Achat:</td>
                      <td className="value-cell total-value">
                        {totalAchat.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} {grilleData.devise || 'XOF'}
                      </td>
                    </tr>
                    <tr className="total-row2">
                      <td className="label-cell total-label">Marge Total:</td>
                      <td className="value-cell total-value">
                        {margeTotale.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} {grilleData.devise || 'XOF'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bloc droit - 70% */}
            <div className="right-block">
              {/* Tabs Navigation */}
              <Tabs
                tabs={[
                  { id: 'info', label: 'Info Opérationnel', icon: 'fas fa-info-circle' },
                  ...(transportMode ? [{ id: 'cargo', label: 'Details Cargo', icon: 'fas fa-box' }] : []),
                  { id: 'expedition', label: 'Expédition', icon: 'fas fa-shipping-fast' },
                  { id: 'documentation', label: 'Documentation', icon: 'fas fa-file-alt' },
                  ...(scopeOfWork === 'door-to-door' ? [{ id: 'pre-advise', label: 'Pre Advise', icon: 'fas fa-bell' }] : [])
                ]}
                activeTab={activeTab}
                onTabChange={handleTabChange}
              />

              {/* Tabs Content */}
              {activeTab === 'info' && (
                <div className="tab-content">
                  <div className="info-grid">
                    <div className="info-item">
                      <label>Date d'Ouverture <span className="required">*</span>:</label>
                      <input
                        type="date"
                        className="form-input"
                        value={dateOuverture}
                        onChange={(e) => setDateOuverture(e.target.value)}
                      />
                    </div>
                    <div className="info-item">
                      <label>Date début estimé des opérations <span className="required">*</span>:</label>
                      <input
                        type="date"
                        className="form-input"
                        value={dateDebutEstime}
                        onChange={(e) => setDateDebutEstime(e.target.value)}
                      />
                    </div>
                    <div className="info-item">
                      <label>Temps restant :</label>
                      <span className="temps-restant">{calculateTempsRestant()}</span>
                    </div>
                    <div className="info-item">
                      <label>ETA:</label>
                      <input
                        type="date"
                        className="form-input"
                        value={eta}
                        onChange={(e) => setEta(e.target.value)}
                      />
                    </div>
                    <div className="info-item">
                      <label>ATA:</label>
                      <input
                        type="date"
                        className="form-input"
                      />
                    </div>
                    <div className="info-item" style={{ gridColumn: '1 / -1' }}>
                      <div className="scope-work-row">
                        <div className="scope-work-header">
                          <label>Scope of work:</label>
                        </div>
                        <div className="scope-work-content">
                          <div className="radio-group">
                            <div className="radio-item">
                              <input 
                                type="radio" 
                                id="scope-door-to-door"
                                name="scope" 
                                value="door-to-door"
                                checked={scopeOfWork === 'door-to-door'}
                                onChange={(e) => setScopeOfWork(e.target.value)}
                              />
                              <label htmlFor="scope-door-to-door">
                                <i className="fas fa-door-open"></i>
                                Door to door
                              </label>
                            </div>
                            <div className="radio-item">
                              <input 
                                type="radio" 
                                id="scope-port-to-door"
                                name="scope" 
                                value="port-to-door"
                                checked={scopeOfWork === 'port-to-door'}
                                onChange={(e) => setScopeOfWork(e.target.value)}
                              />
                              <label htmlFor="scope-port-to-door">
                                <i className="fas fa-ship"></i>
                                Port to door
                              </label>
                            </div>
                            <div className="radio-item">
                              <input 
                                type="radio" 
                                id="scope-port-to-port"
                                name="scope" 
                                value="port-to-port"
                                checked={scopeOfWork === 'port-to-port'}
                                onChange={(e) => setScopeOfWork(e.target.value)}
                              />
                              <label htmlFor="scope-port-to-port">
                                <i className="fas fa-exchange-alt"></i>
                                Port to port
                              </label>
                            </div>
                            <div className="radio-item">
                              <input 
                                type="radio" 
                                id="scope-door-to-port"
                                name="scope" 
                                value="door-to-port"
                                checked={scopeOfWork === 'door-to-port'}
                                onChange={(e) => setScopeOfWork(e.target.value)}
                              />
                              <label htmlFor="scope-door-to-port">
                                <i className="fas fa-truck"></i>
                                Door to port
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="info-item" style={{ gridColumn: '1 / -1' }}>
                      <div className="transport-row">
                        <div className="transport-header">
                          <label>Mode de transport:</label>
                        </div>
                        <div className="transport-content">
                          <div className="radio-group">
                            <div className="radio-item">
                              <input 
                                type="radio" 
                                id="transport-aerien"
                                name="transport" 
                                value="aerien"
                                checked={transportMode === 'aerien'}
                                onChange={() => handleTransportChange('aerien')}
                                disabled={isTransportValidated && transportMode !== 'aerien'}
                              />
                              <label htmlFor="transport-aerien">
                                <i className="fas fa-plane"></i>
                                aerien
                              </label>
                            </div>
                            <div className={`radio-item ${isTransportValidated && transportMode !== 'maritime' ? 'disabled' : ''}`}>
                              <input 
                                type="radio" 
                                id="transport-maritime"
                                name="transport" 
                                value="maritime"
                                checked={transportMode === 'maritime'}
                                onChange={() => handleTransportChange('maritime')}
                                disabled={isTransportValidated && transportMode !== 'maritime'}
                              />
                              <label htmlFor="transport-maritime">
                                <i className="fas fa-ship"></i>
                                maritime
                              </label>
                            </div>
                            <div className={`radio-item ${isTransportValidated && transportMode !== 'route' ? 'disabled' : ''}`}>
                              <input 
                                type="radio" 
                                id="transport-route"
                                name="transport" 
                                value="route"
                                checked={transportMode === 'route'}
                                onChange={() => handleTransportChange('route')}
                                disabled={isTransportValidated && transportMode !== 'route'}
                              />
                              <label htmlFor="transport-route">
                                <i className="fas fa-truck"></i>
                                routier
                              </label>
                            </div>
                          </div>
                          <div className="transport-actions">
                            {!isTransportValidated && transportMode && (
                              <button className="validate-btn" onClick={handleValidateTransport}>
                                <i className="fas fa-check"></i>
                                Validé
                              </button>
                            )}
                            {isTransportValidated && (
                              <button className="reset-btn" onClick={handleResetTransport} title="Modifier le choix">
                                <i className="fas fa-edit"></i>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'cargo' && (
                <div className="tab-content">
                  {!transportMode ? (
                    <div className="no-transport-message">
                      <div className="message-content">
                        <i className="fas fa-exclamation-triangle"></i>
                        <h3>Veuillez sélectionner un mode de transport</h3>
                        <p>Pour accéder aux détails du cargo, vous devez d'abord sélectionner un mode de transport dans l'onglet "Info Opérationnel".</p>
                      </div>
                    </div>
                  ) : (
                    <>
                      {transportMode === 'aerien' && (
                        <div className="cargo-aerien">
                          <div className="cargo-header">
                            <h3>Transport Aérien - Enregistrement des Colis</h3>
                            <button className="add-colis-btn" onClick={addColis}>
                              <i className="fas fa-plus"></i>
                              Ajouter un colis
                            </button>
                          </div>
                          
                          <div className="colis-table-container">
                            <table className="colis-table">
                              <thead>
                                <tr>
                                  <th>Longueur (cm)</th>
                                  <th>Largeur (cm)</th>
                                  <th>Hauteur (cm)</th>
                                  <th>Nbr colis</th>
                                  <th>Poids (kg)</th>
                                  <th>Type d'emballage</th>
                                  <th>CBM</th>
                                  <th>Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {colis.map((item) => (
                                  <tr key={item.id}>
                                    <td>
                                      <input
                                        type="number"
                                        className="colis-input"
                                        value={item.longueur || ''}
                                        onChange={(e) => updateColis(item.id, 'longueur', parseInt(e.target.value) || 0)}
                                        min="0"
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="number"
                                        className="colis-input"
                                        value={item.largeur || ''}
                                        onChange={(e) => updateColis(item.id, 'largeur', parseInt(e.target.value) || 0)}
                                        min="0"
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="number"
                                        className="colis-input"
                                        value={item.hauteur || ''}
                                        onChange={(e) => updateColis(item.id, 'hauteur', parseInt(e.target.value) || 0)}
                                        min="0"
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="number"
                                        className="colis-input"
                                        value={item.nbrColis || ''}
                                        onChange={(e) => updateColis(item.id, 'nbrColis', parseInt(e.target.value) || 0)}
                                        min="0"
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="number"
                                        className="colis-input"
                                        value={item.poids || ''}
                                        onChange={(e) => updateColis(item.id, 'poids', parseInt(e.target.value) || 0)}
                                        min="0"
                                      />
                                    </td>
                                    <td>
                                      <select
                                        className="colis-select"
                                        value={item.typeEmballage}
                                        onChange={(e) => updateColis(item.id, 'typeEmballage', e.target.value)}
                                      >
                                        <option value="carton">Carton</option>
                                        <option value="palette">Palette</option>
                                        <option value="sac">Sac</option>
                                        <option value="autre">Autre</option>
                                      </select>
                                    </td>
                                    <td className="cbm-cell">
                                      {item.cbm.toFixed(4)}
                                    </td>
                                    <td>
                                      <button className="delete-btn" onClick={() => deleteColis(item.id)}>
                                        <i className="fas fa-trash"></i>
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="colis-totals">
                            <h4>Totaux</h4>
                            <div className="totals-grid">
                              <div className="total-item">
                                <label>Nombre de colis total:</label>
                                <span>{calculateColisTotals().totalColis}</span>
                              </div>
                              <div className="total-item">
                                <label>Poids total (kg):</label>
                                <span>{calculateColisTotals().totalPoids}</span>
                              </div>
                              <div className="total-item">
                                <label>Volume total (CBM):</label>
                                <span>{calculateColisTotals().totalVolume.toFixed(4)}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {transportMode === 'maritime' && (
                        <div className="cargo-maritime">
                          <div className="cargo-header">
                            <h3>Transport Maritime</h3>
                          </div>
                          
                          <div className="maritime-options">
                            <h4>Type de transport maritime:</h4>
                            <div className="radio-group">
                              <div className="radio-item">
                                <input 
                                  type="radio" 
                                  id="maritime-fcl"
                                  name="maritime" 
                                  value="FCL"
                                  checked={maritimeOption === 'FCL'}
                                  onChange={() => handleMaritimeChange('FCL')}
                                />
                                <label htmlFor="maritime-fcl">
                                  <i className="fas fa-ship"></i>
                                  FCL (Full Container Load)
                                </label>
                              </div>
                              <div className="radio-item">
                                <input 
                                  type="radio" 
                                  id="maritime-lcl"
                                  name="maritime" 
                                  value="LCL"
                                  checked={maritimeOption === 'LCL'}
                                  onChange={() => handleMaritimeChange('LCL')}
                                />
                                <label htmlFor="maritime-lcl">
                                  <i className="fas fa-ship"></i>
                                  LCL (Less than Container Load)
                                </label>
                              </div>
                              <div className="radio-item">
                                <input 
                                  type="radio" 
                                  id="maritime-roro"
                                  name="maritime" 
                                  value="RORO"
                                  checked={maritimeOption === 'RORO'}
                                  onChange={() => handleMaritimeChange('RORO')}
                                />
                                <label htmlFor="maritime-roro">
                                  <i className="fas fa-ship"></i>
                                  RORO (Roll-on/Roll-off)
                                </label>
                              </div>
                            </div>
                          </div>

                          {maritimeOption === 'FCL' && (
                            <div className="fcl-container">
                              <div className="cargo-header">
                                <h4>FCL - Conteneurs Pleins</h4>
                                <button className="add-colis-btn" onClick={addConteneur}>
                                  <i className="fas fa-plus"></i>
                                  Ajouter un conteneur
                                </button>
                              </div>
                              
                              <div className="colis-table-container">
                                <table className="colis-table">
                                  <thead>
                                    <tr>
                                      <th>Taille</th>
                                      <th>Type</th>
                                      <th>Numéro conteneur</th>
                                      <th>Poids (kg)</th>
                                      <th>Volume (CBM)</th>
                                      <th>Actions</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {conteneurs.map((item) => (
                                      <tr key={item.id}>
                                        <td>
                                          <select
                                            className="colis-select"
                                            value={item.taille}
                                            onChange={(e) => updateConteneur(item.id, 'taille', e.target.value)}
                                          >
                                            <option value="20">20'</option>
                                            <option value="40">40'</option>
                                          </select>
                                        </td>
                                        <td>
                                          <select
                                            className="colis-select"
                                            value={item.type}
                                            onChange={(e) => updateConteneur(item.id, 'type', e.target.value)}
                                          >
                                            <option value="Dry">Dry</option>
                                            <option value="Reefer">Reefer</option>
                                          </select>
                                        </td>
                                        <td>
                                          <input
                                            type="text"
                                            className="colis-input"
                                            value={item.numero}
                                            onChange={(e) => updateConteneur(item.id, 'numero', e.target.value)}
                                            placeholder="Numéro"
                                          />
                                        </td>
                                        <td>
                                          <input
                                            type="number"
                                            className="colis-input"
                                            value={item.poids || ''}
                                            onChange={(e) => updateConteneur(item.id, 'poids', parseInt(e.target.value) || 0)}
                                            min="0"
                                          />
                                        </td>
                                        <td>
                                          <input
                                            type="number"
                                            className="colis-input"
                                            value={item.volume || ''}
                                            onChange={(e) => updateConteneur(item.id, 'volume', parseFloat(e.target.value) || 0)}
                                            min="0"
                                            step="0.01"
                                          />
                                        </td>
                                        <td>
                                          <button className="delete-btn" onClick={() => deleteConteneur(item.id)}>
                                            <i className="fas fa-trash"></i>
                                          </button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>

                              <div className="colis-totals">
                                <h4>Résumé des conteneurs</h4>
                                <div className="totals-grid">
                                  <div className="total-item">
                                    <label>Nombre de conteneurs:</label>
                                    <span>{calculateConteneurTotals().totalConteneurs}</span>
                                  </div>
                                  <div className="total-item">
                                    <label>Poids total (kg):</label>
                                    <span>{calculateConteneurTotals().totalPoids}</span>
                                  </div>
                                  <div className="total-item">
                                    <label>Volume total (CBM):</label>
                                    <span>{calculateConteneurTotals().totalVolume.toFixed(2)}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                          
                          {(maritimeOption === 'LCL' || maritimeOption === 'RORO') && (
                            <div className="fcl-container">
                              <div className="cargo-header">
                                <h4>Transport {maritimeOption} - Enregistrement des Colis</h4>
                                <button className="add-colis-btn" onClick={addColis}>
                                  <i className="fas fa-plus"></i>
                                  Ajouter un colis
                                </button>
                              </div>
                              
                              <div className="colis-table-container">
                                <table className="colis-table">
                                  <thead>
                                    <tr>
                                      <th>Longueur (cm)</th>
                                      <th>Largeur (cm)</th>
                                      <th>Hauteur (cm)</th>
                                      <th>Nbr colis</th>
                                      <th>Poids (kg)</th>
                                      <th>{maritimeOption === 'RORO' ? 'Nature' : 'Type d\'emballage'}</th>
                                      <th>CBM</th>
                                      <th>Actions</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {colis.map((item) => (
                                      <tr key={item.id}>
                                        <td>
                                          <input
                                            type="number"
                                            className="colis-input"
                                            value={item.longueur || ''}
                                            onChange={(e) => updateColis(item.id, 'longueur', parseInt(e.target.value) || 0)}
                                            min="0"
                                          />
                                        </td>
                                        <td>
                                          <input
                                            type="number"
                                            className="colis-input"
                                            value={item.largeur || ''}
                                            onChange={(e) => updateColis(item.id, 'largeur', parseInt(e.target.value) || 0)}
                                            min="0"
                                          />
                                        </td>
                                        <td>
                                          <input
                                            type="number"
                                            className="colis-input"
                                            value={item.hauteur || ''}
                                            onChange={(e) => updateColis(item.id, 'hauteur', parseInt(e.target.value) || 0)}
                                            min="0"
                                          />
                                        </td>
                                        <td>
                                          <input
                                            type="number"
                                            className="colis-input"
                                            value={item.nbrColis || ''}
                                            onChange={(e) => updateColis(item.id, 'nbrColis', parseInt(e.target.value) || 0)}
                                            min="0"
                                          />
                                        </td>
                                        <td>
                                          <input
                                            type="number"
                                            className="colis-input"
                                            value={item.poids || ''}
                                            onChange={(e) => updateColis(item.id, 'poids', parseInt(e.target.value) || 0)}
                                            min="0"
                                          />
                                        </td>
                                        <td>
                                          {maritimeOption === 'RORO' ? (
                                            <select
                                              className="colis-select"
                                              value={item.typeEmballage}
                                              onChange={(e) => updateColis(item.id, 'typeEmballage', e.target.value)}
                                            >
                                              <option value="vehicules">Véhicules</option>
                                              <option value="engin">Engin</option>
                                              <option value="autre">Autre</option>
                                            </select>
                                          ) : (
                                            <select
                                              className="colis-select"
                                              value={item.typeEmballage}
                                              onChange={(e) => updateColis(item.id, 'typeEmballage', e.target.value)}
                                            >
                                              <option value="carton">Carton</option>
                                              <option value="palette">Palette</option>
                                              <option value="sac">Sac</option>
                                              <option value="autre">Autre</option>
                                            </select>
                                          )}
                                        </td>
                                        <td className="cbm-cell">
                                          {item.cbm.toFixed(4)}
                                        </td>
                                        <td>
                                          <button className="delete-btn" onClick={() => deleteColis(item.id)}>
                                            <i className="fas fa-trash"></i>
                                          </button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>

                              <div className="colis-totals">
                                <h4>Totaux</h4>
                                <div className="totals-grid">
                                  <div className="total-item">
                                    <label>Nombre de colis total:</label>
                                    <span>{calculateColisTotals().totalColis}</span>
                                  </div>
                                  <div className="total-item">
                                    <label>Poids total (kg):</label>
                                    <span>{calculateColisTotals().totalPoids}</span>
                                  </div>
                                  <div className="total-item">
                                    <label>Volume total (CBM):</label>
                                    <span>{calculateColisTotals().totalVolume.toFixed(4)}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      
                      {transportMode === 'route' && (
                        <div className="cargo-aerien">
                          <div className="cargo-header">
                            <h3>Transport Routier - Enregistrement des Colis</h3>
                            <button className="add-colis-btn" onClick={addColis}>
                              <i className="fas fa-plus"></i>
                              Ajouter un colis
                            </button>
                          </div>
                          
                          <div className="colis-table-container">
                            <table className="colis-table">
                              <thead>
                                <tr>
                                  <th>Longueur (cm)</th>
                                  <th>Largeur (cm)</th>
                                  <th>Hauteur (cm)</th>
                                  <th>Nbr colis</th>
                                  <th>Poids (kg)</th>
                                  <th>Type d'emballage</th>
                                  <th>CBM</th>
                                  <th>Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {colis.map((item) => (
                                  <tr key={item.id}>
                                    <td>
                                      <input
                                        type="number"
                                        className="colis-input"
                                        value={item.longueur || ''}
                                        onChange={(e) => updateColis(item.id, 'longueur', parseInt(e.target.value) || 0)}
                                        min="0"
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="number"
                                        className="colis-input"
                                        value={item.largeur || ''}
                                        onChange={(e) => updateColis(item.id, 'largeur', parseInt(e.target.value) || 0)}
                                        min="0"
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="number"
                                        className="colis-input"
                                        value={item.hauteur || ''}
                                        onChange={(e) => updateColis(item.id, 'hauteur', parseInt(e.target.value) || 0)}
                                        min="0"
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="number"
                                        className="colis-input"
                                        value={item.nbrColis || ''}
                                        onChange={(e) => updateColis(item.id, 'nbrColis', parseInt(e.target.value) || 0)}
                                        min="0"
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="number"
                                        className="colis-input"
                                        value={item.poids || ''}
                                        onChange={(e) => updateColis(item.id, 'poids', parseInt(e.target.value) || 0)}
                                        min="0"
                                      />
                                    </td>
                                    <td>
                                      <select
                                        className="colis-select"
                                        value={item.typeEmballage}
                                        onChange={(e) => updateColis(item.id, 'typeEmballage', e.target.value)}
                                      >
                                        <option value="carton">Carton</option>
                                        <option value="palette">Palette</option>
                                        <option value="sac">Sac</option>
                                        <option value="autre">Autre</option>
                                      </select>
                                    </td>
                                    <td className="cbm-cell">
                                      {item.cbm.toFixed(4)}
                                    </td>
                                    <td>
                                      <button className="delete-btn" onClick={() => deleteColis(item.id)}>
                                        <i className="fas fa-trash"></i>
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="colis-totals">
                            <h4>Totaux</h4>
                            <div className="totals-grid">
                              <div className="total-item">
                                <label>Nombre de colis total:</label>
                                <span>{calculateColisTotals().totalColis}</span>
                              </div>
                              <div className="total-item">
                                <label>Poids total (kg):</label>
                                <span>{calculateColisTotals().totalPoids}</span>
                              </div>
                              <div className="total-item">
                                <label>Volume total (CBM):</label>
                                <span>{calculateColisTotals().totalVolume.toFixed(4)}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {activeTab === 'expedition' && (
                <div className="tab-content">
                  <div className="expedition-container">
                    <div className="expedition-header">
                      <h3>Informations d'Expédition</h3>
                      <p>Coordonnées de l'expéditeur et du destinataire pour le dossier</p>
                    </div>
                    
                    <div className="expedition-grid">
                      <div className="expedition-section">
                        <h4>Informations expéditeur</h4>
                        <div className="info-grid">
                          <div className="info-item">
                            <label>Nom de l'expéditeur:</label>
                            <input 
                              type="text" 
                              className="form-input" 
                              value={expediteurInfo.nom}
                              onChange={(e) => setExpediteurInfo({...expediteurInfo, nom: e.target.value})}
                              placeholder="Nom complet" 
                            />
                          </div>
                          <div className="info-item">
                            <label>Téléphone:</label>
                            <input 
                              type="tel" 
                              className="form-input" 
                              value={expediteurInfo.telephone}
                              onChange={(e) => setExpediteurInfo({...expediteurInfo, telephone: e.target.value})}
                              placeholder="+224 XXXXXXXX" 
                            />
                          </div>
                          <div className="info-item">
                            <label>Email:</label>
                            <input 
                              type="email" 
                              className="form-input" 
                              value={expediteurInfo.email}
                              onChange={(e) => setExpediteurInfo({...expediteurInfo, email: e.target.value})}
                              placeholder="email@exemple.com" 
                            />
                          </div>
                          <div className="info-item">
                            <label>Adresse complète:</label>
                            <input 
                              type="text" 
                              className="form-input" 
                              value={expediteurInfo.adresse}
                              onChange={(e) => setExpediteurInfo({...expediteurInfo, adresse: e.target.value})}
                              placeholder="Adresse de prise en charge" 
                            />
                          </div>
                        </div>
                      </div>

                      <div className="expedition-section">
                        <h4>Informations destinataire</h4>
                        <div className="info-grid">
                          <div className="info-item">
                            <label>Nom du destinataire:</label>
                            <input 
                              type="text" 
                              className="form-input" 
                              value={destinataireInfo.nom}
                              onChange={(e) => setDestinataireInfo({...destinataireInfo, nom: e.target.value})}
                              placeholder="Nom complet" 
                            />
                          </div>
                          <div className="info-item">
                            <label>Téléphone:</label>
                            <input 
                              type="tel" 
                              className="form-input" 
                              value={destinataireInfo.telephone}
                              onChange={(e) => setDestinataireInfo({...destinataireInfo, telephone: e.target.value})}
                              placeholder="+XXX XXXXXXXX" 
                            />
                          </div>
                          <div className="info-item">
                            <label>Email:</label>
                            <input 
                              type="email" 
                              className="form-input" 
                              value={destinataireInfo.email}
                              onChange={(e) => setDestinataireInfo({...destinataireInfo, email: e.target.value})}
                              placeholder="email@exemple.com" 
                            />
                          </div>
                          <div className="info-item">
                            <label>Adresse complète:</label>
                            <input 
                              type="text" 
                              className="form-input" 
                              value={destinataireInfo.adresse}
                              onChange={(e) => setDestinataireInfo({...destinataireInfo, adresse: e.target.value})}
                              placeholder="Adresse de livraison" 
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'documentation' && (
                <div className="tab-content">
                  <div className="documentation-container">
                    <div className="documentation-header">
                      <h3>Documentation du Dossier</h3>
                      <button className="add-colis-btn" onClick={addDocument}>
                        <i className="fas fa-plus"></i>
                        Ajouter un document
                      </button>
                    </div>
                    
                    <div className="documents-table-container">
                      <table className="documents-table">
                        <thead>
                          <tr>
                            <th>N°</th>
                            <th>Type de document</th>
                            <th>Numéro</th>
                            <th>Date réception</th>
                            <th>Fichier</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {documents.map((doc, index) => (
                            <tr key={doc.id}>
                              <td className="numero-cell">
                                {index + 1}
                              </td>
                              <td>
                                <select
                                  className="colis-select"
                                  value={doc.type}
                                  onChange={(e) => updateDocument(doc.id, 'type', e.target.value)}
                                >
                                  <option value="">Sélectionner...</option>
                                  {loadingDocuments ? (
                                    <option value="">Chargement...</option>
                                  ) : (
                                    getAvailableDocumentTypes(doc.id).map((type) => (
                                      <option key={type.id} value={type.designation}>
                                        {type.designation}
                                      </option>
                                    ))
                                  )}
                                </select>
                              </td>
                              <td>
                                <input
                                  type="text"
                                  className="colis-input"
                                  value={doc.numero}
                                  onChange={(e) => updateDocument(doc.id, 'numero', e.target.value)}
                                  placeholder="Numéro du document"
                                />
                              </td>
                              <td>
                                <input
                                  type="date"
                                  className="colis-input"
                                  value={doc.dateReception}
                                  onChange={(e) => updateDocument(doc.id, 'dateReception', e.target.value)}
                                />
                              </td>
                              <td className="file-cell">
                                <label className="file-input-label">
                                  <input
                                    type="file"
                                    className="file-input"
                                    onChange={(e) => e.target.files?.[0] && handleFileChange(doc.id, e.target.files[0])}
                                    accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                                  />
                                  <i className={`fas ${doc.fichier ? 'fa-file-pdf' : 'fa-paperclip'}`}></i>
                                  {doc.fichier ? doc.fichier.name : 'Joindre un fichier'}
                                </label>
                              </td>
                              <td>
                                <button className="delete-btn" onClick={() => deleteDocument(doc.id)}>
                                  <i className="fas fa-trash"></i>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'pre-advise' && (
                <div className="tab-content">
                  <div className="pre-advise-container">
                    <div className="pre-advise-header">
                      <h3>Pre Advise - Door to Door</h3>
                      <p>Informations préalables pour l'expédition porte à porte</p>
                    </div>
                    
                    <div className="pre-advise-grid">
                      <div className="pre-advise-section">
                        <h4>Informations expéditeur</h4>
                        <div className="info-grid">
                          <div className="info-item">
                            <label>Nom de l'expéditeur:</label>
                            <input type="text" className="form-input" placeholder="Nom complet" />
                          </div>
                          <div className="info-item">
                            <label>Téléphone:</label>
                            <input type="tel" className="form-input" placeholder="+224 XXXXXXXX" />
                          </div>
                          <div className="info-item">
                            <label>Email:</label>
                            <input type="email" className="form-input" placeholder="email@exemple.com" />
                          </div>
                          <div className="info-item">
                            <label>Adresse complète:</label>
                            <input type="text" className="form-input" placeholder="Adresse de prise en charge" />
                          </div>
                        </div>
                      </div>

                      <div className="pre-advise-section">
                        <h4>Informations destinataire</h4>
                        <div className="info-grid">
                          <div className="info-item">
                            <label>Nom du destinataire:</label>
                            <input type="text" className="form-input" placeholder="Nom complet" />
                          </div>
                          <div className="info-item">
                            <label>Téléphone:</label>
                            <input type="tel" className="form-input" placeholder="+XXX XXXXXXXX" />
                          </div>
                          <div className="info-item">
                            <label>Email:</label>
                            <input type="email" className="form-input" placeholder="email@exemple.com" />
                          </div>
                          <div className="info-item">
                            <label>Adresse de livraison:</label>
                            <input type="text" className="form-input" placeholder="Adresse finale de livraison" />
                          </div>
                        </div>
                      </div>

                      <div className="pre-advise-section">
                        <h4>Information du fournisseur</h4>
                        <div className="info-grid">
                          <div className="info-item">
                            <label>Description:</label>
                            <textarea className="form-input" rows={3} placeholder="Description détaillée de la marchandise"></textarea>
                          </div>
                          <div className="info-item">
                            <label>Valeur déclarée:</label>
                            <input type="text" className="form-input" placeholder="Montant en devise" />
                          </div>
                          <div className="info-item">
                            <label>Numéro facture:</label>
                            <input type="text" className="form-input" placeholder="Référence facture" />
                          </div>
                          <div className="info-item">
                            <label>Instructions spéciales:</label>
                            <textarea className="form-input" rows={2} placeholder="Instructions handling ou livraison"></textarea>
                          </div>
                        </div>
                      </div>

                      <div className="pre-advise-section">
                        <h4>Planning et coordination</h4>
                        <div className="info-grid">
                          <div className="info-item">
                            <label>Date de prise en charge:</label>
                            <input type="datetime-local" className="form-input" />
                          </div>
                          <div className="info-item">
                            <label>Date de mise en FOB:</label>
                            <input type="datetime-local" className="form-input" />
                          </div>
                          <div className="info-item">
                            <label>
                              {transportMode === 'maritime' ? 'Compagnie maritime:' : 
                               transportMode === 'aerien' ? 'Compagnie Aerien:' : 
                               transportMode === 'routier' ? 'Transporteur:' : 
                               'Contact local (destination):'}
                            </label>
                            <input type="text" className="form-input" placeholder="Nom et téléphone" />
                          </div>
                        </div>
                      </div>
                    </div>

                    
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  )
}
