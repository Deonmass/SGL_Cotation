# Modal Controls - Composants Réutilisables

Cette documentation explique comment utiliser les composants et hooks pour ajouter des fonctionnalités de drag & drop, plein écran et redimensionnement à n'importe quel modal.

## 📁 Fichiers

- `hooks/useModalControls.ts` - Hook personnalisé pour la gestion des contrôles du modal
- `components/ModalContainer.tsx` - Composant complet avec toutes les fonctionnalités
- `components/ModalHeader.tsx` - Header draggable avec boutons intégrés
- `components/ModalResizeHandles.tsx` - Handles de redimensionnement

## 🚀 Utilisation rapide

### Option 1: ModalContainer (le plus simple)

```tsx
import ModalContainer from '../components/ModalContainer'

function MonModal({ isOpen, onClose, data }) {
  return (
    <ModalContainer
      isOpen={isOpen}
      onClose={onClose}
      title="Mon Modal"
      subtitle="Informations supplémentaires"
      badge="DATA-001"
      onSave={handleSave}
      isUpdating={isSaving}
      showFullscreenButton={true}
      showSaveButton={true}
      showResizeHandles={true}
      modalOptions={{
        initialWidth: '90%',
        initialHeight: '85vh',
        minWidth: 500,
        minHeight: 300
      }}
    >
      {/* Contenu du modal */}
      <div>Mon contenu ici...</div>
    </ModalContainer>
  )
}
```

### Option 2: Hook personnalisé (plus flexible)

```tsx
import { useModalControls } from '../hooks/useModalControls'
import ModalHeader from '../components/ModalHeader'
import ModalResizeHandles from '../components/ModalResizeHandles'

function MonModalAvance({ isOpen, onClose }) {
  const modalControls = useModalControls({
    initialWidth: '80%',
    initialHeight: '90vh',
    minWidth: 400,
    minHeight: 200
  })

  if (!isOpen) return null

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1100
    }}>
      <div
        style={{
          backgroundColor: '#f8f9fa',
          borderRadius: '8px',
          ...modalControls.getModalStyles(),
          padding: 0
        }}
        data-modal-container="true"
      >
        <ModalHeader
          title="Mon Modal"
          isFullscreen={modalControls.isFullscreen}
          onClose={onClose}
          onToggleFullscreen={modalControls.toggleFullscreen}
          onMouseDown={modalControls.handleMouseDown}
          headerStyles={modalControls.getHeaderStyles()}
        />
        
        <div style={{ padding: '24px' }}>
          {/* Contenu personnalisé */}
        </div>
        
        <ModalResizeHandles
          isFullscreen={modalControls.isFullscreen}
          onResizeStart={modalControls.handleResizeStart}
        />
      </div>
    </div>
  )
}
```

## ⚙️ Options de configuration

### ModalControlsOptions

```tsx
interface ModalControlsOptions {
  initialWidth?: string      // '95%' par défaut
  initialHeight?: string     // '98vh' par défaut
  minWidth?: number         // 600px par défaut
  minHeight?: number        // 400px par défaut
  maxWidth?: string         // '1400px' par défaut
  maxHeight?: string        // '98vh' par défaut
}
```

### ModalContainer Props

```tsx
interface ModalContainerProps {
  isOpen: boolean                    // Obligatoire
  onClose: () => void               // Obligatoire
  title: string                     // Obligatoire
  subtitle?: string                 // Optionnel
  badge?: string                   // Optionnel
  children: ReactNode             // Obligatoire
  onSave?: () => void             // Optionnel
  isUpdating?: boolean            // Optionnel
  showFullscreenButton?: boolean   // true par défaut
  showSaveButton?: boolean         // true par défaut
  showResizeHandles?: boolean      // true par défaut
  modalOptions?: ModalControlsOptions // Optionnel
  headerBackgroundColor?: string   // Optionnel
  containerStyle?: React.CSSProperties // Optionnel
  zIndex?: number                  // 1100 par défaut
}
```

## 🎨 Personnalisation

### Couleur du header

```tsx
<ModalContainer
  headerBackgroundColor="linear-gradient(135deg, #007bff 0%, #0056b3 100%)"
  // autres props...
/>
```

### Style du conteneur

```tsx
<ModalContainer
  containerStyle={{
    border: '2px solid #007bff',
    backgroundColor: '#ffffff'
  }}
  // autres props...
/>
```

### Tailles personnalisées

```tsx
<ModalContainer
  modalOptions={{
    initialWidth: '80%',
    initialHeight: '85vh',
    minWidth: 400,
    minHeight: 250,
    maxWidth: '1200px'
  }}
  // autres props...
/>
```

## 🔧 Migration depuis RecapTarifModal

Pour convertir le RecapTarifModal existant :

1. **Remplacer le code du modal** par :

```tsx
import ModalContainer from '../components/ModalContainer'

// Remplacer tout le return du RecapTarifModal par :
return (
  <ModalContainer
    isOpen={isOpen}
    onClose={onClose}
    title="MODIFICATION TARIFAIRE"
    subtitle={`${formData?.bureau || ''} ${formData?.service_vendu || ''} - ${formData?.client || ''}`}
    badge={formData?.code}
    onSave={handleSaveModifications}
    isUpdating={isUpdating}
    showFullscreenButton={true}
    showSaveButton={true}
    showResizeHandles={true}
  >
    {/* Garder tout le contenu existant */}
    <div style={{
      background: 'white',
      borderRadius: '8px',
      padding: '20px',
      marginBottom: '24px',
      border: '1px solid #e9ecef'
    }}>
      {/* Carte des totaux */}
    </div>
    
    {/* Tableau des débours */}
    {/* Tableau des prestations */}
    
    {/* Toast */}
  </ModalContainer>
)
```

2. **Supprimer le code non nécessaire** :
- Les états de drag/resize/fullscreen
- Les fonctions de gestion
- Les styles du conteneur et header
- Les handles de redimensionnement

## 🎯 Fonctionnalités incluses

### ✅ Drag & Drop
- Glisser le modal en tenant le header
- Curseur adaptatif (grab/grabbing)
- Position libre sur l'écran
- Empêche le drag sur les éléments interactifs

### ✅ Plein Écran
- Bouton expand/compress dans le header
- Toggle fluide entre les modes
- Position réinitialisée au centre
- Taille maximale automatique

### ✅ Redimensionnement
- 8 handles de redimensionnement
- 4 coins + 4 bords
- Tailles minimales configurables
- Curseurs adaptatifs
- Désactivé en plein écran

### ✅ Accessibilité
- Z-index correct
- Transitions fluides
- User-select désactivé pendant les manipulations
- Support des tooltips

## 📚 Exemples d'utilisation

### Modal simple

```tsx
<ModalContainer
  isOpen={isOpen}
  onClose={onClose}
  title="Confirmation"
  showFullscreenButton={false}
  showSaveButton={false}
  showResizeHandles={false}
>
  <p>Voulez-vous vraiment supprimer cet élément ?</p>
</ModalContainer>
```

### Modal de formulaire complexe

```tsx
<ModalContainer
  isOpen={isOpen}
  onClose={onClose}
  title="Formulaire"
  subtitle="Remplissez tous les champs"
  onSave={handleSubmit}
  isUpdating={isSubmitting}
  modalOptions={{
    initialWidth: '90%',
    initialHeight: '85vh',
    minWidth: 800,
    minHeight: 600
  }}
>
  <form>
    {/* Champs du formulaire */}
  </form>
</ModalContainer>
```

### Modal de visualisation

```tsx
<ModalContainer
  isOpen={isOpen}
  onClose={onClose}
  title="Aperçu"
  showSaveButton={false}
  headerBackgroundColor="linear-gradient(135deg, #28a745 0%, #20c997 100%)"
>
  <div style={{ height: '100%', overflow: 'auto' }}>
    {/* Contenu de visualisation */}
  </div>
</ModalContainer>
```

## 🔄 Compatibilité

Les composants sont compatibles avec :
- React 18+
- TypeScript
- Tous les navigateurs modernes
- Les systèmes de design existants

## 🐛 Dépannage

### Le modal ne se déplace pas
- Vérifiez que `handleMouseDown` est bien appliqué au header
- Assurez-vous qu'aucun élément interactif ne bloque le drag

### Le redimensionnement ne fonctionne pas
- Vérifiez que `data-modal-container="true"` est présent sur le conteneur
- Assurez-vous que les handles ne sont pas masqués par d'autres éléments

### Le plein écran ne fonctionne pas
- Vérifiez que la fonction `toggleFullscreen` est bien appelée
- Assurez-vous que les options de taille sont correctement configurées
