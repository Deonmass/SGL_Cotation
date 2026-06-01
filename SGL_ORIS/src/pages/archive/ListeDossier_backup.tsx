import { useState, useEffect } from 'react'
import { useToast, ToastContainer } from '../components/Toast'
import { steinApi } from '../api/steinApi'

export default function ListeDossier() {
  const toast = useToast()
  const [dossiers, setDossiers] = useState<any[]>([])
  const [filteredDossiers, setFilteredDossiers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState<{show: boolean, id: string, numero: string}>({show: false, id: '', numero: ''})

  // Injecter les animations CSS globales
  useEffect(() => {
    const style = document.createElement('style')
    style.textContent = `
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
      @keyframes slideLoading {
        0% { left: -100%; }
        50% { left: 0%; }
        100% { left: 100%; }
      }
    `
    document.head.appendChild(style)
    
    return () => {
      document.head.removeChild(style)
    }
  }, [])

  // États pour les onglets
  const [activeTab, setActiveTab] = useState<'table' | 'filter' | 'stats'>('table')
  
  // États pour le modal de détails
  const [selectedDossier, setSelectedDossier] = useState<any | null>(null)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  
  // État pour le filtre par année dans les statistiques
  const [statsYear, setStatsYear] = useState('')
  
  // États pour les filtres
  const [selectedService, setSelectedService] = useState('')
  const [selectedBureau, setSelectedBureau] = useState('')
  const [selectedGestionnaire, setSelectedGestionnaire] = useState('')
  const [selectedPeriode, setSelectedPeriode] = useState('')
  const [dateDebut, setDateDebut] = useState('')
  const [dateFin, setDateFin] = useState('')
  const [selectedMois, setSelectedMois] = useState('')
  const [selectedAnnee, setSelectedAnnee] = useState('')
  const [selectedTrimestre, setSelectedTrimestre] = useState('')
  const [selectedSemestre, setSelectedSemestre] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  // États de pagination
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage] = useState(200)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [paginatedDossiers, setPaginatedDossiers] = useState<any[]>([])
  
  // États pour le chargement progressif
  const [currentOffset, setCurrentOffset] = useState(0)
  const [hasMoreData, setHasMoreData] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)

  // États pour les options des filtres
  const [bureaux, setBureaux] = useState<string[]>([])
  const [services, setServices] = useState<string[]>([])
  const [gestionnaires, setGestionnaires] = useState<string[]>([])

  useEffect(() => {
    loadDossiers()
  }, [])

  // Charger les options pour les filtres
  useEffect(() => {
    if (dossiers.length > 0) {
      const uniqueBureaux = [...new Set(dossiers.map(d => d.bureau_id).filter(b => b && b !== '-'))]
      const uniqueServices = [...new Set(dossiers.map(d => d.service_id).filter(s => s && s !== '-'))]
      const uniqueGestionnaires = [...new Set(dossiers.map(d => d.gestionnaire_dossier).filter(g => g && g !== '-'))]
      
      setBureaux(uniqueBureaux)
      setServices(uniqueServices)
      setGestionnaires(uniqueGestionnaires)
    }
  }, [dossiers])

  // Mettre à jour les données paginées avec le filtre de recherche
  useEffect(() => {
    const filtered = dossiers.filter(dossier => {
      const matchesSearch = 
        dossier.numero_dossier.toLowerCase().includes(searchTerm.toLowerCase()) ||
        dossier.client.toLowerCase().includes(searchTerm.toLowerCase()) ||
        dossier.personne_contact.toLowerCase().includes(searchTerm.toLowerCase()) ||
        dossier.numero_dossier.toLowerCase().includes(searchTerm.toLowerCase())
      
      // Appliquer les filtres additionnels
      const matchesService = !selectedService || dossier.service_id === selectedService
      const matchesBureau = !selectedBureau || dossier.bureau_id === selectedBureau
      const matchesGestionnaire = !selectedGestionnaire || dossier.gestionnaire_dossier === selectedGestionnaire
      
      // Filtre par période
      let matchesPeriode = true
      if (selectedPeriode) {
        const dossierDate = dossier.date_ouverture ? new Date(dossier.date_ouverture) : null
        const today = new Date()
        
        switch (selectedPeriode) {
          case 'jour':
            matchesPeriode = dossierDate ? dossierDate.toDateString() === today.toDateString() : false
            break
          case 'semaine':
            if (dossierDate) {
              const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000)
              matchesPeriode = dossierDate >= weekAgo
            }
            break
          case 'mois':
            if (dossierDate) {
              const monthAgo = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate())
              matchesPeriode = dossierDate >= monthAgo
            }
            break
          case 'trimestre':
            if (dossierDate) {
              const quarterAgo = new Date(today.getFullYear(), today.getMonth() - 3, today.getDate())
              matchesPeriode = dossierDate >= quarterAgo
            }
            break
          case 'semestre':
            if (dossierDate) {
              const semesterAgo = new Date(today.getFullYear(), today.getMonth() - 6, today.getDate())
              matchesPeriode = dossierDate >= semesterAgo
            }
            break
          case 'annee':
            if (dossierDate) {
              const yearAgo = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate())
              matchesPeriode = dossierDate >= yearAgo
            }
            break
          case 'personnalise':
            if (dateDebut && dateFin && dossierDate) {
              const debut = new Date(dateDebut)
              const fin = new Date(dateFin)
              matchesPeriode = dossierDate >= debut && dossierDate <= fin
            }
            break
        }
      }
      
      // Filtres par mois et année spécifiques
      const matchesMois = !selectedMois || dossier.mois === selectedMois
      const matchesAnnee = !selectedAnnee || dossier.annee === selectedAnnee
      const matchesTrimestre = !selectedTrimestre || dossier.trimestre === selectedTrimestre
      const matchesSemestre = !selectedSemestre || dossier.semestre === selectedSemestre
      
      return matchesSearch && matchesService && matchesBureau && matchesGestionnaire && 
             matchesPeriode && matchesMois && matchesAnnee && matchesTrimestre && matchesSemestre
    })
    
    setFilteredDossiers(filtered)
    setTotalItems(filtered.length)
    setTotalPages(Math.ceil(filtered.length / itemsPerPage))
    
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    setPaginatedDossiers(filtered.slice(startIndex, endIndex))
  }, [dossiers, searchTerm, selectedService, selectedBureau, selectedGestionnaire, 
      selectedPeriode, dateDebut, dateFin, selectedMois, selectedAnnee, selectedTrimestre, selectedSemestre, currentPage])

  // Fonction pour formater les dates en format standard pour manipulation
  const parseDate = (dateString: string | null | undefined): Date | null => {
    if (!dateString || dateString === '-' || dateString === null) {
      return null
    }
    
    try {
      // Gérer différents formats de date
      const formats = [
        // Format JJ/MM/AAAA
        /^(\d{2})\/(\d{2})\/(\d{4})$/,
        // Format AAAA-MM-DD
        /^(\d{4})-(\d{2})-(\d{2})$/,
        // Format avec timezone
        /^(\d{4})-(\d{2})-(\d{2})T/
      ]
      
      for (const regex of formats) {
        const match = dateString.match(regex)
        if (match) {
          if (regex === formats[0]) {
            // JJ/MM/AAAA
            const [, day, month, year] = match
            return new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
          } else if (regex === formats[1]) {
            // AAAA-MM-DD
            const [, year, month, day] = match
            return new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
          } else if (regex === formats[2]) {
            // AAAA-MM-DDT...
            return new Date(dateString)
          }
        }
      }
      
      // Fallback: essayer avec le constructeur Date
      const date = new Date(dateString)
      return isNaN(date.getTime()) ? null : date
    } catch (error) {
      console.warn('Erreur parsing date:', dateString, error)
      return null
    }
  }

  // Fonction pour formater les dates pour l'affichage
  const formatDate = (dateString: string | null | undefined): string => {
    if (!dateString || dateString === '-' || dateString === null) {
      return '-'
    }
    
    try {
      const date = parseDate(dateString)
      if (!date) {
        return dateString
      }
      
      return date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      })
    } catch {
      return dateString
    }
  }

  // Fonction pour obtenir l'année d'une date
  const getYearFromDate = (dateString: string | null | undefined): string => {
    const date = parseDate(dateString)
    return date ? date.getFullYear().toString() : '-'
  }

  // Fonction pour obtenir le mois d'une date
  const getMonthFromDate = (dateString: string | null | undefined): string => {
    const date = parseDate(dateString)
    if (!date) {
      return '-'
    }
    
    return date.toLocaleDateString('fr-FR', { month: 'long' }).toLowerCase()
  }

  // Fonction pour vérifier si une date est en retard
  const isDateOverdue = (dateString: string | null | undefined): boolean => {
    const date = parseDate(dateString)
    if (!date) {
      return false
    }
    
    return date < new Date()
  }

  const loadDossiers = async (offset = 0, append = false) => {
    try {
      if (offset === 0) {
        setRefreshing(true)
        setLoading(true)
      } else {
        setLoadingMore(true)
      }
      
      // Utilisation de notre API Stein pour charger les dossiers depuis OPEN_FILE avec limite et offset
      const response = await fetch(`https://api.steinhq.com/v1/storages/69b29fc6affba40a625e2379/OPEN_FILE?limit=200&offset=${offset}`)
      
      if (!response.ok) {
        throw new Error(`Erreur HTTP: ${response.status}`)
      }
      
      const data = await response.json()
      console.log(`Réponse Stein API (offset=${offset}, limit=200):`, data)
      
      if (data && data.length >= 0) {
        if (data.length === 0) {
          if (offset === 0) {
            setDossiers([])
            toast.success('Aucun dossier trouvé', 'Information')
          }
          setHasMoreData(false)
        } else {
          // Mapper les données pour les dossiers avec le bon format
          const dossiersData = data.map((item: any, index: number) => {
            const globalIndex = offset + index
            
            return {
              id: globalIndex.toString(),
              numero_dossier: item["Numéro Dossier"] || '-',
              bureau_id: item["Bureau"] || '-',
              service_id: item["Nom du Service"] || '-',
              date_ouverture: item["Date d'Ouverture"] || '-',
              client: item["Client"] || '-',
              personne_contact: item["Personne de Contact"] || '-',
              numero_client: item["Numéro Client"] || '-',
              date_livraison: item["Date de Livraison"] || '-',
              age_estime_dossier: item["Âge du Dossier (jrs)"] || '-',
              gestionnaire_dossier: item["Gestionnaire Dossier"] || '-',
              date_cloture: item["Date de Clôture"] || null,
              annee: getYearFromDate(item["Date d'Ouverture"]),
              mois: getMonthFromDate(item["Date d'Ouverture"]),
              description_cargo: item["Description du Cargo"] || '-',
              packages: item["Packages"] || '-',
              gross_mass: item["Gross Mass"] || '-',
              cbm: item["CBM"] || '-',
              nom_document: item["Nom du Document"] || '-',
              numero_document: item["Numéro du Document"] || '-',
              ...item
            }
          }).sort((a: any, b: any) => {
            // Trier par date d'ouverture la plus récente en premier
            const dateA = parseDate(a.date_ouverture)
            const dateB = parseDate(b.date_ouverture)
            if (!dateA) return 1
            if (!dateB) return -1
            return dateB.getTime() - dateA.getTime()
          })
          
          if (append) {
            setDossiers(prev => [...prev, ...dossiersData])
            toast.success(`${dossiersData.length} dossier(s) supplémentaire(s) chargé(s)`, 'Succès')
          } else {
            setDossiers(dossiersData)
            toast.success(`${dossiersData.length} dossier(s) chargé(s) avec succès`, 'Succès')
          }
          
          setHasMoreData(data.length === 200)
          setCurrentOffset(offset + data.length)
        }
      } else {
        setHasMoreData(false)
        toast.error('Erreur lors du chargement des dossiers', 'Erreur')
      }
    } catch (error) {
      console.error('Error lors du chargement des dossiers:', error)
      toast.error('Erreur de connexion au serveur', 'Erreur')
      setHasMoreData(false)
    } finally {
      setLoading(false)
      setRefreshing(false)
      setLoadingMore(false)
    }
  }

  const loadMoreDossiers = () => {
    if (hasMoreData && !loadingMore) {
      loadDossiers(currentOffset, true)
    }
  }

  // Fonctions pour le modal de détails
  const showDossierDetails = (dossier: any) => {
    setSelectedDossier(dossier)
    setShowDetailsModal(true)
  }

  const closeDossierDetails = () => {
    setShowDetailsModal(false)
    setSelectedDossier(null)
  }

  const handleDelete = async (id: string, numero: string) => {
    try {
      const success = await steinApi.deleteOpenFile({ id })
      if (success) {
        setDossiers(dossiers.filter(d => d.id !== id))
        toast.success('Dossier supprimé avec succès', 'Succès')
      } else {
        toast.error('Erreur lors de la suppression', 'Erreur')
      }
    } catch (error) {
      toast.error('Erreur lors de la suppression', 'Erreur')
    } finally {
      setDeleteConfirm({show: false, id: '', numero: ''})
    }
  }

  const cancelDelete = () => {
    setDeleteConfirm({show: false, id: '', numero: ''})
  }

  // Calcul des statistiques (filtrées par année si sélectionnée)
  const filteredDossiersForStats = statsYear 
    ? dossiers.filter(d => getYearFromDate(d.date_ouverture) === statsYear)
    : dossiers

  const stats = {
    total: filteredDossiersForStats.length,
    enCours: filteredDossiersForStats.filter(d => !d.date_cloture).length,
    clotures: filteredDossiersForStats.filter(d => d.date_cloture).length,
    enRetard: filteredDossiersForStats.filter(d => {
      return d.date_livraison && isDateOverdue(d.date_livraison) && !d.date_cloture
    }).length
  }

  // Statistiques par bureau
  const statsByBureau = filteredDossiersForStats.reduce((acc, dossier) => {
    const bureau = dossier.bureau_id || 'Non spécifié'
    acc[bureau] = (acc[bureau] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  // Statistiques par service
  const statsByService = filteredDossiersForStats.reduce((acc, dossier) => {
    const service = dossier.service_id || 'Non spécifié'
    acc[service] = (acc[service] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  // Statistiques par année (basé sur Date d'Ouverture)
  const statsByAnnee = filteredDossiersForStats.reduce((acc, dossier) => {
    const annee = getYearFromDate(dossier.date_ouverture) || 'Non spécifié'
    acc[annee] = (acc[annee] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  // Statistiques par mois (basé sur Date d'Ouverture)
  const statsByMois = filteredDossiersForStats.reduce((acc, dossier) => {
    const mois = getMonthFromDate(dossier.date_ouverture) || 'Non spécifié'
    acc[mois] = (acc[mois] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  // Statistiques par région (bureau)
  const statsByRegion = statsByBureau

  // Générer la liste des années dynamiquement basé sur les données réelles
  const getAnnees = () => {
    const yearsFromData = [...new Set(dossiers.map(d => getYearFromDate(d.date_ouverture)))].filter(year => year !== '-')
    const currentYear = new Date().getFullYear()
    
    // Ajouter quelques années futures pour anticiper
    const futureYears = []
    for (let i = 1; i <= 3; i++) {
      futureYears.push((currentYear + i).toString())
    }
    
    // Combiner années des données + années futures et trier
    const allYears = [...yearsFromData, ...futureYears].sort((a, b) => b.localeCompare(a))
    return allYears
  }

  const refreshData = () => {
    setCurrentPage(1)
    loadDossiers(0, false)
  }

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        flexDirection: 'column',
        gap: '20px'
      }}>
        <div style={{
          width: '50px', 
          height: '50px', 
          border: '4px solid var(--bordeaux)', 
          borderTop: '4px solid transparent',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <div>Chargement des dossiers...</div>
      </div>
    )
  }

  return (
    <>
      <div className="page-header">
        <h1>📂 Gestion des Dossiers</h1>
      </div>
      <div className="page-content">

        {/* Barre de recherche moderne */}
        <div style={{ 
          maxWidth: '1200px',
          margin: '0 auto 20px auto',
          background: 'white',
          borderRadius: '12px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.08)',
          padding: '20px',
          display: 'flex',
          gap: '15px',
          alignItems: 'center'
        }}>
          <div style={{ 
            flex: 1,
            position: 'relative'
          }}>
            <div style={{
              position: 'absolute',
              left: '15px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#999',
              fontSize: '14px'
            }}>
              🔍
            </div>
            <input
              type="text"
              placeholder="Rechercher un dossier par numéro, client ou contact..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                padding: '12px 15px 12px 45px',
                border: '2px solid #e9ecef',
                borderRadius: '10px',
                fontSize: '14px',
                backgroundColor: '#f8f9fa',
                transition: 'all 0.3s ease',
                outline: 'none'
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = 'var(--bordeaux)'
                e.currentTarget.style.backgroundColor = 'white'
                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(139, 0, 0, 0.1)'
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = '#e9ecef'
                e.currentTarget.style.backgroundColor = '#f8f9fa'
                e.currentTarget.style.boxShadow = 'none'
              }}
            />
          </div>
        </div>

        {/* Pagination et bouton "Charger plus" au-dessus du tableau */}
        <div style={{ 
          maxWidth: '1200px',
          margin: '0 auto 20px auto',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '20px',
          padding: '15px 20px',
          background: 'white',
          borderRadius: '12px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.08)'
        }}>
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '15px',
            color: '#495057',
            fontSize: '14px'
          }}>
            <span>
              Page <strong>{currentPage}</strong> sur <strong>{totalPages}</strong>
            </span>
            <span style={{ 
              background: 'var(--bordeaux)', 
              color: 'white', 
              padding: '4px 12px', 
              borderRadius: '15px',
              fontSize: '14px',
              fontWeight: '600'
            }}>
              {filteredDossiers.length} dossier{filteredDossiers.length > 1 ? 's' : ''}
            </span>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  style={{
                    background: currentPage === 1 ? '#e9ecef' : 'var(--bordeaux)',
                    border: 'none',
                    color: currentPage === 1 ? '#6c757d' : 'white',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                    fontSize: '14px',
                    fontWeight: '600',
                    transition: 'all 0.3s ease'
                  }}
                >
                  ⏮️
                </button>
                
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  style={{
                    background: currentPage === 1 ? '#e9ecef' : 'var(--bordeaux)',
                    border: 'none',
                    color: currentPage === 1 ? '#6c757d' : 'white',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                    fontSize: '14px',
                    fontWeight: '600',
                    transition: 'all 0.3s ease'
                  }}
                >
                  ⬅️
                </button>
                
                <button
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  style={{
                    background: currentPage === totalPages ? '#e9ecef' : 'var(--bordeaux)',
                    border: 'none',
                    color: currentPage === totalPages ? '#6c757d' : 'white',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                    fontSize: '14px',
                    fontWeight: '600',
                    transition: 'all 0.3s ease'
                  }}
                >
                  ➡️
                </button>
                
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  style={{
                    background: currentPage === totalPages ? '#e9ecef' : 'var(--bordeaux)',
                    border: 'none',
                    color: currentPage === totalPages ? '#6c757d' : 'white',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                    fontSize: '14px',
                    fontWeight: '600',
                    transition: 'all 0.3s ease'
                  }}
                >
                  ⏭️
                </button>
                
                <div style={{ width: '1px', height: '30px', background: '#e9ecef', margin: '0 10px' }}></div>
                
                {hasMoreData ? (
                  <button
                    onClick={() => loadMoreDossiers()}
                    disabled={loadingMore}
                    style={{
                      background: loadingMore 
                        ? '#6c757d' 
                        : 'linear-gradient(135deg, var(--bordeaux), #8B0000)',
                      border: 'none',
                      color: 'white',
                      padding: '10px 20px',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: '600',
                      cursor: loadingMore ? 'not-allowed' : 'pointer',
                      transition: 'all 0.3s ease',
                      boxShadow: loadingMore ? 'none' : '0 4px 15px rgba(139, 0, 0, 0.3)',
                      opacity: loadingMore ? 0.7 : 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                    onMouseEnter={(e) => {
                      if (!loadingMore) {
                        e.currentTarget.style.transform = 'translateY(-2px)'
                        e.currentTarget.style.boxShadow = '0 6px 20px rgba(139, 0, 0, 0.4)'
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!loadingMore) {
                        e.currentTarget.style.transform = 'translateY(0)'
                        e.currentTarget.style.boxShadow = '0 4px 15px rgba(139, 0, 0, 0.3)'
                      }
                    }}
                  >
                    {loadingMore ? (
                      <>
                        <div style={{
                          width: '16px',
                          height: '16px',
                          border: '2px solid rgba(255,255,255,0.3)',
                          borderTop: '2px solid white',
                          borderRadius: '50%',
                          animation: 'spin 1s linear infinite'
                        }}></div>
                        Chargement...
                      </>
                    ) : (
                      <>
                        <span>📥</span>
                        +200 lignes
                      </>
                    )}
                  </button>
                ) : (
                  <div style={{ 
                    color: '#28a745', 
                    fontSize: '14px',
                    fontWeight: '500',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <span>✅</span>
                    Tous chargés
                  </div>
                )}
              </div>
            </div>

            {/* Tableau moderne avec données paginées */}
            <div style={{ 
              maxWidth: '1200px',
              margin: '0 auto',
              background: 'white',
              borderRadius: '12px',
              boxShadow: '0 2px 10px rgba(0,0,0,0.08)',
              overflow: 'hidden'
            }}>
              <div style={{ 
                padding: '15px 20px',
                background: 'linear-gradient(135deg, #f8f9fa, #e9ecef)',
                borderBottom: '1px solid #dee2e6'
              }}>
                <h3 style={{ 
                  margin: 0, 
                  color: '#495057',
                  fontSize: '16px',
                  fontWeight: '600',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span style={{ 
                    background: 'linear-gradient(135deg, var(--bordeaux), #8B0000)',
                    color: 'white',
                    width: '30px',
                    height: '30px',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '16px'
                  }}>
                    📋
                  </span>
                  Liste des dossiers
                </h3>
              </div>
              
              <div style={{ overflowX: 'auto' }}>
                <table style={{ 
                  width: '100%', 
                  borderCollapse: 'collapse',
                  fontSize: '14px'
                }}>
                  <thead>
                    <tr style={{ 
                      background: 'linear-gradient(135deg, #495057, #6c757d)',
                      color: 'white'
                    }}>
                      <th style={{ 
                        padding: '15px 20px', 
                        textAlign: 'left',
                        fontWeight: '600',
                        fontSize: '14px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        borderBottom: '2px solid var(--bordeaux)'
                      }}>
                        Numéro Dossier
                      </th>
                      <th style={{ 
                        padding: '15px 20px', 
                        textAlign: 'left',
                        fontWeight: '600',
                        fontSize: '14px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        borderBottom: '2px solid var(--bordeaux)'
                      }}>
                        Client
                      </th>
                      <th style={{ 
                        padding: '15px 20px', 
                        textAlign: 'left',
                        fontWeight: '600',
                        fontSize: '14px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        borderBottom: '2px solid var(--bordeaux)'
                      }}>
                        Bureau
                      </th>
                      <th style={{ 
                        padding: '15px 20px', 
                        textAlign: 'left',
                        fontWeight: '600',
                        }}>
                          📋
                        </span>
                        Liste des dossiers
                      </h3>
                    </div>
                    
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ 
                        width: '100%', 
                        borderCollapse: 'collapse',
                        fontSize: '14px'
                      }}>
                        <thead>
                          <tr style={{ 
                            background: 'linear-gradient(135deg, #495057, #6c757d)',
                            color: 'white'
                          }}>
                            <th style={{ 
                              padding: '15px 20px', 
                              textAlign: 'left',
                              fontWeight: '600',
                              fontSize: '14px',
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px',
                              borderBottom: '2px solid var(--bordeaux)'
                            }}>
                              Numéro Dossier
                            </th>
                            <th style={{ 
                              padding: '15px 20px', 
                              textAlign: 'left',
                              fontWeight: '600',
                              fontSize: '14px',
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px',
                              borderBottom: '2px solid var(--bordeaux)'
                            }}>
                              Client
                            </th>
                            <th style={{ 
                              padding: '15px 20px', 
                              textAlign: 'left',
                              fontWeight: '600',
                              fontSize: '14px',
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px',
                              borderBottom: '2px solid var(--bordeaux)'
                            }}>
                              Bureau
                            </th>
                            <th style={{ 
                              padding: '15px 20px', 
                              textAlign: 'left',
                              fontWeight: '600',
                              fontSize: '14px',
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px',
                              borderBottom: '2px solid var(--bordeaux)'
                            }}>
                              Nom du Service
                            </th>
                            <th style={{ 
                              padding: '15px 20px', 
                              textAlign: 'left',
                              fontWeight: '600',
                              fontSize: '14px',
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px',
                              borderBottom: '2px solid var(--bordeaux)'
                            }}>
                              Date d'Ouverture
                            </th>
                            <th style={{ 
                              padding: '15px 20px', 
                              textAlign: 'left',
                              fontWeight: '600',
                              fontSize: '14px',
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px',
                              borderBottom: '2px solid var(--bordeaux)'
                            }}>
                              Gestionnaire Dossier
                            </th>
                            <th style={{ 
                              padding: '15px 20px', 
                              textAlign: 'right',
                              fontWeight: '600',
                              fontSize: '14px',
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px',
                              borderBottom: '2px solid var(--bordeaux)'
                            }}>
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedDossiers.length === 0 ? (
                            <tr>
                              <td colSpan={7} style={{ 
                                textAlign: 'center', 
                                padding: '60px 20px',
                                color: '#6c757d',
                                fontSize: '14px',
                                background: '#f8f9fa'
                              }}>
                                <div style={{ 
                                  fontSize: '64px', 
                                  marginBottom: '20px',
                                  opacity: '0.5'
                                }}>
                                  📂
                                </div>
                                <div style={{ fontWeight: '600', marginBottom: '10px' }}>
                                  Aucun dossier trouvé pour votre recherche
                                </div>
                                <div style={{ fontSize: '14px', opacity: '0.8' }}>
                                  Essayez de modifier votre recherche ou vos filtres
                                </div>
                              </td>
                            </tr>
                          ) : (
                            paginatedDossiers.map((dossier, index) => {
                              const isEnRetard = dossier.date_livraison && new Date(dossier.date_livraison) < new Date()
                              const statut = dossier.date_cloture ? 'Clôturé' : (isEnRetard ? 'En retard' : 'En cours')
                              
                              return (
                                <tr key={dossier.id} style={{
                                  background: index % 2 === 0 ? 'white' : '#f8f9fa',
                                  transition: 'all 0.2s ease',
                                  borderBottom: '1px solid #e9ecef'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.backgroundColor = '#e3f2fd'
                                  e.currentTarget.style.transform = 'scale(1.01)'
                                  e.currentTarget.style.boxShadow = '0 4px 15px rgba(0,0,0,0.1)'
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.backgroundColor = index % 2 === 0 ? 'white' : '#f8f9fa'
                                  e.currentTarget.style.transform = 'scale(1)'
                                  e.currentTarget.style.boxShadow = 'none'
                                }}>
                                  <td style={{ 
                                    padding: '15px 20px',
                                    fontWeight: '600',
                                    color: '#2c3e50'
                                  }}>
                                    <button
                                      onClick={() => showDossierDetails(dossier)}
                                      style={{
                                        background: 'none',
                                        border: 'none',
                                        color: 'var(--bordeaux)',
                                        fontWeight: '700',
                                        cursor: 'pointer',
                                        textDecoration: 'none',
                                        padding: '8px 12px',
                                        borderRadius: '6px',
                                        transition: 'all 0.3s ease',
                                        fontSize: '14px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                      }}
                                      onMouseEnter={(e) => {
                                        e.currentTarget.style.backgroundColor = 'var(--bordeaux)'
                                        e.currentTarget.style.color = 'white'
                                        e.currentTarget.style.transform = 'translateY(-2px)'
                                        e.currentTarget.style.boxShadow = '0 4px 15px rgba(139, 0, 0, 0.3)'
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.backgroundColor = 'transparent'
                                        e.currentTarget.style.color = 'var(--bordeaux)'
                                        e.currentTarget.style.transform = 'translateY(0)'
                                        e.currentTarget.style.boxShadow = 'none'
                                      }}
                                    >
                                      <span>📄</span>
                                      {dossier.numero_dossier}
                                    </button>
                                  </td>
                                  <td style={{ 
                                    padding: '15px 20px',
                                    color: '#495057',
                                    fontWeight: '500'
                                  }}>
                                    {dossier.client}
                                  </td>
                                  <td style={{ 
                                    padding: '15px 20px',
                                    color: '#495057'
                                  }}>
                                    <span style={{
                                      background: 'linear-gradient(135deg, #e3f2fd, #bbdefb)',
                                      color: '#1565c0',
                                      padding: '4px 10px',
                                      borderRadius: '15px',
                                      fontSize: '14px',
                                      fontWeight: '600'
                                    }}>
                                      {dossier.bureau_id}
                                    </span>
                                  </td>
                                  <td style={{ 
                                    padding: '15px 20px',
                                    color: '#495057'
                                  }}>
                                    {dossier.service_id}
                                  </td>
                                  <td style={{ 
                                    padding: '15px 20px',
                                    color: '#495057',
                                    fontWeight: '500'
                                  }}>
                                    {formatDate(dossier.date_ouverture)}
                                  </td>
                                  <td style={{ 
                                    padding: '15px 20px',
                                    color: '#495057'
                                  }}>
                                    <div style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px'
                                    }}>
                                      <span style={{
                                        width: '8px',
                                        height: '8px',
                                        border: '2px solid rgba(255,255,255,0.3)',
                                        borderTop: '2px solid white',
                                        borderRadius: '50%',
                                        animation: 'spin 1s linear infinite'
                                      }}></span>
                                      {dossier.gestionnaire_dossier}
                                    </div>
                                  </td>
                                  <td style={{ 
                                    padding: '15px 20px',
                                    textAlign: 'right'
                                  }}>
                                    <div style={{ 
                                      display: 'flex', 
                                      gap: '8px', 
                                      justifyContent: 'flex-end',
                                      alignItems: 'center'
                                    }}>
                                      <button
                                        style={{
                                          background: 'linear-gradient(135deg, #007bff, #0056b3)',
                                          border: 'none',
                                          color: 'white',
                                          padding: '8px 12px',
                                          borderRadius: '6px',
                                          cursor: 'pointer',
                                          fontSize: '14px',
                                          fontWeight: '600',
                                          transition: 'all 0.3s ease',
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '4px'
                                        }}
                                        onClick={() => {
                                          window.location.href = `/nouveau-dossier?edit=${dossier.id}`
                                        }}
                                        onMouseEnter={(e) => {
                                          e.currentTarget.style.transform = 'translateY(-2px)'
                                          e.currentTarget.style.boxShadow = '0 4px 15px rgba(0, 123, 255, 0.3)'
                                        }}
                                        onMouseLeave={(e) => {
                                          e.currentTarget.style.transform = 'translateY(0)'
                                          e.currentTarget.style.boxShadow = 'none'
                                        }}
                                        title="Modifier"
                                      >
                                        ✏️
                                      </button>
                                      <button
                                        style={{
                                          background: 'linear-gradient(135deg, #dc3545, #c82333)',
                                          border: 'none',
                                          color: 'white',
                                          padding: '8px 12px',
                                          borderRadius: '6px',
                                          cursor: 'pointer',
                                          fontSize: '14px',
                                          fontWeight: '600',
                                          transition: 'all 0.3s ease',
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '4px'
                                        }}
                                        onClick={() => handleDelete(dossier.id, dossier.numero_dossier)}
                                        onMouseEnter={(e) => {
                                          e.currentTarget.style.transform = 'translateY(-2px)'
                                          e.currentTarget.style.boxShadow = '0 4px 15px rgba(220, 53, 69, 0.3)'
                                        }}
                                        onMouseLeave={(e) => {
                                          e.currentTarget.style.transform = 'translateY(0)'
                                          e.currentTarget.style.boxShadow = 'none'
                                        }}
                                        title="Supprimer"
                                      >
                                        🗑️
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              )
                            })
                          )}
                        </tbody>
                      </table>
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '14px'
                }}>
                  📅
                </span>
                Par année
              </h4>
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', 
                gap: '15px'
              }}>
                {Object.entries(statsByAnnee)
                  .sort(([a], [b]) => b.localeCompare(a))
                  .map(([annee, count]) => (
                    <div key={annee} style={{ 
                      padding: '15px', 
                      backgroundColor: 'white', 
                      border: '1px solid #e9ecef', 
                      borderRadius: '8px',
                      textAlign: 'center',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                      transition: 'all 0.3s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-3px)'
                      e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.15)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)'
                      e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.08)'
                    }}>
                      <div style={{ 
                        fontWeight: '600', 
                        color: '#495057', 
                        fontSize: '14px',
                        marginBottom: '8px'
                      }}>
                        {annee}
                      </div>
                      <div style={{ 
                        fontSize: '20px', 
                        fontWeight: 'bold', 
                        color: 'var(--bordeaux)' 
                      }}>
                        {String(count)}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal de détails du dossier */}
      {showDetailsModal && selectedDossier && (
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
            borderRadius: '8px',
            maxWidth: '800px',
            width: '90%',
            maxHeight: '80vh',
            overflow: 'auto',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)'
          }}>
            {/* Barre de titre fixe */}
            <div style={{
              backgroundColor: 'var(--bordeaux)',
              color: 'white',
              padding: '15px 20px',
              borderRadius: '8px 8px 0 0',
              position: 'sticky',
              top: 0,
              zIndex: 10,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>
                {selectedDossier.numero_dossier}
              </h2>
              <button
                onClick={closeDossierDetails}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'white',
                  fontSize: '20px',
                  cursor: 'pointer',
                  padding: '0',
                  width: '30px',
                  height: '30px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '4px',
                  transition: 'background-color 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.2)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
              >
                ✕
              </button>
            </div>

            {/* Contenu des détails */}
            <div style={{ padding: '20px' }}>
              {/* Informations principales */}
              <div style={{ marginBottom: '30px' }}>
                <h3 style={{ marginBottom: '15px', color: 'var(--text-main)', fontSize: '16px' }}>📋 Informations principales</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '15px' }}>
                  <div>
                    <strong>Numéro Dossier:</strong> {selectedDossier.numero_dossier}
                  </div>
                  <div>
                    <strong>Client:</strong> {selectedDossier.client}
                  </div>
                  <div>
                    <strong>Personne de Contact:</strong> {selectedDossier.personne_contact}
                  </div>
                  <div>
                    <strong>Numéro Client:</strong> {selectedDossier.numero_client}
                  </div>
                  <div>
                    <strong>Bureau:</strong> {selectedDossier.bureau_id}
                  </div>
                  <div>
                    <strong>Nom du Service:</strong> {selectedDossier.service_id}
                  </div>
                  <div>
                    <strong>Gestionnaire Dossier:</strong> {selectedDossier.gestionnaire_dossier}
                  </div>
                </div>
              </div>

              {/* Dates et délais */}
              <div style={{ marginBottom: '30px' }}>
                <h3 style={{ marginBottom: '15px', color: 'var(--text-main)', fontSize: '16px' }}>📅 Dates et délais</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '15px' }}>
                  <div>
                    <strong>Date d'Ouverture:</strong> {formatDate(selectedDossier.date_ouverture)}
                  </div>
                  <div>
                    <strong>Date Début Opération:</strong> {formatDate(selectedDossier["Date Début Opération"])}
                  </div>
                  <div>
                    <strong>Date Cible de Clôture:</strong> {formatDate(selectedDossier["Date Cible de Clôture"])}
                  </div>
                  <div>
                    <strong>Date de Livraison:</strong> {formatDate(selectedDossier.date_livraison)}
                  </div>
                  <div>
                    <strong>Date de Clôture:</strong> {formatDate(selectedDossier.date_cloture)}
                  </div>
                  <div>
                    <strong>Âge du Dossier (jrs):</strong> {selectedDossier.age_estime_dossier}
                  </div>
                </div>
              </div>

              {/* Informations sur le cargo */}
              <div style={{ marginBottom: '30px' }}>
                <h3 style={{ marginBottom: '15px', color: 'var(--text-main)', fontSize: '16px' }}>📦 Informations sur le cargo</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '15px' }}>
                  <div>
                    <strong>Description du Cargo:</strong> {selectedDossier.description_cargo}
                  </div>
                  <div>
                    <strong>Packages:</strong> {selectedDossier.packages}
                  </div>
                  <div>
                    <strong>Gross Mass:</strong> {selectedDossier.gross_mass}
                  </div>
                  <div>
                    <strong>CBM:</strong> {selectedDossier.cbm}
                  </div>
                </div>
              </div>

              {/* Documents */}
              <div style={{ marginBottom: '30px' }}>
                <h3 style={{ marginBottom: '15px', color: 'var(--text-main)', fontSize: '16px' }}>📄 Documents</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '15px' }}>
                  <div>
                    <strong>Nom du Document:</strong> {selectedDossier.nom_document}
                  </div>
                  <div>
                    <strong>Numéro du Document:</strong> {selectedDossier.numero_document}
                  </div>
                </div>
              </div>

              {/* Informations de facturation */}
              <div style={{ marginBottom: '30px' }}>
                <h3 style={{ marginBottom: '15px', color: 'var(--text-main)', fontSize: '16px' }}>💰 Informations de facturation</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '15px' }}>
                  <div>
                    <strong>Num. Fiche Facturation:</strong> {selectedDossier["Num. Fiche Facturation"]}
                  </div>
                  <div>
                    <strong>Montant Fiche Facturation:</strong> {selectedDossier["Montant Fiche Facturation"]}
                  </div>
                  <div>
                    <strong>Date de Facturation:</strong> {formatDate(selectedDossier["Date de Facturation"])}
                  </div>
                  <div>
                    <strong>Numéro Facture:</strong> {selectedDossier["Numéro Facture"]}
                  </div>
                  <div>
                    <strong>Montant Facture:</strong> {selectedDossier["Montant Facture"]}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '30px' }}>
                <button
                  className="btn btn-secondary"
                  onClick={closeDossierDetails}
                  style={{ padding: '8px 16px' }}
                >
                  Fermer
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    window.location.href = `/nouveau-dossier?edit=${selectedDossier.id}`
                  }}
                  style={{ padding: '8px 16px' }}
                >
                  ✏️ Modifier
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmation de suppression */}
      {deleteConfirm.show && (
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
            borderRadius: '8px',
            padding: '20px',
            maxWidth: '400px',
            width: '90%',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)'
          }}>
            <h3 style={{ marginBottom: '15px', color: 'var(--text-main)' }}>⚠️ Confirmation de suppression</h3>
            <p style={{ marginBottom: '20px', color: 'var(--text-secondary)' }}>
              Êtes-vous sûr de vouloir supprimer le dossier <strong>{deleteConfirm.numero}</strong> ?<br />
              Cette action est irréversible.
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                className="btn btn-secondary"
                onClick={cancelDelete}
                style={{ padding: '8px 16px' }}
              >
                Annuler
              </button>
              <button
                className="btn btn-danger"
                onClick={() => handleDelete(deleteConfirm.id, deleteConfirm.numero)}
                style={{ padding: '8px 16px' }}
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
    </>
  )
}
