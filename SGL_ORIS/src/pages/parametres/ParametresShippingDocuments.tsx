import { useState, useEffect } from 'react'
import { useToast, ToastContainer } from '../../components/Toast'
import { steinApi } from '../../api/steinApi'

export default function ParametresShippingDocuments() {
  const toast = useToast()
  const [documents, setDocuments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [formData, setFormData] = useState({ code: '', name: '' })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingCode, setEditingCode] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{show: boolean, code: string, name: string}>({show: false, code: '', name: ''})
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    loadShippingDocuments()
  }, [])

  const loadShippingDocuments = async () => {
    try {
      setRefreshing(true)
      
      // Utilisation de notre nouvelle API Stein au lieu de SheetDB
      // Stein est plus direct, plus rapide et plus fiable
      const response = await steinApi.getShippingDocuments()
      
      console.log('Réponse Stein API pour SHIPPING_DOCUMENTS:', response)
      
      if (response.success && response.data) {
        const dataArray = Array.isArray(response.data) ? response.data : []
        
        if (dataArray.length === 0) {
          console.warn('Aucun document trouvé')
          setDocuments([])
          toast.success('Aucun document trouvé', 'Information')
        } else {
          // Mapper les données pour les documents avec notre format standard
          const documentsData = dataArray.map((item: any, index: number) => ({
            id: item.id || item.ID || index.toString(),
            code: item.code || item.Code || '-',
            nom: item.name || item.Name || item.nom || item.Nom || '-',
            ...item
          })).sort((a: any, b: any) => a.nom.localeCompare(b.nom))
          
          console.log('Documents mappés:', documentsData)
          setDocuments(documentsData)
          toast.success(`${documentsData.length} document(s) chargé(s) avec succès`, 'Succès')
        }
      } else {
        console.error('Erreur Stein API:', response.error)
        toast.error('Erreur lors du chargement des documents', 'Erreur')
        setDocuments([])
      }
    } catch (error) {
      console.error('Error lors du chargement des documents:', error)
      toast.error('Erreur de connexion au serveur', 'Erreur')
      setDocuments([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  // Filtrer et rechercher les documents
  const filteredDocuments = documents.filter(doc => {
    const matchesSearch = doc.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         doc.code.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      if (editingId && editingCode) {
        // Mise à jour d'un document existant
        const response = await steinApi.updateShippingDocument(
          { code: editingCode }, // condition
          { code: formData.code, name: formData.name } // set
        )
        
        if (response.success) {
          toast.success('Document mis à jour avec succès!', 'Succès')
          setFormData({ code: '', name: '' })
          setEditingId(null)
          setEditingCode(null)
          // Recharger les données pour obtenir la liste à jour
          await loadShippingDocuments()
        } else {
          toast.error('Erreur lors de la mise à jour du document', 'Erreur')
        }
      } else {
        // Ajout d'un nouveau document
        const response = await steinApi.addShippingDocument({
          code: formData.code,
          name: formData.name
        })
        
        if (response.success) {
          toast.success('Document ajouté avec succès!', 'Succès')
          setFormData({ code: '', name: '' })
          // Recharger les données pour obtenir la liste à jour
          await loadShippingDocuments()
        } else {
          toast.error('Erreur lors de l\'ajout du document', 'Erreur')
        }
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur lors de l\'opération: ' + (error as Error).message, 'Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEdit = (doc: any) => {
    setFormData({ code: doc.code, name: doc.nom })
    setEditingId(doc.id)
    setEditingCode(doc.code)
  }

  const handleDelete = (code: string, name: string) => {
    setDeleteConfirm({show: true, code, name})
  }

  const confirmDelete = async () => {
    try {
      const response = await steinApi.deleteShippingDocument({ code: deleteConfirm.code })
      
      if (response.success) {
        toast.success('Succès', 'Document supprimé avec succès!')
        // Recharger les données pour obtenir la liste à jour
        await loadShippingDocuments()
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
        @keyframes loading {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(0%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
      {/* Modal de confirmation de suppression */}
      {deleteConfirm.show && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header" style={{ backgroundColor: 'var(--bordeaux)', color: 'white', padding: '15px 20px', borderRadius: '8px 8px 0 0' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>⚠️ Confirmation de suppression</h3>
            </div>
            <div className="modal-body" style={{ padding: '20px' }}>
              <p style={{ marginBottom: '15px', fontSize: '16px' }}>
                Êtes-vous sûr de vouloir supprimer le document suivant ?
              </p>
              <div style={{ backgroundColor: 'var(--bg)', padding: '10px', borderRadius: '4px', border: '1px solid var(--border)' }}>
                <strong>Code:</strong> {deleteConfirm.code}<br />
                <strong>Nom:</strong> {deleteConfirm.name}
              </div>
              <div style={{ marginTop: '10px', fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                <strong>Code de suppression:</strong> {deleteConfirm.code && deleteConfirm.code.startsWith("'") ? deleteConfirm.code : deleteConfirm.code}
              </div>
              <p style={{ marginTop: '15px', fontSize: '12px', color: 'var(--text-muted)' }}>
                Cette action est irréversible.
              </p>
            </div>
            <div className="modal-footer" style={{ padding: '15px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                className="btn btn-secondary"
                onClick={cancelDelete}
                style={{ padding: '8px 16px' }}
              >
                ❌ Annuler
              </button>
              <button
                className="btn btn-danger"
                onClick={confirmDelete}
                style={{ backgroundColor: 'var(--bordeaux)', padding: '8px 16px' }}
              >
                🗑️ Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="page-header">
        <h1>📄 Gestion des Documents d'Expédition</h1>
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

      <div className="page-content">
        <div className="two-columns-layout">
          {/* Colonne de gauche : Liste des documents */}
          <div className="left-column">
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h2 style={{ fontSize: '18px', color: 'var(--text-main)', margin: 0 }}>📄 Liste des documents</h2>
                <button 
                  className={`icon-btn refresh-btn ${refreshing ? 'refreshing' : ''}`}
                  onClick={loadShippingDocuments}
                  title="Actualiser la liste"
                  style={{ fontSize: '18px' }}
                  disabled={refreshing}
                >
                  <span className="refresh-icon">🔄</span>
                </button>
              </div>

              {/* Recherche */}
              <div style={{ marginBottom: '20px' }}>
                <input
                  type="text"
                  placeholder="🔍 Rechercher par nom ou code..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid var(--border)', borderRadius: '4px' }}
                />
              </div>

              {/* Statistiques */}
              <div style={{ marginBottom: '20px' }}>
                <h3 style={{ fontSize: '16px', marginBottom: '10px', color: 'var(--text-main)' }}>📊 Statistiques</h3>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <div style={{ backgroundColor: 'var(--bordeaux)', color: 'white', padding: '6px 10px', borderRadius: '4px', fontSize: '12px' }}>
                    <strong>Total:</strong> {documents.length} documents
                  </div>
                </div>
              </div>
              {loading ? (
                <div style={{ textAlign: 'center', padding: '60px' }} className="text-muted">
                  <div className="spinner" style={{ margin: '0 auto 20px' }}></div>
                  <div>Chargement des documents...</div>
                </div>
              ) : (
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Nom</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDocuments.length === 0 ? (
                        <tr>
                          <td colSpan={3} style={{ textAlign: 'center', padding: '40px' }} className="text-muted">
                            <div style={{ fontSize: '48px', marginBottom: '10px' }}>📄</div>
                            <div>Aucun document trouvé pour votre recherche</div>
                            <div style={{ fontSize: '12px', marginTop: '5px' }}>Essayez de modifier votre recherche</div>
                          </td>
                        </tr>
                      ) : (
                        filteredDocuments.map((doc) => (
                          <tr key={doc.id}>
                            <td><span className="badge badge-info">{doc.code}</span></td>
                            <td>{doc.nom}</td>
                            <td>
                              <div className="actions">
                                <button
                                  className="icon-btn text-info"
                                  onClick={() => handleEdit(doc)}
                                  title="Modifier"
                                >
                                  ✏️
                                </button>
                                <button
                                  className="icon-btn text-danger"
                                  onClick={() => handleDelete(doc.code, doc.name)}
                                  title="Supprimer"
                                >
                                  🗑️
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Colonne de droite : Formulaire */}
          <div className="right-column">
            <div className="card">
              <h2 style={{ marginBottom: '20px', fontSize: '18px', color: 'var(--text-main)' }}>
                {editingId ? '✏️ Modifier le document' : '➕ Ajouter un document'}
              </h2>
              <form onSubmit={handleSubmit}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Code Document *</label>
                    <input
                      type="text"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      required
                      placeholder="Ex: DOC001, DOC002"
                    />
                  </div>
                  <div className="form-group">
                    <label>Nom du Document *</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                      placeholder="Ex: Facture, Bon de livraison"
                    />
                  </div>
                </div>
                <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
                  <button 
                    type="submit" 
                    className="btn btn-primary" 
                    disabled={submitting}
                    style={{ position: 'relative', minWidth: '120px' }}
                  >
                    {submitting ? (
                      <>
                        <div className="btn-spinner"></div>
                        En cours...
                      </>
                    ) : (
                      <>
                        {editingId ? '💾 Mettre à jour' : '➕ Ajouter'}
                      </>
                    )}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setFormData({ code: '', name: '' })
                        setEditingId(null)
                        setEditingCode(null)
                      }}
                      disabled={submitting}
                    >
                      ❌ Annuler
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>

      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
    </>
  )
}
