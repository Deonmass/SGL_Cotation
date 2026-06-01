import React from 'react'

interface GoogleSheetIntegrationProps {
  sheetId?: string
  height?: number
}

const GoogleSheetIntegration: React.FC<GoogleSheetIntegrationProps> = ({ 
  sheetId, 
  height = 500 
}) => {
  // URL directe complète sans aucun paramètre restrictif pour afficher le QR code
  const directUrl = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRQxG0tGIjfRynT4V1XuR1Zzn6frZxoXSPma8kEL5oPAaaIWSUQqLlp_EOoeJI8bLYkZT61QZiGTXZr/pubhtml?gid=626957558"

  return (
    <iframe
      src={sheetId ? `https://docs.google.com/spreadsheets/d/${sheetId}/pubhtml?gid=0&single=true` : directUrl}
      width="100%"
      height={height}
      style={{ border: 'none' }}
      title="Google Sheet Integration"
    />
  )
}

export default GoogleSheetIntegration
