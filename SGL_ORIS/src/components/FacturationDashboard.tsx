import React, { useState, useEffect } from 'react'
import { FacturationStorage, GrilleFacturation } from '../data/facturationStorage'

interface FacturationDashboardProps {
  onGrilleSelect?: (grille: GrilleFacturation) => void
  refreshTrigger?: number
}

export default function FacturationDashboard({ onGrilleSelect, refreshTrigger }: FacturationDashboardProps) {
  const [grilles, setGrilles] = useState<GrilleFacturation[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterYear, setFilterYear] = useState('')
  const [filterRegion, setFilterRegion] = useState('toutes')
  const [sortBy, setSortBy] = useState<'date' | 'numero' | 'client'>('date')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  // Charger les grilles
  const loadGrilles = () => {
    setLoading(true)
    try {
      const allGrilles = FacturationStorage.getAllGrilles()
      setGrilles(allGrilles)
    } catch (error) {
      console.error('Erreur lors du chargement des grilles:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadGrilles()
  }, [refreshTrigger])

  // Filtrer et trier les grilles
  const filteredGrilles = grilles
    .filter(grille => {
      const matchesSearch = searchTerm === '' || 
        grille.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        grille.dossierInfo.client.toLowerCase().includes(searchTerm.toLowerCase()) ||
        grille.dossierInfo.numeroQuotation.toLowerCase().includes(searchTerm.toLowerCase())
      
      const matchesYear = filterYear === '' || 
        new Date(grille.dateCreation).getFullYear().toString() === filterYear
      
      const matchesRegion = filterRegion === 'toutes' || 
        grille.dossierInfo.region === filterRegion
      
      return matchesSearch && matchesYear && matchesRegion
    })
    .sort((a, b) => {
      let comparison = 0
      
      switch (sortBy) {
        case 'date':
          comparison = new Date(a.dateCreation).getTime() - new Date(b.dateCreation).getTime()
          break
        case 'numero':
          comparison = a.id.localeCompare(b.id)
          break
        case 'client':
          comparison = a.dossierInfo.client.localeCompare(b.dossierInfo.client)
          break
      }
      
      return sortOrder === 'asc' ? comparison : -comparison
    })

  // Obtenir les années disponibles
  const availableYears = [...new Set(grilles.map(g => new Date(g.dateCreation).getFullYear().toString()))]
    .sort((a, b) => parseInt(b) - parseInt(a))

  // Statistiques
  const stats = {
    total: grilles.length,
    totalDeboursAchat: grilles.reduce((sum, g) => sum + g.totalDeboursAchat, 0),
    totalDeboursVente: grilles.reduce((sum, g) => sum + g.totalDeboursVente, 0),
    totalPrestations: grilles.reduce((sum, g) => sum + g.totalPrestations, 0),
    totalAFacturer: grilles.reduce((sum, g) => sum + g.totalAFacturer, 0),
    margeGlobale: grilles.reduce((sum, g) => sum + g.margeGlobale, 0),
    pourcentageMargeMoyen: grilles.length > 0 ? grilles.reduce((sum, g) => sum + g.pourcentageMarge, 0) / grilles.length : 0
  }

  const handleDelete = (id: string) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer cette grille ?')) {
      FacturationStorage.deleteGrille(id)
      loadGrilles()
    }
  }

  const handleExport = () => {
    const jsonData = FacturationStorage.exportToJSON()
    const blob = new Blob([jsonData], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `grilles_facturation_${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
        <div>Chargement...</div>
      </div>
    )
  }

  return (
    <div style={{ padding: '20px' }}>
      {/* Statistiques */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
        gap: '15px', 
        marginBottom: '30px' 
      }}>
        <div style={{ 
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', 
          color: 'white', 
          padding: '20px', 
          borderRadius: '10px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{stats.total}</div>
          <div style={{ fontSize: '14px', opacity: 0.9 }}>Total Grilles</div>
        </div>
        
        <div style={{ 
          background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)', 
          color: 'white', 
          padding: '20px', 
          borderRadius: '10px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold' }}>
            {stats.totalAFacturer.toFixed(2)} {grilles[0]?.dossierInfo.devise || 'XOF'}
          </div>
          <div style={{ fontSize: '14px', opacity: 0.9 }}>Total à Facturer</div>
        </div>
        
        <div style={{ 
          background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)', 
          color: 'white', 
          padding: '20px', 
          borderRadius: '10px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold' }}>
            {stats.margeGlobale.toFixed(2)} {grilles[0]?.dossierInfo.devise || 'XOF'}
          </div>
          <div style={{ fontSize: '14px', opacity: 0.9 }}>Marge Globale</div>
        </div>
        
        <div style={{ 
          background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)', 
          color: 'white', 
          padding: '20px', 
          borderRadius: '10px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{stats.pourcentageMargeMoyen.toFixed(1)}%</div>
          <div style={{ fontSize: '14px', opacity: 0.9 }}>Marge Moyenne</div>
        </div>
      </div>

      {/* Filtres et recherche */}
      <div style={{ 
        display: 'flex', 
        gap: '15px', 
        marginBottom: '20px', 
        flexWrap: 'wrap',
        alignItems: 'center'
      }}>
        <input
          type="text"
          placeholder="Rechercher par numéro, client..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ 
            padding: '8px 12px', 
            border: '1px solid #ddd', 
            borderRadius: '6px',
            minWidth: '200px'
          }}
        />
        
        <select
          value={filterYear}
          onChange={(e) => setFilterYear(e.target.value)}
          style={{ padding: '8px 12px', border: '1px solid #ddd', borderRadius: '6px' }}
        >
          <option value="">Toutes les années</option>
          {availableYears.map(year => (
            <option key={year} value={year}>{year}</option>
          ))}
        </select>
        
        <select
          value={filterRegion}
          onChange={(e) => setFilterRegion(e.target.value)}
          style={{ padding: '8px 12px', border: '1px solid #ddd', borderRadius: '6px' }}
        >
          <option value="toutes">Toutes les régions</option>
          <option value="ouest">Ouest</option>
          <option value="est">Est</option>
          <option value="sud">Sud</option>
        </select>
        
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as any)}
          style={{ padding: '8px 12px', border: '1px solid #ddd', borderRadius: '6px' }}
        >
          <option value="date">Trier par date</option>
          <option value="numero">Trier par numéro</option>
          <option value="client">Trier par client</option>
        </select>
        
        <button
          onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
          style={{ 
            padding: '8px 12px', 
            background: '#007bff', 
            color: 'white', 
            border: 'none', 
            borderRadius: '6px',
            cursor: 'pointer'
          }}
        >
          {sortOrder === 'asc' ? '↑' : '↓'}
        </button>
        
        <button
          onClick={handleExport}
          style={{ 
            padding: '8px 12px', 
            background: '#28a745', 
            color: 'white', 
            border: 'none', 
            borderRadius: '6px',
            cursor: 'pointer'
          }}
        >
          Exporter JSON
        </button>
      </div>

      {/* Tableau des grilles */}
      <div style={{ 
        background: 'white', 
        borderRadius: '10px', 
        overflow: 'hidden',
        boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
      }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#f8f9fa', borderBottom: '2px solid #dee2e6' }}>
              <th style={{ padding: '12px', textAlign: 'left' }}>Numéro</th>
              <th style={{ padding: '12px', textAlign: 'left' }}>Client</th>
              <th style={{ padding: '12px', textAlign: 'left' }}>Date</th>
              <th style={{ padding: '12px', textAlign: 'left' }}>Région</th>
              <th style={{ padding: '12px', textAlign: 'right' }}>Total à Facturer</th>
              <th style={{ padding: '12px', textAlign: 'right' }}>Marge</th>
              <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredGrilles.map((grille) => (
              <tr 
                key={grille.id} 
                style={{ 
                  borderBottom: '1px solid #dee2e6',
                  cursor: onGrilleSelect ? 'pointer' : 'default',
                  '&:hover': onGrilleSelect ? { background: '#f8f9fa' } : {}
                }}
                onClick={() => onGrilleSelect?.(grille)}
              >
                <td style={{ padding: '12px' }}>
                  <strong>{grille.id}</strong>
                  {grille.dossierInfo.numeroQuotation && (
                    <div style={{ fontSize: '12px', color: '#666' }}>
                      {grille.dossierInfo.numeroQuotation}
                    </div>
                  )}
                </td>
                <td style={{ padding: '12px' }}>
                  {grille.dossierInfo.client}
                  <div style={{ fontSize: '12px', color: '#666' }}>
                    {grille.dossierInfo.serviceVendu}
                  </div>
                </td>
                <td style={{ padding: '12px' }}>
                  {new Date(grille.dateCreation).toLocaleDateString('fr-FR')}
                </td>
                <td style={{ padding: '12px' }}>
                  <span style={{ 
                    padding: '2px 8px', 
                    borderRadius: '12px', 
                    fontSize: '12px',
                    background: grille.dossierInfo.region === 'ouest' ? '#e3f2fd' : 
                                 grille.dossierInfo.region === 'est' ? '#f3e5f5' : '#e8f5e8',
                    color: grille.dossierInfo.region === 'ouest' ? '#1976d2' : 
                           grille.dossierInfo.region === 'est' ? '#7b1fa2' : '#388e3c'
                  }}>
                    {grille.dossierInfo.region}
                  </span>
                </td>
                <td style={{ padding: '12px', textAlign: 'right' }}>
                  {grille.totalAFacturer.toFixed(2)} {grille.dossierInfo.devise}
                </td>
                <td style={{ padding: '12px', textAlign: 'right' }}>
                  <span style={{ 
                    color: grille.margeGlobale >= 0 ? '#28a745' : '#dc3545',
                    fontWeight: 'bold'
                  }}>
                    {grille.margeGlobale.toFixed(2)} {grille.dossierInfo.devise}
                  </span>
                  <div style={{ fontSize: '12px', color: '#666' }}>
                    {grille.pourcentageMarge.toFixed(1)}%
                  </div>
                </td>
                <td style={{ padding: '12px', textAlign: 'center' }}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDelete(grille.id)
                    }}
                    style={{ 
                      padding: '4px 8px', 
                      background: '#dc3545', 
                      color: 'white', 
                      border: 'none', 
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontSize: '12px'
                    }}
                  >
                    Supprimer
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {filteredGrilles.length === 0 && (
          <div style={{ 
            padding: '40px', 
            textAlign: 'center', 
            color: '#666',
            background: '#f8f9fa'
          }}>
            {grilles.length === 0 ? 'Aucune grille de facturation enregistrée' : 'Aucune grille correspondant aux filtres'}
          </div>
        )}
      </div>
    </div>
  )
}
