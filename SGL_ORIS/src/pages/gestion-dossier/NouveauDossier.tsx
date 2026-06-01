import React, { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { ToastContainer, useToast } from '../../components/Toast'
import '../../styles/gestion-dossier/NouvelleGrille.css'

export default function NouveauDossier() {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  
  // Récupérer le numéro de grille passé depuis OuvertureDossier
  const numeroGrille = location.state?.numeroGrille
  
  // Rediriger si aucun numéro de grille n'est fourni
  useEffect(() => {
    if (!numeroGrille) {
      navigate('/ouverture-dossier')
      return
    }
  }, [numeroGrille, navigate])

  return (
    <>
      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
      <div className="nouvelle-grille-container">
        {/* Header avec titre affichant le numéro de grille */}
        <div className="header-section">
          <h1 className="page-title">
            Nouveau Dossier - Grille {numeroGrille}
          </h1>
          <p className="page-subtitle">
            Création d'un nouveau dossier pour la grille de facturation {numeroGrille}
          </p>
        </div>
      </div>
    </>
  )
}
