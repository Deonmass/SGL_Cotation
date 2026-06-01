import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, X, Globe, User, ChevronDown } from 'lucide-react'

function Accueil({ sidebarOpen, setSidebarOpen }: { sidebarOpen: boolean; setSidebarOpen: (open: boolean) => void }) {
  const [value, setValue] = useState('')
  const [suggestions, setSuggestions] = useState<any[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [showLanguageMenu, setShowLanguageMenu] = useState(false)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [currentLanguage, setCurrentLanguage] = useState('FR')
  const navigate = useNavigate()
  const searchRef = useRef<HTMLDivElement>(null)
  const languageRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

  // Menu items avec leurs routes
  const menuItems = [
    { name: 'Ouverture dossier', route: '/nouveau-dossier', category: 'Gestion' },
    { name: 'Pré advise', route: '/liste-dossiers', category: 'Gestion' },
    { name: 'Pré alertes', route: '/liste-dossiers', category: 'Gestion' },
    { name: 'En cours', route: '/gestion/dossiers/en-cours', category: 'Dossiers' },
    { name: 'Cloturés', route: '/gestion/dossiers/clotures', category: 'Dossiers' },
    { name: 'Facturés', route: '/gestion/dossiers/factures', category: 'Dossiers' },
    { name: 'Terminés', route: '/gestion/dossiers/termines', category: 'Dossiers' },
    { name: 'Documents dossier', route: '/gestion/documents-dossier', category: 'Gestion' },
    { name: 'Ordre a déclarer', route: '/documents/douane/ordre-declarer', category: 'Douane' },
    { name: 'Formulaire d\'exo', route: '/documents/douane/formulaire-exo', category: 'Douane' },
    { name: 'Procuration', route: '/documents/douane/procuration', category: 'Douane' },
    { name: 'POD', route: '/documents/pod', category: 'Logistique' },
    { name: 'BT', route: '/documents/bt', category: 'Logistique' },
    { name: 'Pick up order', route: '/documents/pick-up-order', category: 'Logistique' },
    { name: 'Fiche de pointage', route: '/documents/fiche-pointage', category: 'Logistique' },
    { name: 'Utilisateurs', route: '/parametres/agents', category: 'Paramètres' },
    { name: 'Clients', route: '/parametres/clients', category: 'Paramètres' },
    { name: 'Services', route: '/parametres/services', category: 'Paramètres' },
    { name: 'Bureau', route: '/parametres/bureau', category: 'Paramètres' },
    { name: 'Shipping Documents', route: '/parametres/shipping-documents', category: 'Paramètres' },
    { name: 'Douane', route: '/tarif-fournisseurs/douane', category: 'Tarifs' },
    { name: 'Logistique', route: '/tarif-fournisseurs/logistique', category: 'Tarifs' },
    { name: 'Transport Internationale', route: '/tarif-fournisseurs/transport-internationale', category: 'Tarifs' },
    { name: 'Transport interville', route: '/tarif-fournisseurs/transport-interville', category: 'Tarifs' },
    { name: 'Transport Intérieur', route: '/tarif-fournisseurs/transport-interieur', category: 'Tarifs' },
    { name: 'Entrepôt sous douane', route: '/tarif-fournisseurs/entrepot-sous-douane', category: 'Tarifs' },
    { name: 'Entrepôt Libre pratique', route: '/tarif-fournisseurs/entrepot-libre-pratique', category: 'Tarifs' },
    { name: 'Achat Administratif', route: '/tarif-fournisseurs/achat-administratif', category: 'Tarifs' },
  ]

  const handleCardClick = (destination: string) => {
    navigate(destination)
  }

  const handleClearSearch = () => {
    setValue('')
    setSuggestions([])
    setShowSuggestions(false)
  }

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value
    setValue(inputValue)
    
    if (inputValue.length > 0) {
      const filteredSuggestions = menuItems.filter(item =>
        item.name.toLowerCase().includes(inputValue.toLowerCase()) ||
        item.category.toLowerCase().includes(inputValue.toLowerCase())
      )
      setSuggestions(filteredSuggestions) // Afficher toutes les suggestions correspondantes
      setShowSuggestions(true)
    } else {
      setSuggestions([])
      setShowSuggestions(false)
    }
  }

  const handleSuggestionClick = (route: string) => {
    navigate(route)
    setValue('')
    setSuggestions([])
    setShowSuggestions(false)
  }

  const handleLanguageChange = (lang: string) => {
    setCurrentLanguage(lang)
    setShowLanguageMenu(false)
  }

  const handleProfileAction = (action: string) => {
    switch(action) {
      case 'profile':
        navigate('/profile')
        break
      case 'password':
        navigate('/password')
        break
      case 'signature':
        navigate('/signature')
        break
      case 'logout':
        navigate('/login')
        break
    }
    setShowProfileMenu(false)
  }

  // Fermer les menus quand on clique ailleurs
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSuggestions(false)
      }
      if (languageRef.current && !languageRef.current.contains(event.target as Node)) {
        setShowLanguageMenu(false)
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  return (
    <div className={`page-content ${showSuggestions ? 'blurred' : ''}`}>
      {/* En-tête sans fond */}
      <div className="header-content">
        {/* Menu hamburger à gauche */}
        <div className="hamburger-menu">
          <div 
            className={`hamburger-icon ${sidebarOpen ? 'open' : ''}`}
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <span></span>
            <span></span>
            <span></span>
          </div>
        </div>

        {/* Barre de recherche centrée */}
        <div className="search-container">
          <div className="search-wrapper" ref={searchRef}>
            {/* Icône loupe */}
            <Search size={16} className="search-icon" />

            {/* Input */}
            <input
              type="text"
              placeholder="Recherche"
              className="search-input text-center"
              value={value}
              onChange={handleSearchChange}
            />
            
            {/* Icône de croix pour réinitialiser */}
            {value && (
              <X 
                size={16} 
                className="clear-icon" 
                onClick={handleClearSearch}
              />
            )}

            {/* Suggestions dropdown */}
            {showSuggestions && suggestions.length > 0 && (
              <div className={`suggestions-dropdown ${showSuggestions ? 'show' : ''}`}>
                {suggestions.map((item, index) => (
                  <div
                    key={index}
                    className="suggestion-item"
                    onClick={() => handleSuggestionClick(item.route)}
                  >
                    <div className="suggestion-name">{item.name}</div>
                    <div className="suggestion-category">{item.category}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Icônes à droite */}
        <div className="header-icons">
          {/* Sélecteur de langue */}
          <div className="language-selector" ref={languageRef}>
            <div 
              className="language-button"
              onClick={() => setShowLanguageMenu(!showLanguageMenu)}
            >
              <Globe size={18} />
              <span className="language-text">{currentLanguage}</span>
              <ChevronDown size={14} className={`chevron ${showLanguageMenu ? 'open' : ''}`} />
            </div>
            
            {showLanguageMenu && (
              <div className={`language-menu ${showLanguageMenu ? 'show' : ''}`}>
                <div 
                  className="language-option"
                  onClick={() => handleLanguageChange('FR')}
                >
                  <span className="flag">🇫🇷</span>
                  <span>Français</span>
                </div>
                <div 
                  className="language-option"
                  onClick={() => handleLanguageChange('US')}
                >
                  <span className="flag">🇺🇸</span>
                  <span>English</span>
                </div>
              </div>
            )}
          </div>

          {/* Menu profil */}
          <div className="profile-selector" ref={profileRef}>
            <div 
              className="profile-button"
              onClick={() => setShowProfileMenu(!showProfileMenu)}
            >
              <User size={18} />
              <ChevronDown size={14} className={`chevron ${showProfileMenu ? 'open' : ''}`} />
            </div>
            
            {showProfileMenu && (
              <div className={`profile-menu ${showProfileMenu ? 'show' : ''}`}>
                <div 
                  className="profile-option"
                  onClick={() => handleProfileAction('profile')}
                >
                  <User size={16} />
                  <span>Mon profil</span>
                </div>
                <div 
                  className="profile-option"
                  onClick={() => handleProfileAction('password')}
                >
                  <i className="fas fa-key"></i>
                  <span>Mot de passe</span>
                </div>
                <div 
                  className="profile-option"
                  onClick={() => handleProfileAction('signature')}
                >
                  <i className="fas fa-signature"></i>
                  <span>Signature</span>
                </div>
                <div className="profile-divider"></div>
                <div 
                  className="profile-option logout"
                  onClick={() => handleProfileAction('logout')}
                >
                  <i className="fas fa-sign-out-alt"></i>
                  <span>Déconnexion</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      
      <div className="accueil-grid">
        <div className="accueil-card" onClick={() => handleCardClick('/nouveau-dossier')}>
          <div className="accueil-icon">
            <i className="fas fa-folder-plus"></i>
          </div>
          <h3>Ouverture Dossier</h3>
          <p className="accueil-desc">Créer un nouveau dossier</p>
        </div>
        
        <div className="accueil-card" onClick={() => handleCardClick('/liste-dossiers')}>
          <div className="accueil-icon">
            <i className="fas fa-bell"></i>
          </div>
          <h3>Préalertes</h3>
          <p className="accueil-desc">Gérer les alertes</p>
        </div>
        
        <div className="accueil-card" onClick={() => handleCardClick('/parametres/agents')}>
          <div className="accueil-icon">
            <i className="fas fa-user"></i>
          </div>
          <h3>Utilisateur</h3>
          <p className="accueil-desc">Gérer les utilisateurs</p>
        </div>
        
        <div className="accueil-card" onClick={() => handleCardClick('/parametres/bureau')}>
          <div className="accueil-icon">
            <i className="fas fa-building"></i>
          </div>
          <h3>Bureau</h3>
          <p className="accueil-desc">Gérer les bureaux</p>
        </div>
        
        <div className="accueil-card" onClick={() => handleCardClick('/parametres/clients')}>
          <div className="accueil-icon">
            <i className="fas fa-users"></i>
          </div>
          <h3>Client</h3>
          <p className="accueil-desc">Gérer les clients</p>
        </div>
        
        <div className="accueil-card" onClick={() => handleCardClick('/parametres/shipping-documents')}>
          <div className="accueil-icon">
            <i className="fas fa-file-contract"></i>
          </div>
          <h3>Shipping Documents</h3>
          <p className="accueil-desc">Gérer les documents d'expédition</p>
        </div>
        
        <div className="accueil-card">
          <div className="accueil-icon">
            <i className="fas fa-anchor"></i>
          </div>
          <h3>Terminaux</h3>
          <p className="accueil-desc">Gérer les terminaux</p>
        </div>
        
        <div className="accueil-card">
          <div className="accueil-icon">
            <i className="fas fa-ship"></i>
          </div>
          <h3>Lignes Maritimes</h3>
          <p className="accueil-desc">Configurer les lignes</p>
        </div>
        
        <div className="accueil-card">
          <div className="accueil-icon">
            <i className="fas fa-truck"></i>
          </div>
          <h3>Transporteurs</h3>
          <p className="accueil-desc">Gérer les transporteurs</p>
        </div>
      </div>
    </div>
  )
}

export default Accueil
