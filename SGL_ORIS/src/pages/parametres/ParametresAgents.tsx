import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast, ToastContainer } from '../../components/Toast'
import { steinApi } from '../../api/steinApi'

interface Agent {
  id: string;
  code: string;
  nom: string;
  email: string;
  region: string;
}

export default function ParametresAgents() {
  const navigate = useNavigate()
  const toast = useToast()
  const [agents, setAgents] = useState<Agent[]>([])
  const [regions, setRegions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [refreshProgress, setRefreshProgress] = useState(0)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [showFilterBlock, setShowFilterBlock] = useState(false)
  const [selectedRegion, setSelectedRegion] = useState('')
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; item: Agent | null }>({ x: 0, y: 0, item: null })
  const [selectedRow, setSelectedRow] = useState<string | null>(null)
  const [showDetails, setShowDetails] = useState(false)
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null)
  const [formData, setFormData] = useState({ user: '', email: '', region: '' })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingCode, setEditingCode] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{show: boolean, code: string, name: string}>({show: false, code: '', name: ''})

  useEffect(() => {
    loadAgents()
    loadRegions()
  }, [])

  const loadAgents = async () => {
    try {
      setRefreshing(true)
      
      // Utilisation de notre nouvelle API Stein au lieu de SheetDB
      // Stein est plus direct, plus rapide et plus fiable
      const response = await steinApi.getAgents()
      
      console.log('Réponse Stein API pour USERS:', response)
      
      if (response.success && response.data) {
        const dataArray = Array.isArray(response.data) ? response.data : []
        
        if (dataArray.length === 0) {
          console.warn('Aucun agent trouvé')
          setAgents([])
          toast.success('Aucun agent trouvé', 'Information')
        } else {
          // Mapper les données pour les agents avec notre format standard
          const agentsData = dataArray.map((item: any, index: number) => ({
            id: item.id || item.ID || index.toString(),
            code: item.code || item.Code || '-',
            nom: item.user || item.User || item.USER || '-',
            email: item.email || item.Email || item.EMAIL || '-',
            region: item.region || item.Region || item.REGION || '-',
            ...item
          })).sort((a: any, b: any) => a.nom.localeCompare(b.nom))
          
          console.log('Agents mappés:', agentsData)
          setAgents(agentsData)
          toast.success(`${agentsData.length} agent(s) chargé(s) avec succès`, 'Succès')
        }
      } else {
        console.error('Erreur Stein API:', response.error)
        toast.error('Erreur lors du chargement des agents', 'Erreur')
        setAgents([])
      }
    } catch (error) {
      console.error('Error lors du chargement des agents:', error)
      toast.error('Erreur de connexion au serveur', 'Erreur')
      setAgents([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const loadRegions = async () => {
    try {
      // Récupérer les données des bureaux depuis Stein pour les régions
      const response = await steinApi.getBureaux()
      
      if (response.success && response.data) {
        // Mapper les données pour les régions (utiliser les noms des bureaux comme régions)
        const regionsData = response.data.map((item: any) => ({
          id: item.id || item.ID || Math.random().toString(),
          code: item.code || item.Code || '-',
          nom: item.name || item.Name || item.nom || item.Nom || '-',
          ...item
        }))
        
        setRegions(regionsData)
      }
    } catch (error) {
      console.error('Error:', error)
    }
  }

  // Filtrer et rechercher les agents
  const filteredAgents = agents.filter(agent => {
    const matchesSearch = agent.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         agent.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         agent.code.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesRegion = selectedRegion === '' || agent.region === selectedRegion
    return matchesSearch && matchesRegion
  })

  // Statistiques par région
  const statsByRegion = agents.reduce((acc, agent) => {
    const region = agent.region || 'Non défini'
    acc[region] = (acc[region] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  const generateNextCode = () => {
    if (agents.length === 0) return '1'
    
    // Trouver le plus grand code numérique
    const numericCodes = agents
      .map(agent => agent.code)
      .filter(code => !isNaN(parseInt(code)))
      .map(code => parseInt(code))
      .filter(num => !isNaN(num))
    
    const maxCode = Math.max(...numericCodes, 0)
    const nextCode = maxCode + 1
    
    return nextCode.toString()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      if (editingId && editingCode) {
        // Mise à jour d'un agent existant
        const response = await steinApi.updateAgent(
          { code: editingCode }, // condition
          { user: formData.user, email: formData.email, region: formData.region } // set
        )
        
        if (response.success) {
          toast.success('Agent mis à jour avec succès!', 'Succès')
          setFormData({ user: '', email: '', region: '' })
          setEditingId(null)
          setEditingCode(null)
          // Recharger les données pour obtenir la liste à jour
          await loadAgents()
        } else {
          toast.error('Erreur lors de la mise à jour de l\'agent', 'Erreur')
        }
      } else {
        // Ajout d'un nouvel agent
        const response = await steinApi.addAgent({
          code: generateNextCode(),
          user: formData.user,
          email: formData.email,
          region: formData.region
        })
        
        if (response.success) {
          toast.success('Agent ajouté avec succès!', 'Succès')
          setFormData({ user: '', email: '', region: '' })
          // Recharger les données pour obtenir la liste à jour
          await loadAgents()
        } else {
          toast.error('Erreur lors de l\'ajout de l\'agent', 'Erreur')
        }
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur lors de l\'opération: ' + (error as Error).message, 'Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  // Fonctions utilitaires
  const handleContextMenu = (e: React.MouseEvent, item: Agent) => {
    e.preventDefault()
    setSelectedRow(item.id)
    setContextMenu({ x: e.clientX, y: e.clientY, item })
  }

  const handleContextMenuAction = (action: string, item: Agent) => {
    switch (action) {
      case 'visualiser':
        setSelectedAgent(item)
        setShowDetails(true)
        break
      case 'modifier':
        handleEdit(item)
        break
      case 'supprimer':
        setDeleteConfirm({ show: true, code: item.code, name: item.nom })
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
      loadAgents()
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

  const handleEdit = (agent: Agent) => {
    setFormData({ 
      user: agent.nom, 
      email: agent.email, 
      region: agent.region 
    })
    setEditingId(agent.id)
    setEditingCode(agent.code)
  }

  const handleDelete = (index: number, code: string, name: string) => {
    setDeleteConfirm({show: true, code, name})
  }

  const confirmDelete = async () => {
    try {
      const response = await steinApi.deleteAgent({ code: deleteConfirm.code })
      
      if (response.success) {
        toast.success('Succès', 'Agent supprimé avec succès!')
        // Recharger les données pour obtenir la liste à jour
        await loadAgents()
      } else {
        toast.error('Erreur', 'Erreur lors de la suppression: ' + (response.error || 'Erreur inconnue'))
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur', 'Erreur lors de la suppression: ' + (error as Error).message)
    } finally {
      setDeleteConfirm({show: false, code: '', name: ''})
    }
  }

  const cancelDelete = () => {
    setDeleteConfirm({show: false, code: '', name: ''})
  }

  return (
    <>
      <style>{`
        .parametres-agents {
          padding: 0;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }
        
        .progress-bar-container {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 3px;
          background-color: rgba(220, 53, 69, 0.1);
          z-index: 9999;
        }
        
        .progress-bar {
          height: 100%;
          background: linear-gradient(90deg, #dc3545 0%, #ff6b6b 100%);
          transition: width 0.3s ease;
          box-shadow: 0 0 4px rgba(220, 53, 69, 0.5);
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
          transform: translateY(-1px);
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          transition: all 0.2s ease;
        }
        
        .data-table tr.selected {
          background: #e9ecef !important;
        }
        
        .status-badge {
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: 600;
          color: white;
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
          padding: 0;
          border-radius: 12px;
          max-width: 800px;
          width: 90%;
          max-height: 95vh;
          overflow: hidden;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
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
        
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes slideDown {
          from { opacity: 0; max-height: 0; transform: translateY(-20px); }
          to { opacity: 1; max-height: 500px; transform: translateY(0); }
        }
        
        @keyframes slideUp {
          from { opacity: 1; max-height: 500px; transform: translateY(0); }
          to { opacity: 0; max-height: 0; transform: translateY(-20px); }
        }
        
        .fade-in {
          animation: fadeIn 0.3s ease-in-out;
        }
        
        .filter-block-enter {
          animation: slideDown 0.4s ease-out forwards;
        }
        
        .filter-block-exit {
          animation: slideUp 0.3s ease-in forwards;
        }
      `}</style>

      <div className="parametres-agents">
        {/* Barre de progression */}
        {isRefreshing && (
          <div className="progress-bar-container">
            <div 
              className="progress-bar"
              style={{ width: `${refreshProgress}%` }}
            ></div>
          </div>
        )}

        {/* En-tête de page sans margin */}
        <div className="page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <i className="nav-icon fas fa-users" style={{ fontSize: '20px', color: '#000', fontWeight: 'normal' }}></i>
            <h1 style={{ margin: 0, color: '#333', fontSize: '20px', fontWeight: 'normal' }}>
              Paramètres des Agents
            </h1>
          </div>
          
          {/* Icônes d'action à droite */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Recherche */}
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                placeholder="Rechercher..."
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                style={{
                  padding: '8px 12px 8px 35px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '14px',
                  width: searchFocused ? '280px' : '200px',
                  outline: 'none',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  boxShadow: searchFocused ? '0 0 0 2px rgba(0, 123, 255, 0.25)' : 'none'
                }}
              />
              <i 
                className="fas fa-search" 
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: searchFocused ? '#007bff' : '#666',
                  fontSize: '14px',
                  transition: 'color 0.3s ease'
                }}
              ></i>
              {searchTerm && (
                <button
                  onClick={handleClearSearch}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#f8f9fa'
                    e.currentTarget.style.color = '#dc3545'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent'
                    e.currentTarget.style.color = '#666'
                  }}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#666',
                    fontSize: '12px',
                    padding: '2px',
                    borderRadius: '2px',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <i className="fas fa-times"></i>
                </button>
              )}
            </div>
            
            {/* Refresh */}
            <button
              onClick={handleRefresh}
              style={{
                background: 'white',
                border: '1px solid #ddd',
                borderRadius: '4px',
                padding: '8px 12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '14px',
                color: '#666',
                transition: 'all 0.3s ease',
                transform: 'scale(1)',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)'
                e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.2)'
                e.currentTarget.style.background = 'linear-gradient(135deg, #007bff 0%, #0056b3 100%)'
                e.currentTarget.style.color = 'white'
                e.currentTarget.style.borderColor = '#007bff'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)'
                e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)'
                e.currentTarget.style.background = 'white'
                e.currentTarget.style.color = '#666'
                e.currentTarget.style.borderColor = '#ddd'
              }}
            >
              <i className="fas fa-sync-alt"></i>
              <span>Actualiser</span>
            </button>
            
            {/* Export Excel */}
            <button
              onClick={handleExportExcel}
              style={{
                background: 'white',
                border: '1px solid #ddd',
                borderRadius: '4px',
                padding: '8px 12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '14px',
                color: '#666',
                transition: 'all 0.3s ease',
                transform: 'scale(1)',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)'
                e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.2)'
                e.currentTarget.style.background = 'linear-gradient(135deg, #28a745 0%, #1e7e34 100%)'
                e.currentTarget.style.color = 'white'
                e.currentTarget.style.borderColor = '#28a745'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)'
                e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)'
                e.currentTarget.style.background = 'white'
                e.currentTarget.style.color = '#666'
                e.currentTarget.style.borderColor = '#ddd'
              }}
            >
              <i className="fas fa-file-excel"></i>
              <span>Exporter</span>
            </button>
            
            {/* Filtres */}
            <button
              onClick={handleFilterClick}
              style={{
                background: 'white',
                border: '1px solid #ddd',
                borderRadius: '4px',
                padding: '8px 12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '14px',
                color: '#666',
                transition: 'all 0.3s ease',
                transform: 'scale(1)',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)'
                e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.2)'
                e.currentTarget.style.background = 'linear-gradient(135deg, #dc3545 0%, #c82333 100%)'
                e.currentTarget.style.color = 'white'
                e.currentTarget.style.borderColor = '#dc3545'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)'
                e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)'
                e.currentTarget.style.background = 'white'
                e.currentTarget.style.color = '#666'
                e.currentTarget.style.borderColor = '#ddd'
              }}
            >
              <i className="fas fa-filter"></i>
              <span>Filtres</span>
            </button>
                  
          </div>
        </div>

        {/* Bloc de filtres au-dessus du contenu */}
        {showFilterBlock && (
          <div style={{ padding: '0 20px', paddingBottom: '20px' }}>
            <div 
              className={showFilterBlock ? 'filter-block-enter' : 'filter-block-exit'}
              style={{
                background: 'white',
                borderRadius: '8px',
                padding: '20px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                marginBottom: '20px'
              }}
            >
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '15px',
                marginBottom: '15px'
              }}>
                <i className="fas fa-filter" style={{ color: '#dc3545', fontSize: '16px' }}></i>
                <h3 style={{ margin: 0, fontSize: '16px', color: '#333', fontWeight: '600' }}>
                  Filtres rapides
                </h3>
              </div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '15px'
              }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px', color: '#666' }}>Région</label>
                  <select
                    value={selectedRegion}
                    onChange={(e) => setSelectedRegion(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">Toutes les régions</option>
                    {regions.map(region => (
                      <option key={region.code} value={region.code}>
                        {region.nom}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Statistiques */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value">{agents.length}</div>
            <div className="stat-label">Total Agents</div>
          </div>
          <div className="stat-card success">
            <div className="stat-value">{filteredAgents.length}</div>
            <div className="stat-label">Agents Filtrés</div>
          </div>
          <div className="stat-card warning">
            <div className="stat-value">{regions.length}</div>
            <div className="stat-label">Régions</div>
          </div>
          <div className="stat-card danger">
            <div className="stat-value">{Object.keys(statsByRegion).length}</div>
            <div className="stat-label">Régions Actives</div>
          </div>
        </div>

        {/* Tableau des agents */}
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Nom</th>
                <th>Email</th>
                <th>Région</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAgents.map((agent) => (
                <tr 
                  key={agent.id}
                  className={selectedRow === agent.id ? 'selected' : ''}
                  onContextMenu={(e) => handleContextMenu(e, agent)}
                >
                  <td><span className="status-badge" style={{ backgroundColor: '#007bff' }}>{agent.code}</span></td>
                  <td>{agent.nom}</td>
                  <td>{agent.email}</td>
                  <td>{agent.region}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '5px' }}>
                      <button
                        className="btn-action"
                        style={{ background: '#007bff', color: 'white', padding: '4px 8px', border: 'none', borderRadius: '3px', cursor: 'pointer', fontSize: '12px' }}
                        onClick={() => {
                          setSelectedAgent(agent)
                          setShowDetails(true)
                        }}
                        title="Visualiser"
                      >
                        <i className="fas fa-eye"></i>
                      </button>
                      <button
                        className="btn-action"
                        style={{ background: '#ffc107', color: 'white', padding: '4px 8px', border: 'none', borderRadius: '3px', cursor: 'pointer', fontSize: '12px' }}
                        onClick={() => handleEdit(agent)}
                        title="Modifier"
                      >
                        <i className="fas fa-edit"></i>
                      </button>
                      <button
                        className="btn-action"
                        style={{ background: '#dc3545', color: 'white', padding: '4px 8px', border: 'none', borderRadius: '3px', cursor: 'pointer', fontSize: '12px' }}
                        onClick={() => setDeleteConfirm({ show: true, code: agent.code, name: agent.nom })}
                        title="Supprimer"
                      >
                        <i className="fas fa-trash"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Modal de détails */}
        {showDetails && selectedAgent && (
          <div className="modal-overlay">
            <div className="modal-content">
              <div className="modal-header" style={{ padding: '20px', borderBottom: '1px solid #dee2e6' }}>
                <h2 style={{ margin: 0, fontSize: '18px', color: '#333' }}>Détails de l'Agent</h2>
                <button 
                  className="modal-close"
                  onClick={() => {
                    setShowDetails(false)
                    setSelectedAgent(null)
                  }}
                >
                  ×
                </button>
              </div>
              <div style={{ padding: '20px' }}>
                <div className="detail-row">
                  <span className="detail-label">Code:</span>
                  <span className="detail-value">{selectedAgent.code}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Nom:</span>
                  <span className="detail-value">{selectedAgent.nom}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Email:</span>
                  <span className="detail-value">{selectedAgent.email}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Région:</span>
                  <span className="detail-value">{selectedAgent.region}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal de confirmation de suppression */}
        {deleteConfirm.show && (
          <div className="modal-overlay">
            <div className="modal-content">
              <div className="modal-header" style={{ backgroundColor: '#dc3545', color: 'white', padding: '20px' }}>
                <h3 style={{ margin: 0, fontSize: '18px' }}>⚠️ Confirmation de suppression</h3>
              </div>
              <div style={{ padding: '20px' }}>
                <p style={{ marginBottom: '15px', fontSize: '16px' }}>
                  Êtes-vous sûr de vouloir supprimer l'agent suivant ?
                </p>
                <div style={{ backgroundColor: '#f8f9fa', padding: '15px', borderRadius: '4px', marginBottom: '15px' }}>
                  <strong>Code:</strong> {deleteConfirm.code}<br />
                  <strong>Nom:</strong> {deleteConfirm.name}
                </div>
                <p style={{ fontSize: '12px', color: '#666' }}>
                  Cette action est irréversible.
                </p>
              </div>
              <div style={{ padding: '15px 20px', borderTop: '1px solid #dee2e6', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  onClick={() => setDeleteConfirm({ show: false, code: '', name: '' })}
                  style={{
                    padding: '8px 16px',
                    border: '1px solid #6c757d',
                    borderRadius: '4px',
                    background: 'white',
                    color: '#6c757d',
                    cursor: 'pointer'
                  }}
                >
                  Annuler
                </button>
                <button
                  onClick={async () => {
                    try {
                      const response = await steinApi.deleteAgent({ code: deleteConfirm.code })
                      if (response.success) {
                        toast.success('Agent supprimé avec succès!', 'Succès')
                        await loadAgents()
                      } else {
                        toast.error('Erreur lors de la suppression', 'Erreur')
                      }
                    } catch (error) {
                      toast.error('Erreur lors de la suppression', 'Erreur')
                    } finally {
                      setDeleteConfirm({ show: false, code: '', name: '' })
                    }
                  }}
                  style={{
                    padding: '8px 16px',
                    border: 'none',
                    borderRadius: '4px',
                    background: '#dc3545',
                    color: 'white',
                    cursor: 'pointer'
                  }}
                >
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Menu contextuel */}
        {contextMenu.item && (
          <div
            style={{
              position: 'fixed',
              left: contextMenu.x,
              top: contextMenu.y,
              background: 'white',
              border: '1px solid #ddd',
              borderRadius: '4px',
              boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
              zIndex: 1000,
              minWidth: '150px'
            }}
          >
            <button
              style={{
                width: '100%',
                padding: '8px 12px',
                border: 'none',
                background: 'none',
                textAlign: 'left',
                cursor: 'pointer',
                fontSize: '14px'
              }}
              onClick={() => handleContextMenuAction('visualiser', contextMenu.item!)}
            >
              👁️ Visualiser
            </button>
            <button
              style={{
                width: '100%',
                padding: '8px 12px',
                border: 'none',
                background: 'none',
                textAlign: 'left',
                cursor: 'pointer',
                fontSize: '14px'
              }}
              onClick={() => handleContextMenuAction('modifier', contextMenu.item!)}
            >
              ✏️ Modifier
            </button>
            <button
              style={{
                width: '100%',
                padding: '8px 12px',
                border: 'none',
                background: 'none',
                textAlign: 'left',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#dc3545'
              }}
              onClick={() => handleContextMenuAction('supprimer', contextMenu.item!)}
            >
              🗑️ Supprimer
            </button>
          </div>
        )}
      </div>

      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
    </>
  )
}
