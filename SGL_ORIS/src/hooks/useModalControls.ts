import { useState, useEffect, useCallback } from 'react'

interface ModalPosition {
  x: number
  y: number
}

interface ModalSize {
  width: string
  height: string
}

interface ModalControlsOptions {
  initialWidth?: string
  initialHeight?: string
  minWidth?: number
  minHeight?: number
  maxWidth?: string
  maxHeight?: string
}

export const useModalControls = (options: ModalControlsOptions = {}) => {
  const {
    initialWidth = '95%',
    initialHeight = '98vh',
    minWidth = 600,
    minHeight = 400,
    maxWidth = '1400px',
    maxHeight = '98vh'
  } = options

  // États pour le drag and drop
  const [isDragging, setIsDragging] = useState(false)
  const [modalPosition, setModalPosition] = useState<ModalPosition>({ x: 0, y: 0 })
  const [dragStart, setDragStart] = useState<ModalPosition>({ x: 0, y: 0 })

  // États pour le plein écran et redimensionnement
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isResizing, setIsResizing] = useState(false)
  const [modalSize, setModalSize] = useState<ModalSize>({ 
    width: initialWidth, 
    height: initialHeight 
  })
  const [resizeStart, setResizeStart] = useState({
    x: 0,
    y: 0,
    width: 0,
    height: 0
  })
  const [resizeDirection, setResizeDirection] = useState('')

  // Fonctions pour le drag and drop
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // Empêcher le drag si on clique sur un bouton ou un élément interactif
    if ((e.target as HTMLElement).closest('button, input, select, textarea, a')) {
      return
    }
    
    setIsDragging(true)
    setDragStart({
      x: e.clientX - modalPosition.x,
      y: e.clientY - modalPosition.y
    })
  }, [modalPosition])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return
    
    const newX = e.clientX - dragStart.x
    const newY = e.clientY - dragStart.y
    
    setModalPosition({ x: newX, y: newY })
  }, [isDragging, dragStart])

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  // Fonctions pour le plein écran
  const toggleFullscreen = useCallback(() => {
    setIsFullscreen(!isFullscreen)
    if (!isFullscreen) {
      setModalPosition({ x: 0, y: 0 })
      setModalSize({ width: '100vw', height: '100vh' })
    } else {
      setModalSize({ width: initialWidth, height: initialHeight })
    }
  }, [isFullscreen, initialWidth, initialHeight])

  // Fonctions pour le redimensionnement
  const handleResizeStart = useCallback((e: React.MouseEvent, direction: string) => {
    e.preventDefault()
    e.stopPropagation()
    
    setIsResizing(true)
    setResizeDirection(direction)
    setResizeStart({
      x: e.clientX,
      y: e.clientY,
      width: 0,
      height: 0
    })
    
    // Obtenir les dimensions actuelles du modal
    const modal = (e.target as HTMLElement).closest('[data-modal-container]') as HTMLElement
    if (modal) {
      const rect = modal.getBoundingClientRect()
      setResizeStart(prev => ({
        ...prev,
        width: rect.width,
        height: rect.height
      }))
    }
  }, [])

  const handleResizeMove = useCallback((e: MouseEvent) => {
    if (!isResizing) return
    
    const deltaX = e.clientX - resizeStart.x
    const deltaY = e.clientY - resizeStart.y
    
    let newWidth = resizeStart.width
    let newHeight = resizeStart.height
    
    // Redimensionner selon la direction
    if (resizeDirection.includes('right')) {
      newWidth = Math.max(minWidth, resizeStart.width + deltaX)
    }
    if (resizeDirection.includes('left')) {
      newWidth = Math.max(minWidth, resizeStart.width - deltaX)
    }
    if (resizeDirection.includes('bottom')) {
      newHeight = Math.max(minHeight, resizeStart.height + deltaY)
    }
    if (resizeDirection.includes('top')) {
      newHeight = Math.max(minHeight, resizeStart.height - deltaY)
    }
    
    setModalSize({
      width: `${newWidth}px`,
      height: `${newHeight}px`
    })
  }, [isResizing, resizeStart, resizeDirection, minWidth, minHeight])

  const handleResizeEnd = useCallback(() => {
    setIsResizing(false)
    setResizeDirection('')
  }, [])

  // Effet pour gérer les événements globaux
  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const newX = e.clientX - dragStart.x
        const newY = e.clientY - dragStart.y
        
        setModalPosition({ x: newX, y: newY })
      }
      
      if (isResizing) {
        handleResizeMove(e)
      }
    }

    const handleGlobalMouseUp = () => {
      if (isDragging) {
        setIsDragging(false)
      }
      if (isResizing) {
        handleResizeEnd()
      }
    }

    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleGlobalMouseMove)
      document.addEventListener('mouseup', handleGlobalMouseUp)
      // Empêcher la sélection de texte pendant le drag/resize
      document.body.style.userSelect = 'none'
      document.body.style.cursor = isDragging ? 'grabbing' : 'resizing'
    }

    return () => {
      document.removeEventListener('mousemove', handleGlobalMouseMove)
      document.removeEventListener('mouseup', handleGlobalMouseUp)
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
    }
  }, [isDragging, isResizing, dragStart, handleResizeMove, handleResizeEnd])

  // Réinitialiser la position quand on ouvre le modal
  const resetModal = useCallback(() => {
    setModalPosition({ x: 0, y: 0 })
    setModalSize({ width: initialWidth, height: initialHeight })
    setIsFullscreen(false)
  }, [initialWidth, initialHeight])

  // Styles pour le modal
  const getModalStyles = useCallback(() => ({
    width: modalSize.width,
    height: modalSize.height,
    maxWidth: isFullscreen ? '100vw' : maxWidth,
    maxHeight: isFullscreen ? '100vh' : maxHeight,
    transform: `translate(${modalPosition.x}px, ${modalPosition.y}px)`,
    transition: isDragging || isResizing ? 'none' : 'transform 0.2s ease',
    cursor: isDragging ? 'grabbing' : 'default'
  }), [modalSize, modalPosition, isDragging, isResizing, isFullscreen, maxWidth, maxHeight])

  // Styles pour le header draggable
  const getHeaderStyles = useCallback(() => ({
    cursor: isDragging ? 'grabbing' : 'grab',
    userSelect: 'none' as const
  }), [isDragging])

  return {
    // États
    isDragging,
    isFullscreen,
    isResizing,
    modalPosition,
    modalSize,
    
    // Fonctions
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    toggleFullscreen,
    handleResizeStart,
    resetModal,
    
    // Styles
    getModalStyles,
    getHeaderStyles
  }
}

export type { ModalPosition, ModalSize, ModalControlsOptions }
