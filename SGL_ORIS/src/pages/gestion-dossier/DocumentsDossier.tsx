import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast, ToastContainer } from '../../components/Toast'

interface DocumentItem {
  id: string
  reference: string
  dossier_id: string
  client: string
  type: 'bl' | 'facture' | 'packing_list' | 'certificat' | 'autre'
  nom_fichier: string
  date_upload: string
  taille: string
  statut: 'valide' | 'en_attente' | 'rejete'
  upload_par: string
}

export default function DocumentsDossier() {
  const navigate = useNavigate()
  const toast = useToast()
  
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState<string>('tous')
  const [filterStatus, setFilterStatus] = useState<string>('tous')
  const [selectedDocument, setSelectedDocument] = useState<DocumentItem | null>(null)
  const [showDetails, setShowDetails] = useState(false)

  // Données de démonstration
  useEffect(() => {
    const mockData: DocumentItem[] = [
      {
        id: '1',
        reference: 'DOC-2024-001',
        dossier_id: 'DOS-2024-001',
        client: 'World Cargo Ltd',
        type: 'bl',
        nom_fichier: 'BL_MAERSK_001.pdf',
        date_upload: '2024-01-15',
        taille: '2.5 MB',
        statut: 'valide',
        upload_par: 'Jean Dupont'
      },
      {
        id: '2',
        reference: 'DOC-2024-002',
        dossier_id: 'DOS-2024-001',
        client: 'World Cargo Ltd',
        type: 'facture',
        nom_fichier: 'FACTURE_WORLD_001.pdf',
        date_upload: '2024-01-16',
        taille: '1.2 MB',
        statut: 'valide',
        upload_par: 'Jean Dupont'
      },
      {
        id: '3',
        reference: 'DOC-2024-003',
        dossier_id: 'DOS-2024-002',
        client: 'Global Logistics',
        type: 'packing_list',
        nom_fichier: 'PACKING_LIST_GLOBAL.pdf',
        date_upload: '2024-01-20',
        taille: '3.8 MB',
        statut: 'en_attente',
        upload_par: 'Marie Curie'
      },
      {
        id: '4',
        reference: 'DOC-2024-004',
        dossier_id: 'DOS-2024-003',
        client: 'SGL Trading',
        type: 'certificat',
        nom_fichier: 'CERTIFICAT_ORIGINE.pdf',
        date_upload: '2024-01-10',
        taille: '1.5 MB',
        statut: 'rejete',
        upload_par: 'Pierre Martin'
      },
      {
        id: '5',
        reference: 'DOC-2024-005',
        dossier_id: 'DOS-2024-004',
        client: 'African Express',
        type: 'autre',
        nom_fichier: 'PHOTOS_MARCHANDISE.zip',
        date_upload: '2024-01-25',
        taille: '15.3 MB',
        statut: 'valide',
        upload_par: 'Sophie Laurent'
      }
    ]
    setDocuments(mockData)
  }, [])

  // Filtrage des documents
  const filteredDocuments = documents.filter(document => {
    const matchesSearch = document.reference.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         document.dossier_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         document.client.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         document.nom_fichier.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesType = filterType === 'tous' || document.type === filterType
    const matchesStatus = filterStatus === 'tous' || document.statut === filterStatus
    
    return matchesSearch && matchesType && matchesStatus
  })

  // Calcul des statistiques
  const stats = {
    total: documents.length,
    valide: documents.filter(d => d.statut === 'valide').length,
    en_attente: documents.filter(d => d.statut === 'en_attente').length,
    rejete: documents.filter(d => d.statut === 'rejete').length,
    taille_total: documents.reduce((sum, d) => {
      const size = parseFloat(d.taille.replace(' MB', ''))
      return sum + size
    }, 0).toFixed(1)
  }

  const getStatusColor = (statut: string) => {
    switch (statut) {
      case 'valide': return '#28a745'
      case 'en_attente': return '#ffc107'
      case 'rejete': return '#dc3545'
      default: return '#6c757d'
    }
  }

  const getStatusText = (statut: string) => {
    switch (statut) {
      case 'valide': return 'Validé'
      case 'en_attente': return 'En attente'
      case 'rejete': return 'Rejeté'
      default: return statut
    }
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'bl': return '#007bff'
      case 'facture': return '#28a745'
      case 'packing_list': return '#fd7e14'
      case 'certificat': return '#6610f2'
      case 'autre': return '#6c757d'
      default: return '#6c757d'
    }
  }

  const getTypeText = (type: string) => {
    switch (type) {
      case 'bl': return 'Bill of Lading'
      case 'facture': return 'Facture'
      case 'packing_list': return 'Packing List'
      case 'certificat': return 'Certificat'
      case 'autre': return 'Autre'
      default: return type
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR')
  }

  const handleViewDetails = (document: DocumentItem) => {
    setSelectedDocument(document)
    setShowDetails(true)
  }

  const handleUpload = () => {
    toast.info('Interface d\'upload en cours...', 'Info')
    // Logique d'upload ici
  }

  const handleDownload = (document: DocumentItem) => {
    toast.success(`Téléchargement de ${document.nom_fichier} en cours...`, 'Téléchargement')
    // Logique de téléchargement ici
  }

  return (
    <>
      <style>{`
        .documents-dossier {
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
        
        .type-badge {
          padding: 2px 6px;
          border-radius: 3px;
          font-size: 11px;
          font-weight: 600;
          color: white;
        }
        
        .file-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          border-radius: 4px;
          margin-right: 8px;
          font-size: 12px;
          color: white;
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
        
        .btn-download {
          background: #28a745;
          color: white;
        }
        
        .btn-download:hover {
          background: #1e7e34;
        }
        
        .btn-upload {
          background: #007bff;
          color: white;
          padding: 10px 20px;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-weight: 600;
          transition: all 0.3s ease;
        }
        
        .btn-upload:hover {
          background: #0056b3;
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
          max-width: 500px;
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
          color: '#666';
        }
        
        .detail-row {
          display: flex;
          justify-content: space-between;
          padding: 10px 0;
          border-bottom: 1px solid #eee;
        }
        
        .detail-label {
          font-weight: 600;
          color: '#333';
        }
        
        .detail-value {
          color: '#666';
        }
        
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        .fade-in {
          animation: fadeIn 0.3s ease-in-out;
        }
      `}</style>

      <div className="documents-dossier">
        {/* En-tête de page sans margin */}
        <div className="page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <i className="nav-icon fas fa-file-alt" style={{ fontSize: '20px', color: '#000', fontWeight: 'normal' }}></i>
            <h1 style={{ margin: 0, color: '#333', fontSize: '20px', fontWeight: 'normal' }}>
              Documents Dossier
            </h1>
          </div>
          <button className="btn-upload" onClick={handleUpload}>
            📁 Upload Document
          </button>
        </div>

        {/* Statistiques */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value">{stats.total}</div>
            <div className="stat-label">Total Documents</div>
          </div>
          <div className="stat-card success">
            <div className="stat-value">{stats.valide}</div>
            <div className="stat-label">Validés</div>
          </div>
          <div className="stat-card warning">
            <div className="stat-value">{stats.en_attente}</div>
            <div className="stat-label">En Attente</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{stats.taille_total} MB</div>
            <div className="stat-label">Espace Utilisé</div>
          </div>
        </div>

        {/* Tableau des documents */}
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Dossier</th>
                <th>Client</th>
                <th>Type</th>
                <th>Nom Fichier</th>
                <th>Taille</th>
                <th>Date Upload</th>
                <th>Upload par</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredDocuments.map((document) => (
                <tr key={document.id}>
                  <td style={{ fontWeight: '600' }}>{document.reference}</td>
                  <td>{document.dossier_id}</td>
                  <td>{document.client}</td>
                  <td>
                    <span 
                      className="type-badge"
                      style={{ backgroundColor: getTypeColor(document.type) }}
                    >
                      {getTypeText(document.type)}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <span 
                        className="file-icon"
                        style={{ backgroundColor: getTypeColor(document.type) }}
                      >
                        📄
                      </span>
                      {document.nom_fichier}
                    </div>
                  </td>
                  <td>{document.taille}</td>
                  <td>{formatDate(document.date_upload)}</td>
                  <td>{document.upload_par}</td>
                  <td>
                    <span 
                      className="status-badge"
                      style={{ backgroundColor: getStatusColor(document.statut) }}
                    >
                      {getStatusText(document.statut)}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button 
                        className="btn-action btn-view"
                        onClick={() => handleViewDetails(document)}
                      >
                        👁️
                      </button>
                      <button 
                        className="btn-action btn-download"
                        onClick={() => handleDownload(document)}
                      >
                        ⬇️
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {filteredDocuments.length === 0 && (
            <div style={{ 
              padding: '40px', 
              textAlign: 'center', 
              color: '#666',
              backgroundColor: '#f8f9fa'
            }}>
              Aucun document trouvé pour les critères sélectionnés.
            </div>
          )}
        </div>

        {/* Modal de détails */}
        {showDetails && selectedDocument && (
          <div className="modal-overlay" onClick={() => setShowDetails(false)}>
            <div className="modal-content fade-in" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 style={{ margin: 0, color: '#333' }}>
                  Détails du document
                </h2>
                <button className="modal-close" onClick={() => setShowDetails(false)}>
                  ×
                </button>
              </div>
              
              <div>
                <div className="detail-row">
                  <span className="detail-label">Référence:</span>
                  <span className="detail-value">{selectedDocument.reference}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Dossier:</span>
                  <span className="detail-value">{selectedDocument.dossier_id}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Client:</span>
                  <span className="detail-value">{selectedDocument.client}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Type:</span>
                  <span className="detail-value">
                    <span 
                      className="type-badge"
                      style={{ backgroundColor: getTypeColor(selectedDocument.type) }}
                    >
                      {getTypeText(selectedDocument.type)}
                    </span>
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Nom du fichier:</span>
                  <span className="detail-value">{selectedDocument.nom_fichier}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Taille:</span>
                  <span className="detail-value">{selectedDocument.taille}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Date d'upload:</span>
                  <span className="detail-value">{formatDate(selectedDocument.date_upload)}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Upload par:</span>
                  <span className="detail-value">{selectedDocument.upload_par}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Statut:</span>
                  <span className="detail-value">
                    <span 
                      className="status-badge"
                      style={{ backgroundColor: getStatusColor(selectedDocument.statut) }}
                    >
                      {getStatusText(selectedDocument.statut)}
                    </span>
                  </span>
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
