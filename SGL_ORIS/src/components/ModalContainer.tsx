import React, { ReactNode } from 'react'
import { useModalControls, ModalControlsOptions } from '../hooks/useModalControls'
import ModalHeader from './ModalHeader'
import ModalResizeHandles from './ModalResizeHandles'

interface ModalContainerProps {
  isOpen: boolean
  onClose: () => void
  title: string
  subtitle?: string
  badge?: string
  children: ReactNode
  onSave?: () => void
  isUpdating?: boolean
  showFullscreenButton?: boolean
  showSaveButton?: boolean
  showResizeHandles?: boolean
  modalOptions?: ModalControlsOptions
  headerBackgroundColor?: string
  containerStyle?: React.CSSProperties
  zIndex?: number
}

const ModalContainer: React.FC<ModalContainerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  badge,
  children,
  onSave,
  isUpdating = false,
  showFullscreenButton = true,
  showSaveButton = true,
  showResizeHandles = true,
  modalOptions,
  headerBackgroundColor,
  containerStyle,
  zIndex = 1100
}) => {
  const {
    isDragging,
    isFullscreen,
    isResizing,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    toggleFullscreen,
    handleResizeStart,
    getModalStyles,
    getHeaderStyles
  } = useModalControls(modalOptions)

  if (!isOpen) return null

  const defaultContainerStyle = {
    backgroundColor: '#f8f9fa',
    borderRadius: '8px',
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
    position: 'relative' as const,
    overflowY: 'auto' as const,
    resize: 'none' as const
  }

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
      zIndex
    }}>
      <div
        style={{
          ...defaultContainerStyle,
          ...getModalStyles(),
          ...containerStyle
        }}
        data-modal-container="true"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        <ModalHeader
          title={title}
          subtitle={subtitle}
          badge={badge}
          isFullscreen={isFullscreen}
          isUpdating={isUpdating}
          showFullscreenButton={showFullscreenButton}
          showSaveButton={showSaveButton}
          onSave={onSave}
          onClose={onClose}
          onToggleFullscreen={toggleFullscreen}
          onMouseDown={handleMouseDown}
          headerStyles={getHeaderStyles()}
          backgroundColor={headerBackgroundColor}
        />
        
        <div style={{ padding: '24px' }}>
          {children}
        </div>
        
        {showResizeHandles && (
          <ModalResizeHandles
            isFullscreen={isFullscreen}
            onResizeStart={handleResizeStart}
            zIndex={zIndex + 1}
          />
        )}
      </div>
    </div>
  )
}

export default ModalContainer
