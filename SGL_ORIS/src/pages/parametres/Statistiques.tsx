import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast, ToastContainer } from '../../components/Toast'
import { steinApi } from '../../api/steinApi'

interface StatistiqueData {
  totalDossiers: number
  dossiersParBureau: { [key: string]: number }
  dossiersParService: { [key: string]: number }
  dossiersParGestionnaire: { [key: string]: number }
  dossiersParMois: { [key: string]: number }
  dossiersParStatut: { [key: string]: number }
}

export default function Statistiques() {
  const navigate = useNavigate()
  const toast = useToast()
  const [loading, setLoading] = useState(true)
  const [loadingProgress, setLoadingProgress] = useState(0)
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [stats, setStats] = useState<{ [year: number]: StatistiqueData }>({})

  // Fonction spécifique pour formater les dates d'ouverture en format dd/mm/yyyy
  const formatDateOuverture = (dateValue: any): string => {
    if (!dateValue || dateValue === '' || dateValue === null || dateValue === undefined) {
      return 'N/A'
    }
    
    try {
      let date: Date
      
      // Si c'est un timestamp numérique (milliseconds ou secondes)
      if (typeof dateValue === 'number') {
        // Déterminer si c'est en secondes ou en millisecondes
        if (dateValue < 10000000000) { // Secondes (avant 2286)
          date = new Date(dateValue * 1000)
        } else if (dateValue > 10000000000 && dateValue < 4102444800000) { // Millisecondes (1970-2100)
          date = new Date(dateValue)
        } else {
          return 'Timestamp invalide'
        }
      } else if (typeof dateValue === 'string') {
        // Nettoyer la chaîne
        const cleanDate = dateValue.toString().trim()
        
        // Si c'est déjà au format dd/mm/yyyy, le retourner tel quel
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(cleanDate)) {
          return cleanDate
        }
        
        // Si c'est au format dd-mm-yyyy, convertir
        if (/^\d{2}-\d{2}-\d{4}$/.test(cleanDate)) {
          const [day, month, year] = cleanDate.split('-')
          return `${day}/${month}/${year}`
        }
        
        // Si c'est au format yyyy-mm-dd, convertir
        if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
          const [year, month, day] = cleanDate.split('-')
          return `${day}/${month}/${year}`
        }
        
        // Si c'est un timestamp numérique en chaîne
        if (/^\d+$/.test(cleanDate)) {
          const timestamp = parseInt(cleanDate)
          if (timestamp < 10000000000) { // Secondes
            date = new Date(timestamp * 1000)
          } else if (timestamp > 10000000000 && timestamp < 4102444800000) { // Millisecondes
            date = new Date(timestamp)
          } else {
            return 'Timestamp invalide'
          }
        } else {
          // Essayer de créer une date à partir de la chaîne
          date = new Date(cleanDate)
          
          // Si la date est invalide, essayer des formats spécifiques
          if (isNaN(date.getTime())) {
            const parts = cleanDate.split(/[\/\-.]/)
            if (parts.length === 3) {
              const formats = [
                new Date(`${parts[2]}-${parts[1]}-${parts[0]}`), // yyyy-mm-dd
                new Date(`${parts[1]}/${parts[0]}/${parts[2]}`), // mm/dd/yyyy
                new Date(`${parts[0]}-${parts[1]}-${parts[2]}`), // dd-mm-yyyy
              ]
              
              for (const testDate of formats) {
                if (!isNaN(testDate.getTime())) {
                  date = testDate
                  break
                }
              }
            }
          }
        }
      } else {
        return 'Format non supporté'
      }
      
      // Vérifier si la date est valide
      if (isNaN(date.getTime())) {
        return 'Date invalide'
      }
      
      // Vérifier si la date est dans une plage raisonnable (1900-2100)
      const year = date.getFullYear()
      if (year < 1900 || year > 2100) {
        return 'Année invalide'
      }
      
      // Formater en dd/mm/yyyy
      const day = date.getDate().toString().padStart(2, '0')
      const month = (date.getMonth() + 1).toString().padStart(2, '0')
      const fullYear = date.getFullYear()
      
      return `${day}/${month}/${fullYear}`
    } catch (error) {
      console.error('Erreur lors du formatage de la date:', error, 'Valeur:', dateValue)
      return 'Erreur de formatage'
    }
  }

  // Couleurs pour les graphiques
  const colors = [
    '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', 
    '#9966FF', '#FF9F40', '#FF6384', '#C9CBCF'
  ]

  useEffect(() => {
    loadStatistiques()
  }, [selectedYear])

  const loadStatistiques = async () => {
    try {
      setLoading(true)
      setLoadingProgress(0)
      
      // Vérifier si les statistiques pour cette année sont déjà chargées
      if (stats[selectedYear]) {
        setLoadingProgress(100)
        setTimeout(() => {
          setLoadingProgress(0)
        }, 300)
        setLoading(false)
        return
      }
      
      // Simuler la progression
      setLoadingProgress(20)
      
      // Récupérer tous les dossiers
      const response = await steinApi.readSheet('OPEN_FILE')
      
      setLoadingProgress(60)
      
      if (response.success && response.data) {
        const dossiers = response.data
        const currentYearStats: StatistiqueData = {
          totalDossiers: 0,
          dossiersParBureau: {},
          dossiersParService: {},
          dossiersParGestionnaire: {},
          dossiersParMois: {},
          dossiersParStatut: {}
        }
        
        setLoadingProgress(80)

        // Traiter les données pour l'année sélectionnée
        dossiers.forEach(dossier => {
          const dateOuverture = dossier["Date d'Ouverture"]
          if (dateOuverture) {
            try {
              // Utiliser formatDateOuverture pour parser correctement les timestamps
              const formattedDate = formatDateOuverture(dateOuverture)
              if (formattedDate !== 'N/A' && formattedDate !== 'Date invalide' && formattedDate !== 'Timestamp invalide') {
                // Recréer la date à partir du format dd/mm/yyyy
                const [day, month, year] = formattedDate.split('/')
                const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
                const dossierYear = date.getFullYear()
                
                // Ne traiter que les dossiers de l'année sélectionnée
                if (dossierYear === selectedYear) {
                  currentYearStats.totalDossiers++
                  
                  // Par bureau
                  const bureau = dossier["Bureau"] || 'Non spécifié'
                  currentYearStats.dossiersParBureau[bureau] = (currentYearStats.dossiersParBureau[bureau] || 0) + 1

                  // Par service
                  const service = dossier["Nom du Service"] || 'Non spécifié'
                  currentYearStats.dossiersParService[service] = (currentYearStats.dossiersParService[service] || 0) + 1

                  // Par gestionnaire
                  const gestionnaire = dossier["Gestionnaire Dossier"] || 'Non spécifié'
                  currentYearStats.dossiersParGestionnaire[gestionnaire] = (currentYearStats.dossiersParGestionnaire[gestionnaire] || 0) + 1

                  // Par mois
                  const mois = date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
                  currentYearStats.dossiersParMois[mois] = (currentYearStats.dossiersParMois[mois] || 0) + 1

                  // Par statut (si disponible)
                  const statut = dossier["Statut"] || 'En cours'
                  currentYearStats.dossiersParStatut[statut] = (currentYearStats.dossiersParStatut[statut] || 0) + 1
                }
              }
            } catch (error) {
              console.error('Erreur de formatage de date:', error)
            }
          }
        })
        
        setLoadingProgress(100)
        
        // Mettre à jour les statistiques pour l'année sélectionnée
        setStats(prev => ({
          ...prev,
          [selectedYear]: currentYearStats
        }))
        
        // Réinitialiser la progression après un court délai
        setTimeout(() => {
          setLoadingProgress(0)
        }, 500)
      } else {
        toast.error('Erreur lors du chargement des statistiques', 'Erreur')
        setLoadingProgress(0)
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur lors du chargement des statistiques', 'Erreur')
      setLoadingProgress(0)
    } finally {
      setLoading(false)
    }
  }

  // Fonction pour créer un graphique camembert simple en SVG
  const PieChart = ({ data, title }: { data: { [key: string]: number }, title: string }) => {
    const entries = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 6)
    const total = entries.reduce((sum, [, value]) => sum + value, 0)
    
    if (total === 0) return null

    let currentAngle = 0
    const centerX = 100
    const centerY = 100
    const radius = 80

    return (
      <div style={{ textAlign: 'center' }}>
        <h3 style={{ marginBottom: '20px', color: '#333' }}>{title}</h3>
        <svg width="200" height="200" viewBox="0 0 200 200">
          {entries.map(([label, value], index) => {
            const percentage = (value / total) * 100
            const angle = (percentage / 100) * 360
            const endAngle = currentAngle + angle
            
            const x1 = centerX + radius * Math.cos((currentAngle * Math.PI) / 180)
            const y1 = centerY + radius * Math.sin((currentAngle * Math.PI) / 180)
            const x2 = centerX + radius * Math.cos((endAngle * Math.PI) / 180)
            const y2 = centerY + radius * Math.sin((endAngle * Math.PI) / 180)
            
            const largeArcFlag = angle > 180 ? 1 : 0
            
            const pathData = [
              `M ${centerX} ${centerY}`,
              `L ${x1} ${y1}`,
              `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
              'Z'
            ].join(' ')
            
            currentAngle = endAngle
            
            return (
              <g key={label}>
                <path
                  d={pathData}
                  fill={colors[index % colors.length]}
                  stroke="white"
                  strokeWidth="2"
                />
                {percentage > 5 && (
                  <text
                    x={centerX + (radius / 2) * Math.cos(((currentAngle - angle / 2) * Math.PI) / 180)}
                    y={centerY + (radius / 2) * Math.sin(((currentAngle - angle / 2) * Math.PI) / 180)}
                    fill="white"
                    fontSize="12"
                    fontWeight="bold"
                    textAnchor="middle"
                    dominantBaseline="middle"
                  >
                    {`${percentage.toFixed(0)}%`}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
        <div style={{ marginTop: '10px', fontSize: '12px', color: '#666' }}>
          {entries.map(([label, value], index) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '2px 0' }}>
              <span style={{ display: 'flex', alignItems: 'center' }}>
                <span 
                  style={{ 
                    width: '12px', 
                    height: '12px', 
                    backgroundColor: colors[index % colors.length], 
                    marginRight: '5px',
                    borderRadius: '2px'
                  }}
                />
                {label}
              </span>
              <span style={{ fontWeight: 'bold' }}>{value}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // Fonction pour créer un graphique à barres simple
  const BarChart = ({ data, title }: { data: { [key: string]: number }, title: string }) => {
    const entries = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 8)
    const maxValue = Math.max(...entries.map(([, value]) => value))
    
    return (
      <div style={{ textAlign: 'center' }}>
        <h3 style={{ marginBottom: '20px', color: '#333' }}>{title}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {entries.map(([label, value], index) => {
            const barWidth = maxValue > 0 ? (value / maxValue) * 100 : 0
            return (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ 
                  minWidth: '120px', 
                  fontSize: '12px', 
                  textAlign: 'right',
                  color: '#666'
                }}>
                  {label.length > 15 ? label.substring(0, 15) + '...' : label}
                </span>
                <div style={{ 
                  flex: 1, 
                  height: '20px', 
                  backgroundColor: '#f0f0f0', 
                  borderRadius: '3px',
                  overflow: 'hidden'
                }}>
                  <div
                    style={{
                      width: `${barWidth}%`,
                      height: '100%',
                      backgroundColor: colors[index % colors.length],
                      transition: 'width 0.3s ease'
                    }}
                  />
                </div>
                <span style={{ 
                  minWidth: '40px', 
                  fontSize: '12px', 
                  fontWeight: 'bold',
                  color: '#333'
                }}>
                  {value}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <button
            onClick={() => navigate(-1)}
            style={{
              background: 'transparent',
              border: 'none',
              fontSize: '24px',
              cursor: 'pointer',
              padding: '5px',
              borderRadius: '5px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(0,0,0,0.1)'
              e.currentTarget.style.transform = 'translateX(-2px)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent'
              e.currentTarget.style.transform = 'translateX(0)'
            }}
            title="Retour"
          >
            ←
          </button>
          <h1>📊 Statistiques des Dossiers</h1>
        </div>
      </div>

      <div className="page-content" style={{ padding: '20px' }}>
        {/* Progress Bar collée au titre */}
        {loadingProgress > 0 && (
          <div style={{ 
            width: '100%',
            height: '4px',
            backgroundColor: '#e9ecef',
            borderRadius: '2px',
            overflow: 'hidden',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
          }}>
            <div style={{
              width: `${loadingProgress}%`,
              height: '100%',
              background: loadingProgress < 100 
                ? 'linear-gradient(90deg, #007bff, #0056b3)' 
                : 'linear-gradient(90deg, #28a745, #20c997)',
              transition: 'width 0.3s ease',
              animation: loadingProgress < 100 ? 'pulse 1.5s infinite' : 'none',
              boxShadow: '0 0 8px rgba(0, 123, 255, 0.5)'
            }} />
          </div>
        )}
        
        {/* Onglets par année */}
        <div style={{
          background: 'white',
          borderRadius: '10px',
          padding: '20px',
          marginBottom: '20px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
        }}>
          <div style={{ 
            display: 'flex', 
            gap: '10px',
            borderBottom: '2px solid #e9ecef',
            paddingBottom: '10px',
            marginBottom: '20px'
          }}>
            {[2025, 2026, ...Array.from({ length: 5 }, (_, i) => new Date().getFullYear() + i)].filter((year, index, self) => self.indexOf(year) === index).sort().map(year => (
              <button
                key={year}
                onClick={() => setSelectedYear(year)}
                style={{
                  background: selectedYear === year ? '#007bff' : 'transparent',
                  color: selectedYear === year ? 'white' : '#6c757d',
                  border: selectedYear === year ? 'none' : '1px solid #dee2e6',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: selectedYear === year ? '600' : '400',
                  transition: 'all 0.3s ease',
                  whiteSpace: 'nowrap'
                }}
                onMouseEnter={(e) => {
                  if (selectedYear !== year) {
                    e.currentTarget.style.background = '#f8f9fa'
                    e.currentTarget.style.borderColor = '#007bff'
                  }
                }}
                onMouseLeave={(e) => {
                  if (selectedYear !== year) {
                    e.currentTarget.style.background = 'transparent'
                    e.currentTarget.style.borderColor = '#dee2e6'
                  }
                }}
              >
                {year}
                {year === new Date().getFullYear() && ' (Actuelle)'}
              </button>
            ))}
          </div>
        </div>
        
        {/* Carte résumé */}
        <div style={{
          background: 'white',
          borderRadius: '10px',
          padding: '20px',
          marginBottom: '20px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
        }}>
          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            <h2 style={{ color: '#333', marginBottom: '10px' }}>Total des dossiers</h2>
            <div style={{ 
              fontSize: '48px', 
              fontWeight: 'bold', 
              color: '#007bff',
              margin: '20px 0'
            }}>
              {stats[selectedYear]?.totalDossiers || (loading ? '...' : '0')}
            </div>
            <div style={{ 
              fontSize: '14px', 
              color: '#6c757d',
              marginBottom: '10px'
            }}>
              Dossiers en {selectedYear}
            </div>
          </div>
        </div>

        {/* Graphiques */}
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', 
          gap: '20px' 
        }}>
          {/* Graphique par bureau */}
          <div style={{
            background: 'white',
            borderRadius: '10px',
            padding: '20px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
          }}>
            <PieChart data={loading ? {} : (stats[selectedYear]?.dossiersParBureau || {})} title="Dossiers par Bureau" />
          </div>

          {/* Graphique par service */}
          <div style={{
            background: 'white',
            borderRadius: '10px',
            padding: '20px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
          }}>
            <PieChart data={loading ? {} : (stats[selectedYear]?.dossiersParService || {})} title="Dossiers par Service" />
          </div>

          {/* Graphique par gestionnaire */}
          <div style={{
            background: 'white',
            borderRadius: '10px',
            padding: '20px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
          }}>
            <BarChart data={loading ? {} : (stats[selectedYear]?.dossiersParGestionnaire || {})} title="Dossiers par Gestionnaire" />
          </div>

          {/* Graphique par mois */}
          <div style={{
            background: 'white',
            borderRadius: '10px',
            padding: '20px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
          }}>
            <BarChart data={loading ? {} : (stats[selectedYear]?.dossiersParMois || {})} title="Dossiers par Mois" />
          </div>

          {/* Graphique par statut */}
          <div style={{
            background: 'white',
            borderRadius: '10px',
            padding: '20px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
          }}>
            <PieChart data={loading ? {} : (stats[selectedYear]?.dossiersParStatut || {})} title="Dossiers par Statut" />
          </div>
        </div>

        {/* Bouton de rafraîchissement */}
        <div style={{ textAlign: 'center', marginTop: '30px' }}>
          <button
            onClick={loadStatistiques}
            disabled={loading}
            style={{
              background: loading ? '#6c757d' : '#007bff',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '8px',
              cursor: loading ? 'not-allowed' : 'pointer',
              fontSize: '14px',
              fontWeight: '600',
              transition: 'all 0.3s ease'
            }}
            onMouseEnter={(e) => {
              if (!loading) {
                e.currentTarget.style.background = '#0056b3'
                e.currentTarget.style.transform = 'translateY(-2px)'
              }
            }}
            onMouseLeave={(e) => {
              if (!loading) {
                e.currentTarget.style.background = '#007bff'
                e.currentTarget.style.transform = 'translateY(0)'
              }
            }}
          >
            🔄 {loading ? 'Chargement...' : 'Rafraîchir les statistiques'}
          </button>
        </div>
      </div>

      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
    </>
  )
}
