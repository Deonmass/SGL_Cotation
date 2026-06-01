import React from 'react'

interface ModalResizeHandlesProps {
  isFullscreen: boolean
  onResizeStart: (e: React.MouseEvent, direction: string) => void
  zIndex?: number
}

const ModalResizeHandles: React.FC<ModalResizeHandlesProps> = ({
  isFullscreen,
  onResizeStart,
  zIndex = 1001
}) => {
  if (isFullscreen) return null

  const handleStyle = (cursor: string, additionalStyles: React.CSSProperties = {}) => ({
    position: 'absolute' as const,
    backgroundColor: 'transparent',
    cursor,
    zIndex,
    ...additionalStyles
  })

  return (
    <>
      {/* Coin supérieur gauche */}
      <div
        style={handleStyle('nw-resize', {
          top: '0',
          left: '0',
          width: '10px',
          height: '10px'
        })}
        onMouseDown={(e) => onResizeStart(e, 'top-left')}
      />
      
      {/* Coin supérieur droit */}
      <div
        style={handleStyle('ne-resize', {
          top: '0',
          right: '0',
          width: '10px',
          height: '10px'
        })}
        onMouseDown={(e) => onResizeStart(e, 'top-right')}
      />
      
      {/* Coin inférieur gauche */}
      <div
        style={handleStyle('sw-resize', {
          bottom: '0',
          left: '0',
          width: '10px',
          height: '10px'
        })}
        onMouseDown={(e) => onResizeStart(e, 'bottom-left')}
      />
      
      {/* Coin inférieur droit */}
      <div
        style={handleStyle('se-resize', {
          bottom: '0',
          right: '0',
          width: '10px',
          height: '10px'
        })}
        onMouseDown={(e) => onResizeStart(e, 'bottom-right')}
      />
      
      {/* Bord droit */}
      <div
        style={handleStyle('e-resize', {
          top: '10px',
          right: '0',
          width: '5px',
          height: 'calc(100% - 20px)'
        })}
        onMouseDown={(e) => onResizeStart(e, 'right')}
      />
      
      {/* Bord inférieur */}
      <div
        style={handleStyle('s-resize', {
          bottom: '0',
          left: '10px',
          width: 'calc(100% - 20px)',
          height: '5px'
        })}
        onMouseDown={(e) => onResizeStart(e, 'bottom')}
      />
      
      {/* Bord gauche */}
      <div
        style={handleStyle('w-resize', {
          top: '10px',
          left: '0',
          width: '5px',
          height: 'calc(100% - 20px)'
        })}
        onMouseDown={(e) => onResizeStart(e, 'left')}
      />
      
      {/* Bord supérieur */}
      <div
        style={handleStyle('n-resize', {
          top: '0',
          left: '10px',
          width: 'calc(100% - 20px)',
          height: '5px'
        })}
        onMouseDown={(e) => onResizeStart(e, 'top')}
      />
    </>
  )
}

export default ModalResizeHandles
