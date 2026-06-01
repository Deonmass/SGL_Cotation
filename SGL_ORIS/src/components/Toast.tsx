import { useState, useEffect } from 'react'

interface Toast {
  id: string
  title: string
  message: string
  type: 'success' | 'error' | 'info' | 'warning' | 'update'
  duration?: number
}

interface ToastProps {
  toast: Toast
  onRemove: (id: string) => void
}

export function ToastComponent({ toast, onRemove }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onRemove(toast.id)
    }, toast.duration || 3000)

    return () => clearTimeout(timer)
  }, [toast.id, toast.duration, onRemove])

  const getToastStyles = () => {
    const baseStyles = {
      padding: '16px',
      borderRadius: '8px',
      marginBottom: '12px',
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
      display: 'flex',
      alignItems: 'flex-start',
      gap: '12px',
      minWidth: '300px',
      maxWidth: '400px',
      animation: 'slideInRight 0.3s ease-out',
      border: '1px solid'
    }

    switch (toast.type) {
      case 'success':
        return {
          ...baseStyles,
          backgroundColor: '#d4edda',
          borderColor: '#28a745',
          color: '#155724'
        }
      case 'error':
        return {
          ...baseStyles,
          backgroundColor: '#f8d7da',
          borderColor: '#dc3545',
          color: '#721c24'
        }
      case 'update':
        return {
          ...baseStyles,
          backgroundColor: '#d1ecf1',
          borderColor: '#007bff',
          color: '#004085'
        }
      case 'warning':
        return {
          ...baseStyles,
          backgroundColor: '#fff3cd',
          borderColor: '#ffc107',
          color: '#856404'
        }
      case 'info':
      default:
        return {
          ...baseStyles,
          backgroundColor: '#d1ecf1',
          borderColor: '#17a2b8',
          color: '#0c5460'
        }
    }
  }

  const getIcon = () => {
    switch (toast.type) {
      case 'success':
        return '✅'
      case 'error':
        return '❌'
      case 'update':
        return '🔄'
      case 'warning':
        return '⚠️'
      case 'info':
      default:
        return 'ℹ️'
    }
  }

  return (
    <div style={getToastStyles()}>
      <div style={{ fontSize: '20px', flexShrink: 0 }}>
        {getIcon()}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: '600', marginBottom: '4px', fontSize: '14px' }}>
          {toast.title}
        </div>
        <div style={{ fontSize: '13px', lineHeight: '1.4' }}>
          {toast.message}
        </div>
      </div>
      <button
        onClick={() => onRemove(toast.id)}
        style={{
          background: 'none',
          border: 'none',
          fontSize: '16px',
          cursor: 'pointer',
          padding: '4px',
          borderRadius: '4px',
          color: 'inherit',
          opacity: 0.7,
          transition: 'opacity 0.2s'
        }}
        onMouseOver={(e) => e.currentTarget.style.opacity = '1'}
        onMouseOut={(e) => e.currentTarget.style.opacity = '0.7'}
      >
        ×
      </button>
    </div>
  )
}

export function ToastContainer({ toasts, onRemove }: { toasts: Toast[]; onRemove: (id: string) => void }) {
  if (toasts.length === 0) return null

  return (
    <div
      style={{
        position: 'fixed',
        top: '20px',
        right: '20px',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
      }}
    >
      {toasts.map((toast) => (
        <ToastComponent key={toast.id} toast={toast} onRemove={onRemove} />
      ))}
    </div>
  )
}

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([])

  const addToast = (title: string, message: string, type: Toast['type'] = 'info', duration?: number) => {
    const id = Date.now().toString()
    const newToast: Toast = { id, title, message, type, duration }
    
    setToasts((prev) => [...prev, newToast])
  }

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id))
  }

  const success = (title: string, message: string, duration?: number) => {
    addToast(title, message, 'success', duration)
  }

  const error = (title: string, message: string, duration?: number) => {
    addToast(title, message, 'error', duration)
  }

  const warning = (title: string, message: string, duration?: number) => {
    addToast(title, message, 'warning', duration)
  }

  const info = (title: string, message: string, duration?: number) => {
    addToast(title, message, 'info', duration)
  }

  const update = (title: string, message: string, duration?: number) => {
    addToast(title, message, 'update', duration)
  }

  return {
    toasts,
    addToast,
    removeToast,
    success,
    error,
    warning,
    info,
    update
  }
}
