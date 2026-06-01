import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { usePermission } from './hooks/usePermission';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Dashboard2 from './pages/Dashboard2';
import UsersPage from './pages/UsersPage';
import LoginPage from './pages/LoginPage';
import ToastContainer from './components/ToastContainer';
import { useBackgroundRealtimeSync } from './hooks/useBackgroundRealtimeSync';
import ProfileSignaturePage from './pages/ProfileSignaturePage';
import LogsPage from './pages/LogsPage';
import ConfigurationsPage from './pages/ConfigurationsPage';
import CotationsManagementPage from './pages/CotationsManagementPage';
import AppelsOffresManagementPage from './pages/AppelsOffresManagementPage';
import CotationTemplatePage from './pages/CotationTemplatePage';
import ArchivesManagementPage from './pages/ArchivesManagementPage';
import DossiersPage from './pages/DossiersPage';

// Menu labels mapping
const menuLabels: { [key: string]: string } = {
  dashboard: 'Dashboard',
  'dashboard-2': 'Dashboard 2',
  configurations: 'Configurations',
  'config-clients': 'Clients',
  'config-terminaux': 'Terminaux',
  'config-entrepot-aeroportuaire': 'Entrepôt sous douane',
  'config-lignes-maritimes': 'Lignes Maritimes',
  'config-compagnie-aerienne': 'Compagnie Aerienne',
  'config-transporteurs': 'Transporteurs',
  'config-ports': 'Ports',
  'config-points-entree': "Points d'entree",
  'config-bureau-douane': 'Bureau douane',
  'config-services': 'Services',
  'config-regions': 'Regions',
  'config-shipping-documents': 'Shipping Documents',
  'config-cotation-headers': 'Header',
  'config-cotation-type-conteneur': 'Type de conteneur',
  'config-cotation-code-additionnel': 'Code additionnel',
  'config-cotation-notes': 'Notes',
  'labels-management': 'Gestion des libelles',
  'labels-libelles': 'Libelles',
  'labels-uom': 'UOM',
  users: 'Utilisateurs',
  'profile-signature': 'Ma signature',
  'users-logs': 'LOGs',
  'ao-cotations': 'Cotations',
  'ao-cotations-nouvelle': 'Cotations - Nouvelle cotation',
  'ao-cotations-template': 'Template des cotations',
  'ao-cotations-all': 'Cotations - All',
  'ao-cotations-demande': 'Cotations - Demande de cotation',
  'ao-cotations-draft': 'Cotations - Draft',
  'ao-cotations-en-attente-validation': 'Cotations - En attente de validation',
  'ao-cotations-validee': 'Cotations - Validées',
  'ao-cotations-rejetee': 'Cotations - Rejetées',
  'ao-cotations-annulee': 'Cotations - Annulées',
  'ao-cotations-gagnee': 'Cotations - Gagnées',
  'ao-appels-offres': "Appels d'offres",
  'ao-appels-offres-nouveau': "AO - Nouvel Appel d'Offre",
  'ao-appels-offres-statistique': 'AO - Statistique',
  'ao-appels-offres-donnees': 'AO - Donnees',
  'ao-archives': 'Archives',
  'ao-archives-cotations': 'Archives - Cotations',
  'ao-archives-ao': 'Archives - AO',
  'ao-archives-cotations-donnees': 'Archives - Cotations - Données',
  'ao-archives-cotations-upload': 'Archives - Cotations - Upload',
  'ao-archives-ao-donnees': 'Archives - AO - Données',
  'ao-archives-ao-upload': 'Archives - AO - Upload',
  'dossiers-nouveau-dossier': 'Nouveau dossier',
  'dossiers-fiche-financiere-nouvelle': 'Fiche Financière - Nouvelle fiche',
  'dossiers-fiche-financiere-attente-validation': 'Fiche Financière - En attente Validation',
  'dossiers-fiche-financiere-attente-ouverture-dossier': 'Fiche Financière - En attente Ouverture dossier',
  'dossiers-ouvert-file-attente': "Dossiers ouvert - File d'attente",
  'dossiers-ouvert-a-livrer': 'Dossiers ouvert - A livrer',
  'dossiers-ouvert-a-cloturer': 'Dossiers ouvert - A clôturer',
  'dossiers-ouvert-a-facturer': 'Dossiers ouvert - A facturer',
};

function AppContent() {
  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [focusAoNumber, setFocusAoNumber] = useState<string | null>(null);
  const [focusCotationCode, setFocusCotationCode] = useState<string | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const { canView, canManageOwnSignature, hasPermission } = usePermission();
  useBackgroundRealtimeSync();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const openAo = (params.get('openAo') || '').trim();
    const openCotation = (params.get('openCotation') || '').trim();
    if (openAo) {
      setFocusAoNumber(openAo);
      setActiveMenu('ao-appels-offres-donnees');
      return;
    }
    if (openCotation) {
      setFocusCotationCode(openCotation);
      setActiveMenu('ao-cotations-all');
    }
  }, []);

  const getMenuTitle = (menu: string): string => {
    return menuLabels[menu] || menu;
  };

  const renderPage = () => {
    // Règles dynamiques: tout nouveau menu config/labels hérite automatiquement de "paramettre"
    const getRequiredPermission = (menu: string): string | null => {
      if (menu === 'profile-signature') return null;
      if (menu === 'dashboard') return 'dashboard';
      if (menu === 'dashboard-2') return 'dashboard';
      if (menu === 'users') return 'utilisateurs';
      if (menu === 'users-logs') return 'logs';
      if (menu === 'ao-cotations') return 'ao-cotations';
      if (menu.startsWith('ao-cotations-')) return 'ao-cotations';
      if (menu === 'ao-appels-offres' || menu.startsWith('ao-appels-offres-')) return 'ao-appels-offres';
      if (menu === 'ao-archives' || menu.startsWith('ao-archives-')) return 'ao-archives';
      if (menu.startsWith('dossiers-')) return null;
      if (menu === 'configurations' || menu === 'labels-management' || menu.startsWith('config-') || menu.startsWith('labels-')) {
        return 'paramettre';
      }
      return null;
    };

    const requiredPermission = getRequiredPermission(activeMenu);
    
    // Si une permission est requise et l'utilisateur ne l'a pas, retourner au dashboard
    if (activeMenu === 'profile-signature' && !canManageOwnSignature()) {
      return <Dashboard activeMenu="dashboard" menuTitle={getMenuTitle('dashboard')} onMenuChange={handleMenuChange} />;
    }
    const hasAoAccess =
      canView('paramettre') || canView('ao-cotations') || canView('ao-appels-offres') || canView('ao-archives');
    if ((activeMenu === 'ao-cotations' || activeMenu.startsWith('ao-cotations-') || activeMenu === 'ao-appels-offres' || activeMenu.startsWith('ao-appels-offres-') || activeMenu === 'ao-archives' || activeMenu.startsWith('ao-archives-')) && !hasAoAccess) {
      return <Dashboard activeMenu="dashboard" menuTitle={getMenuTitle('dashboard')} onMenuChange={handleMenuChange} />;
    }
    const hasDossiersRouteAccess = (menu: string) => {
      if (canView('paramettre') || canView('dossiers')) return true;
      if (menu === 'dossiers-nouveau-dossier') {
        return (
          hasPermission('dossiers-fiche-financiere', 'ouvrir_dossier') ||
          hasPermission('dossiers-fiche-financiere', 'voir_attente_ouverture') ||
          hasPermission('dossiers-fiche-financiere', 'voir')
        );
      }
      if (menu.startsWith('dossiers-fiche-financiere')) {
        if (hasPermission('dossiers-fiche-financiere', 'voir')) return true;
        const actionByRoute: Record<string, string> = {
          'dossiers-fiche-financiere-nouvelle': 'voir_nouvelle_fiche',
          'dossiers-fiche-financiere-attente-validation': 'voir_attente_validation',
          'dossiers-fiche-financiere-attente-ouverture-dossier': 'voir_attente_ouverture',
        };
        const action = actionByRoute[menu];
        return Boolean(action && hasPermission('dossiers-fiche-financiere', action));
      }
      if (menu.startsWith('dossiers-ouvert')) {
        if (canView('paramettre') || canView('dossiers')) return true;
        if (menu === 'dossiers-ouvert-file-attente' && hasPermission('dossiers-fiche-financiere', 'ouvrir_dossier')) {
          return true;
        }
        return false;
      }
      return false;
    };
    if (activeMenu.startsWith('dossiers-') && !hasDossiersRouteAccess(activeMenu)) {
      return <Dashboard activeMenu="dashboard" menuTitle={getMenuTitle('dashboard')} onMenuChange={handleMenuChange} />;
    }
    const isAoMenu = activeMenu === 'ao-cotations' || activeMenu.startsWith('ao-cotations-') || activeMenu === 'ao-appels-offres' || activeMenu.startsWith('ao-appels-offres-') || activeMenu === 'ao-archives' || activeMenu.startsWith('ao-archives-');
    if (requiredPermission && !isAoMenu && !canView(requiredPermission)) {
      return <Dashboard activeMenu="dashboard" menuTitle={getMenuTitle('dashboard')} onMenuChange={handleMenuChange} />;
    }

    if (activeMenu === 'dashboard') {
      return <Dashboard activeMenu={activeMenu} menuTitle={getMenuTitle(activeMenu)} onMenuChange={handleMenuChange} />;
    }
    if (activeMenu === 'dashboard-2') {
      return <Dashboard2 menuTitle={getMenuTitle(activeMenu)} onMenuChange={handleMenuChange} />;
    }

    if (activeMenu.startsWith('config-') || activeMenu.startsWith('labels-') || activeMenu === 'configurations' || activeMenu === 'labels-management') {
      return <ConfigurationsPage activeMenu={activeMenu} menuTitle={getMenuTitle(activeMenu)} />;
    }
    if (activeMenu === 'ao-cotations-nouvelle') {
      return (
        <CotationsManagementPage
          activeMenu="ao-cotations-nouvelle"
          autoOpenCreate
          menuTitle={getMenuTitle('ao-cotations')}
          onNavigateMenu={handleMenuChange}
        />
      );
    }
    if (activeMenu === 'ao-cotations-template') {
      return <CotationTemplatePage menuTitle={getMenuTitle(activeMenu)} onNavigateMenu={handleMenuChange} />;
    }
    if (activeMenu === 'ao-cotations' || activeMenu.startsWith('ao-cotations-')) {
      return <CotationsManagementPage activeMenu={activeMenu} menuTitle={getMenuTitle(activeMenu)} onNavigateMenu={handleMenuChange} focusCotationCode={focusCotationCode} />;
    }
    if (activeMenu === 'ao-appels-offres' || activeMenu.startsWith('ao-appels-offres-')) {
      return <AppelsOffresManagementPage activeMenu={activeMenu} menuTitle={getMenuTitle(activeMenu)} focusAoNumber={focusAoNumber} />;
    }
    if (activeMenu === 'ao-archives' || activeMenu.startsWith('ao-archives-')) {
      return <ArchivesManagementPage activeMenu={activeMenu} menuTitle={getMenuTitle(activeMenu)} />;
    }
    if (activeMenu.startsWith('dossiers-')) {
      return (
        <DossiersPage
          activeMenu={activeMenu}
          menuTitle={getMenuTitle(activeMenu)}
          onMenuChange={handleMenuChange}
        />
      );
    }

    // Users
    if (activeMenu === 'users') {
      return <UsersPage activeMenu={activeMenu} menuTitle={getMenuTitle(activeMenu)} />;
    }
    if (activeMenu === 'users-logs') {
      return <LogsPage menuTitle={getMenuTitle(activeMenu)} />;
    }
    if (activeMenu === 'profile-signature') {
      return <ProfileSignaturePage menuTitle={getMenuTitle(activeMenu)} />;
    }

    // Default
    return <Dashboard activeMenu="dashboard" menuTitle={getMenuTitle('dashboard')} onMenuChange={handleMenuChange} />;
  };

  const handleMenuChange = (menu: string) => {
    setActiveMenu(menu);
  };

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Indicateur sync temps réel - coin inférieur gauche */}
      <div className="fixed bottom-3 left-3 z-50 pointer-events-none">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
        </span>
      </div>

      {/* Sidebar */}
      <Sidebar
        activeMenu={activeMenu}
        onMenuChange={handleMenuChange}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
      />

      {/* Main Content */}
      <div className="flex-1 overflow-auto min-w-0">
        {renderPage()}
      </div>

      {/* Toast Container */}
      <ToastContainer />
    </div>
  );
}

function App() {
  const { agent, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Chargement...</p>
        </div>
      </div>
    );
  }

  // Si pas d'agent, afficher LoginPage
  if (!agent) {
    return <LoginPage />;
  }

  // Si agent authentifié, afficher AppContent
  return <AppContent />;
}

export default function AppWithAuth() {
  return (
    <AuthProvider>
      <App />
    </AuthProvider>
  );
}
