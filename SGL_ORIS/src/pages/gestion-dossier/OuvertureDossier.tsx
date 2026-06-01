import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast, ToastContainer } from '../../components/Toast'
import { ArrowRight } from 'lucide-react'
import { grilleFacturationService, type GrilleFacturation } from '../../services/grilleFacturationService'
import { DossierService } from '../../services/dossierService'
import DossierModal from '../../components/DossierModal'
import '../../components/DossierModal.css'

export default function OuvertureDossier() {
  const navigate = useNavigate()
  const toast = useToast()
  const [numeroFacturation, setNumeroFacturation] = useState('')
  const [suggestions, setSuggestions] = useState<GrilleFacturation[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [existingGrilles, setExistingGrilles] = useState<GrilleFacturation[]>([])
  const [selectedGrille, setSelectedGrille] = useState<GrilleFacturation | null>(null)
  const [showDossierModal, setShowDossierModal] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)

  // Charger les numéros de grille depuis la base de données
  useEffect(() => {
    const loadGrilles = async () => {
      try {
        // Charger toutes les grilles et tous les dossiers
        const [allGrilles, allDossiers] = await Promise.all([
          grilleFacturationService.getAllGrilles(),
          DossierService.getAllDossiers()
        ])
        
        // Extraire les numéros de grille déjà utilisés dans des dossiers
        const usedGrilleNumbers = new Set(
          allDossiers
            .filter(dossier => dossier["Numéro de grille"])
            .map(dossier => dossier["Numéro de grille"])
        )
        
        // Filtrer pour n'afficher que les grilles non liées à un dossier
        const availableGrilles = allGrilles.filter(grille => 
          !usedGrilleNumbers.has(grille.code)
        )
        
        console.log('📋 Toutes les grilles:', allGrilles.length)
        console.log('📁 Dossiers existants:', allDossiers.length)
        console.log('🔗 Grilles utilisées:', usedGrilleNumbers.size)
        console.log('✅ Grilles disponibles:', availableGrilles.length)
        
        setExistingGrilles(availableGrilles)
      } catch (error) {
        console.error('Erreur lors du chargement des grilles:', error)
        toast.error('Erreur lors du chargement des numéros de grille', 'Erreur')
      }
    }
    
    loadGrilles()
  }, [toast])

  // Filtrer les suggestions basées sur la saisie
  const filterSuggestions = (input: string): GrilleFacturation[] => {
    if (!input.trim()) return []
    
    return existingGrilles.filter(grille => 
      grille.code.toLowerCase().includes(input.toLowerCase()) ||
      grille.client.toLowerCase().includes(input.toLowerCase()) ||
      grille.service_vendu.toLowerCase().includes(input.toLowerCase()) ||
      grille.bureau.toLowerCase().includes(input.toLowerCase())
    ).slice(0, 5) // Limiter à 5 suggestions
  }

  // Gérer le changement de input
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setNumeroFacturation(value)
    
    if (value.trim()) {
      const filtered = filterSuggestions(value)
      setSuggestions(filtered)
      setShowSuggestions(filtered.length > 0)
    } else {
      setSuggestions([])
      setShowSuggestions(false)
    }
  }

  // Gérer le clic sur une suggestion
  const handleSuggestionClick = (suggestion: GrilleFacturation) => {
    setNumeroFacturation(suggestion.code)
    setSelectedGrille(suggestion)
    setShowSuggestions(false)
    setSuggestions([])
  }

  // Gérer l'ouverture du modal DossierModal
  const handleOpenDossierModal = () => {
    if (selectedGrille) {
      setShowDossierModal(true)
    } else if (numeroFacturation.trim()) {
      // Si aucune grille sélectionnée mais un numéro est entré, chercher la grille
      const grille = existingGrilles.find(g => g.code === numeroFacturation.trim())
      if (grille) {
        setSelectedGrille(grille)
        setShowDossierModal(true)
      } else {
        toast.error('Grille non trouvée', 'Erreur')
      }
    } else {
      toast.error('Veuillez sélectionner une grille', 'Erreur')
    }
  }

  // Gérer le clic en dehors des suggestions
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSuggestions(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!numeroFacturation.trim()) {
      toast.error('Veuillez entrer un numéro de fiche de facturation', 'Erreur')
      return
    }

    // Rediriger vers la page nouveau-dossier avec le numéro de facturation
    navigate('/nouveau-dossier', { 
      state: { 
        numeroGrille: numeroFacturation.trim() 
      } 
    })
  }

  // Gérer la fermeture du modal
  const handleCloseDossierModal = () => {
    setShowDossierModal(false)
  }

  return (
    <>
      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        backgroundColor: '#f8f9fa',
        padding: '20px'
      }}>
        <div style={{
          borderRadius: '12px',
          padding: '40px',
          width: '100%',
          maxWidth: '900px'
        }}>
          
          
          <p style={{
            margin: '0 0 30px 0',
            color: '#6c757d',
            fontSize: '16px',
            textAlign: 'center',
            lineHeight: '1.5'
          }}>
            Veuillez entrer le numéro de la grille de facturation pour continuer
          </p>

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: '30px', position: 'relative' }} ref={searchRef}>
              <input
                type="text"
                placeholder="Numéro de grille de facturation"
                value={numeroFacturation}
                onChange={handleInputChange}
                style={{
                  width: '100%',
                  padding: '15px',
                  border: '1px solid #e9ecef',
                  borderRadius: '25px',
                  fontSize: '16px',
                  outline: 'none',
                  boxSizing: 'border-box',
                  boxShadow: '0 2px 5px rgba(0,0,0,0.08)',
                  textAlign: 'center'
                }}
              />
              
              {/* Dropdown des suggestions */}
              {showSuggestions && suggestions.length > 0 && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: '0',
                  right: '0',
                  background: 'white',
                  border: '1px solid #e9ecef',
                  borderTop: 'none',
                  borderRadius: '0 0 15px 15px',
                  boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
                  zIndex: 1000,
                  maxHeight: '200px',
                  overflowY: 'auto'
                }}>
                  {suggestions.map((suggestion, index) => (
                    <div
                      key={suggestion.id || index}
                      onClick={() => handleSuggestionClick(suggestion)}
                      style={{
                        padding: '12px 20px',
                        cursor: 'pointer',
                        borderBottom: index < suggestions.length - 1 ? '1px solid #f0f0f0' : 'none',
                        transition: 'background-color 0.2s ease',
                        fontSize: '14px',
                        color: '#2c3e50'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#f8f9fa'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = 'white'
                      }}
                    >
                      <div style={{ fontWeight: '600', color: '#990606', marginBottom: '4px' }}>
                        {suggestion.code}
                      </div>
                      <div style={{ fontSize: '12px', color: '#6c757d', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>{suggestion.client} • {suggestion.service_vendu}</span>
                        <span style={{
                          backgroundColor: '#e9ecef',
                          color: '#495057',
                          padding: '2px 8px',
                          borderRadius: '12px',
                          fontSize: '11px',
                          fontWeight: '500'
                        }}>
                          {suggestion.bureau}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleOpenDossierModal}
              style={{
                background: 'linear-gradient(135deg, #007bff 0%, #0056b3 100%)',
                color: 'white',
                border: 'none',
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                fontSize: '16px',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
                boxShadow: '0 4px 15px rgba(0,123,255,0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'linear-gradient(135deg, #0056b3 0%, #004085 100%)'
                e.currentTarget.style.transform = 'translateY(-2px) scale(1.05)'
                e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,123,255,0.4)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'linear-gradient(135deg, #007bff 0%, #0056b3 100%)'
                e.currentTarget.style.transform = 'translateY(0) scale(1)'
                e.currentTarget.style.boxShadow = '0 4px 15px rgba(0,123,255,0.3)'
              }}
            >
              <ArrowRight size={24} />
            </button>
          </form>
        </div>
      </div>

      {/* DossierModal */}
      <DossierModal
        isOpen={showDossierModal}
        onClose={handleCloseDossierModal}
        grilleData={selectedGrille}
      />
    </>
  )
}
