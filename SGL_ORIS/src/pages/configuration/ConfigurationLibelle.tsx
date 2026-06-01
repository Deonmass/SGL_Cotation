import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast, ToastContainer } from '../../components/Toast'
import { LibelleService, Libelle, CreateLibelleRequest, UpdateLibelleRequest } from '../../services/libelleService'
import { UOM } from '../../services/uomService'
import { CategorieLibelleService, CategorieLibelle, CreateCategorieLibelleRequest, UpdateCategorieLibelleRequest } from '../../services/categorieLibelleService'

// Interface locale pour le formulaire avec support multi-sélection
interface LibelleFormData {
  charge: string;
  charge_eng: string;
  uom: string;
  Categorie: string;
  montant_achat: number;
  montant_vente: number;
  mode_transport: string[]; // Tableau pour support multi-sélection
  mouvement: string;
}

const ConfigurationLibelle: React.FC = () => {
  const navigate = useNavigate()
  const toast = useToast()
  
  const [libelleData, setLibelleData] = useState<Libelle[]>([])
  const [uomData, setUomData] = useState<UOM[]>([])
  const [categorieData, setCategorieData] = useState<CategorieLibelle[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState<LibelleFormData>({
    charge: '',
    charge_eng: '',
    uom: '',
    Categorie: '',
    montant_achat: 0,
    montant_vente: 0,
    mode_transport: [], // Changé en tableau pour support multi-sélection
    mouvement: 'Import'
  })
  const [editingLibelle, setEditingLibelle] = useState<Libelle | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{show: boolean, id: number, charge: string}>({show: false, id: 0, charge: ''})
  const [showFormModal, setShowFormModal] = useState(false)
  const [showCategorieModal, setShowCategorieModal] = useState(false)
  const [categorieFormData, setCategorieFormData] = useState<Omit<CreateCategorieLibelleRequest, 'created_by'>>({
    categorie: ''
  })
  const [editingCategorie, setEditingCategorie] = useState<CategorieLibelle | null>(null)
  const [categorieSubmitting, setCategorieSubmitting] = useState(false)
  const [categorieDeleteConfirm, setCategorieDeleteConfirm] = useState<{show: boolean, id: number, categorie: string}>({show: false, id: 0, categorie: ''})
  const [categorieSearchTerm, setCategorieSearchTerm] = useState('')

  // Options pour les sélections
  const transportModes = [
    { value: 'aerien', label: 'aerien' },
    { value: 'maritime', label: 'maritime' },
    { value: 'routier', label: 'routier' }
  ];

  const movementTypes = [
    { value: 'Import', label: 'Import' },
    { value: 'Export', label: 'Export' },
    { value: 'Domestic', label: 'Domestic' }
  ]

  useEffect(() => {
    loadLibelles()
    loadUOMs()
    loadCategories()
  }, [])

  const loadCategories = async () => {
    try {
      const data = await CategorieLibelleService.getAllCategories()
      console.log('Catégories chargées dans ConfigurationLibelle:', data)
      setCategorieData(data)
    } catch (err: any) {
      console.error('Erreur lors du chargement des catégories:', err)
    }
  }

  const loadLibelles = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await LibelleService.getAllLibelles()
      setLibelleData(data)
    } catch (err: any) {
      setError(err.message || 'Erreur lors du chargement des libellés')
    } finally {
      setLoading(false)
    }
  }

  const loadUOMs = async () => {
    try {
      const data = await LibelleService.getUOMs()
      setUomData(data)
    } catch (err: any) {
      console.error('Erreur lors du chargement des UOM:', err)
    }
  }

  const handleAddNew = () => {
    setEditingLibelle(null)
    setFormData({
      charge: '',
      charge_eng: '',
      uom: '',
      Categorie: '',
      montant_achat: 0,
      montant_vente: 0,
      mode_transport: [], // Changé en tableau
      mouvement: 'Import'
    })
    setShowFormModal(true)
  }

  const handleEdit = (libelle: Libelle) => {
    setEditingLibelle(libelle)
    setFormData({
      charge: libelle.charge,
      charge_eng: libelle.charge_eng || '',
      uom: libelle.uom || '',
      Categorie: libelle.Categorie || '',
      montant_achat: libelle.montant_achat,
      montant_vente: libelle.montant_vente,
      mode_transport: libelle.mode_transport ? [libelle.mode_transport] : [], // Convertir en tableau
      mouvement: libelle.mouvement
    })
    setShowFormModal(true)
  }

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.charge.trim()) {
      setError('La charge est obligatoire')
      return
    }
    if (!formData.uom.trim()) {
      setError('L\'UOM est obligatoire')
      return
    }
    if (!formData.mouvement.trim()) {
      setError('Le mouvement est obligatoire')
      return
    }
    if (formData.mode_transport.length === 0) {
      setError('Veuillez sélectionner au moins un mode de transport')
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      if (editingLibelle) {
        // En mode édition, on met à jour uniquement l'enregistrement actuel
        await LibelleService.updateLibelle(editingLibelle.id!, {
          charge: formData.charge.trim(),
          charge_eng: formData.charge_eng?.trim() || undefined,
          uom: formData.uom.trim(),
          Categorie: formData.Categorie?.trim() || undefined,
          montant_achat: formData.montant_achat,
          montant_vente: formData.montant_vente,
          mode_transport: formData.mode_transport[0], // Prendre le premier mode pour l'édition
          mouvement: formData.mouvement.trim()
        })
        setEditingLibelle(null)
      } else {
        // En mode création, créer un enregistrement pour chaque mode de transport sélectionné
        const createPromises = formData.mode_transport.map(mode =>
          LibelleService.createLibelle({
            charge: formData.charge.trim(),
            charge_eng: formData.charge_eng?.trim() || undefined,
            uom: formData.uom.trim(),
            Categorie: formData.Categorie?.trim() || undefined,
            montant_achat: formData.montant_achat,
            montant_vente: formData.montant_vente,
            mode_transport: mode,
            mouvement: formData.mouvement.trim(),
            created_by: 'System'
          })
        )
        
        await Promise.all(createPromises)
      }
      
      setFormData({
        charge: '',
        charge_eng: '',
        uom: '',
        Categorie: '',
        montant_achat: 0,
        montant_vente: 0,
        mode_transport: [], // Changé en tableau
        mouvement: 'Import'
      })
      setShowFormModal(false)
      await loadLibelles()
    } catch (err: any) {
      setError(err.message || 'Erreur lors de l\'opération')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = (id: number, charge: string) => {
    setDeleteConfirm({show: true, id, charge})
  }

  const confirmDelete = async () => {
    setSubmitting(true)
    try {
      await LibelleService.deleteLibelle(deleteConfirm.id)
      await loadLibelles()
      toast.success('Libellé supprimé avec succès', 'Succès')
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la suppression')
    } finally {
      setSubmitting(false)
      setDeleteConfirm({show: false, id: 0, charge: ''})
    }
  }

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      await loadLibelles()
      return
    }

    setLoading(true)
    try {
      const data = await LibelleService.searchLibelles(searchTerm)
      setLibelleData(data)
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la recherche')
    } finally {
      setLoading(false)
    }
  }

  const cancelDelete = () => {
    setDeleteConfirm({show: false, id: 0, charge: ''})
  }

  // Fonctions pour la gestion des catégories
  const handleManageCategories = () => {
    setShowCategorieModal(true)
  }

  const handleAddCategorie = () => {
    setEditingCategorie(null)
    setCategorieFormData({ categorie: '' })
  }

  const handleEditCategorie = (categorie: CategorieLibelle) => {
    setEditingCategorie(categorie)
    setCategorieFormData({ categorie: categorie.categorie })
  }

  const handleCategorieFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!categorieFormData.categorie.trim()) {
      setError('La catégorie est obligatoire')
      return
    }

    setCategorieSubmitting(true)
    setError(null)

    try {
      if (editingCategorie) {
        await CategorieLibelleService.updateCategorie(editingCategorie.id!, {
          categorie: categorieFormData.categorie.trim()
        })
        setEditingCategorie(null)
        toast.success('Catégorie mise à jour avec succès', 'Succès')
      } else {
        await CategorieLibelleService.createCategorie({
          categorie: categorieFormData.categorie.trim(),
          created_by: 'System'
        })
        toast.success('Catégorie ajoutée avec succès', 'Succès')
      }
      await loadCategories()
      setCategorieFormData({ categorie: '' })
    } catch (err: any) {
      setError(err.message || 'Erreur lors de l\'opération')
    } finally {
      setCategorieSubmitting(false)
    }
  }

  const handleDeleteCategorie = (id: number, categorie: string) => {
    setCategorieDeleteConfirm({show: true, id, categorie})
  }

  const confirmDeleteCategorie = async () => {
    setCategorieSubmitting(true)
    try {
      await CategorieLibelleService.deleteCategorie(categorieDeleteConfirm.id)
      await loadCategories()
      toast.success('Catégorie supprimée avec succès', 'Succès')
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la suppression')
    } finally {
      setCategorieSubmitting(false)
      setCategorieDeleteConfirm({show: false, id: 0, categorie: ''})
    }
  }

  const cancelDeleteCategorie = () => {
    setCategorieDeleteConfirm({show: false, id: 0, categorie: ''})
  }

  const handleSearchCategories = async () => {
    if (!categorieSearchTerm.trim()) {
      await loadCategories()
      return
    }

    try {
      const data = await CategorieLibelleService.searchCategories(categorieSearchTerm)
      setCategorieData(data)
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la recherche')
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount)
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
      <div style={{ padding: '0px',backgroundColor: '#f8fafc', minHeight: '100vh' }}>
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
            Gestion des Libellés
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
              onClick={loadLibelles}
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
            
            <button
              onClick={handleManageCategories}
              style={{
                backgroundColor: '#8b5cf6',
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
                e.currentTarget.style.backgroundColor = '#7c3aed'
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = '#8b5cf6'
              }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" style={{ marginRight: '6px' }}>
                <path d="M19 11H5M19 11L16 8M19 11L16 14M5 13H19M5 13L8 10M5 13L8 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Catégories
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

      {/* Tableau des libellés */}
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
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Charge</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Catégorie</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>UOM</th>
                <th style={{ padding: '12px', textAlign: 'right', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Montant Achat</th>
                <th style={{ padding: '12px', textAlign: 'right', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Montant Vente</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Mode Transport</th>
                <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Mouvement</th>
                <th style={{ padding: '12px', textAlign: 'center', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {libelleData.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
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
                      {loading ? 'Chargement...' : 'Aucun libellé trouvé'}
                    </div>
                    <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                      {!loading && 'Cliquez sur "Ajouter" pour commencer'}
                    </div>
                  </td>
                </tr>
              ) : (
                libelleData.map((libelle, index) => (
                  <tr 
                    key={libelle.id} 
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
                    <td style={{ padding: '12px', fontSize: '12px', color: '#374151' }}>{libelle.id}</td>
                    <td style={{ padding: '12px', fontSize: '12px', fontWeight: '500', color: '#111827' }}>
                    <div>{libelle.charge}</div>
                    {libelle.charge_eng && (
                      <div style={{ fontSize: '11px', color: '#6b7280', fontStyle: 'italic', marginTop: '2px' }}>
                        {libelle.charge_eng}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '12px', fontSize: '12px', color: '#374151' }}>
                    {libelle.Categorie ? (
                      <span style={{
                        backgroundColor: '#8b5cf6',
                        color: 'white',
                        padding: '2px 8px',
                        borderRadius: '12px',
                        fontSize: '10px',
                        fontWeight: '500'
                      }}>
                        {libelle.Categorie}
                      </span>
                    ) : (
                      <span style={{ color: '#9ca3af', fontSize: '11px' }}>Non défini</span>
                    )}
                  </td>
                    <td style={{ padding: '12px', fontSize: '12px', color: '#374151' }}>{libelle.uom}</td>
                    <td style={{ padding: '12px', fontSize: '12px', color: '#374151', textAlign: 'right' }}>{formatCurrency(libelle.montant_achat)}</td>
                    <td style={{ padding: '12px', fontSize: '12px', color: '#374151', textAlign: 'right' }}>{formatCurrency(libelle.montant_vente)}</td>
                    <td style={{ padding: '12px', fontSize: '12px', color: '#374151' }}>
                      <span style={{
                        backgroundColor: '#3b82f6',
                        color: 'white',
                        padding: '2px 8px',
                        borderRadius: '12px',
                        fontSize: '10px',
                        fontWeight: '500'
                      }}>
                        {libelle.mode_transport || '-'}
                      </span>
                    </td>
                    <td style={{ padding: '12px', fontSize: '12px', color: '#374151' }}>
                      <span style={{
                        backgroundColor: libelle.mouvement === 'Import' ? '#10b981' : libelle.mouvement === 'Export' ? '#f59e0b' : '#6b7280',
                        color: 'white',
                        padding: '2px 8px',
                        borderRadius: '12px',
                        fontSize: '10px',
                        fontWeight: '500'
                      }}>
                        {libelle.mouvement}
                      </span>
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <button
                        onClick={() => handleEdit(libelle)}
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
                        onClick={() => handleDelete(libelle.id, libelle.charge)}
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
                          <path d="M19 6V20A2 2 0 0 1 17 22H7A2 2 0 0 0 5 20V6M8 6V4A2 2 0 0 1 10 2H14A2 2 0 0 1 16 4V6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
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
      </div>

      {/* Modal de formulaire */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: showFormModal ? 'flex' : 'none',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}
        onClick={() => setShowFormModal(false)}
      >
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: '0',
            maxWidth: '700px',
            width: '90%',
            maxHeight: '80vh',
            overflow: 'auto',
            position: 'relative'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header du modal */}
          <div style={{
            backgroundColor: '#1f2937',
            color: 'white',
            padding: '16px 20px',
            borderRadius: '8px 8px 0 0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>
              {editingLibelle ? 'Modifier un Libellé' : 'Ajouter un Libellé'}
            </h2>
            <button
              onClick={() => setShowFormModal(false)}
              style={{
                backgroundColor: 'transparent',
                border: 'none',
                color: 'white',
                fontSize: '20px',
                cursor: 'pointer',
                padding: '0',
                lineHeight: '1'
              }}
            >
              ×
            </button>
          </div>

          {/* Body du modal */}
          <div style={{ padding: '20px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                  Charge *
                </label>
                <input
                  type="text"
                  value={formData.charge}
                  onChange={(e) => setFormData({ ...formData, charge: e.target.value })}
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
                  placeholder="Ex: Transport routier"
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                  Charge (Anglais)
                </label>
                <input
                  type="text"
                  value={formData.charge_eng}
                  onChange={(e) => setFormData({ ...formData, charge_eng: e.target.value })}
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
                  placeholder="Ex: Road transport"
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                  Catégorie
                </label>
                <select
                  value={formData.Categorie}
                  onChange={(e) => setFormData({ ...formData, Categorie: e.target.value })}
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
                >
                  <option value="">Sélectionner une catégorie</option>
                  {categorieData.map(categorie => (
                    <option key={categorie.id} value={categorie.categorie}>
                      {categorie.categorie}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                  UOM *
                </label>
                <select
                  value={formData.uom}
                  onChange={(e) => setFormData({ ...formData, uom: e.target.value })}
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
                  required
                >
                  <option value="">Sélectionner une UOM</option>
                  {uomData.map(uom => (
                    <option key={uom.id} value={uom.symbole}>
                      {uom.uom} ({uom.symbole})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                  Modes de transport *
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {transportModes.map((mode) => (
                    <label key={mode.value} style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '14px',
                      cursor: 'pointer'
                    }}>
                      <input
                        type="checkbox"
                        checked={formData.mode_transport.includes(mode.value)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({
                              ...formData,
                              mode_transport: [...formData.mode_transport, mode.value]
                            });
                          } else {
                            setFormData({
                              ...formData,
                              mode_transport: formData.mode_transport.filter(m => m !== mode.value)
                            });
                          }
                        }}
                        style={{
                          width: '16px',
                          height: '16px'
                        }}
                      />
                      {mode.label}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                  Mouvement *
                </label>
                <select
                  value={formData.mouvement}
                  onChange={(e) => setFormData({ ...formData, mouvement: e.target.value })}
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
                  required
                >
                  {movementTypes.map(movement => (
                    <option key={movement.value} value={movement.value}>
                      {movement.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                  Montant Achat
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.montant_achat}
                  onChange={(e) => setFormData({ ...formData, montant_achat: parseFloat(e.target.value) || 0 })}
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
                  placeholder="0.00"
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#374151' }}>
                  Montant Vente
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.montant_vente}
                  onChange={(e) => setFormData({ ...formData, montant_vente: parseFloat(e.target.value) || 0 })}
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
                  placeholder="0.00"
                />
              </div>
            </div>
          </div>

          {/* Footer du modal */}
          <div style={{
            padding: '16px 20px',
            borderTop: '1px solid #e5e7eb',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '12px'
          }}>
            <button
              onClick={() => setShowFormModal(false)}
              style={{
                backgroundColor: '#6b7280',
                color: 'white',
                padding: '8px 16px',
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
              onClick={handleFormSubmit}
              disabled={submitting}
              style={{
                backgroundColor: '#3b82f6',
                color: 'white',
                padding: '8px 16px',
                border: 'none',
                borderRadius: '6px',
                cursor: submitting ? 'not-allowed' : 'pointer',
                fontSize: '14px',
                fontWeight: '500',
                transition: 'all 0.2s'
              }}
              onMouseOver={(e) => {
                if (!submitting) {
                  e.currentTarget.style.backgroundColor = '#2563eb'
                }
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = '#3b82f6'
              }}
            >
              {submitting ? 'Enregistrement...' : (editingLibelle ? 'Modifier' : 'Ajouter')}
            </button>
          </div>
        </div>
      </div>

      {/* Modal de confirmation de suppression */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: deleteConfirm.show ? 'flex' : 'none',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}
        onClick={cancelDelete}
      >
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: '0',
            maxWidth: '400px',
            width: '90%',
            position: 'relative'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header du modal */}
          <div style={{
            backgroundColor: '#1f2937',
            color: 'white',
            padding: '16px 20px',
            borderRadius: '8px 8px 0 0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>
              Confirmation de suppression
            </h2>
            <button
              onClick={cancelDelete}
              style={{
                backgroundColor: 'transparent',
                border: 'none',
                color: 'white',
                fontSize: '20px',
                cursor: 'pointer',
                padding: '0',
                lineHeight: '1'
              }}
            >
              ×
            </button>
          </div>

          {/* Body du modal */}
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
              Cette action est irréversible. Vous êtes sur le point de supprimer le libellé suivant :
              <br />
              <strong style={{ color: '#1f2937' }}>{deleteConfirm.charge}</strong>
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
        </div>
      </div>

      {/* Modal de gestion des catégories */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: showCategorieModal ? 'flex' : 'none',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}
        onClick={() => setShowCategorieModal(false)}
      >
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: '0',
            maxWidth: '800px',
            width: '90%',
            maxHeight: '85vh',
            overflow: 'auto',
            position: 'relative'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header du modal */}
          <div style={{
            backgroundColor: '#8b5cf6',
            color: 'white',
            padding: '16px 20px',
            borderRadius: '8px 8px 0 0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>
              Gestion des Catégories
            </h2>
            <button
              onClick={() => setShowCategorieModal(false)}
              style={{
                backgroundColor: 'transparent',
                border: 'none',
                color: 'white',
                fontSize: '20px',
                cursor: 'pointer',
                padding: '0',
                lineHeight: '1'
              }}
            >
              ×
            </button>
          </div>

          {/* Body du modal */}
          <div style={{ padding: '20px' }}>
            {/* Section formulaire */}
            <div style={{
              backgroundColor: '#f8fafc',
              padding: '16px',
              borderRadius: '6px',
              marginBottom: '20px'
            }}>
              <h3 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: '600', color: '#374151' }}>
                {editingCategorie ? 'Modifier une catégorie' : 'Ajouter une catégorie'}
              </h3>
              <form onSubmit={handleCategorieFormSubmit}>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'end' }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', marginBottom: '6px', fontSize: '12px', fontWeight: '500', color: '#374151' }}>
                      Catégorie *
                    </label>
                    <input
                      type="text"
                      value={categorieFormData.categorie}
                      onChange={(e) => setCategorieFormData({ ...categorieFormData, categorie: e.target.value })}
                      style={{ 
                        width: '100%', 
                        padding: '8px 12px', 
                        border: '1px solid #d1d5db', 
                        borderRadius: '6px',
                        fontSize: '12px',
                        outline: 'none',
                        transition: 'all 0.2s'
                      }}
                      onFocus={(e) => {
                        e.currentTarget.style.borderColor = '#8b5cf6'
                        e.currentTarget.style.boxShadow = '0 0 0 3px rgba(139, 92, 246, 0.1)'
                      }}
                      onBlur={(e) => {
                        e.currentTarget.style.borderColor = '#d1d5db'
                        e.currentTarget.style.boxShadow = 'none'
                      }}
                      placeholder="Ex: Transport, Douane, Stockage"
                      required
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="submit"
                      disabled={categorieSubmitting}
                      style={{
                        backgroundColor: '#8b5cf6',
                        color: 'white',
                        padding: '8px 16px',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: categorieSubmitting ? 'not-allowed' : 'pointer',
                        fontSize: '12px',
                        fontWeight: '500',
                        transition: 'all 0.2s'
                      }}
                      onMouseOver={(e) => {
                        if (!categorieSubmitting) {
                          e.currentTarget.style.backgroundColor = '#7c3aed'
                        }
                      }}
                      onMouseOut={(e) => {
                        e.currentTarget.style.backgroundColor = '#8b5cf6'
                      }}
                    >
                      {categorieSubmitting ? 'Enregistrement...' : (editingCategorie ? 'Modifier' : 'Ajouter')}
                    </button>
                    {editingCategorie && (
                      <button
                        type="button"
                        onClick={handleAddCategorie}
                        style={{
                          backgroundColor: '#6b7280',
                          color: 'white',
                          padding: '8px 16px',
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
                        Annuler
                      </button>
                    )}
                  </div>
                </div>
              </form>
            </div>

            {/* Section recherche */}
            <div style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <input
                    type="text"
                    value={categorieSearchTerm}
                    onChange={(e) => setCategorieSearchTerm(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSearchCategories()}
                    placeholder="Rechercher une catégorie..."
                    style={{
                      width: '100%',
                      padding: '8px 12px 8px 32px',
                      border: '1px solid #d1d5db',
                      borderRadius: '6px',
                      fontSize: '12px',
                      outline: 'none',
                      transition: 'all 0.2s'
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = '#8b5cf6'
                      e.currentTarget.style.boxShadow = '0 0 0 3px rgba(139, 92, 246, 0.1)'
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
                  onClick={handleSearchCategories}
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
                  onClick={loadCategories}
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

            {/* Tableau des catégories */}
            <div style={{
              backgroundColor: 'white',
              borderRadius: '8px',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
              overflow: 'hidden'
            }}>
              <table style={{ 
                width: '100%', 
                borderCollapse: 'collapse'
              }}>
                <thead>
                  <tr style={{ backgroundColor: '#f9fafb' }}>
                    <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>ID</th>
                    <th style={{ padding: '12px', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Catégorie</th>
                    <th style={{ padding: '12px', textAlign: 'center', borderBottom: '1px solid #e5e7eb', fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categorieData.length === 0 ? (
                    <tr>
                      <td colSpan={3} style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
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
                          Aucune catégorie trouvée
                        </div>
                        <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                          Cliquez sur "Ajouter une catégorie" pour commencer
                        </div>
                      </td>
                    </tr>
                  ) : (
                    categorieData.map((categorie, index) => (
                      <tr 
                        key={categorie.id} 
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
                        <td style={{ padding: '12px', fontSize: '12px', color: '#374151' }}>{categorie.id}</td>
                        <td style={{ padding: '12px', fontSize: '12px', fontWeight: '500', color: '#111827' }}>{categorie.categorie}</td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          <button
                            onClick={() => handleEditCategorie(categorie)}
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
                            onClick={() => handleDeleteCategorie(categorie.id, categorie.categorie)}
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
                              <path d="M19 6V20A2 2 0 0 1 17 22H7A2 2 0 0 0 5 20V6M8 6V4A2 2 0 0 1 10 2H14A2 2 0 0 1 16 4V6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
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
        </div>
      </div>

      {/* Modal de confirmation de suppression de catégorie */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: categorieDeleteConfirm.show ? 'flex' : 'none',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1001
        }}
        onClick={cancelDeleteCategorie}
      >
        <div
          style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: '0',
            maxWidth: '400px',
            width: '90%',
            position: 'relative'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header du modal */}
          <div style={{
            backgroundColor: '#1f2937',
            color: 'white',
            padding: '16px 20px',
            borderRadius: '8px 8px 0 0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>
              Confirmation de suppression
            </h2>
            <button
              onClick={cancelDeleteCategorie}
              style={{
                backgroundColor: 'transparent',
                border: 'none',
                color: 'white',
                fontSize: '20px',
                cursor: 'pointer',
                padding: '0',
                lineHeight: '1'
              }}
            >
              ×
            </button>
          </div>

          {/* Body du modal */}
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
              Cette action est irréversible. Vous êtes sur le point de supprimer la catégorie suivante :
              <br />
              <strong style={{ color: '#1f2937' }}>{categorieDeleteConfirm.categorie}</strong>
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                onClick={cancelDeleteCategorie}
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
                onClick={confirmDeleteCategorie}
                disabled={categorieSubmitting}
                style={{
                  backgroundColor: '#ef4444',
                  color: 'white',
                  padding: '10px 20px',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: categorieSubmitting ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                  transition: 'all 0.2s'
                }}
                onMouseOver={(e) => {
                  if (!categorieSubmitting) {
                    e.currentTarget.style.backgroundColor = '#dc2626'
                  }
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.backgroundColor = '#ef4444'
                }}
              >
                {categorieSubmitting ? 'Suppression...' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Toast Container */}
      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
    </React.Fragment>
  )
}

export default ConfigurationLibelle
