import React, { useState } from 'react'
import GoogleSheetIntegration from './GoogleSheetIntegration'
import Modal from './Modal'

const GoogleSheetDemo: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false)
  const [sheetId, setSheetId] = useState('')

  const handleOpenSheet = () => {
    if (sheetId.trim()) {
      setIsOpen(true)
    }
  }

  return (
    <div style={{ padding: '20px' }}>
      <h3>Intégration Google Sheet</h3>
      
      <div style={{ marginBottom: '20px' }}>
        <label>
          ID de votre Google Sheet:
          <input
            type="text"
            value={sheetId}
            onChange={(e) => setSheetId(e.target.value)}
            placeholder="Collez l'ID de votre Google Sheet ici"
            style={{
              marginLeft: '10px',
              padding: '8px',
              width: '300px',
              border: '1px solid #ccc',
              borderRadius: '4px'
            }}
          />
        </label>
      </div>

      <button
        onClick={handleOpenSheet}
        disabled={!sheetId.trim()}
        style={{
          padding: '10px 20px',
          backgroundColor: sheetId.trim() ? '#007bff' : '#ccc',
          color: 'white',
          border: 'none',
          borderRadius: '4px',
          cursor: sheetId.trim() ? 'pointer' : 'not-allowed'
        }}
      >
        Ouvrir la Google Sheet
      </button>

      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Google Sheet" size="xl">
        <GoogleSheetIntegration sheetId={sheetId} height={600} />
      </Modal>
    </div>
  )
}

export default GoogleSheetDemo
