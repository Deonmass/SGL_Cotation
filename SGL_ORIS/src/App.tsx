import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useState } from 'react'
import Sidebar from './components/Sidebar'

// Pages Navigation
import { Accueil } from './pages/navigation'

// Pages Gestion Dossier
import { 
  GrilleFacturation, 
  NouveauDossier, 
  NouvelleGrille, 
  OuvertureDossier, 
  Prealertes, 
  DossierEncours, 
  DocumentsDossier 
} from './pages/gestion-dossier'

// Pages Paramètres
import { 
  ParametresBureau, 
  ParametresAgents, 
  ParametresClients, 
  RegionsManagement, 
  ServicesManagement 
} from './pages/parametres'

// Pages Configuration
import { 
  ConfigurationPorts, 
  ConfigurationPointsEntree, 
  ConfigurationBureauDouane, 
  ConfigurationEntrepotAeroportuaire, 
  ConfigurationTerminaux, 
  ConfigurationCompagnieAerienne, 
  ConfigurationLignesMaritimes, 
  ConfigurationTransporteurs, 
  ConfigurationShippingDocuments,
  ConfigurationUOM,
  ConfigurationLibelle
} from './pages/configuration'

// Pages Statistiques (temporairement dans paramètres)
import { Statistiques } from './pages/parametres'

// Composants
import SupabaseTest from './components/SupabaseTest'

// Styles
import './App.css'
import './styles/global.css'

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true)

  return (
    <BrowserRouter>
      <div className="app">
        <Sidebar isOpen={sidebarOpen} />
        <main className={`main-content ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
          <Routes>
            <Route path="/" element={<Navigate to="/accueil" replace />} />
            <Route path="/accueil" element={<Accueil sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />} />
            <Route path="/dashboard" element={<Statistiques />} />
            <Route path="/nouveau-dossier" element={<NouveauDossier />} />
            <Route path="/statistiques" element={<Statistiques />} />
            <Route path="/grille-facturation" element={<GrilleFacturation />} />
            <Route path="/nouvelle-grille" element={<NouvelleGrille />} />
            <Route path="/ouverture-dossier" element={<OuvertureDossier />} />
            <Route path="/prealertes" element={<Prealertes />} />
            <Route path="/dossier-encours" element={<DossierEncours />} />
            <Route path="/documents-dossier" element={<DocumentsDossier />} />
            <Route path="/parametres/bureau" element={<ParametresBureau />} />
            <Route path="/parametres/shipping-documents" element={<ConfigurationShippingDocuments />} />
            <Route path="/parametres/agents" element={<ParametresAgents />} />
            <Route path="/parametres/clients" element={<ParametresClients />} />
            <Route path="/parametres/services" element={<ServicesManagement />} />
            <Route path="/test-supabase" element={<SupabaseTest />} />
            <Route path="/regions" element={<RegionsManagement />} />
            <Route path="/configuration/ports" element={<ConfigurationPorts />} />
            <Route path="/configuration/points-entree" element={<ConfigurationPointsEntree />} />
            <Route path="/configuration/bureau-douane" element={<ConfigurationBureauDouane />} />
            <Route path="/configuration/entrepot-aeroportuaire" element={<ConfigurationEntrepotAeroportuaire />} />
            <Route path="/configuration/terminaux" element={<ConfigurationTerminaux />} />
            <Route path="/configuration/compagnie-aerienne" element={<ConfigurationCompagnieAerienne />} />
            <Route path="/configuration/lignes-maritimes" element={<ConfigurationLignesMaritimes />} />
            <Route path="/configuration/transporteurs" element={<ConfigurationTransporteurs />} />
            <Route path="/configuration/uom" element={<ConfigurationUOM />} />
            <Route path="/configuration/libelle" element={<ConfigurationLibelle />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}

export default App
