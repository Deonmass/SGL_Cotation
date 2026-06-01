import React, { useState, useEffect } from 'react'
import { ShippingDocumentsService, ShippingDocument } from '../../services/shippingDocumentsService'
import FormModal from '../../components/FormModal'
import Modal from '../../components/Modal'

const ConfigurationShippingDocuments: React.FC = () => {
  const [shippingDocs, setShippingDocs] = useState<ShippingDocument[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState<{
    designation: string;
    modes_transport: string[];
    created_by: string;
  }>({
    designation: '',
    modes_transport: [],
    created_by: ''
  })
  const [editingShippingDoc, setEditingShippingDoc] = useState<ShippingDocument | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showFormModal, setShowFormModal] = useState(false)

  useEffect(() => {
    loadShippingDocs()
  }, [])

  const loadShippingDocs = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await ShippingDocumentsService.getAllShippingDocuments()
      setShippingDocs(data)
    } catch (err: any) {
      setError(err.message || 'Erreur lors du chargement des shipping documents')
    } finally {
      setLoading(false)
    }
  }

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.designation.trim()) {
      setError('La designation est obligatoire')
      return
    }

    if (formData.modes_transport.length === 0) {
      setError('Veuillez sélectionner au moins un mode de transport')
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      if (editingShippingDoc) {
        // En mode édition, on met à jour uniquement l'enregistrement actuel
        await ShippingDocumentsService.updateShippingDocument(editingShippingDoc.id!, {
          designation: formData.designation,
          mode_transport: formData.modes_transport[0], // Prendre le premier mode pour l'édition
          created_by: formData.created_by
        })
        setEditingShippingDoc(null)
      } else {
        // En mode création, créer un enregistrement pour chaque mode de transport sélectionné
        const createPromises = formData.modes_transport.map(mode =>
          ShippingDocumentsService.createShippingDocument({
            designation: formData.designation,
            mode_transport: mode,
            created_by: formData.created_by
          })
        )
        
        await Promise.all(createPromises)
      }
      
      setFormData({ designation: '', modes_transport: [], created_by: '' })
      setShowFormModal(false)
      await loadShippingDocs()
    } catch (err: any) {
      setError(err.message || 'Erreur lors de l\'opération')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEdit = (shippingDoc: ShippingDocument) => {
    setEditingShippingDoc(shippingDoc)
    setFormData({
      designation: shippingDoc.designation,
      modes_transport: [shippingDoc.mode_transport || ''],
      created_by: shippingDoc.created_by || ''
    })
    setShowFormModal(true)
  }

  const handleDelete = async (id: number, designation: string) => {
    setDeleteConfirm({show: true, id, designation})
  }

  const [deleteConfirm, setDeleteConfirm] = useState<{show: boolean, id: number, designation: string}>({show: false, id: 0, designation: ''})

  const confirmDelete = async () => {
    setSubmitting(true)
    try {
      await ShippingDocumentsService.deleteShippingDocument(deleteConfirm.id)
      await loadShippingDocs()
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la suppression')
    } finally {
      setSubmitting(false)
      setDeleteConfirm({show: false, id: 0, designation: ''})
    }
  }

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      await loadShippingDocs()
      return
    }

    setLoading(true)
    try {
      const data = await ShippingDocumentsService.searchShippingDocuments(searchTerm)
      setShippingDocs(data)
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la recherche')
    } finally {
      setLoading(false)
    }
  }

  const handleAddNew = () => {
    setEditingShippingDoc(null)
    setFormData({ designation: '', modes_transport: [], created_by: '' })
    setShowFormModal(true)
  }

  const cancelDelete = () => {
    setDeleteConfirm({show: false, id: 0, designation: ''})
  }

  return (
    <div style={{ padding: '0px',backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '0px',
        padding: '16px 24px',
        marginBottom: '16px',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {/* Colonne gauche - Titre */}
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: '600', color: '#1f2937' }}>
            
            Gestion des Shipping Documents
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
              onClick={loadShippingDocs}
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

      {/* Tableau des shipping documents */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '8px',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
        overflow: 'hidden',
        margin: '0 15px'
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
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Mode de transport</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Créé par</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Date de création</th>
                <th style={{ padding: '12px', textAlign: 'center', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shippingDocs.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
                    <div style={{ marginBottom: '12px' }}>
                      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" style={{ color: '#9ca3af' }}>
                        <path d="M14 2H6A2 2 0 0 0 4 4V20A2 2 0 0 0 6 22H18A2 2 0 0 0 20 20V8L14 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M14 2V8H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M16 13H8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M16 17H8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M10 9H8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: '500', marginBottom: '6px' }}>
                      {loading ? 'Chargement...' : 'Aucun shipping document trouvé'}
                    </div>
                    <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                      {!loading && 'Cliquez sur "Ajouter" pour commencer'}
                    </div>
                  </td>
                </tr>
              ) : (
                shippingDocs.map((doc, index) => (
                  <tr 
                    key={doc.id} 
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
                    <td style={{ padding: '12px', fontSize: '12px', color: '#374151' }}>{doc.id}</td>
                    <td style={{ padding: '12px', fontSize: '12px', fontWeight: '500', color: '#111827' }}>{doc.designation}</td>
                    <td style={{ padding: '12px' }}>
                      <span style={{
                        backgroundColor: doc.mode_transport === 'aerien' ? '#dbeafe' : 
                                       doc.mode_transport === 'maritime' ? '#d1fae5' : 
                                       doc.mode_transport === 'routier' ? '#fef3c7' : '#f3f4f6',
                        color: doc.mode_transport === 'aerien' ? '#1e40af' : 
                              doc.mode_transport === 'maritime' ? '#065f46' : 
                              doc.mode_transport === 'routier' ? '#92400e' : '#6b7280',
                        padding: '3px 8px',
                        borderRadius: '12px',
                        fontSize: '11px',
                        fontWeight: '500'
                      }}>
                        {doc.mode_transport}
                      </span>
                    </td>
                    <td style={{ padding: '12px', fontSize: '12px', color: '#374151' }}>{doc.created_by || '-'}</td>
                    <td style={{ padding: '12px', fontSize: '12px', color: '#374151' }}>
                      {doc.created_at ? new Date(doc.created_at).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric'
                      }) : '-'}
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <button
                        onClick={() => handleEdit(doc)}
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
                        onClick={() => handleDelete(doc.id!, doc.designation)}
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
        title={editingShippingDoc ? 'Modifier un Shipping Document' : 'Ajouter un Shipping Document'}
        onSubmit={handleFormSubmit}
        submitting={submitting}
        submitText={editingShippingDoc ? 'Modifier' : 'Ajouter'}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              fontWeight: '600', 
              color: '#374151',
              fontSize: '14px'
            }}>
              Désignation <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              type="text"
              value={formData.designation}
              onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
              style={{ 
                width: '100%', 
                padding: '12px 16px', 
                border: '1px solid #d1d5db', 
                borderRadius: '8px',
                fontSize: '14px',
                outline: 'none',
                transition: 'all 0.2s'
              }}
              placeholder="Ex: Bill of Lading, Air Waybill, etc."
              required
              onFocus={(e) => {
                e.currentTarget.style.borderColor = '#3b82f6'
                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.1)'
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = '#d1d5db'
                e.currentTarget.style.boxShadow = 'none'
              }}
            />
          </div>

          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              fontWeight: '600', 
              color: '#374151',
              fontSize: '14px'
            }}>
              Modes de transport <span style={{ color: '#ef4444', fontSize: '12px' }}>*</span>
            </label>
            <div style={{
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              padding: '12px',
              backgroundColor: 'white',
              maxHeight: '200px',
              overflowY: 'auto'
            }}>
              {[
                { value: 'aerien', label: 'aerien' },
                { value: 'maritime', label: 'maritime' },
                { value: 'routier', label: 'routier' },
                { value: 'ferroviaire', label: 'ferroviaire' },
                { value: 'fluvial', label: 'fluvial' },
                { value: 'multimodal', label: 'multimodal' }
              ].map((mode) => (
                <div key={mode.value} style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '6px 0',
                  borderBottom: '1px solid #f3f4f6'
                }}>
                  <input
                    type="checkbox"
                    id={`mode-${mode.value}`}
                    checked={formData.modes_transport.includes(mode.value)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setFormData({
                          ...formData,
                          modes_transport: [...formData.modes_transport, mode.value]
                        })
                      } else {
                        setFormData({
                          ...formData,
                          modes_transport: formData.modes_transport.filter(m => m !== mode.value)
                        })
                      }
                    }}
                    style={{
                      width: '16px',
                      height: '16px',
                      marginRight: '8px',
                      cursor: 'pointer'
                    }}
                  />
                  <label 
                    htmlFor={`mode-${mode.value}`}
                    style={{
                      margin: 0,
                      fontSize: '14px',
                      color: '#374151',
                      cursor: 'pointer',
                      flex: 1
                    }}
                  >
                    {mode.label}
                  </label>
                </div>
              ))}
            </div>
            {formData.modes_transport.length > 0 && (
              <div style={{
                marginTop: '8px',
                padding: '8px',
                backgroundColor: '#f0f9ff',
                borderRadius: '6px',
                fontSize: '12px',
                color: '#0369a1'
              }}>
                <strong>Modes sélectionnés:</strong> {formData.modes_transport.join(', ')}
              </div>
            )}
          </div>

          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              fontWeight: '600', 
              color: '#374151',
              fontSize: '14px'
            }}>
              Créé par
            </label>
            <input
              type="text"
              value={formData.created_by}
              onChange={(e) => setFormData({ ...formData, created_by: e.target.value })}
              style={{ 
                width: '100%', 
                padding: '12px 16px', 
                border: '1px solid #d1d5db', 
                borderRadius: '8px',
                fontSize: '14px',
                outline: 'none',
                transition: 'all 0.2s'
              }}
              placeholder="Entrez le nom du créateur"
              onFocus={(e) => {
                e.currentTarget.style.borderColor = '#3b82f6'
                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.1)'
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = '#d1d5db'
                e.currentTarget.style.boxShadow = 'none'
              }}
            />
          </div>
        </div>
      </FormModal>
      {/* Modal de confirmation de suppression */}
      <Modal
        isOpen={deleteConfirm.show}
        onClose={cancelDelete}
        title="Confirmation de suppression"
        size="small"
      >
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚠️</div>
          <h3 style={{ margin: '0 0 16px 0', color: '#dc2626', fontSize: '18px' }}>
            Êtes-vous sûr de vouloir supprimer ?
          </h3>
          <p style={{ margin: '0 0 20px 0', color: '#6b7280', fontSize: '14px', lineHeight: '1.5' }}>
            Cette action supprimera définitivement le shipping document suivant :
          </p>
          <div style={{ 
            backgroundColor: '#fef2f2', 
            padding: '16px', 
            borderRadius: '8px', 
            marginBottom: '24px',
            border: '1px solid #fecaca'
          }}>
            <strong style={{ color: '#dc2626' }}>Désignation:</strong> {deleteConfirm.designation}
          </div>
          <p style={{ margin: '0 0 24px 0', fontSize: '12px', color: '#9ca3af' }}>
            Cette action est irréversible.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px' }}>
            <button
              onClick={cancelDelete}
              disabled={submitting}
              style={{ 
                padding: '12px 24px', 
                border: '1px solid #d1d5db', 
                backgroundColor: 'white', 
                color: '#374151', 
                borderRadius: '8px',
                cursor: submitting ? 'not-allowed' : 'pointer',
                fontSize: '14px',
                fontWeight: '500',
                transition: 'all 0.2s'
              }}
              onMouseOver={(e) => {
                if (!submitting) {
                  e.currentTarget.style.backgroundColor = '#f9fafb'
                  e.currentTarget.style.borderColor = '#9ca3af'
                }
              }}
              onMouseOut={(e) => {
                if (!submitting) {
                  e.currentTarget.style.backgroundColor = 'white'
                  e.currentTarget.style.borderColor = '#d1d5db'
                }
              }}
            >
              Annuler
            </button>
            <button
              onClick={confirmDelete}
              disabled={submitting}
              style={{ 
                padding: '12px 24px', 
                border: 'none', 
                backgroundColor: submitting ? '#9ca3af' : '#dc2626', 
                color: 'white', 
                borderRadius: '8px',
                cursor: submitting ? 'not-allowed' : 'pointer',
                fontSize: '14px',
                fontWeight: '500',
                transition: 'all 0.2s',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
              onMouseOver={(e) => {
                if (!submitting) {
                  e.currentTarget.style.backgroundColor = '#b91c1c'
                }
              }}
              onMouseOut={(e) => {
                if (!submitting) {
                  e.currentTarget.style.backgroundColor = '#dc2626'
                }
              }}
            >
              {submitting && (
                <div style={{
                  width: '16px',
                  height: '16px',
                  border: '2px solid #ffffff',
                  borderTop: '2px solid transparent',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite'
                }} />
              )}
              {submitting ? 'Suppression...' : 'Supprimer'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default ConfigurationShippingDocuments
