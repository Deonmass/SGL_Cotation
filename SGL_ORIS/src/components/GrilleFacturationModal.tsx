import React, { useEffect, useState } from 'react'
import Modal from './Modal'
import logo from '../Model/resources/image_626957558_0.jpg'
import { ClientsService, Client } from '../services/clientsService'
import { RegionsService, Region } from '../services/regionsService'
import { createClient } from '@supabase/supabase-js'

// Initialiser Supabase
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

interface GrilleFacturationModalProps {
  isOpen: boolean
  onClose: () => void
  data?: any
  onRefreshData?: () => void
}

const GrilleFacturationModal: React.FC<GrilleFacturationModalProps> = ({ isOpen, onClose, data, onRefreshData }) => {
  const [clientInfo, setClientInfo] = useState<Client | null>(null)
  const [regionInfo, setRegionInfo] = useState<Region | null>(null)
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false)
  const [localValidations, setLocalValidations] = useState<Record<string, string>>({})
  const [confirmModal, setConfirmModal] = useState<{
    show: boolean
    validationType: 'commercial' | 'operation' | 'finances' | 'dg' | null
  }>({ show: false, validationType: null })
  const [showToast, setShowToast] = useState(false)
  const [toastMessage, setToastMessage] = useState('')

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
    if (!dateString || typeof dateString !== 'string') {
      return false
    }
    
    // Vérifier le format YYYY-MM-DD
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/
    if (!dateRegex.test(dateString.trim())) {
      return false
    }
    
    // Vérifier si la date est valide
    const date = new Date(dateString)
    const isValid = !isNaN(date.getTime())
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
        (data?.[`validation_${prevValidation}`] && isValidDate(data[`validation_${prevValidation}`]))
      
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
      const { error, data: updatedData } = await supabase
        .from('grille_facturation')
        .update(updateData)
        .eq('code', data?.code)
        .select()

      if (error) {
        console.error('Erreur lors de la mise à jour:', error)
        throw error
      }

      if (!updatedData || updatedData.length === 0) {
        console.warn('Aucune ligne mise à jour, vérifier le code de la grille:', data?.code)
      }

      // Mettre à jour l'état local immédiatement
      setLocalValidations((prev: any) => ({
        ...prev,
        [fieldName]: formatDateForDB()
      }))

      showToastMessage(`Signature ${validationNames[validationType]} enregistrée avec succès`)
      
      // Forcer le rechargement des données
      if (onRefreshData) {
        onRefreshData()
      }

    } catch (error) {
      console.error('Erreur complète lors de la signature:', error)
      showToastMessage(`Erreur lors de la signature ${validationNames[validationType]}: ${error instanceof Error ? error.message : 'Erreur inconnue'}`)
    }
  }

  useEffect(() => {
    // if (data?.code) {
    //   setGridNumber(data.code)
    // }
  }, [data])

  useEffect(() => {
    const fetchClientInfo = async () => {
      if (data?.client) {
        try {
          // Si data.client est un ID, on récupère les infos complètes
          if (typeof data.client === 'string' && data.client.length > 10) {
            const client = await ClientsService.getClientById(data.client)
            setClientInfo(client)
          } else {
            // Si c'est déjà un nom, on cherche par nom
            const clients = await ClientsService.searchClientsByNom(data.client)
            if (clients.length > 0) {
              setClientInfo(clients[0])
            }
          }
        } catch (error) {
          console.error('Erreur lors de la récupération des informations client:', error)
        }
      }
    }

    if (isOpen) {
      fetchClientInfo()
    }
  }, [data, isOpen])

  useEffect(() => {
    const fetchRegionInfo = async () => {
      if (data?.bureau) {
        try {
          // Rechercher la région par designation (bureau)
          const regions = await RegionsService.searchRegionsByDesignation(data.bureau)
          if (regions.length > 0) {
            setRegionInfo(regions[0])
          } else {
            // Si non trouvé par designation, essayer par ville
            const regionsByVille = await RegionsService.searchRegionsByVille(data.bureau)
            if (regionsByVille.length > 0) {
              setRegionInfo(regionsByVille[0])
            }
          }
        } catch (error) {
          console.error('Erreur lors de la récupération des informations région:', error)
        }
      }
    }

    if (isOpen) {
      fetchRegionInfo()
    }
  }, [data, isOpen])

  if (!isOpen) return null

  const styles = `
    /* Styles Google Sheets */
    .ritz .waffle a { color: inherit; }
    .ritz .waffle .s33 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #efefef;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s7 {
      border-right: 2px SOLID #ffffff;
      background-color: #ffffff;
    }
    .ritz .waffle .s3 {
      background-color: #ffffff;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s16 {
      border-bottom: 0px SOLID #fff;
      border-right: 1px SOLID #999999;
      background-color: #efefef;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 9pt;
      vertical-align: middle;
      white-space: normal;
      overflow: hidden;
      word-wrap: break-word;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s12 {
      border-right: 1px SOLID #999999;
      background-color: #c53837;
      text-align: center;
      font-weight: bold;
      color: #ffffff;
      font-family: docs-Lexend, Arial;
      font-size: 16pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s1 {
      border-right: 2px SOLID #ffffff;
      background-color: #ffffff;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s2 {
      border-bottom: 2px SOLID #ffffff;
      border-right: 1px SOLID #000000;
      background-color: #efefef;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s4 {
      border-bottom: 2px SOLID #ffffff;
      background-color: #efefef;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s5 {
      border-bottom: 2px SOLID #ffffff;
      background-color: #ffffff;
      text-align: right;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s6 {
      border-bottom: 2px SOLID #ffffff;
      border-right: 1px SOLID #000000;
      background-color: #efefef;
      text-align: right;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s8 {
      border-bottom: 2px SOLID #ffffff;
      border-right: 1px SOLID #000000;
      background-color: #efefef;
      text-align: right;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s0 {
      background-color: #ffffff;
      text-align: center;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 16pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s9 {
      border-bottom: 1px SOLID #999999;
      background-color: #ffffff;
      text-align: center;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 16pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s10 {
      border-bottom: 1px SOLID #999999;
      border-right: 2px SOLID #ffffff;
      background-color: #ffffff;
      text-align: center;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 16pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s11 {
      border-bottom: 2px SOLID #ffffff;
      background-color: #efefef;
      text-align: right;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s13 {
      border-bottom: 1px SOLID #999999;
      border-right: 1px SOLID #999999;
      background-color: #ffffff;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 8pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s14 {
      border-bottom: 1px SOLID #999999;
      background-color: #ffffff;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 8pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s15 {
      border-bottom: 0px SOLID #fff;
      border-right: 1px SOLID #999999;
      background-color: #e6f7ff;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 9pt;
      vertical-align: middle;
      white-space: normal;
      overflow: hidden;
      word-wrap: break-word;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s17 {
      border-bottom: 0px SOLID #fff;
      border-right: 0px SOLID #fff;
      background-color: #efefef;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 9pt;
      vertical-align: middle;
      white-space: normal;
      overflow: hidden;
      word-wrap: break-word;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s18 {
      border-bottom: 0px SOLID #fff;
      border-right: 1px SOLID #000000;
      background-color: #efefef;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 9pt;
      vertical-align: middle;
      white-space: normal;
      overflow: hidden;
      word-wrap: break-word;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s19 {
      border-bottom: 0px SOLID #fff;
      border-right: 0px SOLID #fff;
      background-color: #ffffff;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 8pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s20 {
      border-bottom: 0px SOLID #fff;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 8pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s21 {
      border-bottom: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: center;
      color: #000000;
      font-family: Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s22 {
      border-bottom: 1px SOLID #999999;
      border-right: 1px SOLID #999999;
      background-color: #efefef;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 9pt;
      vertical-align: middle;
      white-space: normal;
      overflow: hidden;
      word-wrap: break-word;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s23 {
      border-bottom: 1px SOLID #999999;
      border-right: 1px SOLID #000000;
      background-color: #efefef;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 9pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s24 {
      border-bottom: 1px SOLID #999999;
      border-right: 1px SOLID #000000;
      background-color: #efefef;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 9pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s25 {
      border-bottom: 1px SOLID #999999;
      border-right: 1px SOLID #999999;
      background-color: #ffffff;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s26 {
      border-bottom: 0px SOLID #fff;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s27 {
      border-bottom: 1px SOLID #999999;
      border-right: 1px SOLID #999999;
      background-color: #efefef;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: top;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s28 {
      border-bottom: 0px SOLID #fff;
      border-right: 1px SOLID #000000;
      background-color: #efefef;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: top;
      white-space: normal;
      overflow: hidden;
      word-wrap: break-word;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s29 {
      border-bottom: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 12pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s30 {
      border-bottom: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 12pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s31 {
      background-color: #ffffff;
    }
    .ritz .waffle .s32 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #efefef;
      text-align: center;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s34 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #efefef;
      text-align: center;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: middle;
      white-space: normal;
      overflow: hidden;
      word-wrap: break-word;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s35 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #efefef;
      text-align: right;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s36 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: center;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s37 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: middle;
      white-space: normal;
      overflow: hidden;
      word-wrap: break-word;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s38 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s39 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: right;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s40 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: right;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 10pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s41 {
      border-bottom: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: center;
      color: #000000;
      font-family: Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s42 {
      border-bottom: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: left;
      color: #000000;
      font-family: Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s43 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: left;
      color: #000000;
      font-family: Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s44 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #f3f3f3;
      text-align: center;
      font-weight: bold;
      color: #000000;
      font-family: Arial;
      font-size: 11pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s45 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #f3f3f3;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: Arial;
      font-size: 11pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s46 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #f3f3f3;
      text-align: center;
      font-weight: bold;
      color: #000000;
      font-family: Arial;
      font-size: 11pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s47 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: center;
      color: #000000;
      font-family: Arial;
      font-size: 11pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s48 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: left;
      color: #000000;
      font-family: Arial;
      font-size: 11pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s49 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: center;
      color: #000000;
      font-family: "docs-Aptos Narrow", Arial;
      font-size: 11pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s50 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: right;
      color: #000000;
      font-family: Arial;
      font-size: 11pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s51 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: right;
      color: #000000;
      font-family: "docs-Aptos Narrow", Arial;
      font-size: 11pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s52 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: right;
      font-weight: bold;
      color: #000000;
      font-family: "docs-Aptos Narrow", Arial;
      font-size: 11pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s53 {
      background-color: #ffffff;
      text-align: left;
      color: #000000;
      font-family: Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s54 {
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: left;
      color: #000000;
      font-family: Arial;
      font-size: 10pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s55 {
      background-color: #ffffff;
    }
    .ritz .waffle .s56 {
      border-bottom: 0px SOLID #fff;
      background-color: #ffffff;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Aptos, Arial;
      font-size: 12pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s57 {
      background-color: #ffffff;
    }
    .ritz .waffle .s58 {
      border-bottom: 0px SOLID #fff;
      border-right: 0px SOLID #fff;
      background-color: #efefef;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Aptos, Arial;
      font-size: 11pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s59 {
      border-bottom: 0px SOLID #fff;
      border-right: 0px SOLID #fff;
      background-color: #efefef;
      text-align: center;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 11pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s60 {
      border-bottom: 0px SOLID #fff;
      border-right: 1px SOLID #000000;
      background-color: #efefef;
      text-align: right;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 11pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s61 {
      border-bottom: 0px SOLID #fff;
      border-right: 0px SOLID #fff;
      background-color: #ffffff;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 11pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s62 {
      border-bottom: 0px SOLID #fff;
      border-right: 0px SOLID #fff;
      background-color: #ffffff;
      text-align: center;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 11pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s63 {
      border-bottom: 0px SOLID #fff;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: right;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 11pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s64 {
      border-bottom: 0px SOLID #fff;
      background-color: #ffffff;
    }
    .ritz .waffle .s65 {
      background-color: #ffffff;
    }
    .ritz .waffle .s66 {
      border-bottom: 0px SOLID #fff;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: right;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 12pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s67 {
      border-bottom: 0px SOLID #fff;
      border-right: 0px SOLID #fff;
      background-color: #ffffff;
      text-align: center;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 11pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s68 {
      border-bottom: 0px SOLID #fff;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: right;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 17pt;
      vertical-align: middle;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s69 {
      background-color: #ffffff;
      text-align: left;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 12pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s70 {
      background-color: #ffffff;
      text-align: left;
      font-weight: bold;
      color: #000000;
      font-family: docs-Aptos, Arial;
      font-size: 12pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s71 {
      background-color: #ffffff;
      text-align: center;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 12pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s72 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: center;
      font-weight: bold;
      color: #000000;
      font-family: Arial;
      font-size: 11pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s73 {
      border-bottom: 1px SOLID #000000;
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: center;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 11pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s74 {
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: center;
      font-weight: bold;
      color: #000000;
      font-family: Arial;
      font-size: 11pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    .ritz .waffle .s75 {
      border-right: 1px SOLID #000000;
      background-color: #ffffff;
      text-align: center;
      font-weight: bold;
      color: #000000;
      font-family: docs-Lexend, Arial;
      font-size: 11pt;
      vertical-align: bottom;
      white-space: nowrap;
      direction: ltr;
      padding: 2px 3px 2px 3px;
    }
    
    /* Styles pour le numéro de grille */
    .grid-number-overlay {
      position: absolute;
      top: 150px;
      left: 50%;
      transform: translateX(-50%);
      background-color: #c53837;
      color: white;
      padding: 8px 20px;
      font-size: 14pt;
      font-weight: bold;
      border-radius: 4px;
      z-index: 1000;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
    }
    
    .ritz.grid-container {
      position: relative;
    }
    
    .waffle.no-grid {
      border-collapse: collapse;
      width: 100%;
    }
    
    .row-header {
      width: 31px;
    }
    
    .header-shim {
      background-color: #f0f0f0;
      border-top: 1px #ccc solid;
      border-bottom: 1px #ccc solid;
      font-size: 13;
      padding: 10px 10px;
    }
    
    /* Tooltip styles */
    .tooltip-print:hover,
    .tooltip-close:hover {
      opacity: 1 !important;
    }
  `

  // Calculs pour le tableau récapitulatif
  const totalDebours = data?.debours?.reduce((sum: number, debours: any) => sum + (debours.TTC_VENTE || 0), 0) || 0;
  const totalPrestations = data?.prestation?.reduce((sum: number, prestation: any) => sum + (prestation.TTC_VENTE || 0), 0) || 0;
  const totalFacturer = totalDebours + totalPrestations;
  const totalDeboursAchat = data?.debours?.reduce((sum: number, debours: any) => sum + (debours.TTC_ACHAT || 0), 0) || 0;
  const totalPrestationsAchat = data?.prestation?.reduce((sum: number, prestation: any) => sum + (prestation.TTC_ACHAT || 0), 0) || 0;
  const totalAchat = totalDeboursAchat + totalPrestationsAchat;
  const margeGlobale = totalFacturer - totalAchat;
  const pourcentageMarge = totalFacturer > 0 ? (margeGlobale / totalFacturer) * 100 : 0;

  // Fonction de formatage
  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div>
          <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '8px' }}>
            Grille de Facturation {data?.code || ''}
          </div>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            {data?.bureau && (
              <span style={{
                background: 'linear-gradient(135deg, #6c757d 0%, #495057 50%, #343a40 100%)',
                color: 'white',
                padding: '4px 8px',
                borderRadius: '12px',
                fontSize: '12px',
                fontWeight: '500',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
              }}>
                {data.bureau}
              </span>
            )}
            {data?.client && (
              <span style={{
                background: 'linear-gradient(135deg, #6c757d 0%, #495057 50%, #343a40 100%)',
                color: 'white',
                padding: '4px 8px',
                borderRadius: '12px',
                fontSize: '12px',
                fontWeight: '500',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
              }}>
                {data.client}
              </span>
            )}
            {data?.service_vendu && (
              <span style={{
                background: 'linear-gradient(135deg, #6c757d 0%, #495057 50%, #343a40 100%)',
                color: 'white',
                padding: '4px 8px',
                borderRadius: '12px',
                fontSize: '12px',
                fontWeight: '500',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
              }}>
                {data.service_vendu}
              </span>
            )}
          </div>
        </div>
      }
      size="xl"
      headerExtra={
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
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
                        allowTaint: true,
                        backgroundColor: '#ffffff'
                      }).then(canvas => {
                        const imgData = canvas.toDataURL('image/png', 1.0)
                        
                        // Format A4 sans marges (210mm x 297mm)
                        const pdf = new jsPDF({
                          orientation: 'portrait',
                          unit: 'mm',
                          format: 'a4',
                          compress: true
                        })
                        
                        // Dimensions A4 en mm avec marge de 1mm
                        const a4Width = 210
                        const a4Height = 297
                        const margin = 1 // Marge de 1mm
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
                        const fileName = `Grille-Facturation-${data?.code || date}.pdf`
                        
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
                padding: '8px',
                border: 'none',
                backgroundColor: 'transparent',
                color: isGeneratingPDF ? '#dc3545' : '#000000',
                borderRadius: '4px',
                cursor: isGeneratingPDF ? 'not-allowed' : 'pointer',
                fontSize: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '36px',
                height: '36px',
                transition: 'all 0.2s ease',
                opacity: isGeneratingPDF ? 0.7 : 1
              }}
              onMouseEnter={(e) => {
                if (!isGeneratingPDF) {
                  e.currentTarget.style.backgroundColor = '#f0f0f0'
                  e.currentTarget.style.color = '#dc3545'
                  // Afficher le tooltip
                  const parent = e.currentTarget.parentElement
                  if (parent) {
                    const tooltip = parent.querySelector('.tooltip-pdf') as HTMLElement
                    if (tooltip) tooltip.style.opacity = '1'
                  }
                }
              }}
              onMouseLeave={(e) => {
                if (!isGeneratingPDF) {
                  e.currentTarget.style.backgroundColor = 'transparent'
                  e.currentTarget.style.color = '#000000'
                  // Masquer le tooltip
                  const parent = e.currentTarget.parentElement
                  if (parent) {
                    const tooltip = parent.querySelector('.tooltip-pdf') as HTMLElement
                    if (tooltip) tooltip.style.opacity = '0'
                  }
                }
              }}
            >
              {isGeneratingPDF ? (
                <i className="fas fa-spinner fa-spin"></i>
              ) : (
                <i className="fas fa-file-pdf"></i>
              )}
            </button>
            <div style={{
              position: 'absolute',
              bottom: '35px',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: '#333',
              color: 'white',
              padding: '4px 8px',
              borderRadius: '4px',
              fontSize: '12px',
              whiteSpace: 'nowrap',
              opacity: 0,
              transition: 'opacity 0.3s ease',
              pointerEvents: 'none',
              zIndex: 1000
            }} className="tooltip-pdf">
              Générer un PDF
            </div>
          </div>
          <div style={{ position: 'relative' }}>
            <button
              onClick={onClose}
              style={{
                padding: '8px',
                border: 'none',
                backgroundColor: 'transparent',
                color: '#000000',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '36px',
                height: '36px',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f0f0f0'
                e.currentTarget.style.color = '#dc3545'
                // Afficher le tooltip
                const parent = e.currentTarget.parentElement
                if (parent) {
                  const tooltip = parent.querySelector('.tooltip-close') as HTMLElement
                  if (tooltip) tooltip.style.opacity = '1'
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent'
                e.currentTarget.style.color = '#000000'
                // Masquer le tooltip
                const parent = e.currentTarget.parentElement
                if (parent) {
                  const tooltip = parent.querySelector('.tooltip-close') as HTMLElement
                  if (tooltip) tooltip.style.opacity = '0'
                }
              }}
            >
              <i className="fas fa-times"></i>
            </button>
            <div style={{
              position: 'absolute',
              bottom: '35px',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: '#333',
              color: 'white',
              padding: '4px 8px',
              borderRadius: '4px',
              fontSize: '12px',
              whiteSpace: 'nowrap',
              opacity: 0,
              transition: 'opacity 0.3s ease',
              pointerEvents: 'none',
              zIndex: 1000
            }} className="tooltip-close">
              Fermer
            </div>
          </div>
        </div>
      }
    >
      <div style={{ 
        padding: '0', 
        display: 'flex', 
        flexDirection: 'column', 
        position: 'relative',
        border: '1px solid #000000',
        margin: '10px',
        backgroundColor: '#ffffff',
        boxSizing: 'border-box'
      }} className="pdf-container">
        
        {/* Contenu HTML structuré */}
        <div style={{ overflow: 'auto', flex: 1 }}>
          <style>{styles}</style>
          
          <div className="ritz grid-container" dir="ltr">
            <table className="waffle no-grid" cellSpacing="0" cellPadding="0">
                            
              <tbody>
                {/* Ligne 1-7: Informations société 8 colonnes*/}
                <tr style={{height: '10px'}}>
                  <td colSpan={3} rowSpan={7} className="s0" dir="ltr" style={{verticalAlign: 'top', textAlign: 'left'}}>
                    <img
                      src={logo}
                      alt="Company Logo"
                      style={{
                        maxWidth: '350px',
                        maxHeight: '350px',
                        objectFit: 'contain'
                      }}
                    />
                  </td>
                  <td className="s0" dir="ltr"colSpan={2} rowSpan={7}></td>
                  <td className="s1"></td>
                  <td className="s1" style={{fontSize: '9pt'}}>Company Name :</td>
                  <td className="s2" colSpan={2} style={{fontSize: '9pt', border: '1px solid #ccc'}}>SHIPPING GL SARL</td>
                </tr>
                
                <tr style={{height: '10px'}}>
                  
                  <td className="s0" dir="ltr"></td>
                  <td className="s1" style={{fontSize: '9pt', verticalAlign: 'top'}}>Address :</td>
                  <td className="s2" colSpan={2} style={{fontSize: '8pt', paddingRight: '10px', border: '1px solid #ccc'}}>
                    {regionInfo ? (
                      <>
                        {regionInfo.adresse && <>{regionInfo.adresse}<br /></>}
                        {regionInfo.ville && <>{regionInfo.ville}<br /></>}
                        {(!regionInfo.adresse && !regionInfo.ville) && (
                          <>157 Avenue du livre Gombe, Immeuble Pauline #302<br /></>
                        )}
                      </>
                    ) : (
                      <>157 Avenue du livre Gombe, Immeuble Pauline #302<br /></>
                    )}
                    RDC
                  </td>
                </tr>
                            
                <tr style={{height: '10px'}}>
                  <td className="s0" dir="ltr"></td>
                  <td className="s1" style={{fontSize: '9pt'}}>Phone</td>
                  <td className="s2" dir="ltr" colSpan={2} style={{fontSize: '9pt', border: '1px solid #ccc'}}>+243 992 000 038</td>
                </tr>
                
                <tr style={{height: '10px'}}>
                  <td className="s0" dir="ltr"></td>
                  <td className="s1" style={{fontSize: '9pt'}}>RCCM</td>
                  <td className="s2" dir="ltr" colSpan={2} style={{fontSize: '9pt', border: '1px solid #ccc'}}>CD/KNG/RCCM/24-B-02901</td>
                </tr>
                
                <tr style={{height: '10px'}}>
                  <td className="s0" dir="ltr"></td>
                  <td className="s1" style={{fontSize: '9pt'}}>NIF</td>
                  <td className="s4" colSpan={2} style={{fontSize: '9pt', border: '1px solid #ccc'}}>A1519206T</td>
                </tr>
                <tr style={{height: '10px'}}>
                  <td className="s0" dir="ltr"></td>
                  <td className="s1" style={{fontSize: '9pt'}}>ID NAT</td>
                  <td className="s4" colSpan={2} style={{fontSize: '9pt', border: '1px solid #ccc'}}>5-9-N05271Z</td>
                </tr>
                <tr style={{height: '10px'}}>
                  <td className="s0" dir="ltr"></td>
                  <td className="s1" style={{fontSize: '9pt'}}>Version</td>
                  <td className="s4" colSpan={2} style={{fontSize: '9pt', border: '1px solid #ccc'}}>Draft</td>
                </tr>
                
                {/* Ligne 9-13: Titre et informations dossier */}
                <tr style={{height: '10px'}}>
                  <td className="s12" dir="ltr" colSpan={4} rowSpan={6}>FICHE FINANCIERE DOSSIER</td>
                  <td className="s13" dir="ltr" colSpan={1}>Numéro de grille</td>
                  <td className="s13" dir="ltr">Type reference</td>
                  <td className="s13" dir="ltr">N° reference</td>
                  <td className="s13" dir="ltr">Date fiche</td>
                  <td className="s13" dir="ltr">PO Number</td>
                </tr>
                
                <tr style={{height: '33px'}}>
                  <td className="s15" dir="ltr" colSpan={1}>{data?.code || ''}</td>
                  <td className="s16" dir="ltr">{data?.type_source || ''}</td>
                  <td className="s16" dir="ltr">{data?.reference_source || ''}</td>
                  <td className="s17" dir="ltr">{data?.created_at ? new Date(data.created_at).toLocaleDateString('fr-FR') : ''}</td>
                  <td className="s18" dir="ltr" colSpan={1}>{data?.po_number || ''}</td>
                </tr>
                
                <tr style={{height: '10px'}}>
                  <td className="s19" style={{border: '1px solid #ccc'}} dir="ltr" colSpan={1}>Servive <br />vendu</td>
                  <td className="s19" style={{border: '1px solid #ccc'}} dir="ltr">Gestionnaire <br />Dossier</td>
                  <td className="s19" style={{border: '1px solid #ccc'}} dir="ltr">Catégorie de <br /> nature</td>
                  <td className="s19" style={{border: '1px solid #ccc'}} dir="ltr">Mouvement</td>
                  <td className="s20" style={{border: '1px solid #ccc'}} dir="ltr" colSpan={1}>Devise</td>
                </tr>
                
                <tr style={{height: '31px'}}>
                  <td className="s17" style={{border: '1px solid #ccc'}} dir="ltr" colSpan={1}>{data?.service_vendu || ''}</td>
                  <td className="s17" style={{border: '1px solid #ccc'}} dir="ltr">{data?.gestionnaire_dossier || ''}</td>
                  <td className="s17" style={{border: '1px solid #ccc'}} dir="ltr">{data?.categorie_nature || ''}</td>
                  <td className="s17" style={{border: '1px solid #ccc'}} dir="ltr">{data?.mouvement || ''}</td>
                  <td className="s18" style={{border: '1px solid #ccc'}} dir="ltr" colSpan={1}>{data?.devise || ''}</td>
                </tr>
                
                <tr style={{height: '10px'}}>
                  <td className="s13" style={{border: '1px solid #ccc'}} dir="ltr" colSpan={6}>Description Nature</td>
                </tr>
                
                <tr style={{height: '28px'}}>
                  <td className="s23" style={{border: '1px solid #ccc'}} dir="ltr" colSpan={6}>{data?.nature || ''}</td>
                </tr>
                
                {/* Ligne 15-18: Client et instructions */}
                <tr style={{height: '10px'}}>
                  <td className="s25" style={{border: '1px solid #ccc'}} dir="ltr" colSpan={4}>Client (nom, adresse, pays)</td>
                  <td className="s26" style={{border: '1px solid #ccc'}} dir="ltr" colSpan={6}>Instruction de facturation</td>
                </tr>
                
                <tr style={{height: '10px'}}>
                  <td className="s27" style={{border: '1px solid #ccc'}} dir="ltr" colSpan={4} rowSpan={3}>
                    {clientInfo ? (
                      <>
                        {clientInfo.nom}<br />
                        {clientInfo.adresse_facturation}<br />
                        {clientInfo.pays_sige}
                      </>
                    ) : (
                      data?.client || ''
                    )}
                  </td>
                  <td className="s28" dir="ltr" colSpan={6} rowSpan={3}>{data?.instruction_facturation || ''}</td>
                </tr>

              </tbody>
            </table>

            {/* Tableaux Débours Opérationnel et Prestations */}
            <div style={{ padding: '0px', marginTop: '20px' }}>
              
              {/* Tableau Débours Opérationnel */}
              <div style={{ marginBottom: '10px' }}>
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
                </div>
                
                <div style={{ overflowX: 'auto' }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '11px'
                  }}>
                    <thead>
                      <tr style={{ background: '#f8f9fa' }}>
                        <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6', fontWeight: 'bold' }}>DÉBOURS</th>
                        <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6', fontWeight: 'bold' }}>CATÉGORIE</th>
                        <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', fontWeight: 'bold' }}>UOM</th>
                        <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', fontWeight: 'bold' }}>TVA</th>
                        <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', fontWeight: 'bold' }}>QTÉ</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'bold' }}>PU ACHAT</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'bold' }}>PU VENTE</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'bold' }}>TTC ACHAT</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'bold' }}>TTC VENTE</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'bold' }}>MARGE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data?.debours?.map((debours: any, index: number) => (
                        <tr key={index}>
                          <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>{debours.DÉBOURS || '-'}</td>
                          <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>{debours.CATÉGORIE || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>{debours.UOM || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                      {debours.TVA ? (
                        <input
                          type="checkbox"
                          checked={true}
                          readOnly
                          style={{
                            width: '16px',
                            height: '16px',
                            cursor: 'default'
                          }}
                        />
                      ) : (
                        <input
                          type="checkbox"
                          checked={false}
                          readOnly
                          style={{
                            width: '16px',
                            height: '16px',
                            cursor: 'default'
                          }}
                        />
                      )}
                    </td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>{debours.QTÉ || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>{debours.PU_ACHAT || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>{debours.PU_VENTE || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{debours.TTC_ACHAT || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{debours.TTC_VENTE || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{debours.TTC_VENTE && debours.TTC_ACHAT ? (debours.TTC_VENTE - debours.TTC_ACHAT) : '-'}</td>
                        </tr>
                      ))}
                      {(!data?.debours || data.debours.length === 0) && (
                        <tr>
                          <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>-</td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: '#f8f9fa', fontWeight: '600' }}>
                        <td colSpan={7} style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>SOUS-TOTAL DÉBOURS</td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>
                          {data?.debours?.reduce((sum: number, debours: any) => sum + (debours.TTC_ACHAT || 0), 0).toLocaleString() || '0'}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>
                          {data?.debours?.reduce((sum: number, debours: any) => sum + (debours.TTC_VENTE || 0), 0).toLocaleString() || '0'}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>
                          {data?.debours?.reduce((sum: number, debours: any) => sum + ((debours.TTC_VENTE || 0) - (debours.TTC_ACHAT || 0)), 0).toLocaleString() || '0'}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Tableau Prestations */}
              <div>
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
                </div>
                
                <div style={{ overflowX: 'auto' }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '11px'
                  }}>
                    <thead>
                      <tr style={{ background: '#f8f9fa' }}>
                        <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6', fontWeight: 'bold' }}>PRESTATION</th>
                        <th style={{ padding: '6px', textAlign: 'left', border: '1px solid #dee2e6', fontWeight: 'bold' }}>CATÉGORIE</th>
                        <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', fontWeight: 'bold' }}>UOM</th>
                        <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', fontWeight: 'bold' }}>TVA</th>
                        <th style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6', fontWeight: 'bold' }}>QTÉ</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'bold' }}>PU ACHAT</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'bold' }}>PU VENTE</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'bold' }}>TTC ACHAT</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'bold' }}>TTC VENTE</th>
                        <th style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: 'bold' }}>MARGE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data?.prestation?.map((prestation: any, index: number) => (
                        <tr key={index}>
                          <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>{prestation.PRESTATION || '-'}</td>
                          <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>{prestation.CATÉGORIE || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>{prestation.UOM || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>
                      {prestation.TVA ? (
                        <input
                          type="checkbox"
                          checked={true}
                          readOnly
                          style={{
                            width: '16px',
                            height: '16px',
                            cursor: 'default'
                          }}
                        />
                      ) : (
                        <input
                          type="checkbox"
                          checked={false}
                          readOnly
                          style={{
                            width: '16px',
                            height: '16px',
                            cursor: 'default'
                          }}
                        />
                      )}
                    </td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>{prestation.QTÉ || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>{prestation.PU_ACHAT || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>{prestation.PU_VENTE || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{prestation.TTC_ACHAT || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{prestation.TTC_VENTE || '-'}</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>{prestation.TTC_VENTE && prestation.TTC_ACHAT ? (prestation.TTC_VENTE - prestation.TTC_ACHAT) : '-'}</td>
                        </tr>
                      ))}
                      {(!data?.prestation || data.prestation.length === 0) && (
                        <tr>
                          <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'center', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>-</td>
                          <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6' }}>-</td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: '#f8f9fa', fontWeight: '600' }}>
                        <td colSpan={7} style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>SOUS-TOTAL PRESTATIONS</td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>
                          {data?.prestation?.reduce((sum: number, prestation: any) => sum + (prestation.TTC_ACHAT || 0), 0).toLocaleString() || '0'}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>
                          {data?.prestation?.reduce((sum: number, prestation: any) => sum + (prestation.TTC_VENTE || 0), 0).toLocaleString() || '0'}
                        </td>
                        <td style={{ padding: '6px', textAlign: 'right', border: '1px solid #dee2e6', fontWeight: '600' }}>
                          {data?.prestation?.reduce((sum: number, prestation: any) => sum + ((prestation.TTC_VENTE || 0) - (prestation.TTC_ACHAT || 0)), 0).toLocaleString() || '0'}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
              
              {/* Tableau Récapitulatif */}
              <div style={{ 
                marginTop: '20px',
                marginBottom: '20px',
                padding: '0 0px'
              }}>
                {/* Première ligne */}
                <div style={{ display: 'flex', marginBottom: '0px', width: '100%' }}>
                  <div style={{
                    background: '#ffffff',
                    borderBottom: '1px solid #dee2e6',
                    padding: '15px',
                    textAlign: 'center',
                    transition: 'all 0.3s ease',
                    cursor: 'pointer',
                    flex: 1,
                    marginRight: '0px'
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
                    <div style={{ fontSize: '18px', fontWeight: '600', color: '#dc3545' }}>
                      {formatNumber(totalDeboursAchat)}
                    </div>
                  </div>
                  
                  <div style={{
                    background: '#ffffff',
                    borderBottom: '1px solid #dee2e6',
                    padding: '15px',
                    textAlign: 'center',
                    transition: 'all 0.3s ease',
                    cursor: 'pointer',
                    flex: 1,
                    marginRight: '10px'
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
                    <div style={{ fontSize: '18px', fontWeight: '600', color: '#dc3545' }}>
                      {formatNumber(totalDebours)}
                    </div>
                  </div>
                  
                  <div style={{
                    background: '#ffffff',
                    borderBottom: '1px solid #dee2e6',
                    padding: '15px',
                    textAlign: 'center',
                    transition: 'all 0.3s ease',
                    cursor: 'pointer',
                    flex: 1,
                    marginRight: '10px'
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
                    <div style={{ fontSize: '18px', fontWeight: '600', color: '#000000' }}>
                      {formatNumber(totalDebours - totalDeboursAchat)}
                    </div>
                  </div>
                  
                  <div style={{
                    background: '#ffffff',
                    borderBottom: '1px solid #dee2e6',
                    padding: '15px',
                    textAlign: 'center',
                    transition: 'all 0.3s ease',
                    cursor: 'pointer',
                    flex: 1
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
                </div>
                
                {/* Deuxième ligne */}
                <div style={{ display: 'flex', width: '100%' }}>
                  <div style={{
                    background: '#ffffff',
                    borderBottom: '1px solid #dee2e6',
                    padding: '15px',
                    textAlign: 'center',
                    transition: 'all 0.3s ease',
                    cursor: 'pointer',
                    flex: 1,
                    marginRight: '0px'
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
                      {formatNumber(0)} {/* À calculer selon la logique TVA */}
                    </div>
                  </div>
                  
                  <div style={{
                    background: '#ffffff',
                    borderBottom: '1px solid #dee2e6',
                    padding: '15px',
                    textAlign: 'center',
                    transition: 'all 0.3s ease',
                    cursor: 'pointer',
                    flex: 1,
                    marginRight: '10px'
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
                    borderBottom: '1px solid #dee2e6',
                    padding: '15px',
                    textAlign: 'center',
                    transition: 'all 0.3s ease',
                    cursor: 'pointer',
                    flex: 1,
                    marginRight: '10px'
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
                    cursor: 'pointer',
                    flex: 1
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
              </div>

              {/* Bloc Validation */}
              <div style={{
                marginTop: '0px',
                padding: '0px',
                backgroundColor: '#fff',
                borderRadius: '8px',
                margin: '0px'
              }}>
                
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
                        maxWidth: '200px',
                        backgroundColor: '#ffffff'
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
                        maxWidth: '200px',
                        backgroundColor: '#ffffff'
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
                        maxWidth: '200px',
                        backgroundColor: '#ffffff'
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
                        maxWidth: '200px',
                        backgroundColor: '#ffffff'
                      }}>
                        Direction Régionale
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{
                        padding: '20px 10px',
                        textAlign: 'center',
                        border: '1px solid #dee2e6',
                        verticalAlign: 'top',
                        height: '140px',
                        minHeight: '140px',
                        position: 'relative',
                        width: '200px',
                        minWidth: '200px',
                        maxWidth: '200px',
                        backgroundColor: '#ffffff'
                      }}>
                        {(localValidations.validation_commercial && isValidDate(localValidations.validation_commercial)) || (data?.validation_commercial && isValidDate(data.validation_commercial)) ? (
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
                            <div style={{
                              fontSize: '10px',
                              color: '#6c757d',
                              position: 'absolute',
                              bottom: '10px',
                              left: '0',
                              right: '0',
                              textAlign: 'center'
                            }}>
                              {new Date(localValidations.validation_commercial || data.validation_commercial).toLocaleDateString('fr-FR')}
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
                        padding: '20px 10px',
                        textAlign: 'center',
                        border: '1px solid #dee2e6',
                        verticalAlign: 'top',
                        height: '140px',
                        minHeight: '140px',
                        position: 'relative',
                        width: '200px',
                        minWidth: '200px',
                        maxWidth: '200px',
                        backgroundColor: '#ffffff'
                      }}>
                        {(localValidations.validation_operation && isValidDate(localValidations.validation_operation)) || (data?.validation_operation && isValidDate(data.validation_operation)) ? (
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
                              <img 
                                src="/src/assets/signatures/mass.png" 
                                alt="Signature Opération"
                                style={{
                                  width: '180px',
                                  height: '90px',
                                  objectFit: 'contain',
                                  borderRadius: '2px'
                                }}
                              />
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
                              {new Date(localValidations.validation_operation || data.validation_operation).toLocaleDateString('fr-FR')}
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
                        padding: '20px 10px',
                        textAlign: 'center',
                        border: '1px solid #dee2e6',
                        verticalAlign: 'top',
                        height: '140px',
                        minHeight: '140px',
                        position: 'relative',
                        width: '200px',
                        minWidth: '200px',
                        maxWidth: '200px',
                        backgroundColor: '#ffffff'
                      }}>
                        {(localValidations.validation_finances && isValidDate(localValidations.validation_finances)) || (data?.validation_finances && isValidDate(data.validation_finances)) ? (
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
                              <img 
                                src="/src/assets/signatures/mass.png" 
                                alt="Signature Finance"
                                style={{
                                  width: '180px',
                                  height: '90px',
                                  objectFit: 'contain',
                                  borderRadius: '2px'
                                }}
                              />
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
                              {new Date(localValidations.validation_finances || data.validation_finances).toLocaleDateString('fr-FR')}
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
                        padding: '20px 10px',
                        textAlign: 'center',
                        border: '1px solid #dee2e6',
                        verticalAlign: 'top',
                        height: '140px',
                        minHeight: '140px',
                        position: 'relative',
                        width: '200px',
                        minWidth: '200px',
                        maxWidth: '200px',
                        backgroundColor: '#ffffff'
                      }}>
                        {(localValidations.validation_dg && isValidDate(localValidations.validation_dg)) || (data?.validation_dg && isValidDate(data.validation_dg)) ? (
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
                              <img 
                                src="/src/assets/signatures/mass.png" 
                                alt="Signature Direction Régionale"
                                style={{
                                  width: '180px',
                                  height: '90px',
                                  objectFit: 'contain',
                                  borderRadius: '2px'
                                }}
                              />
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
                              {new Date(localValidations.validation_dg || data.validation_dg).toLocaleDateString('fr-FR')}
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
          </div>
        </div>

        {/* Modal de confirmation */}
        {confirmModal.show && (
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
            zIndex: 2000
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
                } pour la grille {data?.code} ?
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

        {/* Toast notification */}
        {showToast && (
          <div style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            backgroundColor: '#333',
            color: 'white',
            padding: '12px 20px',
            borderRadius: '8px',
            fontSize: '14px',
            zIndex: 3000,
            animation: 'slideInRight 0.3s ease-out'
          }}>
            {toastMessage}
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
          @keyframes slideInRight {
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
    </Modal>
  )
}

export default GrilleFacturationModal
