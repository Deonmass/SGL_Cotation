import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast, ToastContainer } from '../../components/Toast'
import Tabs from '../../components/Tabs'
import ProgressBar from '../../components/ProgressBar'
import RecapModal from './RecapModal'
import RecapTarifModal from './RecapTarifModal'
import GrilleFacturationModal from '../../components/GrilleFacturationModal.tsx'
import DossierModal from '../../components/DossierModal.tsx'
import { grilleFacturationService, type GrilleFacturation } from '../../services/grilleFacturationService'
import { eventBus } from '../../utils/eventBus'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

// Fonction pour formater les nombres avec des espaces comme séparateurs de milliers
const formatNumber = (num: number): string => {
  return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

export default function GrilleFacturationSimple() {
  const navigate = useNavigate()
  const toast = useToast()
  
  const [factures, setFactures] = useState<GrilleFacturation[]>([])
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; item: GrilleFacturation | null }>({ x: 0, y: 0, item: null })
  const [selectedRow, setSelectedRow] = useState<string | null>(null)
  const [tooltip, setTooltip] = useState<{ show: boolean; text: string; x: number; y: number }>({ 
    show: false, 
    text: '', 
    x: 0, 
    y: 0 
  })
  const [selectedFacture, setSelectedFacture] = useState<GrilleFacturation | null>(null)
  const [showRecapModal, setShowRecapModal] = useState(false)
  const [showRecapTarifModal, setShowRecapTarifModal] = useState(false)
  const [showGrilleFacturationModal, setShowGrilleFacturationModal] = useState(false)
  const [showFinancialDocumentModal, setShowFinancialDocumentModal] = useState(false)
  const [showDossierModal, setShowDossierModal] = useState(false)
  const [selectedDossierData, setSelectedDossierData] = useState<GrilleFacturation | null>(null)
  const [activeRegion, setActiveRegion] = useState<'ouest' | 'est' | 'sud' | 'dashboard'>('dashboard')
  const [searchTerm, setSearchTerm] = useState('')
  const [sortConfig, setSortConfig] = useState<{ key: keyof GrilleFacturation | 'validation' | 'total_achat' | 'total_vente' | 'marge' | 'pourcentage_marge'; direction: 'asc' | 'desc' } | null>(null)
  const [selectedItems, setSelectedItems] = useState<Set<number>>(new Set())
  const [searchFocused, setSearchFocused] = useState(false)
  const [selectedYear, setSelectedYear] = useState('2026')
  const [isLoading, setIsLoading] = useState(false)
  const [loadingProgress, setLoadingProgress] = useState(0)

  // Liste manuelle des années (4 avant, année actuelle, 4 après)
  const yearOptions = [
    { value: 'all', label: 'Toutes les années' },
    { value: '2022', label: 'Année: 2022' },
    { value: '2023', label: 'Année: 2023' },
    { value: '2024', label: 'Année: 2024' },
    { value: '2025', label: 'Année: 2025' },
    { value: '2026', label: 'Année: 2026' },
    { value: '2027', label: 'Année: 2027' },
    { value: '2028', label: 'Année: 2028' },
    { value: '2029', label: 'Année: 2029' },
    { value: '2030', label: 'Année: 2030' }
  ]

  const getValidationProgress = (facture: any) => {
    const validations = [
      facture.validation_commercial,
      facture.validation_operation,
      facture.validation_finances,
      facture.validation_dg
    ]
    const filledCount = validations.filter(v => v && v.trim() !== '').length
    const totalCount = validations.length
    return (filledCount / totalCount) * 100
  }

  const getValidationProgressColor = (progress: number) => {
    if (progress === 0) return '#dc3545'
    if (progress === 25) return '#ffc107'
    if (progress === 50) return '#fd7e14'
    if (progress === 75) return '#fd7e14'
    if (progress === 100) return '#28a745'
    return '#6c757d'
  }

  // Fonction pour gérer le tri
  const handleSort = (key: keyof GrilleFacturation | 'validation' | 'total_achat' | 'total_vente' | 'marge' | 'pourcentage_marge') => {
    let direction: 'asc' | 'desc' = 'asc'
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction } as any)
  }

  // Fonction pour trier les données
  const sortedFactures = React.useMemo(() => {
    let sortableItems = [...factures]
    if (sortConfig !== null) {
      sortableItems.sort((a, b) => {
        let aValue: any
        let bValue: any
        
        // Cas spéciaux pour les colonnes calculées
        if (sortConfig.key === 'validation') {
          aValue = getValidationProgress(a)
          bValue = getValidationProgress(b)
        } else if (sortConfig.key === 'total_achat') {
          aValue = calculateMontantAchat(a)
          bValue = calculateMontantAchat(b)
        } else if (sortConfig.key === 'total_vente') {
          aValue = calculateMontantVente(a)
          bValue = calculateMontantVente(b)
        } else if (sortConfig.key === 'marge') {
          aValue = calculateMontantVente(a) - calculateMontantAchat(a)
          bValue = calculateMontantVente(b) - calculateMontantAchat(b)
        } else if (sortConfig.key === 'pourcentage_marge') {
          const venteA = calculateMontantVente(a)
          const venteB = calculateMontantVente(b)
          aValue = venteA > 0 ? ((calculateMontantVente(a) - calculateMontantAchat(a)) / venteA) * 100 : 0
          bValue = venteB > 0 ? ((calculateMontantVente(b) - calculateMontantAchat(b)) / venteB) * 100 : 0
        } else {
          aValue = a[sortConfig.key as keyof GrilleFacturation]
          bValue = b[sortConfig.key as keyof GrilleFacturation]
        }
        
        if (aValue === null || aValue === undefined) return 1
        if (bValue === null || bValue === undefined) return -1
        
        if (aValue < bValue) {
          return sortConfig.direction === 'asc' ? -1 : 1
        }
        if (aValue > bValue) {
          return sortConfig.direction === 'asc' ? 1 : -1
        }
        return 0
      })
    }
    return sortableItems
  }, [factures, sortConfig])

  // Fonction pour vérifier si une grille a un dossier lié
  const hasDossier = (grille: GrilleFacturation) => {
    const result = Boolean(grille.hasfile) && grille.hasfile !== '' && grille.hasfile !== null && grille.hasfile !== undefined
    return result
  }

  // État pour gérer l'affichage du tooltip
  const [hoveredDossier, setHoveredDossier] = useState<string | null>(null)
  const [tooltipTimeout, setTooltipTimeout] = useState<NodeJS.Timeout | null>(null)

  // Fonctions pour gérer les sélections collectives
  const handleSelectAll = () => {
    const allIds = new Set(filteredFactures.map(item => item.id!))
    setSelectedItems(allIds)
  }

  const handleDeselectAll = () => {
    setSelectedItems(new Set())
  }

  const handleToggleSelection = (id: number) => {
    const newSelected = new Set(selectedItems)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedItems(newSelected)
  }

  const isAllSelected = () => {
    return filteredFactures.length > 0 && filteredFactures.every(item => selectedItems.has(item.id!))
  }

  const isPartiallySelected = () => {
    const selectedCount = filteredFactures.filter(item => selectedItems.has(item.id!)).length
    return selectedCount > 0 && selectedCount < filteredFactures.length
  }

  // Filtrage des factures (déplacé ici pour être disponible avant calculateStats)
  const filteredFactures = sortedFactures.filter(facture => {
    // Filtrage par année
    if (selectedYear !== 'all') {
      const yearFromCode = facture.code ? facture.code.substring(2, 6) : ''
      if (yearFromCode !== selectedYear) {
        return false
      }
    }
    
    // Filtrage par région - CORRECTION DÉFINITIVE
    if (activeRegion !== 'dashboard') {
      const bureauExact = facture.bureau // Garder la casse exacte
      
      // Conditions exactes
      if (activeRegion === 'ouest' && bureauExact !== 'Région Ouest') {
        return false
      }
      if (activeRegion === 'est' && bureauExact !== 'Région Est') {
        return false
      }
      if (activeRegion === 'sud' && bureauExact !== 'Région Sud') {
        return false
      }
    }
    
    // Filtrage par terme de recherche
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase()
      return (
        facture.code?.toLowerCase().includes(searchLower) ||
        facture.client?.toLowerCase().includes(searchLower) ||
        facture.service_vendu?.toLowerCase().includes(searchLower) ||
        facture.nature?.toLowerCase().includes(searchLower)
      )
    }
    return true
  })

  // Calculate dashboard statistics
  const calculateStats = () => {
    const stats = {
      total: {
        ouest: 0,
        est: 0,
        sud: 0,
        total: 0
      },
      vente: {
        ouest: 0,
        est: 0,
        sud: 0,
        total: 0
      },
      achat: {
        ouest: 0,
        est: 0,
        sud: 0,
        total: 0
      },
      marge: {
        ouest: 0,
        est: 0,
        sud: 0,
        total: 0
      }
    }

    // Utiliser les factures déjà filtrées (inclut recherche, année et région)
    filteredFactures.forEach(facture => {
      const bureauExact = facture.bureau // Garder la casse exacte
      
      // Déterminer la région avec conditions exactes
      let region: 'ouest' | 'est' | 'sud' | null = null
      if (bureauExact === 'Région Ouest') region = 'ouest'
      else if (bureauExact === 'Région Est') region = 'est'
      else if (bureauExact === 'Région Sud') region = 'sud'
      
            
      if (region && stats.total[region] !== undefined) {
        stats.total[region]++
        stats.total.total++
        
        // Calculate vente from prestations + debours TTC_VENTE
        const ventePrestations = facture.prestations?.reduce((sum, prest) => {
          return sum + parseFloat(prest.TTC_VENTE || '0')
        }, 0) || 0
        
        const venteDebours = facture.debours?.reduce((sum, debour) => {
          return sum + parseFloat(debour.TTC_VENTE || '0')
        }, 0) || 0
        
        const vente = ventePrestations + venteDebours
        
        // Calculate achat from prestations + debours TTC_ACHAT
        const achatPrestations = facture.prestations?.reduce((sum, prest) => {
          return sum + parseFloat(prest.TTC_ACHAT || '0')
        }, 0) || 0
        
        const achatDebours = facture.debours?.reduce((sum, debour) => {
          return sum + parseFloat(debour.TTC_ACHAT || '0')
        }, 0) || 0
        
        const achat = achatPrestations + achatDebours
        
        const marge = vente - achat
        
        stats.vente[region] += vente
        stats.vente.total += vente
        
        stats.achat[region] += achat
        stats.achat.total += achat
        
        stats.marge[region] += marge
        stats.marge.total += marge
        
              }
    })

    return stats
  }

  const dashboardStats = calculateStats()

  // Préparer les données pour le graphique d'évolution
  const prepareChartData = () => {
    const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
    
    // Créer la structure de base pour tous les mois de l'année
    const data = monthNames.map((month, index) => ({
      month: month,
      monthIndex: index + 1
    }))
    
    // Grouper les grilles par mois et région
    const regionData: { [key: string]: { [key: number]: number } } = {}
    
    filteredFactures.forEach(facture => {
      const date = new Date(facture.created_at || '')
      const month = date.getMonth() + 1 // 1-12
      const region = facture.bureau || 'Non spécifiée'
      
      if (!regionData[region]) {
        regionData[region] = {}
      }
      
      if (!regionData[region][month]) {
        regionData[region][month] = 0
      }
      
      regionData[region][month]++
    })
    
    // Ajouter les données de chaque région au tableau principal
    Object.keys(regionData).forEach(region => {
      data.forEach(item => {
        (item as any)[region] = regionData[region][item.monthIndex] || 0
      })
    })
    
    return data
  }

  const chartData = prepareChartData()
  
  // Extraire les régions uniques pour les lignes du graphique
  const uniqueRegions = Array.from(new Set(
    factures.map(facture => facture.bureau || 'Non spécifiée')
  ))
  
  // Couleurs pour les différentes régions
  const regionColors = [
    '#8884d8', '#82ca9d', '#ffc658', '#ff7c7c', 
    '#8dd1e1', '#d084d0', '#ffb347', '#67b7dc'
  ]

  // Fonction pour calculer le pourcentage de marge
  const calculateMargePercentage = (marge: number, vente: number) => {
    if (vente === 0) return 0
    return (marge / vente) * 100
  }

  // Fonctions pour calculer les montants
  const calculateMontantAchat = (facture: GrilleFacturation) => {
    // Calcul depuis prestations
    const totalPrestations = facture.prestations?.reduce((sum, prest) => {
      return sum + parseFloat(prest.TTC_ACHAT || '0')
    }, 0) || 0
    
    // Calcul depuis debours
    const totalDebours = facture.debours?.reduce((sum, debour) => {
      return sum + parseFloat(debour.TTC_VENTE || '0')
    }, 0) || 0
    
    const total = totalPrestations + totalDebours
    return total
  }

  const calculateMontantVente = (facture: GrilleFacturation) => {
    // Calcul depuis prestations
    const totalPrestations = facture.prestations?.reduce((sum, prest) => {
      return sum + parseFloat(prest.TTC_VENTE || '0')
    }, 0) || 0
    
    // Calcul depuis debours
    const totalDebours = facture.debours?.reduce((sum, debour) => {
      return sum + parseFloat(debour.TTC_VENTE || '0')
    }, 0) || 0
    
    const total = totalPrestations + totalDebours
    return total
  }

  // Charger les données depuis la base de données
  useEffect(() => {
    const loadFactures = async () => {
      setIsLoading(true)
      setLoadingProgress(10)
      
      try {
        setLoadingProgress(30)
        const data = await grilleFacturationService.getAllGrilles()
        setLoadingProgress(70)
        setFactures(data)
        setLoadingProgress(100)
              } catch (error) {
        console.error('Erreur lors du chargement des données:', error)
        toast.error('Erreur lors du chargement des données de facturation', 'Erreur')
      } finally {
        setTimeout(() => {
          setIsLoading(false)
          setLoadingProgress(0)
        }, 500)
      }
    }
    
    loadFactures()
  }, [])

  // Rafraîchissement en arrière-plan quand une grille est mise à jour
  useEffect(() => {
    const handleGrilleUpdated = async (data: { id: number; code: string; modifiedFields: any }) => {
            
      try {
        // Option 1: Mise à jour intelligente (plus performant)
        // Mettre à jour uniquement la grille modifiée dans la liste existante
        setFactures(prevFactures => {
          return prevFactures.map(facture => {
            if (facture.id === data.id || facture.code === data.code) {
              // Fusionner les données existantes avec les champs modifiés
              return { ...facture, ...data.modifiedFields }
            }
            return facture
          })
        })
        
        // Option 2: Rechargement complet (plus sûr mais moins performant)
        // Décommenter si vous préférez recharger toutes les données
        // const updatedFactures = await grilleFacturationService.getAllGrilles()
        // setFactures(updatedFactures)
        
        // Notification silencieuse (optionnel)
        toast.info(`Grille ${data.code} mise à jour`, 'Info')
      } catch (error) {
        console.error('Erreur lors du rafraîchissement en arrière-plan:', error)
      }
    }

    // S'abonner à l'événement
    eventBus.on('grille-updated', handleGrilleUpdated)

    // Nettoyage
    return () => {
      eventBus.off('grille-updated', handleGrilleUpdated)
    }
  }, [])

  const handleContextMenu = (e: React.MouseEvent, item: GrilleFacturation) => {
    e.preventDefault()
    setSelectedRow(item.id!.toString())
    
    const menuWidth = 180
    const menuHeight = 250
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    
    let x = e.clientX
    let y = e.clientY
    
    if (x + menuWidth > viewportWidth) {
      x = viewportWidth - menuWidth - 10
    }
    if (y + menuHeight > viewportHeight) {
      y = viewportHeight - menuHeight - 10
    }
    
    setContextMenu({ x, y, item })
  }

  const handleContextMenuAction = async (action: string, item: GrilleFacturation) => {
    switch (action) {
      case 'voirDetails':
        setSelectedFacture(item)
        setShowRecapModal(true)
        break
      case 'modifierTarif':
        setSelectedFacture(item)
        setShowRecapTarifModal(true)
        break
      case 'modifier':
        toast.info(`Modification de ${item.code} en cours...`, 'Modification')
        navigate('/nouvelle-grille', { 
          state: { 
            grilleData: item,
            isEditMode: true 
          } 
        })
        break
      case 'supprimer':
        if (window.confirm(`Êtes-vous sûr de vouloir supprimer la grille ${item.code} ?\nCette action est irréversible.`)) {
          try {
            await grilleFacturationService.deleteGrille(item.id!)
            toast.success(`Suppression de ${item.code} effectuée`, 'Suppression')
            setFactures(prev => prev.filter(f => f.id !== item.id))
          } catch (error) {
            toast.error('Erreur lors de la suppression', 'Erreur')
          }
        }
        break
      case 'pdf':
        setSelectedFacture(item)
        setShowGrilleFacturationModal(true)
        break
      case 'ouvrirDossier':
        if (getValidationProgress(item) === 100) {
          setSelectedDossierData(item)
          setShowDossierModal(true)
          // TODO: Si le dossier n'existe pas encore, générer automatiquement le numéro de dossier
          // La logique de génération sera implémentée dans DossierModal
        } else {
          toast.warning('Ce dossier doit être validé à tous les niveaux avant d\'être ouvert', 'Validation requise')
        }
        break
    }
    setContextMenu({ x: 0, y: 0, item: null })
  }

  // Vérifier si toutes les validations sont complètes
  const isFullyValidated = (item: GrilleFacturation) => {
    // Vérifier si toutes les validations ont la valeur 'validé'
    const validations = ['validation_commercial', 'validation_operation', 'validation_finances', 'validation_dg']
    return validations.every(validation => {
      const value = item[validation as keyof GrilleFacturation]
      return value === 'validé'
    })
  }

  const handleRefresh = async () => {
    setIsLoading(true)
    setLoadingProgress(10)
    
    try {
      setLoadingProgress(30)
      const data = await grilleFacturationService.getAllGrilles()
      setLoadingProgress(70)
      setFactures(data)
      
      // Mettre à jour la grille sélectionnée avec les nouvelles données si elle existe
      if (selectedFacture) {
        const updatedSelectedFacture = data.find(facture => facture.id === selectedFacture.id)
        if (updatedSelectedFacture) {
          setSelectedFacture(updatedSelectedFacture)
        }
      }
      
      setLoadingProgress(100)
    } catch (error) {
      console.error('Erreur lors du rafraîchissement des données:', error)
      toast.error('Erreur lors du rafraîchissement des données', 'Erreur')
    } finally {
      setTimeout(() => {
        setIsLoading(false)
        setLoadingProgress(0)
      }, 500)
    }
  }

  const formatDate = (dateString?: string) => {
    if (!dateString) return '-'
    return new Date(dateString).toLocaleDateString('fr-FR')
  }

  const getValidationColor = (validation?: string | null) => {
    switch (validation) {
      case 'validé': return '#28a745'
      case 'en attente': return '#ffc107'
      case 'rejeté': return '#dc3545'
      default: return '#6c757d'
    }
  }

  const getValidationText = (validation?: string | null) => {
    switch (validation) {
      case 'validé': return 'Validé'
      case 'en attente': return 'En attente'
      case 'rejeté': return 'Rejeté'
      default: return 'Non défini'
    }
  }

  const getValidationTooltip = (facture: any) => {
    const validations = [
      { name: 'Commercial', field: facture.validation_commercial },
      { name: 'Opération', field: facture.validation_operation },
      { name: 'Finance', field: facture.validation_finances },
      { name: 'DG', field: facture.validation_dg }
    ]
    
    const signedValidations = validations
      .filter(v => v.field && v.field.trim() !== '')
      .map(v => v.name)
    
    if (signedValidations.length === 0) {
      return 'Aucune validation'
    }
    
    return signedValidations.join(', ')
  }

  const handleTooltipShow = (e: React.MouseEvent, facture: any) => {
    const rect = e.currentTarget.getBoundingClientRect()
    setTooltip({
      show: true,
      text: getValidationTooltip(facture),
      x: rect.left + rect.width / 2,
      y: rect.top - 10
    })
  }

  const handleTooltipHide = () => {
    setTooltip({ show: false, text: '', x: 0, y: 0 })
  }

  useEffect(() => {
    const handleGlobalClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      if (!target.closest('.context-menu')) {
        setContextMenu({ x: 0, y: 0, item: null })
        setSelectedRow(null)
      }
    }

    document.addEventListener('click', handleGlobalClick)
    return () => document.removeEventListener('click', handleGlobalClick)
  }, [])

  return (
    <>
      <ProgressBar 
        isLoading={isLoading} 
        progress={loadingProgress} 
        color="#8B0000"
        height={4}
      />
      <div className="facturation-container" style={{ padding: '20px', backgroundColor: '#f8f9fa', minHeight: '100vh' }}>
        
        {/* Bloc sticky fixe - Header, recherche, filtres et onglets */}
        <div style={{ 
          position: 'sticky', 
          top: '0', 
          backgroundColor: '#f8f9fa', 
          zIndex: 100, 
          paddingBottom: '20px',
          marginBottom: '30px'
        }}>
          <div className="header-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h1 style={{ margin: 0, color: '#2c3e50', fontSize: '28px', fontWeight: '600' }}>
                Grille de Facturation
              </h1>
              
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <div style={{ position: 'relative', maxWidth: '400px', flex: 1 }}>
              <input
                type="text"
                placeholder="Rechercher..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
                style={{
                  width: '100%',
                  padding: '10px 16px 10px 44px',
                  border: '2px solid #e9ecef',
                  borderRadius: '8px',
                  fontSize: '14px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease',
                  borderColor: searchFocused ? '#007bff' : '#e9ecef'
                }}
              />
              <i 
                className="fas fa-search" 
                style={{ 
                  position: 'absolute', 
                  left: '16px', 
                  top: '50%', 
                  transform: 'translateY(-50%)',
                  color: '#6c757d'
                }}
              />
              {searchTerm && (
                <i 
                  className="fas fa-times" 
                  onClick={() => setSearchTerm('')}
                  style={{ 
                    position: 'absolute', 
                    right: '16px', 
                    top: '50%', 
                    transform: 'translateY(-50%)',
                    color: '#6c757d',
                    cursor: 'pointer',
                    fontSize: '12px',
                    padding: '4px',
                    borderRadius: '50%',
                    backgroundColor: '#f8f9fa',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#e9ecef'
                    e.currentTarget.style.color = '#495057'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#f8f9fa'
                    e.currentTarget.style.color = '#6c757d'
                  }}
                />
              )}
            </div>
              <button
                style={{
                  background: isLoading 
                    ? 'linear-gradient(135deg, #6c757d, #5a6268)' 
                    : 'linear-gradient(135deg, #6c757d, #5a6268)',
                  color: 'white',
                  border: 'none',
                  padding: '10px 16px',
                  borderRadius: '8px',
                  cursor: isLoading ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  opacity: isLoading ? 0.7 : 1,
                  transition: 'all 0.2s ease',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}
                onClick={handleRefresh}
                disabled={isLoading}
                onMouseEnter={(e) => {
                  if (!isLoading) {
                    e.currentTarget.style.background = 'linear-gradient(135deg, #5a6268, #495057)'
                    e.currentTarget.style.transform = 'translateY(-1px)'
                    e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.15)'
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isLoading) {
                    e.currentTarget.style.background = 'linear-gradient(135deg, #6c757d, #5a6268)'
                    e.currentTarget.style.transform = 'translateY(0)'
                    e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)'
                  }
                }}
              >
                <i className={`fas ${isLoading ? 'fa-spinner fa-spin' : 'fa-sync-alt'}`}></i>
                {isLoading ? 'Chargement...' : 'Actualiser'}
              </button>
                            
              <button
                style={{
                  background: 'linear-gradient(135deg, #6c757d, #5a6268)',
                  color: 'white',
                  border: 'none',
                  padding: '10px 16px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  display: 'none',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s ease',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'linear-gradient(135deg, #5a6268, #495057)'
                  e.currentTarget.style.transform = 'translateY(-1px)'
                  e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.15)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'linear-gradient(135deg, #6c757d, #5a6268)'
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)'
                }}
              >
                <i className="fas fa-filter"></i>
                Filtres
              </button>
              
              <button
                style={{
                  background: 'linear-gradient(135deg, #28a745, #218838)',
                  color: 'white',
                  border: 'none',
                  padding: '10px 16px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s ease',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}
                onClick={() => navigate('/nouvelle-grille')}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'linear-gradient(135deg, #218838, #1e7e34)'
                  e.currentTarget.style.transform = 'translateY(-1px)'
                  e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.15)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'linear-gradient(135deg, #28a745, #218838)'
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)'
                }}
              >
                <i className="fas fa-plus"></i>
                Nouvelle Grille
              </button>
              
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                style={{
                  padding: '10px 16px',
                  border: '2px solid #e9ecef',
                  borderRadius: '8px',
                  fontSize: '14px',
                  outline: 'none',
                  backgroundColor: 'white'
                }}
              >
                {yearOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

          </div>

          <Tabs
            tabs={[
              { id: 'dashboard', label: 'Dashboard', icon: 'fas fa-tachometer-alt' },
              { id: 'ouest', label: 'Région Ouest', icon: 'fas fa-compass' },
              { id: 'est', label: 'Région Est', icon: 'fas fa-compass' },
              { id: 'sud', label: 'Région Sud', icon: 'fas fa-compass' }
            ]}
            activeTab={activeRegion}
            onTabChange={(tabId) => setActiveRegion(tabId as any)}
            style={{ marginBottom: '20px' }}
          />
          </div>
        </div>
        {/* Dashboard Content */}
        {activeRegion === 'dashboard' ? (
          <div>

            <div className="dashboard-cards" style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', 
            gap: '20px', 
            marginBottom: '30px' 
          }}>
              {/* Total Grille Card */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '24px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              borderLeft: '4px solid #007bff',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)'
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
            }}>
              <div style={{ fontSize: '32px', fontWeight: '700', color: '#2c3e50', marginBottom: '8px' }}>
                {dashboardStats.total.total}
              </div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#495057', marginBottom: '16px' }}>
                Total Grille
              </div>
              <div style={{ display: 'grid', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#6c757d' }}>
                  <span>Région Ouest:</span>
                  <span style={{ fontWeight: '500', color: '#495057' }}>{dashboardStats.total.ouest}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#6c757d' }}>
                  <span>Région Est:</span>
                  <span style={{ fontWeight: '500', color: '#495057' }}>{dashboardStats.total.est}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#6c757d' }}>
                  <span>Région Sud:</span>
                  <span style={{ fontWeight: '500', color: '#495057' }}>{dashboardStats.total.sud}</span>
                </div>
              </div>
            </div>

            {/* Vente Card */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '24px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              borderLeft: '4px solid #28a745',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)'
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
            }}>
              <div style={{ fontSize: '32px', fontWeight: '700', color: '#28a745', marginBottom: '8px' }}>
                ${formatNumber(dashboardStats.vente.total)}
              </div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#495057', marginBottom: '16px' }}>
                Vente
              </div>
              <div style={{ display: 'grid', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#6c757d' }}>
                  <span>Région Ouest:</span>
                  <span style={{ fontWeight: '500', color: '#495057' }}>${formatNumber(dashboardStats.vente.ouest)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#6c757d' }}>
                  <span>Région Est:</span>
                  <span style={{ fontWeight: '500', color: '#495057' }}>${formatNumber(dashboardStats.vente.est)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#6c757d' }}>
                  <span>Région Sud:</span>
                  <span style={{ fontWeight: '500', color: '#495057' }}>${formatNumber(dashboardStats.vente.sud)}</span>
                </div>
              </div>
            </div>

            {/* Achat Card */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '24px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              borderLeft: '4px solid #ffc107',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)'
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
            }}>
              <div style={{ fontSize: '32px', fontWeight: '700', color: '#ffc107', marginBottom: '8px' }}>
                ${formatNumber(dashboardStats.achat.total)}
              </div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#495057', marginBottom: '16px' }}>
                Achat
              </div>
              <div style={{ display: 'grid', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#6c757d' }}>
                  <span>Région Ouest:</span>
                  <span style={{ fontWeight: '500', color: '#495057' }}>${formatNumber(dashboardStats.achat.ouest)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#6c757d' }}>
                  <span>Région Est:</span>
                  <span style={{ fontWeight: '500', color: '#495057' }}>${formatNumber(dashboardStats.achat.est)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#6c757d' }}>
                  <span>Région Sud:</span>
                  <span style={{ fontWeight: '500', color: '#495057' }}>${formatNumber(dashboardStats.achat.sud)}</span>
                </div>
              </div>
            </div>

            {/* Marge Card */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '24px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              borderLeft: '4px solid #dc3545',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)'
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
            }}>
              <div style={{ fontSize: '32px', fontWeight: '700', color: '#dc3545', marginBottom: '8px' }}>
                ${formatNumber(dashboardStats.marge.total)} <span style={{ fontSize: '14px', fontWeight: '400', color: '#6c757d' }}>({calculateMargePercentage(dashboardStats.marge.total, dashboardStats.vente.total).toFixed(1)}%)</span>
              </div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#495057', marginBottom: '16px' }}>
                Marge
              </div>
              <div style={{ display: 'grid', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#6c757d' }}>
                  <span>Région Ouest:</span>
                  <span style={{ fontWeight: '500', color: '#495057' }}>
                    ${formatNumber(dashboardStats.marge.ouest)} <span style={{ fontSize: '11px', fontWeight: '400', color: '#6c757d' }}>({calculateMargePercentage(dashboardStats.marge.ouest, dashboardStats.vente.ouest).toFixed(1)}%)</span>
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#6c757d' }}>
                  <span>Région Est:</span>
                  <span style={{ fontWeight: '500', color: '#495057' }}>
                    ${formatNumber(dashboardStats.marge.est)} <span style={{ fontSize: '11px', fontWeight: '400', color: '#6c757d' }}>({calculateMargePercentage(dashboardStats.marge.est, dashboardStats.vente.est).toFixed(1)}%)</span>
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#6c757d' }}>
                  <span>Région Sud:</span>
                  <span style={{ fontWeight: '500', color: '#495057' }}>
                    ${formatNumber(dashboardStats.marge.sud)} <span style={{ fontSize: '11px', fontWeight: '400', color: '#6c757d' }}>({calculateMargePercentage(dashboardStats.marge.sud, dashboardStats.vente.sud).toFixed(1)}%)</span>
                  </span>
                </div>
              </div>
            </div>
            
            </div> 

            {/* Graphique d'évolution des grilles par région */}
            <div style={{ 
              background: 'white', 
              padding: '24px', 
              borderRadius: '12px', 
              marginTop: '24px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.08)'
            }}>
              <h3 style={{ 
                margin: '0 0 24px 0', 
                color: '#2c3e50', 
                fontSize: '20px',
                fontWeight: '600'
              }}>
                Évolution des grilles par région - {selectedYear === 'all' ? 'Toutes années' : selectedYear}
              </h3>
              
              <ResponsiveContainer width="100%" height={350}>
                <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis 
                    dataKey="month" 
                    tick={{ fontSize: 12 }}
                    stroke="#666"
                  />
                  <YAxis 
                    tick={{ fontSize: 12 }}
                    stroke="#666"
                    label={{ value: 'Nombre de grilles', angle: -90, position: 'insideLeft' }}
                    allowDecimals={false}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #ddd',
                      borderRadius: '6px'
                    }}
                  />
                  <Legend 
                    wrapperStyle={{ paddingTop: '20px' }}
                  />
                  {uniqueRegions.map((region, index) => (
                    <Line
                      key={region}
                      type="monotone"
                      dataKey={region}
                      stroke={regionColors[index % regionColors.length]}
                      strokeWidth={2}
                      dot={{ fill: regionColors[index % regionColors.length], strokeWidth: 2, r: 4 }}
                      activeDot={{ r: 6 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <>
            {/* Region-specific cards */}
            <div className="region-cards" style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', 
              gap: '20px', 
              marginBottom: '30px' 
            }}>
              {/* Total Grille Card */}
              <div style={{
                backgroundColor: 'white',
                borderRadius: '12px',
                padding: '20px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                borderLeft: '4px solid #007bff',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)'
                e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)'
                e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
              }}>
                <div style={{ fontSize: '28px', fontWeight: '700', color: '#2c3e50', marginBottom: '6px' }}>
                  {activeRegion === 'ouest' ? dashboardStats.total.ouest : 
                   activeRegion === 'est' ? dashboardStats.total.est : 
                   dashboardStats.total.sud}
                </div>
                <div style={{ fontSize: '15px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
                  Total Grille
                </div>
                <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500' }}>
                  {activeRegion === 'ouest' ? 'Région Ouest' : 
                   activeRegion === 'est' ? 'Région Est' : 
                   'Région Sud'}
                </div>
              </div>

              {/* Vente Card */}
              <div style={{
                backgroundColor: 'white',
                borderRadius: '12px',
                padding: '20px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                borderLeft: '4px solid #28a745',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)'
                e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)'
                e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
              }}>
                <div style={{ fontSize: '28px', fontWeight: '700', color: '#28a745', marginBottom: '6px' }}>
                  ${formatNumber(activeRegion === 'ouest' ? dashboardStats.vente.ouest : 
                      activeRegion === 'est' ? dashboardStats.vente.est : 
                      dashboardStats.vente.sud)}
                </div>
                <div style={{ fontSize: '15px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
                  Vente
                </div>
                <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500' }}>
                  {activeRegion === 'ouest' ? 'Région Ouest' : 
                   activeRegion === 'est' ? 'Région Est' : 
                   'Région Sud'}
                </div>
              </div>

              {/* Achat Card */}
              <div style={{
                backgroundColor: 'white',
                borderRadius: '12px',
                padding: '20px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                borderLeft: '4px solid #ffc107',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)'
                e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)'
                e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
              }}>
                <div style={{ fontSize: '28px', fontWeight: '700', color: '#ffc107', marginBottom: '6px' }}>
                  ${formatNumber(activeRegion === 'ouest' ? dashboardStats.achat.ouest : 
                      activeRegion === 'est' ? dashboardStats.achat.est : 
                      dashboardStats.achat.sud)}
                </div>
                <div style={{ fontSize: '15px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
                  Achat
                </div>
                <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500' }}>
                  {activeRegion === 'ouest' ? 'Région Ouest' : 
                   activeRegion === 'est' ? 'Région Est' : 
                   'Région Sud'}
                </div>
              </div>

              {/* Marge Card */}
              <div style={{
                backgroundColor: 'white',
                borderRadius: '12px',
                padding: '20px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                borderLeft: '4px solid #dc3545',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)'
                e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)'
                e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
              }}>
                <div style={{ fontSize: '28px', fontWeight: '700', color: '#dc3545', marginBottom: '6px' }}>
                  {(() => {
                    const regionMarge = activeRegion === 'ouest' ? dashboardStats.marge.ouest : 
                                      activeRegion === 'est' ? dashboardStats.marge.est : 
                                      dashboardStats.marge.sud
                    const regionVente = activeRegion === 'ouest' ? dashboardStats.vente.ouest : 
                                      activeRegion === 'est' ? dashboardStats.vente.est : 
                                      dashboardStats.vente.sud
                    const percentage = calculateMargePercentage(regionMarge, regionVente)
                    return (
                      <>
                        ${formatNumber(regionMarge)} <span style={{ fontSize: '12px', fontWeight: '400', color: '#6c757d' }}>({percentage.toFixed(1)}%)</span>
                      </>
                    )
                  })()}
                </div>
                <div style={{ fontSize: '15px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
                  Marge
                </div>
                <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500' }}>
                  {activeRegion === 'ouest' ? 'Région Ouest' : 
                   activeRegion === 'est' ? 'Région Est' : 
                   'Région Sud'}
                </div>
              </div>
            </div>

            <div className="table-section">
              {filteredFactures.length > 0 ? (
                <div style={{ 
                  backgroundColor: 'white', 
                  borderRadius: '12px', 
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                  overflow: 'hidden'
                }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f8f9fa', borderBottom: '2px solid #e9ecef' }}>
                        <th 
                          style={{ 
                            padding: '16px', 
                            textAlign: 'left', 
                            fontWeight: '600', 
                            color: '#495057',
                            cursor: 'pointer',
                            userSelect: 'none'
                          }}
                          onClick={() => handleSort('code')}
                        >
                          Code 
                          <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>
                            {sortConfig?.key === 'code' ? (
                              sortConfig.direction === 'asc' ? '▲' : '▼'
                            ) : '⇅'}
                          </span>
                        </th>
                        <th 
                          style={{ 
                            padding: '16px', 
                            textAlign: 'left', 
                            fontWeight: '600', 
                            color: '#495057',
                            cursor: 'pointer',
                            userSelect: 'none'
                          }}
                          onClick={() => handleSort('client')}
                        >
                          Client 
                          <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>
                            {sortConfig?.key === 'client' ? (
                              sortConfig.direction === 'asc' ? '▲' : '▼'
                            ) : '⇅'}
                          </span>
                        </th>
                        <th 
                          style={{ 
                            padding: '16px', 
                            textAlign: 'left', 
                            fontWeight: '600', 
                            color: '#495057',
                            cursor: 'pointer',
                            userSelect: 'none'
                          }}
                          onClick={() => handleSort('service_vendu')}
                        >
                          Service 
                          <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>
                            {sortConfig?.key === 'service_vendu' ? (
                              sortConfig.direction === 'asc' ? '▲' : '▼'
                            ) : '⇅'}
                          </span>
                        </th>
                        <th 
                          style={{ 
                            padding: '16px', 
                            textAlign: 'left', 
                            fontWeight: '600', 
                            color: '#495057',
                            cursor: 'pointer',
                            userSelect: 'none'
                          }}
                          onClick={() => handleSort('total_achat')}
                        >
                          Montant Achat 
                          <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>
                            {sortConfig?.key === 'total_achat' ? (
                              sortConfig.direction === 'asc' ? '▲' : '▼'
                            ) : '⇅'}
                          </span>
                        </th>
                        <th 
                          style={{ 
                            padding: '16px', 
                            textAlign: 'left', 
                            fontWeight: '600', 
                            color: '#495057',
                            cursor: 'pointer',
                            userSelect: 'none'
                          }}
                          onClick={() => handleSort('total_vente')}
                        >
                          Montant Vente 
                          <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>
                            {sortConfig?.key === 'total_vente' ? (
                              sortConfig.direction === 'asc' ? '▲' : '▼'
                            ) : '⇅'}
                          </span>
                        </th>
                        <th 
                          style={{ 
                            padding: '16px', 
                            textAlign: 'left', 
                            fontWeight: '600', 
                            color: '#495057',
                            cursor: 'pointer',
                            userSelect: 'none'
                          }}
                          onClick={() => handleSort('marge')}
                        >
                          Marge 
                          <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>
                            {sortConfig?.key === 'marge' ? (
                              sortConfig.direction === 'asc' ? '▲' : '▼'
                            ) : '⇅'}
                          </span>
                        </th>
                        <th 
                          style={{ 
                            padding: '16px', 
                            textAlign: 'left', 
                            fontWeight: '600', 
                            color: '#495057',
                            cursor: 'pointer',
                            userSelect: 'none'
                          }}
                          onClick={() => handleSort('pourcentage_marge')}
                        >
                          % Marge 
                          <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>
                            {sortConfig?.key === 'pourcentage_marge' ? (
                              sortConfig.direction === 'asc' ? '▲' : '▼'
                            ) : '⇅'}
                          </span>
                        </th>
                        <th 
                          style={{ 
                            padding: '16px', 
                            textAlign: 'left', 
                            fontWeight: '600', 
                            color: '#495057',
                            cursor: 'pointer',
                            userSelect: 'none'
                          }}
                          onClick={() => handleSort('created_at')}
                        >
                          Date 
                          <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>
                            {sortConfig?.key === 'created_at' ? (
                              sortConfig.direction === 'asc' ? '▲' : '▼'
                            ) : '⇅'}
                          </span>
                        </th>
                        <th 
                          style={{ 
                            padding: '16px', 
                            textAlign: 'center', 
                            fontWeight: '600', 
                            color: '#495057',
                            width: '80px'
                          }}
                        >
                          Dossier
                        </th>
                        <th 
                          style={{ 
                            padding: '16px', 
                            textAlign: 'left', 
                            fontWeight: '600', 
                            color: '#495057',
                            cursor: 'pointer',
                            userSelect: 'none'
                          }}
                          onClick={() => handleSort('validation')}
                        >
                          Validation 
                          <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>
                            {sortConfig?.key === 'validation' ? (
                              sortConfig.direction === 'asc' ? '▲' : '▼'
                            ) : '⇅'}
                          </span>
                        </th>
                        <th style={{ 
                          padding: '0px', 
                          textAlign: 'center', 
                          fontWeight: '600', 
                          color: '#495057',
                          borderLeft: '0px solid #e9ecef',
                          width: '40px',
                          minWidth: '40px',
                          maxWidth: '40px'
                        }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                            <input
                              type="checkbox"
                              checked={isAllSelected()}
                              onChange={(e) => e.target.checked ? handleSelectAll() : handleDeselectAll()}
                              style={{ 
                                width: '14px', 
                                height: '14px',
                                cursor: 'pointer'
                              }}
                            />
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFactures.map((facture) => (
                        <tr 
                          key={facture.id}
                          className={selectedRow === facture.id?.toString() ? 'selected' : ''}
                          onContextMenu={(e) => handleContextMenu(e, facture)}
                          style={{ 
                            cursor: 'context-menu',
                            borderBottom: '1px solid #e9ecef',
                            backgroundColor: selectedRow === facture.id?.toString() ? '#e3f2fd' : 'white'
                          }}
                          onMouseEnter={(e) => {
                            if (selectedRow !== facture.id?.toString()) {
                              e.currentTarget.style.backgroundColor = '#f8f9fa'
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (selectedRow !== facture.id?.toString()) {
                              e.currentTarget.style.backgroundColor = 'white'
                            }
                          }}
                        >
                          <td style={{ 
    padding: '16px', 
    fontWeight: '500',
    position: 'relative',
    borderLeft: `4px solid ${getValidationProgressColor(getValidationProgress(facture))}`
  }}>
    <span 
      style={{ 
        cursor: 'pointer',
        color: '#000000'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.textDecoration = 'underline'
        e.currentTarget.style.textDecorationColor = '#007bff'
        e.currentTarget.style.textDecorationThickness = '1px'
        e.currentTarget.style.textUnderlineOffset = '2px'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.textDecoration = 'none'
      }}
      onClick={() => {
        setSelectedFacture(facture)
        setShowRecapModal(true)
      }}
    >
      {facture.code}
    </span>
  </td>
                          <td style={{ padding: '16px' }}>{facture.client}</td>
                          <td style={{ padding: '16px' }}>{facture.service_vendu}</td>
                          <td style={{ padding: '16px', fontWeight: '500', color: '#dc3545' }}>
                            ${formatNumber(calculateMontantAchat(facture))}
                          </td>
                          <td style={{ padding: '16px', fontWeight: '500', color: '#28a745' }}>
                            ${formatNumber(calculateMontantVente(facture))}
                          </td>
                          <td style={{ padding: '16px', fontWeight: '500', color: '#007bff' }}>
                            ${formatNumber(calculateMontantVente(facture) - calculateMontantAchat(facture))}
                          </td>
                          <td style={{ padding: '16px', fontWeight: '500', color: '#6c757d' }}>
                            {calculateMontantVente(facture) > 0 
                              ? ((calculateMontantVente(facture) - calculateMontantAchat(facture)) / calculateMontantVente(facture) * 100).toFixed(1) + '%'
                              : '0%'
                            }
                          </td>
                          <td style={{ padding: '16px' }}>{formatDate(facture.created_at)}</td>
                          <td style={{ padding: '16px', textAlign: 'center' }}>
                            {/* Icône dossier - conditionnel */}
                            {hasDossier(facture) ? (
                              <div style={{ position: 'relative', display: 'inline-block' }}>
                                <i 
                                  className="fas fa-folder" 
                                  style={{ 
                                    color: '#ffc107', 
                                    fontSize: '16px',
                                    cursor: 'pointer'
                                  }}
                                  title="Dossier disponible"
                                  onMouseEnter={(e) => {
                                    e.stopPropagation()
                                    // Annuler le timeout de masquage s'il existe
                                    if (tooltipTimeout) {
                                      clearTimeout(tooltipTimeout)
                                      setTooltipTimeout(null)
                                    }
                                    setHoveredDossier(facture.hasfile || null)
                                  }}
                                  onMouseLeave={(e) => {
                                    e.stopPropagation()
                                    // Ajouter un délai avant de masquer le tooltip
                                    const timeout = setTimeout(() => {
                                      setHoveredDossier(null)
                                      setTooltipTimeout(null)
                                    }, 300) // 300ms de délai
                                    setTooltipTimeout(timeout)
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    // Trouver le dossier correspondant et l'ouvrir
                                    const dossier = dossiers.find(d => 
                                      d["Numéro de grille"] === facture.code || 
                                      d.numero_grille === facture.code
                                    )
                                    if (dossier) {
                                      setSelectedDossierData(facture)
                                      setShowDossierModal(true)
                                    }
                                  }}
                                />
                                {/* Tooltip personnalisé */}
                                {hoveredDossier === facture.hasfile && (
                                  <div 
                                    style={{
                                      position: 'absolute',
                                      top: '-30px',
                                      left: '50%',
                                      transform: 'translateX(-50%)',
                                      backgroundColor: '#333',
                                      color: 'white',
                                      padding: '4px 8px',
                                      borderRadius: '4px',
                                      fontSize: '12px',
                                      whiteSpace: 'nowrap',
                                      zIndex: 1000,
                                      boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px'
                                    }}
                                    onMouseEnter={() => {
                                      // Garder le tooltip visible quand on survole le tooltip
                                      if (tooltipTimeout) {
                                        clearTimeout(tooltipTimeout)
                                        setTooltipTimeout(null)
                                      }
                                    }}
                                    onMouseLeave={() => {
                                      // Masquer le tooltip avec un délai quand on quitte le tooltip
                                      const timeout = setTimeout(() => {
                                        setHoveredDossier(null)
                                        setTooltipTimeout(null)
                                      }, 100)
                                      setTooltipTimeout(timeout)
                                    }}
                                  >
                                    <span>Dossier: {facture.hasfile}</span>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        navigator.clipboard.writeText(facture.hasfile || '')
                                        toast.success('Numéro de dossier copié!', 'Succès')
                                      }}
                                      style={{
                                        backgroundColor: 'transparent',
                                        border: '1px solid white',
                                        color: 'white',
                                        borderRadius: '3px',
                                        padding: '2px 6px',
                                        fontSize: '10px',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s ease'
                                      }}
                                      onMouseEnter={(e) => {
                                        e.currentTarget.style.backgroundColor = 'white'
                                        e.currentTarget.style.color = '#333'
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.backgroundColor = 'transparent'
                                        e.currentTarget.style.color = 'white'
                                      }}
                                      title="Copier le numéro"
                                    >
                                      <i className="fas fa-copy" style={{ fontSize: '10px' }} />
                                    </button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <i 
                                className="fas fa-folder-open" 
                                style={{ 
                                  color: '#6c757d', 
                                  fontSize: '16px',
                                  opacity: 0.5,
                                  cursor: 'pointer'
                                }}
                                title="Aucun dossier - Cliquer pour générer"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  // Ouvrir le modal et générer le numéro de dossier
                                  if (getValidationProgress(facture) === 100) {
                                    setSelectedDossierData(facture)
                                    setShowDossierModal(true)
                                    // TODO: Ajouter la logique de génération automatique du numéro de dossier
                                  } else {
                                    toast.warning('Ce dossier doit être validé à tous les niveaux avant d\'être ouvert', 'Validation requise')
                                  }
                                }}
                              />
                            )}
                          </td>
                          <td style={{ padding: '16px' }}>
                            <div style={{ width: '100%', maxWidth: '80px', position: 'relative' }}>
                              <div style={{
                                width: '100%',
                                height: '20px',
                                backgroundColor: '#e9ecef',
                                borderRadius: '10px',
                                overflow: 'hidden',
                                position: 'relative',
                                cursor: 'pointer'
                              }}
                              onMouseEnter={(e) => handleTooltipShow(e, facture)}
                              onMouseLeave={handleTooltipHide}
                              >
                                <div style={{
                                  width: `${getValidationProgress(facture)}%`,
                                  height: '100%',
                                  backgroundColor: getValidationProgressColor(getValidationProgress(facture)),
                                  transition: 'width 0.3s ease',
                                  borderRadius: '10px'
                                }} />
                                <span style={{
                                  position: 'absolute',
                                  top: '50%',
                                  left: '50%',
                                  transform: 'translate(-50%, -50%)',
                                  fontSize: '11px',
                                  fontWeight: '600',
                                  color: getValidationProgress(facture) > 50 ? 'white' : '#495057',
                                  pointerEvents: 'none'
                                }}>
                                  {Math.round(getValidationProgress(facture))}%
                                </span>
                              </div>
                            </div>
                          </td>
                          <td style={{ 
                            padding: '8px', 
                            textAlign: 'center',
                            borderLeft: '1px solid #e9ecef',
                            width: '40px',
                            minWidth: '40px',
                            maxWidth: '40px'
                          }}>
                            <input
                              type="checkbox"
                              checked={selectedItems.has(facture.id!)}
                              onChange={() => handleToggleSelection(facture.id!)}
                              style={{ 
                                width: '14px', 
                                height: '14px',
                                cursor: 'pointer'
                              }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
              <div style={{ 
                textAlign: 'center', 
                padding: '60px 20px',
                backgroundColor: 'white',
                borderRadius: '12px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
              }}>
                <i className="fas fa-inbox" style={{ 
                  marginRight: '10px', 
                  fontSize: '48px',
                  color: '#6c757d',
                  marginBottom: '16px'
                }} />
                <div style={{ color: '#6c757d', fontSize: '18px' }}>
                  {searchTerm ? 'Aucune donnée trouvée pour votre recherche' : 'Aucune donnée disponible'}
                </div>
                {!searchTerm && (
                  <button
                    onClick={() => navigate('/nouvelle-grille')}
                    style={{
                      marginTop: '20px',
                      background: 'linear-gradient(135deg, #dc3545 0%, #c82333 50%, #bd2130 100%)',
                      color: 'white',
                      border: 'none',
                      padding: '12px 24px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: '600',
                      transition: 'all 0.3s ease',
                      boxShadow: '0 2px 4px rgba(220, 53, 69, 0.3)'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-2px)'
                      e.currentTarget.style.boxShadow = '0 4px 8px rgba(220, 53, 69, 0.4)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)'
                      e.currentTarget.style.boxShadow = '0 2px 4px rgba(220, 53, 69, 0.3)'
                    }}
                  >
                    <i className="fas fa-plus" style={{ marginRight: '8px' }} />
                    Créer une nouvelle grille
                  </button>
                )}
              </div>
              )}
            </div>
          </>
        )}
        
        {/* Context Menu */}
        {contextMenu.item && (
          <div
            className="context-menu"
            style={{
              position: 'fixed',
              left: contextMenu.x,
              top: contextMenu.y,
              backgroundColor: 'white',
              border: '1px solid #e9ecef',
              borderRadius: '8px',
              boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
              zIndex: 1000,
              minWidth: '200px',
              padding: '0',
              overflow: 'hidden'
            }}
          >
            {/* Header avec numéro de grille */}
            <div
              style={{
                padding: '12px 16px',
                backgroundColor: '#f8f9fa',
                borderBottom: '1px solid #e9ecef',
                fontWeight: '600',
                fontSize: '14px',
                color: '#2c3e50',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <i className="fas fa-file-invoice" style={{ color: '#6c757d' }} />
              Grille {contextMenu.item.code}
            </div>
            
            
            {/* Actions */}
            <div
              style={{
                padding: '12px 16px',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#495057',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                border: 'none',
                backgroundColor: 'transparent'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f8f9fa'
                e.currentTarget.style.transform = 'translateX(4px)'
                e.currentTarget.style.borderLeft = '3px solid #007bff'
                e.currentTarget.style.paddingLeft = '13px'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent'
                e.currentTarget.style.transform = 'translateX(0)'
                e.currentTarget.style.borderLeft = 'none'
                e.currentTarget.style.paddingLeft = '16px'
              }}
              onClick={() => handleContextMenuAction('voirDetails', contextMenu.item!)}
            >
              <i className="fas fa-eye" style={{ width: '16px', color: '#6c757d' }} />
              Voir les détails
            </div>
            
            {/* PDF */}
            <div
              style={{
                padding: '12px 16px',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#495057',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                border: 'none',
                backgroundColor: 'transparent'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f8f9fa'
                e.currentTarget.style.transform = 'translateX(4px)'
                e.currentTarget.style.borderLeft = '3px solid #6c757d'
                e.currentTarget.style.paddingLeft = '13px'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent'
                e.currentTarget.style.transform = 'translateX(0)'
                e.currentTarget.style.borderLeft = 'none'
                e.currentTarget.style.paddingLeft = '16px'
              }}
              onClick={() => handleContextMenuAction('pdf', contextMenu.item!)}
            >
              <i className="fas fa-file-pdf" style={{ width: '16px', color: '#6c757d' }} />
              PDF
            </div>
                        <div
              style={{
                padding: '12px 16px',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#495057',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                border: 'none',
                backgroundColor: 'transparent'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f8f9fa'
                e.currentTarget.style.transform = 'translateX(4px)'
                e.currentTarget.style.borderLeft = '3px solid #dc3545'
                e.currentTarget.style.paddingLeft = '13px'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent'
                e.currentTarget.style.transform = 'translateX(0)'
                e.currentTarget.style.borderLeft = 'none'
                e.currentTarget.style.paddingLeft = '16px'
              }}
              onClick={() => handleContextMenuAction('supprimer', contextMenu.item!)}
            >
              <i className="fas fa-trash" style={{ width: '16px', color: '#6c757d' }} />
              Supprimer
            </div>
            {/* Ouvrir le dossier - seulement si la validation est à 100% */}
            {contextMenu.item && getValidationProgress(contextMenu.item) === 100 && (
            <div
              style={{
                padding: '12px 16px',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#495057',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                border: 'none',
                backgroundColor: 'transparent'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f8f9fa'
                e.currentTarget.style.transform = 'translateX(4px)'
                e.currentTarget.style.borderLeft = '3px solid #007bff'
                e.currentTarget.style.paddingLeft = '13px'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent'
                e.currentTarget.style.transform = 'translateX(0)'
                e.currentTarget.style.borderLeft = 'none'
                e.currentTarget.style.paddingLeft = '16px'
              }}
              onClick={() => handleContextMenuAction('ouvrirDossier', contextMenu.item!)}
            >
              <i className="fas fa-folder-open" style={{ width: '16px', color: '#6c757d' }} />
              Ouvrir le dossier
            </div>
            )}
          </div>
        )}
        
        <RecapModal
          isOpen={showRecapModal}
          onClose={() => setShowRecapModal(false)}
          onPDF={() => {
            // TODO: Implement PDF generation logic
                      }}
          onSave={() => {
            // TODO: Implement save logic
                      }}
          formData={selectedFacture}
          deboursData={selectedFacture?.debours || []}
          prestationData={selectedFacture?.prestations || []}
          grilleCode={selectedFacture?.code || ''}
          isSaving={false}
          onOpenTarifModal={() => {
            setShowRecapTarifModal(true)
          }}
        />
        
        <RecapTarifModal
          isOpen={showRecapTarifModal}
          onClose={() => setShowRecapTarifModal(false)}
          formData={selectedFacture}
          deboursData={selectedFacture?.debours || []}
          prestationData={selectedFacture?.prestations || []}
          onUpdateGrille={async (updatedData) => {
            try {
              await grilleFacturationService.updateGrille(selectedFacture?.id!, updatedData)
              toast.success('Modifications tarifaires enregistrées avec succès', 'Succès')
              handleRefresh()
            } catch (error) {
              console.error('Erreur lors de la mise à jour:', error)
              toast.error('Erreur lors de la mise à jour des tarifs', 'Erreur')
            }
          }}
          onRefreshData={handleRefresh}
        />
        
        <GrilleFacturationModal
          isOpen={showGrilleFacturationModal}
          onClose={() => setShowGrilleFacturationModal(false)}
          data={selectedFacture}
        />
        
        <DossierModal
          isOpen={showDossierModal}
          onClose={() => setShowDossierModal(false)}
          grilleData={selectedDossierData}
        />
        
        
        <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
        
        {/* Tooltip personnalisé */}
        {tooltip.show && (
          <div style={{
            position: 'fixed',
            left: tooltip.x,
            top: tooltip.y,
            transform: 'translateX(-50%) translateY(-100%)',
            backgroundColor: '#333',
            color: 'white',
            padding: '8px 12px',
            borderRadius: '6px',
            fontSize: '12px',
            whiteSpace: 'nowrap',
            zIndex: 10000,
            pointerEvents: 'none',
            boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
            animation: 'fadeIn 0.2s ease-in-out'
          }}>
            {tooltip.text}
            <div style={{
              position: 'absolute',
              bottom: '-4px',
              left: '50%',
              transform: 'translateX(-50%)',
              width: 0,
              height: 0,
              borderLeft: '4px solid transparent',
              borderRight: '4px solid transparent',
              borderTop: '4px solid #333'
            }} />
          </div>
        )}
      </div>
    </>
  )
}
