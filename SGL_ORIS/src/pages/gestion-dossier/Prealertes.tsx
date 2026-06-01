import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast, ToastContainer } from '../../components/Toast'
import Tabs from '../../components/Tabs'
import { DossierService } from '../../services/dossierService'
import RecapModal from './RecapModal'
import DossierFilteredModal from './DossierFilteredModal'
import DossierDetailModal from '../../components/DossierDetailModal'

interface PrealerteItem {
  id: string
  reference: string
  numero_grille: string
  client: string
  service: string
  date_ouverture: string
  eta: string
  type: 'import' | 'export' | 'transit' | 'domestique'
  provenance: string
  destination: string
  date_arrivee: string
  transporteur: string
  statut: 'en_attente' | 'confirme' | 'en_transit' | 'livre'
  priorite: 'basse' | 'moyenne' | 'haute' | 'urgente'
  documents: string[]
  created_at: string
}

export default function Prealertes() {
  const navigate = useNavigate()
  const toast = useToast()
  
  const [prealertes, setPrealertes] = useState<PrealerteItem[]>([])
  const [dossiers, setDossiers] = useState<any[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('tous')
  const [filterType, setFilterType] = useState<string>('tous')
  const [selectedPrealerte, setSelectedPrealerte] = useState<PrealerteItem | null>(null)
  const [showDetails, setShowDetails] = useState(false)
  const [selectedRow, setSelectedRow] = useState<string>('')
  const [sortConfig, setSortConfig] = useState<{ key: keyof PrealerteItem | 'date_arrivee'; direction: 'asc' | 'desc' } | null>(null)
  
  // États pour le menu contextuel
  const [contextMenu, setContextMenu] = useState<{
    visible: boolean
    x: number
    y: number
    prealerte: PrealerteItem | null
  }>({
    visible: false,
    x: 0,
    y: 0,
    prealerte: null
  })
  
  // États pour le RecapModal
  const [showRecapModal, setShowRecapModal] = useState(false)
  const [selectedGrilleCode, setSelectedGrilleCode] = useState<string>('')
  const [recapModalData, setRecapModalData] = useState<any>(null)
  
  // États pour le DossierDetailModal
  const [showDossierDetailModal, setShowDossierDetailModal] = useState(false)
  const [selectedDossierNumber, setSelectedDossierNumber] = useState<string>('')
  
  // États pour le DossierFilteredModal
  const [showFilteredModal, setShowFilteredModal] = useState(false)
  const [filteredModalData, setFilteredModalData] = useState<any[]>([])
  const [filterCondition, setFilterCondition] = useState<string>('')
  
  // États pour la sélection de région et l'actualisation
  const [selectedRegion, setSelectedRegion] = useState<string>('')
  const [selectedYear, setSelectedYear] = useState<string>(new Date().getFullYear().toString()) // Sélection de l'année
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isLoading, setIsLoading] = useState(true) // État de chargement global

  // Fonction pour charger les dossiers
  const loadDossiers = async () => {
    setIsLoading(true)
    try {
      const dossiersData = await DossierService.getAllDossiersWithGrille(selectedRegion, selectedYear)
      setDossiers(dossiersData)
      
      // Transformer les dossiers en format de préalertes pour l'affichage
      const prealertesFromDossiers = dossiersData.map((dossier: any) => ({
        id: dossier.ID?.toString() || '',
        reference: dossier["Numero dossier"] || '',
        numero_grille: dossier["Numéro de grille"] || '',
        client: dossier.grilleData?.client || dossier.client || '',
        service: dossier.grilleData?.service_vendu || dossier["Scope of work"] || '',
        date_ouverture: dossier["date ouverture"] || '',
        eta: dossier.ETA || '',
        type: dossier.grilleData?.mouvement?.toLowerCase() === 'import' ? 'import' : 
              dossier.grilleData?.mouvement?.toLowerCase() === 'export' ? 'export' : 
              dossier.grilleData?.mouvement?.toLowerCase() === 'transit' ? 'transit' : 
              dossier.grilleData?.mouvement?.toLowerCase() === 'domestique' ? 'domestique' :
              // Fallback sur le mode de transport si mouvement n'est pas disponible
              dossier["Mode de transport:"]?.toLowerCase() === 'import' ? 'import' : 
              dossier["Mode de transport:"]?.toLowerCase() === 'export' ? 'export' : 
              dossier["Mode de transport:"]?.toLowerCase() === 'transit' ? 'transit' : 'domestique' as 'import' | 'export' | 'transit' | 'domestique',
        provenance: dossier["Informations expéditeur"] ? 'Expéditeur' : 'Non spécifié',
        destination: dossier["Informations destinataire"] ? 'Destinataire' : 'Non spécifié',
        date_arrivee: dossier["date preadvise"] || dossier["Date début estimé des opérations"] || '',
        transporteur: 'Non spécifié',
        statut: (dossier["date preadvise"] ? 'confirme' : 'en_attente') as 'en_attente' | 'confirme' | 'en_transit' | 'livre',
        priorite: 'moyenne' as 'basse' | 'moyenne' | 'haute' | 'urgente',
        documents: ['BL', 'Facture'],
        created_at: dossier["date ouverture"] || ''
      }))
      
      setPrealertes(prealertesFromDossiers)
    } catch (error) {
      console.error('Erreur lors du chargement des dossiers:', error)
      toast.error('Erreur', 'Impossible de charger les dossiers')
      
      // En cas d'erreur, utiliser des données de démonstration
      const mockData: PrealerteItem[] = [
        {
          id: '1',
          reference: 'PRE-2024-001',
          numero_grille: 'FF2024010001', // Utiliser un format qui pourrait exister
          client: 'World Cargo Ltd',
          service: 'Transport Maritime',
          date_ouverture: '2024-12-01',
          eta: '2024-12-20',
          type: 'import',
          provenance: 'Shanghai, Chine',
          destination: 'Dakar, Sénégal',
          date_arrivee: '2024-12-15',
          transporteur: 'Maersk Line',
          statut: 'en_attente',
          priorite: 'haute',
          documents: ['BL', 'Facture', 'Packing List'],
          created_at: '2024-12-01'
        },
        {
          id: '2',
          reference: 'PRE-2024-002',
          numero_grille: 'FF2024010002', // Utiliser un format qui pourrait exister
          client: 'Global Trade',
          service: 'Transport Aérien',
          date_ouverture: '2024-12-02',
          eta: '2024-12-18',
          type: 'export',
          provenance: 'Dakar, Sénégal',
          destination: 'Abidjan',
          date_arrivee: '2024-12-20',
          transporteur: 'CMA CGM',
          statut: 'en_transit',
          priorite: 'basse',
          documents: ['BL', 'Déclaration'],
          created_at: '2024-12-03'
        }
      ]
      setPrealertes(mockData)
    } finally {
      setIsLoading(false)
    }
  }

  // Données de démonstration
  useEffect(() => {
    loadDossiers()
  }, [])

  // Recharger les données quand la région change
  useEffect(() => {
    loadDossiers()
  }, [selectedRegion])

  // Recharger les données quand l'année change
  useEffect(() => {
    loadDossiers()
  }, [selectedYear])

  // Fonction pour obtenir la couleur du badge selon l'onglet actif
  const getBadgeColor = (tabId: string) => {
    if (filterType === tabId) {
      return 'linear-gradient(135deg, #2c3e50 0%, #343a40 100%)' // Gris foncé pour l'onglet actif
    }
    return 'linear-gradient(135deg, #6c757d 0%, #495057 100%)' // Gris clair pour les onglets inactifs
  }

  // Filtrer les préalertes
  const filteredPrealertes = prealertes.filter(prealerte => {
    const matchesSearch = prealerte.reference.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.numero_grille.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.client.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.service.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.type.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.provenance.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.destination.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.transporteur.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.statut.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.priorite.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesStatus = filterStatus === 'tous' || prealerte.statut === filterStatus
    const matchesType = filterType === 'tous' || prealerte.type === filterType
    
    return matchesSearch && matchesStatus && matchesType
  })

  // Filtrer les préalertes pour l'onglet TOUT (pour les cartes)
  const filteredPrealertesForCards = prealertes.filter(prealerte => {
    const matchesSearch = prealerte.reference.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.numero_grille.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.client.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.service.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.type.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.provenance.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.destination.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.transporteur.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.statut.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       prealerte.priorite.toLowerCase().includes(searchTerm.toLowerCase())
    
    return matchesSearch
  })

  // Tri
  const handleSort = (key: keyof PrealerteItem | 'date_arrivee') => {
    let direction: 'asc' | 'desc' = 'asc'
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  const sortedPrealertes = React.useMemo(() => {
    let sortablePrealertes = [...filteredPrealertes]
    if (sortConfig !== null) {
      sortablePrealertes.sort((a, b) => {
        const aValue = a[sortConfig.key as keyof PrealerteItem]
        const bValue = b[sortConfig.key as keyof PrealerteItem]
        
        if (aValue < bValue) {
          return sortConfig.direction === 'asc' ? -1 : 1
        }
        if (aValue > bValue) {
          return sortConfig.direction === 'asc' ? 1 : -1
        }
        return 0
      })
    }
    return sortablePrealertes
  }, [filteredPrealertes, sortConfig])

  // Statistiques
  const stats = {
    total: prealertes.length,
    en_attente: prealertes.filter(p => p.statut === 'en_attente').length,
    confirmes: prealertes.filter(p => p.statut === 'confirme').length,
    en_transit: prealertes.filter(p => p.statut === 'en_transit').length,
    livres: prealertes.filter(p => p.statut === 'livre').length,
    urgentes: prealertes.filter(p => p.priorite === 'urgente').length,
    hautes: prealertes.filter(p => p.priorite === 'haute').length,
    moyennes: prealertes.filter(p => p.priorite === 'moyenne').length,
    basses: prealertes.filter(p => p.priorite === 'basse').length
  }

  // Statistiques par type
  const getTypeStats = (type: string) => {
    const typePrealertes = prealertes.filter(p => type === 'tous' || p.type === type)
    return {
      total: typePrealertes.length,
      en_attente: typePrealertes.filter(p => p.statut === 'en_attente').length,
      confirmes: typePrealertes.filter(p => p.statut === 'confirme').length,
      en_transit: typePrealertes.filter(p => p.statut === 'en_transit').length,
      livres: typePrealertes.filter(p => p.statut === 'livre').length,
      urgentes: typePrealertes.filter(p => p.priorite === 'urgente').length,
      hautes: typePrealertes.filter(p => p.priorite === 'haute').length
    }
  }

  // Statistiques spécifiques pour l'onglet TOUT basées sur les dates ETA
  const getSpecialStats = () => {
    // Utiliser les données filtrées par la recherche pour l'onglet TOUT
    const dataToUse = filterType === 'tous' ? filteredPrealertesForCards : prealertes
    
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    
    const tomorrow = new Date(now)
    tomorrow.setDate(tomorrow.getDate() + 1)
    tomorrow.setHours(0, 0, 0, 0)
    
    const endOfTomorrow = new Date(tomorrow)
    endOfTomorrow.setHours(23, 59, 59, 999)
    
    const in5Days = new Date(now)
    in5Days.setDate(in5Days.getDate() + 5)
    in5Days.setHours(23, 59, 59, 999)
    
    const in1Month = new Date(now)
    in1Month.setMonth(in1Month.getMonth() + 1)
    in1Month.setHours(23, 59, 59, 999)

    return {
      total: dataToUse,
      etaDepasse: dataToUse.filter(p => {
        if (!p.eta) return false
        const etaDate = new Date(p.eta)
        return etaDate < now
      }),
      arrivingTomorrow: dataToUse.filter(p => {
        if (!p.eta) return false
        const etaDate = new Date(p.eta)
        return etaDate >= tomorrow && etaDate <= endOfTomorrow
      }),
      arrivingInLessThan5Days: dataToUse.filter(p => {
        if (!p.eta) return false
        const etaDate = new Date(p.eta)
        return etaDate > endOfTomorrow && etaDate <= in5Days
      }),
      arrivingInLessThan1Month: dataToUse.filter(p => {
        if (!p.eta) return false
        const etaDate = new Date(p.eta)
        return etaDate > in5Days && etaDate <= in1Month
      }),
      arrivingInMoreThan1Month: dataToUse.filter(p => {
        if (!p.eta) return false
        const etaDate = new Date(p.eta)
        return etaDate > in1Month
      })
    }
  }

  // Fonction pour extraire la région depuis le numéro de grille
  const getRegionFromGrille = (grilleNumber: string, fallbackRegion?: string) => {
    if (!grilleNumber) return fallbackRegion || 'Non spécifié'
    
    // Extraire le préfixe de la grille (ex: FF2024010001 -> FF)
    const match = grilleNumber.match(/^([A-Z]{2,4})/)
    if (match) {
      const prefix = match[1]
      // Mapping des préfixes vers régions
      const regionMap: { [key: string]: string } = {
        'FF': 'Région Ouest',
        'DD': 'Région Est', 
        'CC': 'Région Sud',
        'AA': 'Région Nord',
        'BB': 'Région Centre'
      }
      return regionMap[prefix] || fallbackRegion || 'Autres'
    }
    
    return fallbackRegion || 'Autres'
  }

  // Fonction pour calculer la répartition par région
  const getRegionBreakdown = (items: any[]) => {
    const regions = ['Région Ouest', 'Région Est', 'Région Sud']
    const breakdown = regions.map(region => {
      const count = items.filter(item => {
        // Essayer d'abord avec le numéro de grille
        const grilleRegion = getRegionFromGrille(
          item.numero_grille || item["Numéro de grille"] || '',
          item.grilleData?.bureau || item.region
        )
        return grilleRegion === region
      }).length
      return { region, count }
    })
    
    const others = items.filter(item => {
      const grilleRegion = getRegionFromGrille(
        item.numero_grille || item["Numéro de grille"] || '',
        item.grilleData?.bureau || item.region
      )
      return !regions.includes(grilleRegion)
    }).length
    
    if (others > 0) {
      breakdown.push({ region: 'Autres', count: others })
    }
    
    return breakdown
  }

  // Fonction pour ouvrir le modal avec les données filtrées
  const openFilteredModal = (filteredItems: any[], condition: string) => {
    setFilteredModalData(filteredItems)
    setFilterCondition(condition)
    setShowFilteredModal(true)
  }

  // Composant pour afficher les cards de statistiques
  const StatsCards = ({ type }: { type: string }) => {
    // Si c'est l'onglet TOUT, utiliser les statistiques spéciales
    if (type === 'tous') {
      const specialStats = getSpecialStats()
      
      return (
        <div style={{ marginBottom: '30px' }}>
          {/* Première ligne - 3 cartes */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(3, 1fr)', 
            gap: '20px', 
            marginBottom: '20px' 
          }}>
            {/* Total Toutes préalertes */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '20px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              borderLeft: '4px solid #2c3e50',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              position: 'relative'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)'
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
              e.currentTarget.style.background = 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)'
              // Afficher le bouton au survol de la carte
              const button = e.currentTarget.querySelector('button')
              if (button) {
                (button as HTMLElement).style.opacity = '1'
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
              e.currentTarget.style.background = 'white'
              // Cacher le bouton quand on quitte la carte
              const button = e.currentTarget.querySelector('button')
              if (button) {
                (button as HTMLElement).style.opacity = '0'
              }
            }}>
              <div style={{ fontSize: '32px', fontWeight: '700', color: '#2c3e50', marginBottom: '6px' }}>
                {specialStats.total.length}
              </div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
                Total Toutes préalertes
              </div>
              <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500', marginBottom: '12px' }}>
                {getRegionBreakdown(specialStats.total).map((r, i) => (
                  <div key={i} style={{ marginBottom: '2px' }}>
                    {r.region}: {r.count}
                  </div>
                ))}
              </div>
              <button
                onClick={() => openFilteredModal(specialStats.total, 'Toutes préalertes')}
                style={{
                  position: 'absolute',
                  right: '20px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'linear-gradient(135deg, #6c757d 0%, #495057 100%)',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  opacity: 0
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.opacity = '1'
                  e.currentTarget.style.transform = 'translateY(-50%) scale(1.05)'
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(108, 117, 125, 0.3)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.opacity = '0'
                  e.currentTarget.style.transform = 'translateY(-50%) scale(1)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                View
              </button>
            </div>

            {/* ETA dépassé */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '20px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              borderLeft: '4px solid #dc3545',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              position: 'relative'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)'
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
              e.currentTarget.style.background = 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)'
              // Afficher le bouton au survol de la carte
              const button = e.currentTarget.querySelector('button')
              if (button) {
                (button as HTMLElement).style.opacity = '1'
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
              e.currentTarget.style.background = 'white'
              // Cacher le bouton quand on quitte la carte
              const button = e.currentTarget.querySelector('button')
              if (button) {
                (button as HTMLElement).style.opacity = '0'
              }
            }}>
              <div style={{ fontSize: '32px', fontWeight: '700', color: '#dc3545', marginBottom: '6px' }}>
                {specialStats.etaDepasse.length}
              </div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
                ETA dépassé
              </div>
              <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500', marginBottom: '12px' }}>
                {getRegionBreakdown(specialStats.etaDepasse).map((r, i) => (
                  <div key={i} style={{ marginBottom: '2px' }}>
                    {r.region}: {r.count}
                  </div>
                ))}
              </div>
              <button
                onClick={() => openFilteredModal(specialStats.etaDepasse, 'ETA dépassé')}
                style={{
                  position: 'absolute',
                  right: '20px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'linear-gradient(135deg, #6c757d 0%, #495057 100%)',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  opacity: 0
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.opacity = '1'
                  e.currentTarget.style.transform = 'translateY(-50%) scale(1.05)'
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(108, 117, 125, 0.3)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.opacity = '0'
                  e.currentTarget.style.transform = 'translateY(-50%) scale(1)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                View
              </button>
            </div>

            {/* Urgente : qui arrive le jour suivant */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '20px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              borderLeft: '4px solid #ff6b35',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              position: 'relative'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)'
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
              e.currentTarget.style.background = 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)'
              // Afficher le bouton au survol de la carte
              const button = e.currentTarget.querySelector('button')
              if (button) {
                (button as HTMLElement).style.opacity = '1'
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
              e.currentTarget.style.background = 'white'
              // Cacher le bouton quand on quitte la carte
              const button = e.currentTarget.querySelector('button')
              if (button) {
                (button as HTMLElement).style.opacity = '0'
              }
            }}>
              <div style={{ fontSize: '32px', fontWeight: '700', color: '#ff6b35', marginBottom: '6px' }}>
                {specialStats.arrivingTomorrow.length}
              </div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
                Urgente : arrive demain
              </div>
              <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500', marginBottom: '12px' }}>
                {getRegionBreakdown(specialStats.arrivingTomorrow).map((r, i) => (
                  <div key={i} style={{ marginBottom: '2px' }}>
                    {r.region}: {r.count}
                  </div>
                ))}
              </div>
              <button
                onClick={() => openFilteredModal(specialStats.arrivingTomorrow, 'Urgente : arrive demain')}
                style={{
                  position: 'absolute',
                  right: '20px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'linear-gradient(135deg, #6c757d 0%, #495057 100%)',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  opacity: 0
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.opacity = '1'
                  e.currentTarget.style.transform = 'translateY(-50%) scale(1.05)'
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(108, 117, 125, 0.3)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.opacity = '0'
                  e.currentTarget.style.transform = 'translateY(-50%) scale(1)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                View
              </button>
            </div>
          </div>

          {/* Deuxième ligne - 3 cartes */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(3, 1fr)', 
            gap: '20px' 
          }}>
            {/* En Attente d'arriver - de 5 jours */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '20px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              borderLeft: '4px solid #ffc107',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              position: 'relative'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)'
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
              e.currentTarget.style.background = 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)'
              // Afficher le bouton au survol de la carte
              const button = e.currentTarget.querySelector('button')
              if (button) {
                (button as HTMLElement).style.opacity = '1'
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
              e.currentTarget.style.background = 'white'
              // Cacher le bouton quand on quitte la carte
              const button = e.currentTarget.querySelector('button')
              if (button) {
                (button as HTMLElement).style.opacity = '0'
              }
            }}>
              <div style={{ fontSize: '32px', fontWeight: '700', color: '#ffc107', marginBottom: '6px' }}>
                {specialStats.arrivingInLessThan5Days.length}
              </div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
                En Attente - de 5 jours
              </div>
              <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500', marginBottom: '12px' }}>
                {getRegionBreakdown(specialStats.arrivingInLessThan5Days).map((r, i) => (
                  <div key={i} style={{ marginBottom: '2px' }}>
                    {r.region}: {r.count}
                  </div>
                ))}
              </div>
              <button
                onClick={() => openFilteredModal(specialStats.arrivingInLessThan5Days, 'En Attente - de 5 jours')}
                style={{
                  position: 'absolute',
                  right: '20px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'linear-gradient(135deg, #6c757d 0%, #495057 100%)',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  opacity: 0
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.opacity = '1'
                  e.currentTarget.style.transform = 'translateY(-50%) scale(1.05)'
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(108, 117, 125, 0.3)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.opacity = '0'
                  e.currentTarget.style.transform = 'translateY(-50%) scale(1)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                View
              </button>
            </div>

            {/* En Attente d'arriver - 1 mois */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '20px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              borderLeft: '4px solid #28a745',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              position: 'relative'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)'
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
              e.currentTarget.style.background = 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)'
              // Afficher le bouton au survol de la carte
              const button = e.currentTarget.querySelector('button')
              if (button) {
                (button as HTMLElement).style.opacity = '1'
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
              e.currentTarget.style.background = 'white'
              // Cacher le bouton quand on quitte la carte
              const button = e.currentTarget.querySelector('button')
              if (button) {
                (button as HTMLElement).style.opacity = '0'
              }
            }}>
              <div style={{ fontSize: '32px', fontWeight: '700', color: '#28a745', marginBottom: '6px' }}>
                {specialStats.arrivingInLessThan1Month.length}
              </div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
                En Attente - 1 mois
              </div>
              <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500', marginBottom: '12px' }}>
                {getRegionBreakdown(specialStats.arrivingInLessThan1Month).map((r, i) => (
                  <div key={i} style={{ marginBottom: '2px' }}>
                    {r.region}: {r.count}
                  </div>
                ))}
              </div>
              <button
                onClick={() => openFilteredModal(specialStats.arrivingInLessThan1Month, 'En Attente - 1 mois')}
                style={{
                  position: 'absolute',
                  right: '20px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'linear-gradient(135deg, #6c757d 0%, #495057 100%)',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  opacity: 0
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.opacity = '1'
                  e.currentTarget.style.transform = 'translateY(-50%) scale(1.05)'
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(108, 117, 125, 0.3)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.opacity = '0'
                  e.currentTarget.style.transform = 'translateY(-50%) scale(1)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                View
              </button>
            </div>

            {/* En Attente d'arriver + 1 mois */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              padding: '20px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              borderLeft: '4px solid #17a2b8',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              position: 'relative'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)'
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)'
              e.currentTarget.style.background = 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)'
              // Afficher le bouton au survol de la carte
              const button = e.currentTarget.querySelector('button')
              if (button) {
                (button as HTMLElement).style.opacity = '1'
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'
              e.currentTarget.style.background = 'white'
              // Cacher le bouton quand on quitte la carte
              const button = e.currentTarget.querySelector('button')
              if (button) {
                (button as HTMLElement).style.opacity = '0'
              }
            }}>
              <div style={{ fontSize: '32px', fontWeight: '700', color: '#17a2b8', marginBottom: '6px' }}>
                {specialStats.arrivingInMoreThan1Month.length}
              </div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
                En Attente + 1 mois
              </div>
              <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500', marginBottom: '12px' }}>
                {getRegionBreakdown(specialStats.arrivingInMoreThan1Month).map((r, i) => (
                  <div key={i} style={{ marginBottom: '2px' }}>
                    {r.region}: {r.count}
                  </div>
                ))}
              </div>
              <button
                onClick={() => openFilteredModal(specialStats.arrivingInMoreThan1Month, 'En Attente + 1 mois')}
                style={{
                  position: 'absolute',
                  right: '20px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'linear-gradient(135deg, #6c757d 0%, #495057 100%)',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  opacity: 0
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.opacity = '1'
                  e.currentTarget.style.transform = 'translateY(-50%) scale(1.05)'
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(108, 117, 125, 0.3)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.opacity = '0'
                  e.currentTarget.style.transform = 'translateY(-50%) scale(1)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                View
              </button>
            </div>
          </div>
        </div>
      )
    }

    // Pour les autres onglets, utiliser les statistiques normales
    const typeStats = getTypeStats(type)
    const typeLabel = type === 'tous' ? 'Toutes préalertes' : 
                     type === 'import' ? 'Import' :
                     type === 'export' ? 'Export' :
                     type === 'domestique' ? 'Domestique' : ''

    return (
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
        gap: '20px', 
        marginBottom: '30px' 
      }}>
        {/* Total Card */}
        <div style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          padding: '20px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          borderLeft: '4px solid #2c3e50',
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
            {typeStats.total}
          </div>
          <div style={{ fontSize: '15px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
            Total {typeLabel}
          </div>
          <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500' }}>
            {type === 'tous' ? 'Toutes préalertes' : `Préalertes ${typeLabel.toLowerCase()}`}
          </div>
        </div>

        {/* En attente Card */}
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
            {typeStats.en_attente}
          </div>
          <div style={{ fontSize: '15px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
            En Attente
          </div>
          <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500' }}>
            Préalertes en attente
          </div>
        </div>

        {/* Confirmées Card */}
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
            {typeStats.confirmes}
          </div>
          <div style={{ fontSize: '15px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
            Confirmées
          </div>
          <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500' }}>
            Préalertes confirmées
          </div>
        </div>

        {/* Urgentes Card */}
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
            {typeStats.urgentes + typeStats.hautes}
          </div>
          <div style={{ fontSize: '15px', fontWeight: '600', color: '#495057', marginBottom: '12px' }}>
            Urgentes
          </div>
          <div style={{ fontSize: '14px', color: '#6c757d', fontWeight: '500' }}>
            Priorité urgente/haute
          </div>
        </div>
      </div>
    )
  }

  const getStatutColor = (statut: string) => {
    switch (statut) {
      case 'en_attente': return '#ffc107'
      case 'confirme': return '#28a745'
      case 'en_transit': return '#17a2b8'
      case 'livre': return '#6c757d'
      default: return '#6c757d'
    }
  }

  const getPrioriteColor = (priorite: string) => {
    switch (priorite) {
      case 'urgente': return '#dc3545'
      case 'haute': return '#fd7e14'
      case 'moyenne': return '#ffc107'
      case 'basse': return '#28a745'
      default: return '#6c757d'
    }
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'import': return '#007bff'
      case 'export': return '#28a745'
      case 'transit': return '#fd7e14'
      case 'domestique': return '#6f42c1'
      default: return '#6c757d'
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('fr-FR', { 
      day: '2-digit', 
      month: '2-digit', 
      year: 'numeric' 
    })
  }

  // Fonctions pour le menu contextuel
  const handleContextMenu = (e: React.MouseEvent, prealerte: PrealerteItem) => {
    e.preventDefault()
    setContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
      prealerte
    })
  }

  const closeContextMenu = () => {
    setContextMenu({
      visible: false,
      x: 0,
      y: 0,
      prealerte: null
    })
  }

  // Fonctions pour les actions du menu contextuel
  const handleOpenDossier = (prealerte: PrealerteItem) => {
    navigate(`/dossier/${prealerte.id}`)
    closeContextMenu()
  }

  const handleOpenRecapModal = (grilleCode: string) => {
    console.log('handleOpenRecapModal appelé avec:', grilleCode)
    setSelectedGrilleCode(grilleCode)
    // Réinitialiser les données pour forcer le chargement automatique
    setRecapModalData(null)
    setShowRecapModal(true)
    closeContextMenu()
  }

  const handleOpenDossierDetailModal = (dossierNumber: string) => {
    console.log('handleOpenDossierDetailModal appelé avec:', dossierNumber)
    setSelectedDossierNumber(dossierNumber)
    setShowDossierDetailModal(true)
    closeContextMenu()
  }

  // Fonction pour actualiser les données
  const handleRefreshData = async () => {
    setIsRefreshing(true)
    try {
      const dossiersData = await DossierService.getAllDossiersWithGrille(selectedRegion)
      setDossiers(dossiersData)
      
      const prealertesFromDossiers = dossiersData.map((dossier: any) => ({
        id: dossier.ID?.toString() || '',
        reference: dossier["Numero dossier"] || '',
        numero_grille: dossier["Numéro de grille"] || '',
        client: dossier.grilleData?.client || dossier.client || '',
        service: dossier.grilleData?.service_vendu || dossier["Scope of work"] || '',
        date_ouverture: dossier["date ouverture"] || '',
        eta: dossier.ETA || '',
        type: dossier.grilleData?.mouvement?.toLowerCase() === 'import' ? 'import' : 
              dossier.grilleData?.mouvement?.toLowerCase() === 'export' ? 'export' : 
              dossier.grilleData?.mouvement?.toLowerCase() === 'transit' ? 'transit' : 
              dossier.grilleData?.mouvement?.toLowerCase() === 'domestique' ? 'domestique' :
              // Fallback sur le mode de transport si mouvement n'est pas disponible
              dossier["Mode de transport:"]?.toLowerCase() === 'import' ? 'import' : 
              dossier["Mode de transport:"]?.toLowerCase() === 'export' ? 'export' : 
              dossier["Mode de transport:"]?.toLowerCase() === 'transit' ? 'transit' : 'domestique' as 'import' | 'export' | 'transit' | 'domestique',
        provenance: dossier["Informations expéditeur"] ? 'Expéditeur' : 'Non spécifié',
        destination: dossier["Informations destinataire"] ? 'Destinataire' : 'Non spécifié',
        date_arrivee: dossier["date preadvise"] || dossier["Date début estimé des opérations"] || '',
        transporteur: 'Non spécifié',
        statut: (dossier["date preadvise"] ? 'confirme' : 'en_attente') as 'en_attente' | 'confirme' | 'en_transit' | 'livre',
        priorite: 'moyenne' as 'basse' | 'moyenne' | 'haute' | 'urgente',
        documents: ['BL', 'Facture'],
        created_at: dossier["date ouverture"] || ''
      }))
      
      setPrealertes(prealertesFromDossiers)
      toast.success('Succès', 'Données actualisées avec succès')
    } catch (error) {
      console.error('Erreur lors de l\'actualisation des données:', error)
      toast.error('Erreur', 'Impossible d\'actualiser les données')
    } finally {
      setIsRefreshing(false)
    }
  }

  const handleDeleteDossier = async (prealerte: PrealerteItem) => {
    if (window.confirm(`Êtes-vous sûr de vouloir supprimer le dossier ${prealerte.reference} ?`)) {
      try {
        await DossierService.deleteDossier(parseInt(prealerte.id))
        toast.success('Succès', 'Dossier supprimé avec succès')
        // Recharger les données
        const dossiersData = await DossierService.getAllDossiersWithGrille()
        const updatedPrealertes = dossiersData.map((dossier: any) => ({
          id: dossier.ID?.toString() || '',
          reference: dossier["Numero dossier"] || '',
          numero_grille: dossier["Numéro de grille"] || '',
          client: dossier.grilleData?.client || dossier.client || '',
          service: dossier.grilleData?.service_vendu || dossier["Scope of work"] || '',
          date_ouverture: dossier["date ouverture"] || '',
          eta: dossier.ETA || '',
          type: dossier.grilleData?.mouvement?.toLowerCase() === 'import' ? 'import' : 
                dossier.grilleData?.mouvement?.toLowerCase() === 'export' ? 'export' : 
                dossier.grilleData?.mouvement?.toLowerCase() === 'transit' ? 'transit' : 
                dossier.grilleData?.mouvement?.toLowerCase() === 'domestique' ? 'domestique' :
                // Fallback sur le mode de transport si mouvement n'est pas disponible
                dossier["Mode de transport:"]?.toLowerCase() === 'import' ? 'import' : 
                dossier["Mode de transport:"]?.toLowerCase() === 'export' ? 'export' : 
                dossier["Mode de transport:"]?.toLowerCase() === 'transit' ? 'transit' : 'domestique' as 'import' | 'export' | 'transit' | 'domestique',
          provenance: dossier["Informations expéditeur"] ? 'Expéditeur' : 'Non spécifié',
          destination: dossier["Informations destinataire"] ? 'Destinataire' : 'Non spécifié',
          date_arrivee: dossier["date preadvise"] || dossier["Date début estimé des opérations"] || '',
          transporteur: 'Non spécifié',
          statut: (dossier["date preadvise"] ? 'confirme' : 'en_attente') as 'en_attente' | 'confirme' | 'en_transit' | 'livre',
          priorite: 'moyenne' as 'basse' | 'moyenne' | 'haute' | 'urgente',
          documents: ['BL', 'Facture'],
          created_at: dossier["date ouverture"] || ''
        }))
        setPrealertes(updatedPrealertes)
      } catch (error) {
        console.error('Erreur lors de la suppression du dossier:', error)
        toast.error('Erreur', 'Impossible de supprimer le dossier')
      }
    }
    closeContextMenu()
  }

  // Fermer le menu contextuel en cliquant ailleurs
  useEffect(() => {
    const handleClickOutside = () => {
      if (contextMenu.visible) {
        closeContextMenu()
      }
    }

    document.addEventListener('click', handleClickOutside)
    return () => {
      document.removeEventListener('click', handleClickOutside)
    }
  }, [contextMenu.visible])

  const getStatutBorderColor = (statut: string) => {
    switch (statut) {
      case 'en_attente': return '#ffc107'
      case 'confirme': return '#28a745'
      case 'en_transit': return '#17a2b8'
      case 'livre': return '#6c757d'
      default: return '#6c757d'
    }
  }

  return (
    <div style={{ padding: '0px', backgroundColor: '#f8f9fa', minHeight: '100vh' }}>
      <style>
        {`
          @keyframes loading {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 200% 50%; }
          }
        `}
      </style>
      
      {/* Barre de progression supérieure */}
      {(isLoading || isRefreshing) && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: '4px',
          backgroundColor: '#dc3545',
          zIndex: 9999,
          transition: 'width 0.3s ease'
        }}>
          <div style={{
            height: '100%',
            background: 'linear-gradient(90deg, #dc3545 0%, #c82333 50%, #dc3545 100%)',
            backgroundSize: '40px 100%',
            animation: 'loading 1.5s ease-in-out infinite'
          }}></div>
        </div>
      )}
      
      <div style={{ width: '100%', margin: '0' }}>
        {/* Header */}
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'flex-start', 
          padding: '20px',
          marginBottom: '0px' 
        }}>
          <div>
            <h1 style={{ 
              margin: '0', 
              color: '#2c3e50', 
              fontSize: '32px', 
              fontWeight: '700' 
            }}>
              Préalertes
            </h1>
            <p style={{ 
              margin: '8px 0 0 0', 
              color: '#6c757d', 
              fontSize: '16px' 
            }}>
              Gestion des préalertes d'expédition
            </p>
          </div>
          
          {/* Barre de recherche */}
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', height: '40px', marginBottom: '16px' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: '300px' }}>
              <input
                type="text"
                placeholder="Rechercher par numéro dossier, grille, client, service..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px 16px 12px 44px',
                  border: '1px solid #ddd',
                  borderRadius: '8px',
                  fontSize: '14px',
                  outline: 'none',
                  transition: 'border-color 0.2s ease'
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = '#007bff'
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#ddd'
                }}
              />
              <i 
                className="fas fa-search" 
                style={{
                  position: 'absolute',
                  left: '16px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#6c757d',
                  fontSize: '14px'
                }}
              ></i>
            </div>
          </div>
          
          {/* Sélection de région et d'année */}
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', height: '40px' }}>
            {/* Sélection de région */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', height: '100%' }}>
                 <select
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    border: '1px solid #dee2e6',
                    fontSize: '14px',
                    backgroundColor: 'white',
                    cursor: 'pointer',
                    minWidth: '150px',
                    height: '100%'
                  }}
                >
                  <option value="">Toutes les régions</option>
                  <option value="Région Ouest">Région Ouest</option>
                  <option value="Région Est">Région Est</option>
                  <option value="Région Sud">Région Sud</option>
                </select>
            </div>
            
            {/* Sélection de l'année */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', height: '100%' }}>
                 <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    border: '1px solid #dee2e6',
                    fontSize: '14px',
                    backgroundColor: 'white',
                    cursor: 'pointer',
                    minWidth: '120px',
                    height: '100%'
                  }}
                >
                  <option value="Tout">Tout</option>
                  <option value="2029">2029</option>
                  <option value="2028">2028</option>
                  <option value="2027">2027</option>
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                  <option value="2024">2024</option>
                  <option value="2023">2023</option>
                  <option value="2022">2022</option>
                </select>
            </div>  
            {/* Bouton d'actualisation */}
            <button
              onClick={handleRefreshData}
              disabled={isRefreshing}
              style={{
                background: 'linear-gradient(135deg, #6c757d 0%, #495057 100%)',
                color: 'white',
                border: 'none',
                padding: '10px 20px',
                borderRadius: '6px',
                fontSize: '14px',
                fontWeight: '400',
                cursor: isRefreshing ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 0.3s ease',
                opacity: isRefreshing ? 0.7 : 1,
                transform: isRefreshing ? 'none' : 'translateY(0)',
                height: '100%'
              }}
              onMouseEnter={(e) => {
                if (!isRefreshing) {
                  e.currentTarget.style.transform = 'translateY(-2px)'
                  e.currentTarget.style.boxShadow = '0 8px 25px rgba(108, 117, 125, 0.3)'
                }
              }}
              onMouseLeave={(e) => {
                if (!isRefreshing) {
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.boxShadow = 'none'
                }
              }}
            >
              <i className={`fas ${isRefreshing ? 'fa-spinner fa-spin' : 'fa-sync-alt'}`}></i>
            </button>
            
          </div>
        </div>

        {/* Tabs de filtrage par type avec contenu */}
        <div style={{ padding: '20px', marginBottom: '2px' }}>
          <Tabs
            tabs={[
              { 
                id: 'tous', 
                label: (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>Tous</span>
                    <span style={{
                      background: getBadgeColor('tous'),
                      color: 'white',
                      borderRadius: '12px',
                      padding: '2px 8px',
                      fontSize: '12px',
                      fontWeight: '600',
                      minWidth: '20px',
                      textAlign: 'center'
                    }}>
                      {prealertes.length}
                    </span>
                  </div>
                )
              },
              { 
                id: 'import', 
                label: (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>Import</span>
                    <span style={{
                      background: getBadgeColor('import'),
                      color: 'white',
                      borderRadius: '12px',
                      padding: '2px 8px',
                      fontSize: '12px',
                      fontWeight: '600',
                      minWidth: '20px',
                      textAlign: 'center'
                    }}>
                      {getTypeStats('import').total}
                    </span>
                  </div>
                )
              },
              { 
                id: 'export', 
                label: (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>Export</span>
                    <span style={{
                      background: getBadgeColor('export'),
                      color: 'white',
                      borderRadius: '12px',
                      padding: '2px 8px',
                      fontSize: '12px',
                      fontWeight: '600',
                      minWidth: '20px',
                      textAlign: 'center'
                    }}>
                      {getTypeStats('export').total}
                    </span>
                  </div>
                )
              },
              { 
                id: 'domestique', 
                label: (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>Domestique</span>
                    <span style={{
                      background: getBadgeColor('domestique'),
                      color: 'white',
                      borderRadius: '12px',
                      padding: '2px 8px',
                      fontSize: '12px',
                      fontWeight: '600',
                      minWidth: '20px',
                      textAlign: 'center'
                    }}>
                      {getTypeStats('domestique').total}
                    </span>
                  </div>
                )
              }
            ]}
            activeTab={filterType}
            onTabChange={(tabId) => setFilterType(tabId)}
          />
          
          {/* Contenu du tab actif avec ses statistiques */}
          <div style={{ marginTop: '24px' }}>
            <StatsCards type={filterType} />
          </div>
        </div>

        {/* Tableau - seulement pour les autres onglets */}
        {filterType !== 'tous' && (
          <div className="table-section">
            {sortedPrealertes.length > 0 ? (
              <div style={{ 
                backgroundColor: 'white', 
                borderRadius: '12px', 
                padding: '5px',
                marginRight: '20px',
                marginLeft: '20px',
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
                      onClick={() => handleSort('reference')}
                    >
                      Numéro dossier
                      <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>
                        {sortConfig?.key === 'reference' ? (
                          sortConfig.direction === 'asc' ? '▲' : '▼'
                        ) : '⇅'}
                      </span>
                    </th>
                    <th style={{ padding: '16px', textAlign: 'left', fontWeight: '600', color: '#495057' }}>
                      Numéro Grille de facturation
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
                    <th style={{ padding: '16px', textAlign: 'left', fontWeight: '600', color: '#495057' }}>
                      Service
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
                      onClick={() => handleSort('date_ouverture')}
                    >
                      Date ouverture
                      <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>
                        {sortConfig?.key === 'date_ouverture' ? (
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
                      onClick={() => handleSort('eta')}
                    >
                      ETA
                      <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>
                        {sortConfig?.key === 'eta' ? (
                          sortConfig.direction === 'asc' ? '▲' : '▼'
                        ) : '⇅'}
                      </span>
                    </th>
                    <th style={{ padding: '16px', textAlign: 'center', fontWeight: '600', color: '#495057' }}>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sortedPrealertes.map((prealerte) => (
                    <tr 
                      key={prealerte.id}
                      className={selectedRow === prealerte.id ? 'selected' : ''}
                      style={{ 
                        cursor: 'pointer',
                        borderBottom: '1px solid #e9ecef',
                        backgroundColor: selectedRow === prealerte.id ? '#e3f2fd' : 'white'
                      }}
                      onMouseEnter={(e) => {
                        if (selectedRow !== prealerte.id) {
                          e.currentTarget.style.backgroundColor = '#f8f9fa'
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (selectedRow !== prealerte.id) {
                          e.currentTarget.style.backgroundColor = 'white'
                        }
                      }}
                      onClick={() => setSelectedRow(prealerte.id)}
                      onContextMenu={(e) => handleContextMenu(e, prealerte)}
                    >
                      <td style={{ 
                        padding: '16px', 
                        fontWeight: '500',
                        position: 'relative',
                        borderLeft: `4px solid ${getStatutBorderColor(prealerte.statut)}`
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
                          onClick={(e) => {
                            e.stopPropagation()
                            console.log('Clic sur numéro de dossier:', prealerte.reference)
                            // Ouvrir le DossierDetailModal avec le numéro de dossier
                            if (prealerte.reference && prealerte.reference.trim() !== '') {
                              handleOpenDossierDetailModal(prealerte.reference)
                            } else {
                              console.warn('Numéro de dossier vide ou invalide')
                              toast.error('Erreur', 'Aucun numéro de dossier valide')
                            }
                          }}
                        >
                          {prealerte.reference}
                        </span>
                      </td>
                      <td style={{ padding: '16px' }}>
                        <span 
                          style={{ 
                            cursor: 'pointer',
                            color: '#007bff',
                            textDecoration: 'underline'
                          }}
                          onClick={(e) => {
                            e.stopPropagation()
                            console.log('Clic sur numéro de grille:', prealerte.numero_grille)
                            console.log('Données complètes de la préalerte:', prealerte)
                            // Ouvrir le RecapModal avec le numéro de grille
                            if (prealerte.numero_grille && prealerte.numero_grille.trim() !== '') {
                              handleOpenRecapModal(prealerte.numero_grille)
                            } else {
                              console.warn('Numéro de grille vide ou invalide')
                              // Afficher un message d'erreur
                              toast.error('Erreur', 'Aucun numéro de grille associé à ce dossier')
                            }
                          }}
                        >
                          {prealerte.numero_grille || 'N/A'}
                        </span>
                      </td>
                      <td style={{ padding: '16px' }}>{prealerte.client}</td>
                      <td style={{ padding: '16px' }}>{prealerte.service}</td>
                      <td style={{ padding: '16px', fontWeight: '500' }}>
                        {formatDate(prealerte.date_ouverture)}
                      </td>
                      <td style={{ padding: '16px', fontWeight: '500' }}>
                        {formatDate(prealerte.eta)}
                      </td>
                      <td style={{ padding: '16px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedPrealerte(prealerte)
                              setShowDetails(true)
                            }}
                            style={{
                              backgroundColor: '#007bff',
                              color: 'white',
                              border: 'none',
                              padding: '6px 10px',
                              borderRadius: '4px',
                              fontSize: '12px',
                              cursor: 'pointer',
                              transition: 'background-color 0.2s ease'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#0056b3'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#007bff'}
                          >
                            <i className="fas fa-eye"></i>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/prealerte/${prealerte.id}/edit`)
                            }}
                            style={{
                              backgroundColor: '#28a745',
                              color: 'white',
                              border: 'none',
                              padding: '6px 10px',
                              borderRadius: '4px',
                              fontSize: '12px',
                              cursor: 'pointer',
                              transition: 'background-color 0.2s ease'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1e7e34'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#28a745'}
                          >
                            <i className="fas fa-edit"></i>
                          </button>
                        </div>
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
              <i 
                className="fas fa-inbox" 
                style={{ 
                  fontSize: '48px', 
                  color: '#6c757d', 
                  marginBottom: '16px' 
                }}
              />
              <h3 style={{ 
                margin: '0 0 8px 0', 
                color: '#495057', 
                fontSize: '18px', 
                fontWeight: '600' 
              }}>
                Aucune préalerte trouvée
              </h3>
              <p style={{ 
                margin: '0', 
                color: '#6c757d', 
                fontSize: '14px' 
              }}>
                {searchTerm || filterStatus !== 'tous' 
                  ? 'Essayez de modifier vos filtres de recherche'
                  : 'Commencez par créer votre première préalerte'
                }
              </p>
            </div>
          )}
        </div>
        )}
      </div>

      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />

      {/* Menu contextuel */}
      {contextMenu.visible && contextMenu.prealerte && (
        <div
          style={{
            position: 'fixed',
            left: contextMenu.x,
            top: contextMenu.y,
            backgroundColor: 'white',
            border: '1px solid #e9ecef',
            borderRadius: '8px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            zIndex: 1000,
            minWidth: '200px',
            padding: '8px 0'
          }}
        >
          <div
            style={{
              padding: '8px 16px',
              fontSize: '14px',
              fontWeight: '600',
              color: '#495057',
              borderBottom: '1px solid #e9ecef',
              marginBottom: '4px'
            }}
          >
            {contextMenu.prealerte.reference}
          </div>
          <div
            style={{
              padding: '8px 16px',
              fontSize: '14px',
              color: '#495057',
              cursor: 'pointer',
              transition: 'background-color 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f8f9fa'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'white'
            }}
            onClick={() => handleOpenDossier(contextMenu.prealerte!)}
          >
            <i className="fas fa-folder-open" style={{ marginRight: '8px', width: '16px' }}></i>
            Ouvrir le dossier
          </div>
          <div
            style={{
              padding: '8px 16px',
              fontSize: '14px',
              color: '#495057',
              cursor: 'pointer',
              transition: 'background-color 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f8f9fa'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'white'
            }}
            onClick={() => handleOpenRecapModal(contextMenu.prealerte!.numero_grille)}
          >
            <i className="fas fa-money-bill-wave" style={{ marginRight: '8px', width: '16px' }}></i>
            Ouvrir la fiche financière
          </div>
          <div
            style={{
              padding: '8px 16px',
              fontSize: '14px',
              color: '#dc3545',
              cursor: 'pointer',
              transition: 'background-color 0.2s ease',
              borderTop: '1px solid #e9ecef',
              marginTop: '4px'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f8f9fa'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'white'
            }}
            onClick={() => handleDeleteDossier(contextMenu.prealerte!)}
          >
            <i className="fas fa-trash" style={{ marginRight: '8px', width: '16px' }}></i>
            Supprimer
          </div>
        </div>
      )}

      {/* DossierDetailModal */}
      {showDossierDetailModal && (
        <DossierDetailModal
          isOpen={showDossierDetailModal}
          onClose={() => setShowDossierDetailModal(false)}
          dossierNumber={selectedDossierNumber}
        />
      )}

      {/* RecapModal */}
      {showRecapModal && (
        <RecapModal
          isOpen={showRecapModal}
          onClose={() => setShowRecapModal(false)}
          onPDF={() => {
            console.log('Génération PDF...')
          }}
          onSave={() => {
            console.log('Sauvegarde...')
          }}
          formData={recapModalData}
          deboursData={[]}
          prestationData={[]}
          grilleCode={selectedGrilleCode}
          autoLoadGrille={true}
        />
      )}

      {/* DossierFilteredModal */}
      {showFilteredModal && (
        <DossierFilteredModal
          isOpen={showFilteredModal}
          onClose={() => setShowFilteredModal(false)}
          filteredData={filteredModalData}
          filterCondition={filterCondition}
        />
      )}
    </div>
  )
}
