import React, { useRef, useEffect, useState } from 'react'

interface SignatureCanvasProps {
  onSignatureChange?: (signatureData: string | null) => void
  existingSignature?: string | null
  disabled?: boolean
  width?: number
  height?: number
}

const SignatureCanvas: React.FC<SignatureCanvasProps> = ({
  onSignatureChange,
  existingSignature,
  disabled = false,
  width = 180,
  height = 80
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [isEmpty, setIsEmpty] = useState(true)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Set canvas size
    canvas.width = width
    canvas.height = height

    // Clear canvas
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, width, height)

    // Draw existing signature if provided
    if (existingSignature) {
      const img = new Image()
      img.onload = () => {
        ctx.drawImage(img, 0, 0, width, height)
        setIsEmpty(false)
      }
      img.src = existingSignature
    } else {
      setIsEmpty(true)
    }

    // Set drawing styles
    ctx.strokeStyle = '#2c3e50'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
  }, [existingSignature, width, height])

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (disabled) return
    setIsDrawing(true)
    setIsEmpty(false)

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || disabled) return

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const stopDrawing = () => {
    if (!isDrawing) return
    setIsDrawing(false)

    const canvas = canvasRef.current
    if (!canvas) return

    const signatureData = canvas.toDataURL()
    onSignatureChange?.(signatureData)
  }

  const clearSignature = () => {
    if (disabled) return

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, width, height)
    
    setIsEmpty(true)
    onSignatureChange?.(null)
  }

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <canvas
        ref={canvasRef}
        style={{
          border: '1px solid #dee2e6',
          borderRadius: '4px',
          cursor: disabled ? 'not-allowed' : 'crosshair',
          backgroundColor: 'white',
          touchAction: 'none'
        }}
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
      />
      {!disabled && !isEmpty && (
        <button
          onClick={clearSignature}
          style={{
            position: 'absolute',
            top: '5px',
            right: '5px',
            background: '#dc3545',
            color: 'white',
            border: 'none',
            borderRadius: '50%',
            width: '20px',
            height: '20px',
            fontSize: '12px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0',
            lineHeight: '1'
          }}
          title="Effacer la signature"
        >
          ×
        </button>
      )}
      {disabled && isEmpty && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          color: '#ced4da',
          fontSize: '12px',
          pointerEvents: 'none',
          textAlign: 'center'
        }}>
          En attente de validation
        </div>
      )}
    </div>
  )
}

export default SignatureCanvas
