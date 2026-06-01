import React from 'react'
interface DossierFilteredModalProps {
  isOpen: boolean
  onClose: () => void
  filteredData: any[]
  filterCondition: string
}

export default function DossierFilteredModal({ isOpen, onClose, filteredData, filterCondition }: DossierFilteredModalProps) {
  if (!isOpen) return null

  return (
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
        borderRadius: '12px',
        width: '90%',
        maxWidth: '1200px',
        height: '80%',
        maxHeight: '800px',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid #e9ecef',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <h2 style={{ margin: 0, color: '#2c3e50', fontSize: '20px' }}>
              Dossiers - {filterCondition}
            </h2>
            <p style={{ margin: '4px 0 0 0', color: '#6c757d', fontSize: '14px' }}>
              Total: {filteredData.length} dossier{filteredData.length > 1 ? 's' : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '24px',
              cursor: 'pointer',
              color: '#6c757d',
              padding: '0',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            ×
          </button>
        </div>

        {/* Contenu */}
        <div style={{ flex: 1, padding: '20px 24px', overflow: 'auto' }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            border: '1px solid #e9ecef',
            overflow: 'hidden'
          }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8f9fa' }}>
                  <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#495057' }}>
                    Numéro dossier
                  </th>
                  <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#495057' }}>
                    Client
                  </th>
                  <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#495057' }}>
                    Service
                  </th>
                  <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#495057' }}>
                    ETA
                  </th>
                  <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', color: '#495057' }}>
                    Région
                  </th>
                  <th style={{ padding: '12px', textAlign: 'center', fontWeight: '600', color: '#495057' }}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((item, index) => {
                  // Extraire la région depuis le numéro de grille
                  const getRegionFromGrille = (grilleNumber: string, fallbackRegion?: string) => {
                    if (!grilleNumber) return fallbackRegion || 'Non spécifié'
                    
                    const match = grilleNumber.match(/^([A-Z]{2,4})/)
                    if (match) {
                      const prefix = match[1]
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
                  
                  const region = getRegionFromGrille(
                    item.numero_grille || item["Numéro de grille"] || '',
                    item.grilleData?.bureau || item.region
                  )
                  
                  return (
                    <tr key={index} style={{ borderBottom: '1px solid #e9ecef' }}>
                      <td style={{ padding: '12px', textAlign: 'left' }}>{item["Numero dossier"] || item.reference}</td>
                      <td style={{ padding: '12px', textAlign: 'left' }}>{item.client}</td>
                      <td style={{ padding: '12px', textAlign: 'left' }}>{item.grilleData?.service_vendu || item.service}</td>
                      <td style={{ padding: '12px', textAlign: 'left' }}>{item.ETA || item.eta}</td>
                      <td style={{ padding: '12px', textAlign: 'left' }}>{region}</td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <button
                          onClick={() => {
                            // Ouvrir le dossier dans une nouvelle page
                            const dossierId = item.ID || item.id || item["Numero dossier"]
                            if (dossierId) {
                              window.open(`/dossier/${dossierId}`, '_blank')
                            }
                          }}
                          style={{
                            background: 'linear-gradient(135deg, #007bff 0%, #0056b3 100%)',
                            color: 'white',
                            border: 'none',
                            padding: '6px 12px',
                            borderRadius: '4px',
                            fontSize: '12px',
                            fontWeight: '600',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = 'scale(1.05)'
                            e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 123, 255, 0.3)'
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = 'scale(1)'
                            e.currentTarget.style.boxShadow = 'none'
                          }}
                        >
                          Ouvrir
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
