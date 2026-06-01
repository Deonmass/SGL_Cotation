import React from 'react'

interface ModalHeaderProps {
  title: string
  subtitle?: string
  badge?: string
  isFullscreen: boolean
  isUpdating?: boolean
  showFullscreenButton?: boolean
  showSaveButton?: boolean
  onSave?: () => void
  onClose: () => void
  onToggleFullscreen: () => void
  onMouseDown: (e: React.MouseEvent) => void
  headerStyles?: React.CSSProperties
  backgroundColor?: string
}

const ModalHeader: React.FC<ModalHeaderProps> = ({
  title,
  subtitle,
  badge,
  isFullscreen,
  isUpdating = false,
  showFullscreenButton = true,
  showSaveButton = true,
  onSave,
  onClose,
  onToggleFullscreen,
  onMouseDown,
  headerStyles,
  backgroundColor = 'linear-gradient(135deg, #8b0000 0%, #9b2b2b 50%, #930707 100%)'
}) => {
  const defaultHeaderStyles = {
    background: backgroundColor,
    color: 'white',
    padding: '20px 24px',
    borderTopLeftRadius: '8px',
    borderTopRightRadius: '8px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    position: 'sticky' as const,
    top: '0',
    zIndex: '10',
    cursor: 'grab',
    userSelect: 'none' as const
  }

  const buttonStyle = {
    background: 'rgba(255, 255, 255, 0.2)',
    border: 'none',
    borderRadius: '4px',
    padding: '8px 16px',
    color: 'white',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    transition: 'all 0.2s ease'
  }

  return (
    <div style={{ ...defaultHeaderStyles, ...headerStyles }} onMouseDown={onMouseDown}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
          <i 
            className="fas fa-grip-horizontal" 
            style={{ 
              fontSize: '16px', 
              opacity: 0.7,
              cursor: 'grab'
            }}
          />
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '600' }}>
            {title}
          </h2>
          {badge && (
            <span style={{
              background: 'rgba(255, 255, 255, 0.2)',
              padding: '4px 8px',
              borderRadius: '12px',
              fontSize: '12px',
              fontWeight: '500'
            }}>
              {badge}
            </span>
          )}
        </div>
        {subtitle && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <p style={{ margin: 0, fontSize: '14px', opacity: 0.9 }}>
              {subtitle}
            </p>
          </div>
        )}
      </div>
      
      <div style={{ display: 'flex', gap: '8px' }}>
        {showFullscreenButton && (
          <button
            onClick={onToggleFullscreen}
            style={buttonStyle}
            title={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
          >
            <i className={`fas ${isFullscreen ? 'fa-compress' : 'fa-expand'}`}></i>
          </button>
        )}
        
        {showSaveButton && onSave && (
          <button
            onClick={onSave}
            disabled={isUpdating}
            style={{
              ...buttonStyle,
              opacity: isUpdating ? 0.7 : 1,
              cursor: isUpdating ? 'not-allowed' : 'pointer'
            }}
          >
            {isUpdating ? (
              <>
                <i className="fas fa-spinner fa-spin"></i>
                <span>Sauvegarde...</span>
              </>
            ) : (
              <>
                <i className="fas fa-save"></i>
                <span>Sauvegarder</span>
              </>
            )}
          </button>
        )}
        
        <button
          onClick={onClose}
          style={{
            background: 'rgba(255, 255, 255, 0.2)',
            border: 'none',
            borderRadius: '50%',
            width: '32px',
            height: '32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontSize: '18px',
            color: 'white'
          }}
        >
          ×
        </button>
      </div>
    </div>
  )
}

export default ModalHeader
