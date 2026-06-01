import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast, ToastContainer } from '../../components/Toast'

interface DossierEncoursItem {
  id: string
  reference: string
  client: string
  bureau: string
  service: string
  date_debut: string
  date_fin_prevue: string
  gestionnaire: string
  progression: number
  statut: 'en_cours' | 'en_pause' | 'en_retard' | 'en_attente_validation'
  priorite: 'basse' | 'moyenne' | 'haute' | 'urgente'
  etapes: string[]
}

export default function DossierEncours() {
  const navigate = useNavigate()
  const toast = useToast()
  
  const [dossiers, setDossiers] = useState<DossierEncoursItem[]>([])
  const [loading, setLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [refreshProgress, setRefreshProgress] = useState(0)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [showFilterBlock, setShowFilterBlock] = useState(false)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; item: DossierEncoursItem | null }>({ x: 0, y: 0, item: null })
  const [selectedRow, setSelectedRow] = useState<string | null>(null)
  const [showDetails, setShowDetails] = useState(false)
  const [selectedDossier, setSelectedDossier] = useState<DossierEncoursItem | null>(null)
  const [filterStatus, setFilterStatus] = useState<string>('tous')

  // Données de démonstration
  useEffect(() => {
    const mockData: DossierEncoursItem[] = [
      {
        id: '1',
        reference: 'DOS-2024-001',
        client: 'World Cargo Ltd',
        bureau: 'Kinshasa',
        service: 'Transport Maritime',
        date_debut: '2024-01-10',
        date_fin_prevue: '2024-02-15',
        gestionnaire: 'Jean Dupont',
        progression: 75,
        statut: 'en_cours',
        priorite: 'haute',
        etapes: ['Réception', 'Douane', 'Transport en cours', 'Livraison']
      },
      {
        id: '2',
        reference: 'DOS-2024-002',
        client: 'Global Logistics',
        bureau: 'Lubumbashi',
        service: 'Transport Aérien',
        date_debut: '2024-01-15',
        date_fin_prevue: '2024-01-30',
        gestionnaire: 'Marie Curie',
        progression: 45,
        statut: 'en_pause',
        priorite: 'moyenne',
        etapes: ['Réception', 'En attente documents', 'Douane', 'Livraison']
      },
      {
        id: '3',
        reference: 'DOS-2024-003',
        client: 'SGL Trading',
        bureau: 'Matadi',
        service: 'Douane',
        date_debut: '2024-01-05',
        date_fin_prevue: '2024-01-20',
        gestionnaire: 'Pierre Martin',
        progression: 90,
        statut: 'en_retard',
        priorite: 'basse',
        etapes: ['Réception', 'Douane', 'Transport', 'Livraison']
      },
      {
        id: '4',
        reference: 'DOS-2024-004',
        client: 'African Express',
        bureau: 'Kinshasa',
        service: 'Entreposage',
        date_debut: '2024-01-20',
        date_fin_prevue: '2024-02-10',
        gestionnaire: 'Sophie Laurent',
        progression: 30,
        statut: 'en_attente_validation',
        priorite: 'urgente',
        etapes: ['Réception', 'Contrôle qualité', 'Mise en stock']
      }
    ]
    setDossiers(mockData)
  }, [])

  // Filtrage des dossiers
  const filteredDossiers = dossiers.filter(dossier => {
    const matchesSearch = dossier.reference.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         dossier.client.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         dossier.service.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesStatus = filterStatus === 'tous' || dossier.statut === filterStatus
    
    return matchesSearch && matchesStatus
  })

  // Calcul des statistiques
  const stats = {
    total: dossiers.length,
    en_cours: dossiers.filter(d => d.statut === 'en_cours').length,
    en_pause: dossiers.filter(d => d.statut === 'en_pause').length,
    en_retard: dossiers.filter(d => d.statut === 'en_retard').length,
    en_attente_validation: dossiers.filter(d => d.statut === 'en_attente_validation').length,
    progression_moyenne: Math.round(dossiers.reduce((sum, d) => sum + d.progression, 0) / dossiers.length)
  }

  const getStatusColor = (statut: string) => {
    switch (statut) {
      case 'en_cours': return '#28a745'
      case 'en_pause': return '#ffc107'
      case 'en_retard': return '#dc3545'
      case 'en_attente_validation': return '#007bff'
      default: return '#6c757d'
    }
  }

  const getStatusText = (statut: string) => {
    switch (statut) {
      case 'en_cours': return 'En cours'
      case 'en_pause': return 'En pause'
      case 'en_retard': return 'En retard'
      case 'en_attente_validation': return 'En attente validation'
      default: return statut
    }
  }

  const getPriorityColor = (priorite: string) => {
    switch (priorite) {
      case 'basse': return '#28a745'
      case 'moyenne': return '#ffc107'
      case 'haute': return '#fd7e14'
      case 'urgente': return '#dc3545'
      default: return '#6c757d'
    }
  }

  // Fonctions utilitaires standards
  const handleContextMenu = (e: React.MouseEvent, item: DossierEncoursItem) => {
    e.preventDefault()
    setSelectedRow(item.id)
    setContextMenu({ x: e.clientX, y: e.clientY, item })
  }

  const handleContextMenuAction = (action: string, item: DossierEncoursItem) => {
    switch (action) {
      case 'visualiser':
        setSelectedDossier(item)
        setShowDetails(true)
        break
      case 'modifier':
        navigate('/nouveau-dossier', { state: { dossier: item, editMode: true } })
        break
      case 'documents':
        navigate('/nouveau-dossier', { state: { dossier: item, documentsMode: true } })
        break
    }
    setContextMenu({ x: 0, y: 0, item: null })
    setSelectedRow(null)
  }

  const handleSearch = (term: string) => {
    setSearchTerm(term)
  }

  const handleClearSearch = () => {
    setSearchTerm('')
    toast.info('Recherche réinitialisée', 'Recherche')
  }

  const handleRefresh = () => {
    setIsRefreshing(true)
    setRefreshProgress(0)
    
    // Simulation de progression
    const progressInterval = setInterval(() => {
      setRefreshProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval)
          return 100
        }
        return prev + 20
      })
    }, 300)
    
    // Simulation de chargement des données
    setTimeout(() => {
      setIsRefreshing(false)
      setRefreshProgress(0)
      setLoading(true)
      setTimeout(() => setLoading(false), 1000)
      console.log('Données actualisées')
    }, 2000)
  }

  const handleExportExcel = () => {
    toast.info('Exportation vers Excel en cours...', 'Export')
    setTimeout(() => {
      toast.success('Exportation vers Excel réussie', 'Export')
    }, 1500)
  }

  const handleFilterClick = (e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation()
    }
    setShowFilterBlock(!showFilterBlock)
  }

  const handleClickOutside = () => {
    setContextMenu({ x: 0, y: 0, item: null })
    setSelectedRow(null)
  }

  useEffect(() => {
    const handleGlobalClick = (event: MouseEvent) => {
      if (contextMenu.item) {
        handleClickOutside()
      }
    }

    document.addEventListener('click', handleGlobalClick)
    return () => {
      document.removeEventListener('click', handleGlobalClick)
    }
  }, [contextMenu.item])

  const getProgressionColor = (progression: number) => {
    if (progression >= 80) return '#28a745'
    if (progression >= 60) return '#007bff'
    if (progression >= 40) return '#ffc107'
    if (progression >= 20) return '#fd7e14'
    return '#dc3545'
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR')
  }

  const handleViewDetails = (dossier: DossierEncoursItem) => {
    setSelectedDossier(dossier)
    setShowDetails(true)
  }

  const handleUpdateProgression = (dossierId: string, newProgression: number) => {
    setDossiers(prev => prev.map(d => 
      d.id === dossierId ? { ...d, progression: newProgression } : d
    ))
    toast.success('Progression mise à jour', 'Succès')
  }

  return (
    <>
      <style>{`
        .dossier-encours {
          padding: 0;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }
        
        .page-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
          padding: 15px 20px;
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        
        .page-header > div {
          display: flex;
          align-items: center;
          gap: 15px;
          margin: 0;
        }
        
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 20px;
          margin-bottom: 30px;
          padding: 0 20px;
        }
        
        .stat-card {
          background: white;
          padding: 20px;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          border-left: 4px solid #007bff;
        }
        
        .stat-card.success {
          border-left-color: #28a745;
        }
        
        .stat-card.warning {
          border-left-color: #ffc107;
        }
        
        .stat-card.danger {
          border-left-color: #dc3545;
        }
        
        .stat-value {
          font-size: 24px;
          font-weight: bold;
          margin-bottom: 5px;
        }
        
        .stat-label {
          color: #666;
          font-size: 14px;
        }
        
        .table-container {
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          overflow: hidden;
          margin: 0 20px;
        }
        
        .data-table {
          width: 100%;
          border-collapse: collapse;
        }
        
        .data-table th {
          background: #f8f9fa;
          padding: 12px;
          text-align: left;
          font-weight: 600;
          color: #333;
          border-bottom: 2px solid #dee2e6;
        }
        
        .data-table td {
          padding: 12px;
          border-bottom: 1px solid #dee2e6;
        }
        
        .data-table tr:hover {
          background: #f8f9fa;
        }
        
        .status-badge {
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: 600;
          color: white;
        }
        
        .priority-badge {
          padding: 2px 6px;
          border-radius: 3px;
          font-size: 11px;
          font-weight: 600;
          color: white;
        }
        
        .progression-bar {
          width: 100px;
          height: 20px;
          background: #e9ecef;
          border-radius: 10px;
          overflow: hidden;
          position: relative;
        }
        
        .progression-fill {
          height: 100%;
          transition: width 0.3s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 11px;
          font-weight: 600;
        }
        
        .action-buttons {
          display: flex;
          gap: 5px;
        }
        
        .btn-action {
          padding: 4px 8px;
          border: none;
          border-radius: 3px;
          cursor: pointer;
          font-size: 12px;
          transition: all 0.3s ease;
        }
        
        .btn-view {
          background: #007bff;
          color: white;
        }
        
        .btn-view:hover {
          background: #0056b3;
        }
        
        .btn-update {
          background: #28a745;
          color: white;
        }
        
        .btn-update:hover {
          background: #1e7e34;
        }
        
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0,0,0,0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 0 20px;
        }
        
        .modal-content {
          background: white;
          padding: 30px;
          border-radius: 8px;
          max-width: 600px;
          width: 90%;
          max-height: 80vh;
          overflow-y: auto;
        }
        
        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
        }
        
        .modal-close {
          background: none;
          border: none;
          font-size: 24px;
          cursor: pointer;
          color: #666;
        }
        
        .detail-row {
          display: flex;
          justify-content: space-between;
          padding: 10px 0;
          border-bottom: 1px solid #eee;
        }
        
        .detail-label {
          font-weight: 600;
          color: #333;
        }
        
        .detail-value {
          color: #666;
        }
        
        .etapes-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-top: 5px;
        }
        
        .etape-item {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px;
          background: #f8f9fa;
          border-radius: 4px;
          font-size: 12px;
        }
        
        .etape-number {
          background: #007bff;
          color: white;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 10px;
          font-weight: 600;
        }
        
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        .fade-in {
          animation: fadeIn 0.3s ease-in-out;
        }
      `}</style>

      <div className="dossier-encours">
        {/* En-tête de page sans margin */}
        <div className="page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <i className="nav-icon fas fa-folder-open" style={{ fontSize: '20px', color: '#000', fontWeight: 'normal' }}></i>
            <h1 style={{ margin: 0, color: '#333', fontSize: '20px', fontWeight: 'normal' }}>
              Dossiers en Cours
            </h1>
          </div>
        </div>

        {/* Statistiques */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value">{stats.total}</div>
            <div className="stat-label">Total Dossiers</div>
          </div>
          <div className="stat-card success">
            <div className="stat-value">{stats.en_cours}</div>
            <div className="stat-label">En Cours</div>
          </div>
          <div className="stat-card warning">
            <div className="stat-value">{stats.en_pause}</div>
            <div className="stat-label">En Pause</div>
          </div>
          <div className="stat-card danger">
            <div className="stat-value">{stats.en_retard}</div>
            <div className="stat-label">En Retard</div>
          </div>
        </div>

        {/* Tableau des dossiers */}
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Client</th>
                <th>Bureau</th>
                <th>Service</th>
                <th>Date Début</th>
                <th>Fin Prévue</th>
                <th>Gestionnaire</th>
                <th>Progression</th>
                <th>Statut</th>
                <th>Priorité</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredDossiers.map((dossier) => (
                <tr key={dossier.id}>
                  <td style={{ fontWeight: '600' }}>{dossier.reference}</td>
                  <td>{dossier.client}</td>
                  <td>{dossier.bureau}</td>
                  <td>{dossier.service}</td>
                  <td>{formatDate(dossier.date_debut)}</td>
                  <td>{formatDate(dossier.date_fin_prevue)}</td>
                  <td>{dossier.gestionnaire}</td>
                  <td>
                    <div className="progression-bar">
                      <div 
                        className="progression-fill"
                        style={{ 
                          width: `${dossier.progression}%`,
                          backgroundColor: getProgressionColor(dossier.progression)
                        }}
                      >
                        {dossier.progression}%
                      </div>
                    </div>
                  </td>
                  <td>
                    <span 
                      className="status-badge"
                      style={{ backgroundColor: getStatusColor(dossier.statut) }}
                    >
                      {getStatusText(dossier.statut)}
                    </span>
                  </td>
                  <td>
                    <span 
                      className="priority-badge"
                      style={{ backgroundColor: getPriorityColor(dossier.priorite) }}
                    >
                      {dossier.priorite.toUpperCase()}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button 
                        className="btn-action btn-view"
                        onClick={() => handleViewDetails(dossier)}
                      >
                        👁️
                      </button>
                      <button 
                        className="btn-action btn-update"
                        onClick={() => {
                          const newProgression = prompt('Nouvelle progression (0-100):', dossier.progression.toString())
                          if (newProgression && !isNaN(Number(newProgression))) {
                            const updatedDossiers = dossiers.map(d => 
                              d.id === dossier.id 
                                ? { ...d, progression: Number(newProgression) }
                                : d
                            )
                            setDossiers(updatedDossiers)
                            toast.success('Progression mise à jour', 'Succès')
                          }
                        }}
                      >
                        📊
                      </button>
                      <button
                        className="btn-action"
                        style={{ background: '#17a2b8', color: 'white' }}
                        onClick={() => navigate('/nouveau-dossier')}
                        title="Créer un nouveau dossier"
                      >
                        ➕
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {filteredDossiers.length === 0 && (
            <div style={{ 
              padding: '40px', 
              textAlign: 'center', 
              color: '#666',
              backgroundColor: '#f8f9fa'
            }}>
              Aucun dossier en cours trouvé pour les critères sélectionnés.
            </div>
          )}
        </div>

        {/* Modal de détails */}
        {showDetails && selectedDossier && (
          <div className="modal-overlay" onClick={() => setShowDetails(false)}>
            <div className="modal-content fade-in" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 style={{ margin: 0, color: '#333' }}>
                  Détails du dossier
                </h2>
                <button className="modal-close" onClick={() => setShowDetails(false)}>
                  ×
                </button>
              </div>
              
              <div>
                <div className="detail-row">
                  <span className="detail-label">Référence:</span>
                  <span className="detail-value">{selectedDossier.reference}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Client:</span>
                  <span className="detail-value">{selectedDossier.client}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Bureau:</span>
                  <span className="detail-value">{selectedDossier.bureau}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Service:</span>
                  <span className="detail-value">{selectedDossier.service}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Date de début:</span>
                  <span className="detail-value">{formatDate(selectedDossier.date_debut)}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Fin prévue:</span>
                  <span className="detail-value">{formatDate(selectedDossier.date_fin_prevue)}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Gestionnaire:</span>
                  <span className="detail-value">{selectedDossier.gestionnaire}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Progression:</span>
                  <span className="detail-value">
                    <div className="progression-bar">
                      <div 
                        className="progression-fill"
                        style={{ 
                          width: `${selectedDossier.progression}%`,
                          backgroundColor: getProgressionColor(selectedDossier.progression)
                        }}
                      >
                        {selectedDossier.progression}%
                      </div>
                    </div>
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Statut:</span>
                  <span className="detail-value">
                    <span 
                      className="status-badge"
                      style={{ backgroundColor: getStatusColor(selectedDossier.statut) }}
                    >
                      {getStatusText(selectedDossier.statut)}
                    </span>
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Priorité:</span>
                  <span className="detail-value">
                    <span 
                      className="priority-badge"
                      style={{ backgroundColor: getPriorityColor(selectedDossier.priorite) }}
                    >
                      {selectedDossier.priorite.toUpperCase()}
                    </span>
                  </span>
                </div>
                <div className="detail-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                  <span className="detail-label">Étapes:</span>
                  <div className="etapes-list">
                    {selectedDossier.etapes.map((etape, index) => (
                      <div key={index} className="etape-item">
                        <span className="etape-number">{index + 1}</span>
                        <span>{etape}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
    </>
  )
}
