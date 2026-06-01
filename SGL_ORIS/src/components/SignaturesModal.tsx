import React, { useState, useRef, useEffect } from 'react'
import { SignatureService } from '../services/signatureService'

interface SignaturesModalProps {
  isOpen: boolean
  onClose: () => void
}

const SignaturesModal: React.FC<SignaturesModalProps> = ({ isOpen, onClose }) => {
  const [signatureImage, setSignatureImage] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Charger la signature existante au montage du composant
  useEffect(() => {
    const storedSignature = SignatureService.getStoredSignature()
    if (storedSignature) {
      setSignatureImage(storedSignature)
    }
  }, [])

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    // Vérifier que c'est une image
    if (!file.type.startsWith('image/')) {
      alert('Veuillez sélectionner une image valide')
      return
    }

    setIsUploading(true)

    try {
      // Utiliser le service pour copier la signature
      const success = await SignatureService.copySignature(file)
      
      if (success) {
        // Récupérer l'URL de la signature copiée
        const imageUrl = SignatureService.getStoredSignature()
        
        if (imageUrl) {
          // Afficher l'image
          setSignatureImage(imageUrl)
        }
      } else {
        throw new Error('Échec de la copie de la signature')
      }
      
      // Nettoyer l'input
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      
      setIsUploading(false)
      
      // Afficher un message de succès
      const fileName = SignatureService.getSignatureFileName()
      alert(`Signature copiée avec succès vers: assets/signatures/${fileName}`)
      
    } catch (error) {
      console.error('Erreur lors de la copie du fichier:', error)
      alert('Erreur lors de la copie du fichier')
      setIsUploading(false)
    }
  }

  const handleButtonClick = () => {
    fileInputRef.current?.click()
  }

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
      zIndex: 1000
    }}>
      <div style={{
        backgroundColor: 'white',
        borderRadius: '8px',
        width: '90%',
        maxWidth: '800px',
        maxHeight: '90vh',
        overflowY: 'auto',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
        position: 'relative'
      }}>
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, #8b0000 0%, #6d1b1b 50%, #930707 100%)',
          color: 'white',
          padding: '20px 24px',
          borderTopLeftRadius: '8px',
          borderTopRightRadius: '8px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          position: 'sticky',
          top: '0',
          zIndex: '10'
        }}>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '600' }}>
            Mes Signatures
          </h2>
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
              color: 'white',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.3)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'
            }}
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '24px' }}>
          {!signatureImage ? (
            <div style={{
              textAlign: 'center',
              padding: '40px 20px',
              color: '#6c757d',
              fontSize: '16px'
            }}>
              <div style={{
                marginBottom: '30px',
                fontSize: '48px',
                color: '#dee2e6'
              }}>
                📝
              </div>
              <p style={{ margin: '0 0 20px 0', lineHeight: '1.5' }}>
                Ajoutez votre signature numérique
              </p>
              <p style={{ margin: '0 0 30px 0', fontSize: '14px', opacity: '0.8' }}>
                Format accepté: PNG, JPG, JPEG (Taille max: 2MB)
              </p>
              
              {/* Input file caché */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
              
              {/* Bouton d'upload */}
              <button
                onClick={handleButtonClick}
                disabled={isUploading}
                style={{
                  background: 'linear-gradient(135deg, #8b0000 0%, #6d1b1b 50%, #930707 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '12px 30px',
                  fontSize: '16px',
                  fontWeight: '500',
                  cursor: isUploading ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  margin: '0 auto',
                  transition: 'all 0.2s ease',
                  opacity: isUploading ? 0.7 : 1
                }}
                onMouseEnter={(e) => {
                  if (!isUploading) {
                    e.currentTarget.style.transform = 'translateY(-2px)'
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(139, 0, 0, 0.3)'
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isUploading) {
                    e.currentTarget.style.transform = 'translateY(0)'
                    e.currentTarget.style.boxShadow = 'none'
                  }
                }}
              >
                {isUploading ? (
                  <>
                    <div style={{
                      width: '16px',
                      height: '16px',
                      border: '2px solid #ffffff',
                      borderTop: '2px solid transparent',
                      borderRadius: '50%',
                      animation: 'spin 1s linear infinite'
                    }}></div>
                    <span>Upload en cours...</span>
                  </>
                ) : (
                  <>
                    <i className="fas fa-upload"></i>
                    <span>Uploader ma signature</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div style={{ textAlign: 'center' }}>
              <h3 style={{
                margin: '0 0 20px 0',
                color: '#2c3e50',
                fontSize: '18px',
                fontWeight: '600'
              }}>
                Ma Signature
              </h3>
              
              {/* Affichage de l'image de signature */}
              <div style={{
                border: '2px dashed #dee2e6',
                borderRadius: '8px',
                padding: '20px',
                marginBottom: '20px',
                backgroundColor: '#f8f9fa'
              }}>
                <img 
                  src={signatureImage} 
                  alt="Signature"
                  style={{
                    maxWidth: '100%',
                    maxHeight: '200px',
                    borderRadius: '4px',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)'
                  }}
                />
              </div>
              
              <p style={{
                margin: '0 0 20px 0',
                color: '#28a745',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                ✓ Signature enregistrée avec succès
              </p>
              
              {/* Bouton pour changer la signature */}
              <button
                onClick={() => {
                  setSignatureImage(null)
                  fileInputRef.current?.click()
                }}
                style={{
                  background: 'transparent',
                  color: '#8b0000',
                  border: '1px solid #8b0000',
                  borderRadius: '6px',
                  padding: '8px 20px',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#8b0000'
                  e.currentTarget.style.color = 'white'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent'
                  e.currentTarget.style.color = '#8b0000'
                }}
              >
                Modifier ma signature
              </button>
            </div>
          )}
        </div>
        
        {/* Styles pour l'animation de rotation */}
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    </div>
  )
}

export default SignaturesModal
