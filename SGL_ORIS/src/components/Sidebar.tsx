import { useState, useRef, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import logo from '../assets/images/logo.png'
import SignaturesModal from './SignaturesModal'
import './Sidebar.css'

export default function Sidebar({ isOpen = true }: { isOpen?: boolean }) {
  const location = useLocation()
  const [gestionOpen, setGestionOpen] = useState(false)
  const [dossiersOpen, setDossiersOpen] = useState(false)
  const [configurationOpen, setConfigurationOpen] = useState(false)
  const [tarifFournisseursOpen, setTarifFournisseursOpen] = useState(false)
  const [paramettreOpen, setParamettreOpen] = useState(false)
  const [documentsInternesOpen, setDocumentsInternesOpen] = useState(false)
  const [douaneOpen, setDouaneOpen] = useState(false)
  const [logistiqueOpen, setLogistiqueOpen] = useState(false)
  const [gestionLibellesOpen, setGestionLibellesOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [signaturesModalOpen, setSignaturesModalOpen] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement>(null)

  const isActive = (path: string) => {
    return location.pathname === path
  }

  // Fermer le menu profil si on clique ailleurs
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <aside className={`sidebar ${!isOpen ? 'closed' : ''}`}>
      <div className="sidebar-header">
        <div className="logo-container">
          <img src={logo} alt="Logo" className="logo-image" width="150" />
        </div>
      </div>

      <nav className="sidebar-nav">
        {/* Catégorie 1: NAVIGATION */}
        <div className="nav-category">
          <div className="category-title">NAVIGATION</div>
          <Link
            to="/accueil"
            className={`nav-item ${isActive('/accueil') ? 'active' : ''}`}
          >
            <i className="nav-icon fas fa-home"></i>
            <span className="nav-text">Accueil</span>
          </Link>
          <Link
            to="/dashboard"
            className={`nav-item ${isActive('/dashboard') ? 'active' : ''}`}
          >
            <i className="nav-icon fas fa-tachometer-alt"></i>
            <span className="nav-text">Dashboard</span>
          </Link>
        </div>

        {/* Catégorie 2: GESTION */}
        <div className="nav-category">
          <div 
            className="category-title" 
            onClick={() => setGestionOpen(!gestionOpen)}
          >
            <span>GESTION DOSSIER</span>
            <span className={`category-expand-icon ${gestionOpen ? 'open' : ''}`}>›</span>
          </div>
          {gestionOpen && (
            <>
              <Link
                to="/grille-facturation"
                className={`nav-item ${isActive('/grille-facturation') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-th"></i>
                <span className="nav-text">Grille de Facturation</span>
              </Link>
              <Link
                to="/ouverture-dossier"
                className={`nav-item ${isActive('/ouverture-dossier') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-plus-circle"></i>
                <span className="nav-text">Ouverture dossier</span>
              </Link>
              <Link
                to=""
                className={`nav-item ${isActive('/') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-bell"></i>
                <span className="nav-text">Pré advise</span>
              </Link>
              <Link
                to="/prealertes"
                className={`nav-item ${isActive('/prealertes') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-undo"></i>
                <span className="nav-text">Pré alertes</span>
              </Link>
              <Link
                to="/dossier-encours"
                className={`nav-item ${isActive('/dossier-encours') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-folder-open"></i>
                <span className="nav-text">Dossier encours</span>
              </Link>
              <Link
                to="/documents-dossier"
                className={`nav-item ${isActive('/documents-dossier') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-file-alt"></i>
                <span className="nav-text">Documents dossier</span>
              </Link>

              {/* Sous-menu Dossiers */}
              <div className="subcategory">
                <div 
                  className="subcategory-title" 
                  onClick={() => setDossiersOpen(!dossiersOpen)}
                >
                  <span>Dossiers</span>
                  <span className={`subcategory-expand-icon ${dossiersOpen ? 'open' : ''}`}>›</span>
                </div>
                {dossiersOpen && (
                  <>
                    <Link
                      to="/dossier-encours"
                      className={`nav-item ${isActive('/dossier-encours') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-spinner"></i>
                      <span className="nav-text">En cours</span>
                    </Link>
                    <Link
                      to="/gestion/dossiers/clotures"
                      className={`nav-item ${isActive('/gestion/dossiers/clotures') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-lock"></i>
                      <span className="nav-text">Cloturés</span>
                    </Link>
                    <Link
                      to="/gestion/dossiers/factures"
                      className={`nav-item ${isActive('/gestion/dossiers/factures') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-file-invoice-dollar"></i>
                      <span className="nav-text">Facturés</span>
                    </Link>
                    <Link
                      to="/gestion/dossiers/termines"
                      className={`nav-item ${isActive('/gestion/dossiers/termines') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-check-circle"></i>
                      <span className="nav-text">Terminés</span>
                    </Link>
                  </>
                )}
              </div>
              
            </>
          )}
        </div>

        {/* Catégorie 3: DOCUMENTS INTERNES */}
        <div className="nav-category">
          <div 
            className="category-title" 
            onClick={() => setDocumentsInternesOpen(!documentsInternesOpen)}
          >
            <span>DOCUMENTS INTERNES</span>
            <span className={`category-expand-icon ${documentsInternesOpen ? 'open' : ''}`}>›</span>
          </div>
          {documentsInternesOpen && (
            <>
              {/* Sous-catégorie Douane */}
              <div className="subcategory">
                <div 
                  className="subcategory-title" 
                  onClick={() => setDouaneOpen(!douaneOpen)}
                >
                  <span>Douane</span>
                  <span className={`subcategory-expand-icon ${douaneOpen ? 'open' : ''}`}>›</span>
                </div>
                {douaneOpen && (
                  <>
                    <Link
                      to="/documents/douane/ordre-declarer"
                      className={`nav-item ${isActive('/documents/douane/ordre-declarer') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-file-alt"></i>
                      <span className="nav-text">Ordre a déclarer</span>
                    </Link>
                    <Link
                      to="/documents/douane/formulaire-exo"
                      className={`nav-item ${isActive('/documents/douane/formulaire-exo') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-file-contract"></i>
                      <span className="nav-text">Formulaire d'exo</span>
                    </Link>
                    <Link
                      to="/documents/douane/procuration"
                      className={`nav-item ${isActive('/documents/douane/procuration') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-file-signature"></i>
                      <span className="nav-text">Procuration</span>
                    </Link>
                  </>
                )}
              </div>

              {/* Sous-catégorie Logistique */}
              <div className="subcategory">
                <div 
                  className="subcategory-title" 
                  onClick={() => setLogistiqueOpen(!logistiqueOpen)}
                >
                  <span>Logistique</span>
                  <span className={`subcategory-expand-icon ${logistiqueOpen ? 'open' : ''}`}>›</span>
                </div>
                {logistiqueOpen && (
                  <>
                    <Link
                      to="/documents/pod"
                      className={`nav-item ${isActive('/documents/pod') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-file-signature"></i>
                      <span className="nav-text">POD</span>
                    </Link>
                    <Link
                      to="/documents/bt"
                      className={`nav-item ${isActive('/documents/bt') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-file-invoice"></i>
                      <span className="nav-text">BT</span>
                    </Link>
                    <Link
                      to="/documents/pick-up-order"
                      className={`nav-item ${isActive('/documents/pick-up-order') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-truck-loading"></i>
                      <span className="nav-text">Pick up order</span>
                    </Link>
                    <Link
                      to="/documents/fiche-pointage"
                      className={`nav-item ${isActive('/documents/fiche-pointage') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-clipboard-check"></i>
                      <span className="nav-text">Fiche de pointage</span>
                    </Link>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Catégorie 4: CONFIGURATION */}
        <div className="nav-category">
          <div 
            className="category-title" 
            onClick={() => setConfigurationOpen(!configurationOpen)}
          >
            <span>CONFIGURATION</span>
            <span className={`category-expand-icon ${configurationOpen ? 'open' : ''}`}>›</span>
          </div>
          {configurationOpen && (
            <>
            <Link
                to="/parametres/clients"
                className={`nav-item ${isActive('/parametres/clients') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-users"></i>
                <span className="nav-text">Clients</span>
              </Link>
              <Link
                to="/configuration/terminaux"
                className={`nav-item ${isActive('/configuration/terminaux') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-anchor"></i>
                <span className="nav-text">Terminaux</span>
              </Link>
              <Link
                to="/configuration/entrepot-aeroportuaire"
                className={`nav-item ${isActive('/configuration/entrepot-aeroportuaire') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-warehouse"></i>
                <span className="nav-text">Entrepôt Aéroportuaire</span>
              </Link>
              <Link
                to="/configuration/lignes-maritimes"
                className={`nav-item ${isActive('/configuration/lignes-maritimes') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-ship"></i>
                <span className="nav-text">Lignes Maritimes</span>
              </Link>
              <Link
                to="/configuration/compagnie-aerienne"
                className={`nav-item ${isActive('/configuration/compagnie-aerienne') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-plane"></i>
                <span className="nav-text">Compagnie Aérienne</span>
              </Link>
              <Link
                to="/configuration/transporteurs"
                className={`nav-item ${isActive('/configuration/transporteurs') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-truck"></i>
                <span className="nav-text">Transporteurs</span>
              </Link>
              <Link
                to="/configuration/ports"
                className={`nav-item ${isActive('/configuration/ports') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-water"></i>
                <span className="nav-text">Ports</span>
              </Link>
              <Link
                to="/configuration/points-entree"
                className={`nav-item ${isActive('/configuration/points-entree') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-door-open"></i>
                <span className="nav-text">Points d'entrée</span>
              </Link>
              <Link
                to="/configuration/bureau-douane"
                className={`nav-item ${isActive('/configuration/bureau-douane') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-building-un"></i>
                <span className="nav-text">Bureau douane</span>
              </Link>
              
              
              <Link
                to="/parametres/services"
                className={`nav-item ${isActive('/parametres/services') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-concierge-bell"></i>
                <span className="nav-text">Services</span>
              </Link>
              <Link
                to="/parametres/bureau"
                className={`nav-item ${isActive('/parametres/bureau') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-building"></i>
                <span className="nav-text">Régions</span>
              </Link>
              <Link
                to="/parametres/shipping-documents"
                className={`nav-item ${isActive('/parametres/shipping-documents') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-file-contract"></i>
                <span className="nav-text">Shipping Documents</span>
              </Link>
              
              {/* Sous-menu Gestion des libellés */}
              <div className="subcategory">
                <div 
                  className="subcategory-title" 
                  onClick={() => setGestionLibellesOpen(!gestionLibellesOpen)}
                >
                  <span>Gestion des libellés</span>
                  <span className={`subcategory-expand-icon ${gestionLibellesOpen ? 'open' : ''}`}>›</span>
                </div>
                {gestionLibellesOpen && (
                  <>
                    <Link
                      to="/configuration/libelle"
                      className={`nav-item ${isActive('/configuration/libelle') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-tag"></i>
                      <span className="nav-text">Libellés</span>
                    </Link>
                    <Link
                      to="/configuration/uom"
                      className={`nav-item ${isActive('/configuration/uom') ? 'active' : ''}`}
                    >
                      <i className="nav-icon fas fa-balance-scale"></i>
                      <span className="nav-text">UOM</span>
                    </Link>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Catégorie 5: TARIF FOURNISSEURS */}
        <div className="nav-category">
          <div 
            className="category-title" 
            onClick={() => setTarifFournisseursOpen(!tarifFournisseursOpen)}
          >
            <span>TARIF FOURNISSEURS</span>
            <span className={`category-expand-icon ${tarifFournisseursOpen ? 'open' : ''}`}>›</span>
          </div>
          {tarifFournisseursOpen && (
            <>
              <Link
                to="/tarif-fournisseurs/douane"
                className={`nav-item ${isActive('/tarif-fournisseurs/douane') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-file-invoice-dollar"></i>
                <span className="nav-text">Douane</span>
              </Link>
              <Link
                to="/tarif-fournisseurs/logistique"
                className={`nav-item ${isActive('/tarif-fournisseurs/logistique') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-warehouse"></i>
                <span className="nav-text">Logistique</span>
              </Link>
              <Link
                to="/tarif-fournisseurs/transport-internationale"
                className={`nav-item ${isActive('/tarif-fournisseurs/transport-internationale') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-globe"></i>
                <span className="nav-text">Transport Internationale</span>
              </Link>
              <Link
                to="/tarif-fournisseurs/transport-interville"
                className={`nav-item ${isActive('/tarif-fournisseurs/transport-interville') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-route"></i>
                <span className="nav-text">Transport interville</span>
              </Link>
              <Link
                to="/tarif-fournisseurs/transport-interieur"
                className={`nav-item ${isActive('/tarif-fournisseurs/transport-interieur') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-truck"></i>
                <span className="nav-text">Transport Intérieur</span>
              </Link>
              <Link
                to="/tarif-fournisseurs/entrepot-sous-douane"
                className={`nav-item ${isActive('/tarif-fournisseurs/entrepot-sous-douane') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-warehouse"></i>
                <span className="nav-text">Entrepôt sous douane</span>
              </Link>
              <Link
                to="/tarif-fournisseurs/entrepot-libre-pratique"
                className={`nav-item ${isActive('/tarif-fournisseurs/entrepot-libre-pratique') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-warehouse"></i>
                <span className="nav-text">Entrepôt Libre pratique</span>
              </Link>
              <Link
                to="/tarif-fournisseurs/achat-administratif"
                className={`nav-item ${isActive('/tarif-fournisseurs/achat-administratif') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-file-invoice"></i>
                <span className="nav-text">Achats Administratif</span>
              </Link>
            </>
          )}
        </div>

        {/* Catégorie 6: PARAMETTRE */}
        <div className="nav-category">
          <div 
            className="category-title" 
            onClick={() => setParamettreOpen(!paramettreOpen)}
          >
            <span>PARAMETTRES</span>
            <span className={`category-expand-icon ${paramettreOpen ? 'open' : ''}`}>›</span>
          </div>
          {paramettreOpen && (
            <>
              <Link
                to="/parametres/agents"
                className={`nav-item ${isActive('/parametres/agents') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-user"></i>
                <span className="nav-text">Utilisateurs</span>
              </Link>
              <Link
                to="/paramettre/permissions"
                className={`nav-item ${isActive('/paramettre/permissions') ? 'active' : ''}`}
              >
                <i className="nav-icon fas fa-key"></i>
                <span className="nav-text">Permissions</span>
              </Link>
            </>
          )}
        </div>
      </nav>
      
      {/* Déconnexion au fond */}
      <div className="logout-section">
        <div className="profile-menu-container">
          <div 
            className="profile-header clickable" 
            onClick={(e) => {
              e.preventDefault()
              setProfileMenuOpen(!profileMenuOpen)
            }}
          >
            <div className="profile-info">
              <div className="profile-name">Gedeon Massadi</div>
              <div className="profile-role">Administrateur</div>
              <div className="profile-region">Régions Ouest</div>
            </div>
            <span className={`profile-expand-icon ${profileMenuOpen ? 'open' : ''}`}>›</span>
          </div>
          
          {profileMenuOpen && (
            <div className="profile-submenu">
              <div className="profile-menu-item">
                <i className="fas fa-user"></i>
                <span>Profil</span>
              </div>
              <div 
                className="profile-menu-item"
                onClick={() => setSignaturesModalOpen(true)}
              >
                <i className="fas fa-signature"></i>
                <span>Ma signature</span>
              </div>
              <div className="profile-menu-item">
                <i className="fas fa-key"></i>
                <span>Mot de passe</span>
              </div>
              <div className="profile-menu-item">
                <i className="fas fa-sign-out-alt"></i>
                <span>Deconnexion</span>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Modal Signatures */}
      <SignaturesModal 
        isOpen={signaturesModalOpen}
        onClose={() => setSignaturesModalOpen(false)}
      />
    </aside>
  )
}
