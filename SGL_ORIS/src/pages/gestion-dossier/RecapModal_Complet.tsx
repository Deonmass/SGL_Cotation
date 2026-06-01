import React, { useState, useEffect } from 'react'
import { createClient } from '@supabase/supabase-js'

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
  deboursData: any[]
  prestationData: any[]
  grilleCode?: string
  isSaving?: boolean
  onUpdateFormData?: (updatedData: any) => void
  mode?: 'view' | 'edit' | 'create' // 'view' pour visualiser, 'edit' pour modifier, 'create' pour nouvelle grille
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
  onUpdateFormData,
  mode = 'view' // Par défaut en mode visualisation
}) => {
  const [isEditMode, setIsEditMode] = useState(false)
  const [editableFormData, setEditableFormData] = useState(formData)
  const [regions, setRegions] = useState<any[]>([])
  const [clients, setClients] = useState<any[]>([])
  const [categorieNature, setCategorieNature] = useState<any[]>([])
  const [services, setServices] = useState<any[]>([])
  const [deboursLibelles, setDeboursLibelles] = useState<any[]>([])
  const [prestationLibelles, setPrestationLibelles] = useState<any[]>([])
  const [loadingData, setLoadingData] = useState(false)

  // Charger les données depuis la base de données
  useEffect(() => {
    if (isOpen) {
      loadDataFromDatabase()
      // Activer le mode édition automatiquement si mode = 'edit' ou 'create'
      if (mode === 'edit' || mode === 'create') {
        setIsEditMode(true)
        setEditableFormData({ ...formData })
      } else {
        setIsEditMode(false)
      }
    } else {
      // Fermer le mode édition quand le modal se ferme
      setIsEditMode(false)
    }
  }, [isOpen, mode, formData])

  const [editableDeboursData, setEditableDeboursData] = useState(deboursData)
  const [editablePrestationData, setEditablePrestationData] = useState(prestationData)

  useEffect(() => {
    setEditableDeboursData(deboursData)
    setEditablePrestationData(prestationData)
  }, [deboursData, prestationData])

  const loadDataFromDatabase = async () => {
    setLoadingData(true)
    console.log('Début du chargement des données depuis Supabase...')
    
    try {
      // Charger les régions
      console.log('Chargement des régions...')
      const { data: regionsData, error: regionsError } = await supabase
        .from('regions')
        .select('*')
      
      if (regionsError) {
        console.error('Erreur régions:', regionsError)
      } else {
        console.log('Régions chargées:', regionsData)
        setRegions(regionsData || [])
      }

      // Charger les clients
      console.log('Chargement des clients...')
      const { data: clientsData, error: clientsError } = await supabase
        .from('clients')
        .select('*')
      
      if (clientsError) {
        console.error('Erreur clients:', clientsError)
      } else {
        console.log('Clients chargés:', clientsData)
        setClients(clientsData || [])
      }

      // Charger les catégories nature
      console.log('Chargement des catégories nature...')
      const { data: categorieNatureData, error: categorieNatureError } = await supabase
        .from('categorie_nature')
        .select('*')
      
      if (categorieNatureError) {
        console.error('Erreur catégories nature:', categorieNatureError)
      } else {
        console.log('Catégories nature chargées:', categorieNatureData)
        setCategorieNature(categorieNatureData || [])
      }

      // Charger les services
      console.log('Chargement des services...')
      const { data: servicesData, error: servicesError } = await supabase
        .from('services')
        .select('*')
      
      if (servicesError) {
        console.error('Erreur services:', servicesError)
      } else {
        console.log('Services chargés:', servicesData)
        setServices(servicesData || [])
      }

      // Charger les libellés pour les débours (toutes les colonnes)
      console.log('Chargement des libellés pour débours...')
      const { data: deboursData, error: deboursError } = await supabase
        .from('libelle')
        .select('*')
      
      if (deboursError) {
        console.error('Erreur débours libellés:', deboursError)
      } else {
        console.log('Débours libellés chargés:', deboursData)
        setDeboursLibelles(deboursData || [])
      }

      // Charger les libellés pour les prestations (toutes les colonnes)
      console.log('Chargement des libellés pour prestations...')
      const { data: prestationsData, error: prestationsError } = await supabase
        .from('libelle')
        .select('*')
      
      if (prestationsError) {
        console.error('Erreur prestations libellés:', prestationsError)
      } else {
        console.log('Prestations libellés chargés:', prestationsData)
        console.log('Nombre de prestations trouvées:', prestationsData?.length || 0)
        setPrestationLibelles(prestationsData || [])
      }
      
      console.log('Chargement terminé')
    } catch (error) {
      console.error('Erreur générale lors du chargement des données:', error)
    } finally {
      setLoadingData(false)
    }
  }

  if (!isOpen) return null

  const handleEditClick = () => {
    setIsEditMode(true)
    setEditableFormData({ ...formData })
  }

  const handleSaveEdit = async () => {
    setIsEditMode(false)
    if (onUpdateFormData) {
      // Mettre à jour le numéro de la grille avec les données éditables
      const updatedFormData = {
        ...editableFormData,
        // Mettre à jour les données de débours et prestations
        deboursData: editableDeboursData,
        prestationData: editablePrestationData
      }
      
      // Appliquer le spinner et simuler l'attente
      onUpdateFormData(updatedFormData)
      
      // Simuler un délai pour montrer le spinner (à remplacer par la vraie mise à jour en base)
      setTimeout(() => {
        // Le spinner sera géré par le composant parent
        console.log('Modifications appliquées avec succès')
      }, 2000) // 2 secondes pour simuler l'attente
    }
  }

  const handleCancelEdit = () => {
    setIsEditMode(false)
    setEditableFormData({ ...formData })
  }

  // Fonction pour réorganiser les options avec la valeur actuelle en premier
  const organizeOptions = (currentValue: string, options: { value: string; label: string }[]) => {
    if (!currentValue) {
      return options
    }
    
    const currentOption = options.find(opt => opt.value === currentValue)
    const otherOptions = options.filter(opt => opt.value !== currentValue)
    
    return currentOption ? [currentOption, ...otherOptions] : options
  }

  // Fonction pour filtrer les options de débours selon leur catégorie
  const filterDeboursOptions = (options: any[]) => {
    return options.filter(libelle => libelle.Categorie !== 'prestation')
  }

  // Fonction pour filtrer les options de prestations selon leur catégorie
  const filterPrestationOptions = (options: any[]) => {
    return options.filter(libelle => libelle.Categorie === 'prestation')
  }

  const handleFieldChange = (field: string, value: string) => {
    setEditableFormData((prev: any) => ({
      ...prev,
      [field]: value
    }))
  }

  const updateDeboursField = (index: number, field: string, value: any) => {
    console.log(`updateDeboursField[${index}]: ${field} = ${value}`)
    setEditableDeboursData(prev => {
      const newData = [...prev]
      newData[index] = { ...newData[index], [field]: value }
      console.log('Avant recalcul:', newData[index])
      
      // Si on change le DÉBOURS, mettre à jour automatiquement UOM, PU_ACHAT et PU_VENTE
      if (field === 'DÉBOURS') {
        const selectedLibelle = deboursLibelles.find(lib => lib.charge === value)
        if (selectedLibelle) {
          newData[index] = {
            ...newData[index],
            UOM: selectedLibelle.uom,
            PU_ACHAT: selectedLibelle.montant_achat,
            PU_VENTE: selectedLibelle.montant_vente
          }
          console.log('Après DÉBOURS:', newData[index])
        }
      }
      
      // Recalculer TTC_ACHAT et TTC_VENTE si QTÉ, PU_ACHAT ou PU_VENTE change
      if (field === 'QTÉ' || field === 'PU_ACHAT' || field === 'PU_VENTE') {
        const qte = newData[index].QTÉ || 0
        const puAchat = newData[index].PU_ACHAT || 0
        const puVente = newData[index].PU_VENTE || 0
        
        newData[index] = {
          ...newData[index],
          TTC_ACHAT: qte * puAchat,
          TTC_VENTE: qte * puVente
        }
        console.log('Après recalcul TTC:', newData[index])
      }
      
      console.log('Final updateDeboursField:', newData[index])
      return newData
    })
  }

  const updatePrestationField = (index: number, field: string, value: any) => {
    console.log(`updatePrestationField[${index}]: ${field} = ${value}`)
    setEditablePrestationData(prev => {
      const newData = [...prev]
      newData[index] = { ...newData[index], [field]: value }
      console.log('Avant recalcul:', newData[index])
      
      // Si on change la PRESTATION, mettre à jour automatiquement UOM, PU_ACHAT et PU_VENTE
      if (field === 'PRESTATION') {
        const selectedLibelle = prestationLibelles.find(lib => lib.charge === value)
        if (selectedLibelle) {
          newData[index] = {
            ...newData[index],
            UOM: selectedLibelle.uom,
            PU_ACHAT: selectedLibelle.montant_achat,
            PU_VENTE: selectedLibelle.montant_vente
          }
          console.log('Après PRESTATION:', newData[index])
        }
      }
      
      // Recalculer TTC_ACHAT et TTC_VENTE si QTÉ, PU_ACHAT ou PU_VENTE change
      if (field === 'QTÉ' || field === 'PU_ACHAT' || field === 'PU_VENTE') {
        const qte = newData[index].QTÉ || 0
        const puAchat = newData[index].PU_ACHAT || 0
        const puVente = newData[index].PU_VENTE || 0
        
        newData[index] = {
          ...newData[index],
          TTC_ACHAT: qte * puAchat,
          TTC_VENTE: qte * puVente
        }
        console.log('Après recalcul TTC:', newData[index])
      }
      
      console.log('Final updatePrestationField:', newData[index])
      return newData
    })
  }

  // Fonction pour obtenir l'ID de la région à partir de son nom
  const getRegionId = (regionName: string): string => {
    const regionMap: { [key: string]: number } = {
      'Ouest': 1,
      'Nord': 2,
      'Sud': 3,
      'Est': 4,
      'Centre': 5
    }
    const id = regionMap[regionName] || 1
    return id.toString().padStart(2, '0')
  }

  // Fonction pour générer le numéro de grille
  const generateGrilleNumber = (): string => {
    if (grilleCode) {
      return grilleCode
    }
    const currentYear = new Date().getFullYear()
    const regionId = getRegionId(formData.bureau || '')
    // Simuler un numéro séquentiel (à remplacer par le vrai numéro de la base de données)
    const sequentialNumber = '0001'
    return `FF${currentYear}${regionId}${sequentialNumber}`
  }

  // Fonction pour formater les nombres avec des espaces comme séparateurs de milliers
  const formatNumber = (num: number): string => {
    return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  }

  const totalAchat = (isEditMode ? editableDeboursData : deboursData).reduce((sum, debours) => sum + (debours.TTC_ACHAT || 0), 0)
  const totalVente = (isEditMode ? editableDeboursData : deboursData).reduce((sum, debours) => sum + (debours.TTC_VENTE || 0), 0)
  const totalPrestations = (isEditMode ? editablePrestationData : prestationData).reduce((sum, prestation) => sum + (prestation.TTC_VENTE || 0), 0)
  const margeDebours = totalVente - totalAchat
  const totalTVA = (
    (isEditMode ? editableDeboursData : deboursData).reduce((sum, debours) => sum + ((debours.TTC_VENTE || 0) - (debours.TTC_ACHAT || 0)), 0) +
    (isEditMode ? editablePrestationData : prestationData).reduce((sum, prestation) => sum + ((prestation.TTC_VENTE || 0) - (prestation.TTC_ACHAT || 0)), 0)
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
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 1000
    }}>
      <div style={{
        backgroundColor: 'white',
        borderRadius: '12px',
        padding: '0',
        width: '95%',
        maxWidth: '1200px',
        maxHeight: '98vh',
        overflow: 'hidden',
        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)'
      }}>
        {/* Header */}
        <div style={{
          background: '#8b0000',
          color: 'white',
          padding: '20px 24px',
          borderRadius: '12px 12px 0 0'
        }}>
          <h2 style={{
            margin: 0,
            fontSize: '18px',
            fontWeight: '600',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <i className="fas fa-file-invoice"></i>
              Récapitulatif de la grille
            </div>
            <div style={{
              background: 'rgba(255, 255, 255, 0.2)',
              padding: '6px 12px',
              borderRadius: '6px',
              fontSize: '14px',
              fontWeight: '700',
              letterSpacing: '1px'
            }}>
              {generateGrilleNumber()}
            </div>
          </h2>
        </div>

        {/* Content */}
        <div style={{
          padding: '24px',
          maxHeight: 'calc(90vh - 200px)',
          overflowY: 'auto'
        }}>
          {/* Section Informations Document */}
          <div style={{ marginBottom: '30px' }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '15px'
            }}>
              <h3 style={{
                fontSize: '16px',
                fontWeight: '600',
                color: '#8b0000',
                borderBottom: '2px solid #8b0000',
                paddingBottom: '8px',
                margin: 0
              }}>
                Informations générales
              </h3>
            </div>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '15px'
            }}>
              {/* Ligne 1 */}
              <div>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Type source</div>
                {isEditMode ? (
                  <select
                    value={editableFormData.type_source || ''}
                    onChange={(e) => handleFieldChange('type_source', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '6px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">Sélectionner...</option>
                    <option value="Cotation">Cotation</option>
                    <option value="Tender">Tender</option>
                  </select>
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#333' }}>
                    {formData.type_source || 'Non renseigné'}
                  </div>
                )}
              </div>
              <div>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>
                  {formData.type_source === 'Cotation' ? 'Reference cotation' : 'Reference tender'}
                </div>
                {isEditMode ? (
                  <input
                    type="text"
                    value={editableFormData.reference_source || ''}
                    onChange={(e) => handleFieldChange('reference_source', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '6px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  />
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#333' }}>
                    {formData.reference_source || 'Non renseigné'}
                  </div>
                )}
              </div>
              <div>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>PO number</div>
                {isEditMode ? (
                  <input
                    type="text"
                    value={editableFormData.PO_number || ''}
                    onChange={(e) => handleFieldChange('PO_number', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '6px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  />
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#333' }}>
                    {formData.PO_number || 'Non renseigné'}
                  </div>
                )}
              </div>

              {/* Ligne 2 */}
              <div>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Bureau</div>
                {isEditMode ? (
                  <select
                    value={editableFormData.bureau || ''}
                    onChange={(e) => handleFieldChange('bureau', e.target.value)}
                    disabled={loadingData}
                    style={{
                      width: '100%',
                      padding: '6px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">Sélectionner...</option>
                    {regions.map((region: any) => (
                      <option key={region.id} value={region.designation}>
                        {region.designation}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#333' }}>
                    {formData.bureau || 'Non renseigné'}
                  </div>
                )}
              </div>
              <div>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Gestionnaire dossier</div>
                {isEditMode ? (
                  <input
                    type="text"
                    value={editableFormData.gestionnaire_dossier || ''}
                    onChange={(e) => handleFieldChange('gestionnaire_dossier', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '6px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  />
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#333' }}>
                    {formData.gestionnaire_dossier || 'Non renseigné'}
                  </div>
                )}
              </div>
              <div>
                {/* Champ vide pour maintenir la grille 3 colonnes */}
              </div>

              {/* Ligne 3 */}
              <div>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Devise</div>
                {isEditMode ? (
                  <select
                    value={editableFormData.devise || ''}
                    onChange={(e) => handleFieldChange('devise', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '6px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">Sélectionner...</option>
                    <option value="EUR">EUR</option>
                    <option value="USD">USD</option>
                    <option value="GBP">GBP</option>
                  </select>
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#333' }}>
                    {formData.devise || 'Non renseigné'}
                  </div>
                )}
              </div>
              <div>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Mouvement</div>
                {isEditMode ? (
                  <select
                    value={editableFormData.mouvement || ''}
                    onChange={(e) => handleFieldChange('mouvement', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '6px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">Sélectionner...</option>
                    <option value="Import">Import</option>
                    <option value="Export">Export</option>
                    <option value="Transit">Transit</option>
                  </select>
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#333' }}>
                    {formData.mouvement || 'Non renseigné'}
                  </div>
                )}
              </div>
              <div>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Service vendu</div>
                {isEditMode ? (
                  <select
                    value={editableFormData.service_vendu || ''}
                    onChange={(e) => handleFieldChange('service_vendu', e.target.value)}
                    disabled={loadingData}
                    style={{
                      width: '100%',
                      padding: '6px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">Sélectionner...</option>
                    {services.map((service: any) => (
                      <option key={service.id} value={service.nom || service.name || service.service_name || service.libelle}>
                        {service.nom || service.name || service.service_name || service.libelle}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#333' }}>
                    {formData.service_vendu || 'Non renseigné'}
                  </div>
                )}
              </div>

              {/* Ligne 4 */}
              <div>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Client</div>
                {isEditMode ? (
                  <select
                    value={editableFormData.client || ''}
                    onChange={(e) => handleFieldChange('client', e.target.value)}
                    disabled={loadingData}
                    style={{
                      width: '100%',
                      padding: '6px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">Sélectionner...</option>
                    {clients.map((client: any) => (
                      <option key={client.id} value={client.nom || client.name || client.client_name || client.raison_sociale}>
                        {client.nom || client.name || client.client_name || client.raison_sociale}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#333' }}>
                    {formData.client || 'Non renseigné'}
                  </div>
                )}
              </div>
              <div>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Catégorie nature</div>
                {isEditMode ? (
                  <select
                    value={editableFormData.categorie_nature || ''}
                    onChange={(e) => handleFieldChange('categorie_nature', e.target.value)}
                    disabled={loadingData}
                    style={{
                      width: '100%',
                      padding: '6px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">Sélectionner...</option>
                    {categorieNature.map((cat: any) => (
                      <option key={cat.id} value={cat.nature}>
                        {cat.nature}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#333' }}>
                    {formData.categorie_nature || 'Non renseigné'}
                  </div>
                )}
              </div>
              <div>
                {/* Champ vide pour maintenir la grille 3 colonnes */}
              </div>

              {/* Ligne 5 - Description Nature et Instruction de facturation en deux colonnes */}
              <div style={{ gridColumn: 'span 1' }}>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Description Nature</div>
                {isEditMode ? (
                  <textarea
                    value={editableFormData.nature || ''}
                    onChange={(e) => handleFieldChange('nature', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '6px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      fontSize: '14px',
                      minHeight: '80px',
                      resize: 'vertical'
                    }}
                  />
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#333' }}>
                    {formData.nature || 'Non renseigné'}
                  </div>
                )}
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '4px' }}>Instruction de facturation</div>
                {isEditMode ? (
                  <textarea
                    value={editableFormData.instruction_facturation || ''}
                    onChange={(e) => handleFieldChange('instruction_facturation', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '6px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px',
                      fontSize: '14px',
                      minHeight: '80px',
                      resize: 'vertical'
                    }}
                  />
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#333' }}>
                    {formData.instruction_facturation || 'Non renseigné'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section Détails Dossier */}
          <div style={{ marginBottom: '30px' }}>
            <h3 style={{
              fontSize: '16px',
              fontWeight: '600',
              color: '#8b0000',
              marginBottom: '15px',
              borderBottom: '2px solid #8b0000',
              paddingBottom: '8px'
            }}>
              Informations financières
            </h3>
            
            {/* Tableau des débours */}
            {deboursData.length > 0 && (
              <div style={{ marginBottom: '20px' }}>
                <h4 style={{
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#333',
                  marginBottom: '10px'
                }}>
                  Débours Opérationnel
                </h4>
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
                    {isEditMode ? editableDeboursData.map((debours, index) => (
                      <tr key={index}>
                        <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                          <select
                            value={debours.DÉBOURS || ''}
                            onChange={(e) => updateDeboursField(index, 'DÉBOURS', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px'
                            }}
                          >
                            <option value="">Sélectionner...</option>
                            {organizeOptions(debours.DÉBOURS || '', filterDeboursOptions(deboursLibelles).map((libelle: any) => ({
                              value: libelle.charge,
                              label: libelle.charge
                            }))).map((option, index) => (
                              <option key={index} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                          <select
                            value={debours.CATÉGORIE || ''}
                            onChange={(e) => updateDeboursField(index, 'CATÉGORIE', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px'
                            }}
                          >
                            {organizeOptions(debours.CATÉGORIE || '', [
                              { value: 'Débours avec Facture', label: 'Débours avec Facture' },
                              { value: 'FAO', label: 'FAO' },
                              { value: 'Débours exceptionnels', label: 'Débours exceptionnels' }
                            ]).map((option, index) => (
                              <option key={index} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                          <select
                            value={debours.UOM || ''}
                            onChange={(e) => updateDeboursField(index, 'UOM', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px'
                            }}
                          >
                            <option value="">Sélectionner...</option>
                            {deboursLibelles.map((libelle: any) => (
                              <option key={libelle.id} value={libelle.uom}>
                                {libelle.uom}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                          <select
                            value={debours.TVA ? 'true' : 'false'}
                            onChange={(e) => updateDeboursField(index, 'TVA', e.target.value === 'true')}
                            style={{
                              width: '100%',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px'
                            }}
                          >
                            <option value="true">Oui</option>
                            <option value="false">Non</option>
                          </select>
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                          <input
                            type="number"
                            value={debours.QTÉ || ''}
                            onChange={(e) => updateDeboursField(index, 'QTÉ', parseFloat(e.target.value) || 0)}
                            style={{
                              width: '60px',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px',
                              textAlign: 'center'
                            }}
                          />
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          <input
                            type="number"
                            value={debours.PU_ACHAT || ''}
                            onChange={(e) => updateDeboursField(index, 'PU_ACHAT', parseFloat(e.target.value) || 0)}
                            style={{
                              width: '80px',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px',
                              textAlign: 'right'
                            }}
                          />
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          <input
                            type="number"
                            value={debours.PU_VENTE || ''}
                            onChange={(e) => updateDeboursField(index, 'PU_VENTE', parseFloat(e.target.value) || 0)}
                            style={{
                              width: '80px',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px',
                              textAlign: 'right'
                            }}
                          />
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          {((debours.QTÉ || 0) * (debours.PU_ACHAT || 0)).toFixed(2)}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          {((debours.QTÉ || 0) * (debours.PU_VENTE || 0)).toFixed(2)}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', color: ((debours.QTÉ || 0) * (debours.PU_VENTE || 0)) - ((debours.QTÉ || 0) * (debours.PU_ACHAT || 0)) >= 0 ? '#28a745' : '#dc3545' }}>
                          {(((debours.QTÉ || 0) * (debours.PU_VENTE || 0)) - ((debours.QTÉ || 0) * (debours.PU_ACHAT || 0))).toFixed(2)}
                        </td>
                      </tr>
                    )) : deboursData.map((debours, index) => (
                      <tr key={index}>
                        <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                          {debours.DÉBOURS || '-'}
                        </td>
                        <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                          {debours.CATÉGORIE || '-'}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                          {debours.UOM || '-'}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                          {debours.TVA ? 'Oui' : 'Non'}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                          {debours.QTÉ}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          {debours.PU_ACHAT.toFixed(2)}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          {debours.PU_VENTE.toFixed(2)}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          {debours.TTC_ACHAT.toFixed(2)}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          {debours.TTC_VENTE.toFixed(2)}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', color: debours.MARGE >= 0 ? '#28a745' : '#dc3545' }}>
                          {debours.MARGE.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Tableau des prestations */}
            {prestationData.length > 0 && (
              <div style={{ marginBottom: '20px' }}>
                <h4 style={{
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#333',
                  marginBottom: '10px'
                }}>
                  Prestations
                </h4>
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
                    {isEditMode ? editablePrestationData.map((prestation, index) => (
                      <tr key={index}>
                        <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                          <select
                            value={prestation.PRESTATION || ''}
                            onChange={(e) => updatePrestationField(index, 'PRESTATION', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px'
                            }}
                          >
                            <option value="">Sélectionner...</option>
                            {organizeOptions(prestation.PRESTATION || '', prestationLibelles.map((libelle: any) => ({
                              value: libelle.charge,
                              label: libelle.charge
                            }))).map((option, index) => (
                              <option key={index} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                          <select
                            value={prestation.CATÉGORIE || ''}
                            onChange={(e) => updatePrestationField(index, 'CATÉGORIE', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px'
                            }}
                          >
                            <option value="">Sélectionner...</option>
                            {organizeOptions(prestation.CATÉGORIE || '', [
                              { value: 'Service', label: 'Service' }
                            ]).map((option, index) => (
                              <option key={index} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                          <select
                            value={prestation.UOM || ''}
                            onChange={(e) => updatePrestationField(index, 'UOM', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px'
                            }}
                          >
                            <option value="">Sélectionner...</option>
                            {organizeOptions(prestation.UOM || '', prestationLibelles.map((libelle: any) => ({
                              value: libelle.uom,
                              label: libelle.uom
                            }))).map((option, index) => (
                              <option key={index} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                          <select
                            value={prestation.TVA ? 'true' : 'false'}
                            onChange={(e) => updatePrestationField(index, 'TVA', e.target.value === 'true')}
                            style={{
                              width: '100%',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px'
                            }}
                          >
                            <option value="true">Oui</option>
                            <option value="false">Non</option>
                          </select>
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                          <input
                            type="number"
                            value={prestation.QTÉ || ''}
                            onChange={(e) => updatePrestationField(index, 'QTÉ', parseFloat(e.target.value) || 0)}
                            style={{
                              width: '60px',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px',
                              textAlign: 'center'
                            }}
                          />
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          <input
                            type="number"
                            value={prestation.PU_ACHAT || ''}
                            onChange={(e) => updatePrestationField(index, 'PU_ACHAT', parseFloat(e.target.value) || 0)}
                            style={{
                              width: '80px',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px',
                              textAlign: 'right'
                            }}
                          />
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          <input
                            type="number"
                            value={prestation.PU_VENTE || ''}
                            onChange={(e) => updatePrestationField(index, 'PU_VENTE', parseFloat(e.target.value) || 0)}
                            style={{
                              width: '80px',
                              padding: '2px',
                              border: '1px solid #ccc',
                              borderRadius: '3px',
                              fontSize: '11px',
                              textAlign: 'right'
                            }}
                          />
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          {((prestation.QTÉ || 0) * (prestation.PU_ACHAT || 0)).toFixed(2)}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          {((prestation.QTÉ || 0) * (prestation.PU_VENTE || 0)).toFixed(2)}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', color: ((prestation.QTÉ || 0) * (prestation.PU_VENTE || 0)) - ((prestation.QTÉ || 0) * (prestation.PU_ACHAT || 0)) >= 0 ? '#28a745' : '#dc3545' }}>
                          {(((prestation.QTÉ || 0) * (prestation.PU_VENTE || 0)) - ((prestation.QTÉ || 0) * (prestation.PU_ACHAT || 0))).toFixed(2)}
                        </td>
                      </tr>
                    )) : prestationData.map((prestation, index) => (
                      <tr key={index}>
                        <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                          {prestation.PRESTATION || '-'}
                        </td>
                        <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>
                          {prestation.CATÉGORIE || '-'}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                          {prestation.UOM || '-'}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                          {prestation.TVA ? 'Oui' : 'Non'}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                          {prestation.QTÉ}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          {prestation.PU_ACHAT.toFixed(2)}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          {prestation.PU_VENTE.toFixed(2)}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          {prestation.TTC_ACHAT.toFixed(2)}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>
                          {prestation.TTC_VENTE.toFixed(2)}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', color: prestation.MARGE >= 0 ? '#28a745' : '#dc3545' }}>
                          {prestation.MARGE.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Résumé des totaux */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gridTemplateRows: 'repeat(2, 1fr)',
              gap: '0',
              marginTop: '30px'
            }}>
              {/* Ligne 1 */}
              <div style={{
                background: '#ffffff',
                borderRight: '1px solid #dee2e6',
                borderBottom: '1px solid #dee2e6',
                borderLeft: '1px solid #dee2e6',
                borderTop: '1px solid #dee2e6',
                padding: '15px',
                borderRadius: '8px 0 0 0',
                textAlign: 'center'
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
                textAlign: 'center'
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
                textAlign: 'center'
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
                borderRadius: '0 8px 0 0',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                  PRESTATIONS
                </div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#6f42c1' }}>
                  {formatNumber(totalPrestations)}
                </div>
              </div>
              
              {/* Ligne 2 */}
              <div style={{
                background: '#ffffff',
                borderRight: '1px solid #dee2e6',
                borderBottom: '1px solid #dee2e6',
                borderLeft: '1px solid #dee2e6',
                padding: '15px',
                borderRadius: '0 0 0 8px',
                textAlign: 'center'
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
                borderBottom: '1px solid #dee2e6',
                padding: '15px',
                textAlign: 'center'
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
                borderBottom: '1px solid #dee2e6',
                padding: '15px',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: '12px', color: '#6c757d', marginBottom: '5px' }}>
                  % MARGE
                </div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#000000' }}>
                  {pourcentageMarge.toFixed(2).replace('.', ',')}%
                </div>
              </div>
              <div style={{
                background: '#8b0000',
                borderBottom: '1px solid #dee2e6',
                padding: '15px',
                borderRadius: '0 0 8px 0',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: '12px', color: '#ffffff', marginBottom: '5px' }}>
                  TOTAL À FACTURER
                </div>
                <div style={{ fontSize: '18px', fontWeight: '600', color: '#ffffff' }}>
                  {formatNumber(totalFacturer)}
                </div>
              </div>
            </div>

            {/* Message si aucune donnée */}
            {deboursData.length === 0 && prestationData.length === 0 && (
              <div style={{
                textAlign: 'center',
                padding: '40px',
                color: '#6c757d'
              }}>
                <i className="fas fa-inbox" style={{ fontSize: '48px', marginBottom: '10px', display: 'block' }}></i>
                <div style={{ fontSize: '16px' }}>
                  Aucun débours ou prestation ajouté
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: '20px 24px',
          borderTop: '1px solid #dee2e6',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '12px',
          backgroundColor: '#f8f9fa',
          borderRadius: '0 0 12px 12px'
        }}>
          <button
            onClick={onClose}
            style={{
              padding: '10px 20px',
              background: '#fff',
              color: 'black',
              border: 'none',
              borderRadius: '6px',
              fontSize: '14px',
              fontWeight: '500',
              cursor: 'pointer',
              transition: 'all 0.3s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#e5e5e5'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#fff'
            }}
          >
              Fermer
          </button>
          <button
            onClick={onPDF}
            style={{
              padding: '10px 20px',
              background: '#fff',
              color: 'black',
              border: 'none',
              borderRadius: '6px',
              fontSize: '14px',
              fontWeight: '500',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#e5e5e5'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#fff'
            }}
          >
            <i className="fas fa-file-pdf"></i>
            PDF
          </button>
          {mode === 'view' && !isEditMode && (
            <button
              onClick={handleEditClick}
              style={{
                padding: '10px 20px',
                background: '#8b0000',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontSize: '14px',
                fontWeight: '500',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#a52a2a'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#8b0000'
              }}
            >
              <i className="fas fa-edit"></i>
              Modifier
            </button>
          )}
          {mode === 'view' && isEditMode && (
            <>
              <button
                onClick={handleCancelEdit}
                style={{
                  padding: '10px 20px',
                  background: '#6c757d',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#5a6268'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#6c757d'
                }}
              >
                <i className="fas fa-times"></i>
                Fermer l'édition
              </button>
              <button
                onClick={handleSaveEdit}
                style={{
                  padding: '10px 20px',
                  background: '#8b0000',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#a52a2a'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#8b0000'
                }}
              >
                <i className="fas fa-check"></i>
                Appliquer les modifications
              </button>
            </>
          )}
          {mode !== 'view' && (
          <button
            onClick={onSave}
            disabled={isSaving}
            style={{
              padding: '10px 20px',
              background: isSaving ? '#6c757d' : 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
              color: 'white',
              border: 'none',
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
                e.currentTarget.style.background = 'linear-gradient(135deg, #218838 0%, #1ea085 100%)'
              }
            }}
            onMouseLeave={(e) => {
              if (!isSaving) {
                e.currentTarget.style.background = 'linear-gradient(135deg, #28a745 0%, #20c997 100%)'
              }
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
                <span>{mode === 'create' ? 'Créer' : mode === 'edit' ? 'Mettre à jour' : 'Enregistrer'}</span>
              </>
            )}
          </button>
        )}
        </div>
      </div>
    </div>
  )
}

export default RecapModal
