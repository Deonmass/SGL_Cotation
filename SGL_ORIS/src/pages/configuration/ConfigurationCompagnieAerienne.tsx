import React, { useState, useEffect } from 'react'
import { CompagnieAerienneService, CompagnieAerienne } from '../../services/compagnieAerienneService'
import FormModal from '../../components/FormModal'
import Modal from '../../components/Modal'

const ConfigurationCompagnieAerienne: React.FC = () => {
  const [compagnies, setCompagnies] = useState<CompagnieAerienne[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState<Omit<CompagnieAerienne, 'id' | 'created_at'>>({
    designation: '',
    created_by: ''
  })
  const [editingCompagnie, setEditingCompagnie] = useState<CompagnieAerienne | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{show: boolean, id: number, designation: string}>({show: false, id: 0, designation: ''})
  const [showFormModal, setShowFormModal] = useState(false)

  useEffect(() => {
    loadCompagnies()
  }, [])

  const loadCompagnies = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await CompagnieAerienneService.getAllCompagnieAerienne()
      setCompagnies(data)
    } catch (err: any) {
      setError(err.message || 'Erreur lors du chargement des compagnies aériennes')
    } finally {
      setLoading(false)
    }
  }

  const handleAddNew = () => {
    setEditingCompagnie(null)
    setFormData({ designation: '', created_by: '' })
    setShowFormModal(true)
  }

  const handleEdit = (compagnie: CompagnieAerienne) => {
    setEditingCompagnie(compagnie)
    setFormData({
      designation: compagnie.designation,
      created_by: compagnie.created_by || ''
    })
    setShowFormModal(true)
  }

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.designation.trim()) {
      setError('La designation est obligatoire')
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      if (editingCompagnie) {
        await CompagnieAerienneService.updateCompagnieAerienne(editingCompagnie.id!, formData)
        setEditingCompagnie(null)
      } else {
        await CompagnieAerienneService.createCompagnieAerienne(formData)
      }
      await loadCompagnies()
      setShowFormModal(false)
      setFormData({ designation: '', created_by: '' })
    } catch (err: any) {
      setError(err.message || 'Erreur lors de l\'opération')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = (id: number, designation: string) => {
    setDeleteConfirm({show: true, id, designation})
  }

  const confirmDelete = async () => {
    setSubmitting(true)
    try {
      await CompagnieAerienneService.deleteCompagnieAerienne(deleteConfirm.id)
      await loadCompagnies()
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la suppression')
    } finally {
      setSubmitting(false)
      setDeleteConfirm({show: false, id: 0, designation: ''})
    }
  }

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      await loadCompagnies()
      return
    }

    setLoading(true)
    try {
      const data = await CompagnieAerienneService.searchCompagnieAerienne(searchTerm)
      setCompagnies(data)
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la recherche')
    } finally {
      setLoading(false)
    }
  }


  const cancelDelete = () => {
    setDeleteConfirm({show: false, id: 0, designation: ''})
  }

  return (
    <React.Fragment>
      <style>{`
        @keyframes loading {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(0%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
      <div style={{ padding: '0px', maxWidth: '1400px', margin: '0 auto', backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '0px',
        padding: '16px 24px',
        marginBottom: '0px',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {/* Colonne gauche - Titre */}
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: '600', color: '#1f2937' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ marginRight: '8px', color: '#3b82f6' }}>
              <path d="M21 16V8A2 2 0 0 0 19 6H5A2 2 0 0 0 3 8V16A2 2 0 0 0 5 18H19A2 2 0 0 0 21 16Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="8" cy="10" r="1" fill="currentColor"/>
              <path d="M8 14H8.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M12 14H12.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M16 14H16.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Gestion des Compagnies Aériennes
          </h1>
          
          {/* Colonne droite - Bouton et recherche */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={handleAddNew}
              style={{
                backgroundColor: '#3b82f6',
                color: 'white',
                padding: '8px 16px',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '500',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.2s'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = '#2563eb'
                e.currentTarget.style.transform = 'translateY(-1px)'
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = '#3b82f6'
                e.currentTarget.style.transform = 'translateY(0)'
              }}
            >
              <span style={{ fontSize: '14px' }}>+</span>
              Ajouter
            </button>
            
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="Rechercher..."
                style={{
                  width: '200px',
                  padding: '8px 12px 8px 32px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '12px',
                  outline: 'none',
                  transition: 'all 0.2s'
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = '#3b82f6'
                  e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.1)'
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#d1d5db'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '12px'
              }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" style={{ color: '#6b7280' }}>
                  <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/>
                  <path d="M21 21L16.65 16.65" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </span>
            </div>
            
            <button
              onClick={handleSearch}
              style={{
                backgroundColor: '#10b981',
                color: 'white',
                padding: '8px 12px',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '500',
                transition: 'all 0.2s'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = '#059669'
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = '#10b981'
              }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/>
                <path d="M21 21L16.65 16.65" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            
            <button
              onClick={loadCompagnies}
              style={{
                backgroundColor: '#6b7280',
                color: 'white',
                padding: '8px 12px',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '500',
                transition: 'all 0.2s'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = '#4b5563'
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = '#6b7280'
              }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                <path d="M23 4V10H17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M1 20V14H7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M3.51 9A9 9 0 0 1 14.85 3.36L23 10M1 14L9.15 20.64A9 9 0 0 0 20.49 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Barre de progression */}
      {loading && (
        <div style={{
          height: '4px',
          backgroundColor: '#e5e7eb',
          borderRadius: '0px',
          overflow: 'hidden',
          marginBottom: '10px'
        }}>
          <div style={{
            height: '100%',
            backgroundColor: '#ff0505',
            width: '100%',
            animation: 'loading 1.5s ease-in-out infinite',
            borderRadius: '2px'
          }} />
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div style={{ 
          backgroundColor: '#fef2f2', 
          color: '#dc2626', 
          padding: '12px', 
          borderRadius: '6px', 
          marginBottom: '16px',
          margin: '0 24px 16px 24px',
          border: '1px solid #fecaca',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ color: '#dc2626' }}>
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
            <line x1="12" y1="8" x2="12" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <line x1="12" y1="16" x2="12.01" y2="16" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
          <div style={{ fontSize: '13px' }}>
            <strong>Erreur:</strong> {error}
          </div>
        </div>
      )}

      {/* Tableau des compagnies aériennes */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '8px',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
        overflow: 'hidden',
        margin: '10px 15px'
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ 
            width: '100%', 
            borderCollapse: 'collapse'
          }}>
            <thead>
              <tr style={{ backgroundColor: '#f9fafb' }}>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>ID</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Désignation</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Créé par</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Date de création</th>
                <th style={{ padding: '12px', textAlign: 'center', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {compagnies.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
                    <div style={{ marginBottom: '12px' }}>
                      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" style={{ color: '#9ca3af' }}>
                        <path d="M21 16V8A2 2 0 0 0 19 6H5A2 2 0 0 0 3 8V16A2 2 0 0 0 5 18H19A2 2 0 0 0 21 16Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <circle cx="8" cy="10" r="1" fill="currentColor"/>
                        <path d="M8 14H8.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M12 14H12.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M16 14H16.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: '500', marginBottom: '6px' }}>
                      {loading ? 'Chargement...' : 'Aucune compagnie aérienne trouvée'}
                    </div>
                    <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                      {!loading && 'Cliquez sur "Ajouter" pour commencer'}
                    </div>
                  </td>
                </tr>
              ) : (
                compagnies.map((compagnie, index) => (
                  <tr 
                    key={compagnie.id} 
                    style={{ 
                      borderBottom: '1px solid #e5e7eb',
                      backgroundColor: index % 2 === 0 ? 'white' : '#f9fafb',
                      transition: 'all 0.2s ease-in-out',
                      cursor: 'pointer'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#f3f4f6'
                      e.currentTarget.style.transform = 'translateX(2px)'
                      e.currentTarget.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.05)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = index % 2 === 0 ? 'white' : '#f9fafb'
                      e.currentTarget.style.transform = 'translateX(0)'
                      e.currentTarget.style.boxShadow = 'none'
                    }}
                  >
                    <td style={{ padding: '12px', fontSize: '12px', color: '#374151' }}>{compagnie.id}</td>
                    <td style={{ padding: '12px', fontSize: '12px', fontWeight: '500', color: '#111827' }}>{compagnie.designation}</td>
                    <td style={{ padding: '12px', fontSize: '12px', color: '#374151' }}>{compagnie.created_by || '-'}</td>
                    <td style={{ padding: '12px', fontSize: '12px', color: '#374151' }}>
                      {compagnie.created_at ? new Date(compagnie.created_at).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric'
                      }) : '-'}
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <button
                        onClick={() => handleEdit(compagnie)}
                        style={{ 
                          backgroundColor: '#fbbf24', 
                          color: '#000000', 
                          padding: '6px 8px', 
                          border: 'none', 
                          borderRadius: '4px', 
                          marginRight: '4px',
                          cursor: 'pointer',
                          fontSize: '12px',
                          fontWeight: '500',
                          transition: 'all 0.2s',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '28px',
                          height: '28px'
                        }}
                        onMouseOver={(e) => {
                          e.currentTarget.style.backgroundColor = '#f59e0b'
                          e.currentTarget.style.transform = 'translateY(-1px)'
                        }}
                        onMouseOut={(e) => {
                          e.currentTarget.style.backgroundColor = '#fbbf24'
                          e.currentTarget.style.transform = 'translateY(0)'
                        }}
                        title="Modifier"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                          <path d="M11 4H4A2 2 0 0 0 2 6V14A2 2 0 0 0 4 16H16A2 2 0 0 0 18 14V7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M18.5 2.5A2.121 2.121 0 0 1 21 5A2.121 2.121 0 0 1 18.5 7.5L12 14L8 13L7 9L13.5 2.5A2.121 2.121 0 0 1 18.5 2.5Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </button>
                      <button
                        onClick={() => handleDelete(compagnie.id!, compagnie.designation)}
                        style={{ 
                          backgroundColor: '#ef4444', 
                          color: '#000000', 
                          padding: '6px 8px', 
                          border: 'none', 
                          borderRadius: '4px', 
                          cursor: 'pointer',
                          fontSize: '12px',
                          fontWeight: '500',
                          transition: 'all 0.2s',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '28px',
                          height: '28px'
                        }}
                        onMouseOver={(e) => {
                          e.currentTarget.style.backgroundColor = '#dc2626'
                          e.currentTarget.style.transform = 'translateY(-1px)'
                        }}
                        onMouseOut={(e) => {
                          e.currentTarget.style.backgroundColor = '#ef4444'
                          e.currentTarget.style.transform = 'translateY(0)'
                        }}
                        title="Supprimer"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                          <path d="M3 6H5H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M19 6V20A2 2 0 0 1 17 22H7A2 2 0 0 1 5 20V6M8 6V4A2 2 0 0 1 10 2H14A2 2 0 0 1 16 4V6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M10 11V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M14 11V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de formulaire */}
      <FormModal
        isOpen={showFormModal}
        onClose={() => setShowFormModal(false)}
        title={editingCompagnie ? 'Modifier une Compagnie Aérienne' : 'Ajouter une Compagnie Aérienne'}
        onSubmit={handleFormSubmit}
        submitting={submitting}
        submitText={editingCompagnie ? 'Modifier' : 'Ajouter'}
      >
        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
            Désignation *
          </label>
          <input
            type="text"
            value={formData.designation}
            onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
            style={{ 
              width: '100%', 
              padding: '10px 12px', 
              border: '1px solid #d1d5db', 
              borderRadius: '6px',
              fontSize: '14px',
              outline: 'none',
              transition: 'all 0.2s'
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = '#3b82f6'
              e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.1)'
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = '#d1d5db'
              e.currentTarget.style.boxShadow = 'none'
            }}
            placeholder="Ex: Air France, Ethiopian Airlines, etc."
            required
          />
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
            Créé par
          </label>
          <input
            type="text"
            value={formData.created_by}
            onChange={(e) => setFormData({ ...formData, created_by: e.target.value })}
            style={{ 
              width: '100%', 
              padding: '10px 12px', 
              border: '1px solid #d1d5db', 
              borderRadius: '6px',
              fontSize: '14px',
              outline: 'none',
              transition: 'all 0.2s'
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = '#3b82f6'
              e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.1)'
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = '#d1d5db'
              e.currentTarget.style.boxShadow = 'none'
            }}
            placeholder="Entrez le nom du créateur"
          />
        </div>
      </FormModal>

      {/* Modal de confirmation de suppression */}
      <Modal
        isOpen={deleteConfirm.show}
        onClose={cancelDelete}
        title="Confirmation de suppression"
        size="small"
      >
        <div style={{ textAlign: 'center', padding: '20px 0' }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" style={{ color: '#ef4444', marginBottom: '16px' }}>
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
            <line x1="12" y1="8" x2="12" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <line x1="12" y1="16" x2="12.01" y2="16" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
          <h3 style={{ margin: '0 0 8px 0', fontSize: '18px', fontWeight: '600', color: '#1f2937' }}>
            Êtes-vous sûr ?
          </h3>
          <p style={{ margin: '0 0 20px 0', fontSize: '14px', color: '#6b7280', lineHeight: '1.5' }}>
            Cette action est irréversible. Vous êtes sur le point de supprimer la compagnie aérienne suivante :
            <br />
            <strong style={{ color: '#1f2937' }}>{deleteConfirm.designation}</strong>
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
            <button
              onClick={cancelDelete}
              style={{
                backgroundColor: '#6b7280',
                color: 'white',
                padding: '10px 20px',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500',
                transition: 'all 0.2s'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = '#4b5563'
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = '#6b7280'
              }}
            >
              Annuler
            </button>
            <button
              onClick={confirmDelete}
              disabled={submitting}
              style={{
                backgroundColor: '#ef4444',
                color: 'white',
                padding: '10px 20px',
                border: 'none',
                borderRadius: '6px',
                cursor: submitting ? 'not-allowed' : 'pointer',
                fontSize: '14px',
                fontWeight: '500',
                transition: 'all 0.2s'
              }}
              onMouseOver={(e) => {
                if (!submitting) {
                  e.currentTarget.style.backgroundColor = '#dc2626'
                }
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = '#ef4444'
              }}
            >
              {submitting ? 'Suppression...' : 'Supprimer'}
            </button>
          </div>
        </div>
      </Modal>
      </div>
    </React.Fragment>
  )
}

export default ConfigurationCompagnieAerienne
