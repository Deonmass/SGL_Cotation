import React, { useEffect } from 'react'

interface ProgressBarProps {
  isLoading: boolean
  progress: number
  color?: string
  height?: number
  showBackground?: boolean
}

const ProgressBar: React.FC<ProgressBarProps> = ({ 
  isLoading, 
  progress, 
  color = '#8B0000',
  height = 4,
  showBackground = true 
}) => {
  // Styles pour l'animation shimmer
  useEffect(() => {
    const style = document.createElement('style')
    style.textContent = `
      @keyframes loading-shimmer {
        0% {
          background-position: -20px 0;
        }
        100% {
          background-position: 20px 0;
        }
      }
    `
    document.head.appendChild(style)
    return () => {
      document.head.removeChild(style)
    }
  }, [])

  if (!isLoading) return null

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 9999,
      backgroundColor: showBackground ? 'rgba(255, 255, 255, 0.95)' : 'transparent',
      boxShadow: showBackground ? '0 2px 10px rgba(0,0,0,0.1)' : 'none'
    }}>
      <div style={{
        height: `${height}px`,
        backgroundColor: '#e9ecef',
        width: '100%',
        overflow: 'hidden'
      }}>
        <div style={{
          height: '100%',
          backgroundColor: color,
          width: `${Math.min(progress, 100)}%`,
          transition: 'width 0.3s ease',
          borderRadius: '0 2px 2px 0',
          backgroundImage: `linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.3) 50%, transparent 100%)`,
          backgroundSize: '20px 100%',
          animation: 'loading-shimmer 1s infinite linear'
        }} />
      </div>
    </div>
  )
}

export default ProgressBar
