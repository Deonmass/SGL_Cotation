import { useState, useEffect } from 'react'
import { useToast, ToastContainer } from '../../components/Toast'
import { steinApi } from '../../api/steinApi'

export default function ParametresServices() {
  const toast = useToast()
  const [services, setServices] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [formData, setFormData] = useState({ code: '', name: '' })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingCode, setEditingCode] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{show: boolean, code: string, name: string}>({show: false, code: '', name: ''})
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    loadServices()
  }, [])

  const loadServices = async () => {
    try {
      setRefreshing(true)
      
      // Utilisation de notre nouvelle API Stein au lieu de SheetDB
      // Stein est plus direct, plus rapide et plus fiable
      const response = await steinApi.getServices()
      
      console.log('Réponse Stein API pour SERVICES:', response)
      
      if (response.success && response.data) {
        const dataArray = Array.isArray(response.data) ? response.data : []
        
        if (dataArray.length === 0) {
          console.warn('Aucun service trouvé')
          setServices([])
          toast.success('Aucun service trouvé', 'Information')
        } else {
          // Mapper les données pour les services avec notre format standard
          const servicesData = dataArray.map((item: any, index: number) => ({
            id: item.id || item.ID || index.toString(),
            code: item.code || item.Code || '-',
            nom: item.name || item.Name || item.nom || item.Nom || '-',
            ...item
          })).sort((a: any, b: any) => a.nom.localeCompare(b.nom))
          
          console.log('Services mappés:', servicesData)
          setServices(servicesData)
          toast.success(`${servicesData.length} service(s) chargé(s) avec succès`, 'Succès')
        }
      } else {
        console.error('Erreur Stein API:', response.error)
        toast.error('Erreur lors du chargement des services', 'Erreur')
        setServices([])
      }
    } catch (error) {
      console.error('Error lors du chargement des services:', error)
      toast.error('Erreur de connexion au serveur', 'Erreur')
      setServices([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  // Filtrer et rechercher les services
  const filteredServices = services.filter(service => {
    const matchesSearch = service.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         service.code.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      if (editingId && editingCode) {
        // Mise à jour d'un service existant
        const response = await steinApi.updateService(
          { code: editingCode }, // condition
          { code: formData.code, name: formData.name } // set
        )
        
        if (response.success) {
          toast.success('Service mis à jour avec succès!', 'Succès')
          setFormData({ code: '', name: '' })
          setEditingId(null)
          setEditingCode(null)
          // Recharger les données pour obtenir la liste à jour
          await loadServices()
        } else {
          toast.error('Erreur lors de la mise à jour du service', 'Erreur')
        }
      } else {
        // Ajout d'un nouveau service
        const response = await steinApi.addService({
          code: formData.code,
          name: formData.name
        })
        
        if (response.success) {
          toast.success('Service ajouté avec succès!', 'Succès')
          setFormData({ code: '', name: '' })
          // Recharger les données pour obtenir la liste à jour
          await loadServices()
        } else {
          toast.error('Erreur lors de l\'ajout du service', 'Erreur')
        }
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur lors de l\'opération: ' + (error as Error).message, 'Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEdit = (service: any) => {
    setFormData({ code: service.code, name: service.nom })
    setEditingId(service.id)
    setEditingCode(service.code)
  }

  const handleDelete = (index: number, code: string, name: string) => {
    setDeleteConfirm({show: true, code, name})
  }

  const confirmDelete = async () => {
    try {
      const response = await steinApi.deleteService({ code: deleteConfirm.code })
      
      if (response.success) {
        toast.success('Succès', 'Service supprimé avec succès!')
        // Recharger les données pour obtenir la liste à jour
        await loadServices()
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
      {/* Modal de confirmation de suppression */}
      {deleteConfirm.show && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header" style={{ backgroundColor: 'var(--bordeaux)', color: 'white', padding: '15px 20px', borderRadius: '8px 8px 0 0' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>⚠️ Confirmation de suppression</h3>
            </div>
            <div className="modal-body" style={{ padding: '20px' }}>
              <p style={{ marginBottom: '15px', fontSize: '16px' }}>
                Êtes-vous sûr de vouloir supprimer le service suivant ?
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
        <h1>🔧 Gestion des Services</h1>
      </div>

      <div className="page-content">
        <div className="two-columns-layout">
          {/* Colonne de gauche : Liste des services */}
          <div className="left-column">
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h2 style={{ fontSize: '18px', color: 'var(--text-main)', margin: 0 }}>🔧 Liste des services</h2>
                <button 
                  className={`icon-btn refresh-btn ${refreshing ? 'refreshing' : ''}`}
                  onClick={loadServices}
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
                    <strong>Total:</strong> {services.length} services
                  </div>
                </div>
              </div>
              {loading ? (
                <div style={{ textAlign: 'center', padding: '60px' }} className="text-muted">
                  <div className="spinner" style={{ margin: '0 auto 20px' }}></div>
                  <div>Chargement des services...</div>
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
                      {filteredServices.length === 0 ? (
                        <tr>
                          <td colSpan={3} style={{ textAlign: 'center', padding: '40px' }} className="text-muted">
                            <div style={{ fontSize: '48px', marginBottom: '10px' }}>🔧</div>
                            <div>Aucun service trouvé pour votre recherche</div>
                            <div style={{ fontSize: '12px', marginTop: '5px' }}>Essayez de modifier votre recherche</div>
                          </td>
                        </tr>
                      ) : (
                        filteredServices.map((service, index) => (
                          <tr key={service.id}>
                            <td><span className="badge badge-info">{service.code}</span></td>
                            <td>{service.nom}</td>
                            <td>
                              <div className="actions">
                                <button
                                  className="icon-btn text-info"
                                  onClick={() => handleEdit(service)}
                                  title="Modifier"
                                >
                                  ✏️
                                </button>
                                <button
                                  className="icon-btn text-danger"
                                  onClick={() => handleDelete(index, service.code, service.name)}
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
                {editingId ? '✏️ Modifier le service' : '➕ Ajouter un service'}
              </h2>
              <form onSubmit={handleSubmit}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Code Service *</label>
                    <input
                      type="text"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      required
                      placeholder="Ex: SV001, SV002"
                    />
                  </div>
                  <div className="form-group">
                    <label>Nom du Service *</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                      placeholder="Ex: Service A, Service B"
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
