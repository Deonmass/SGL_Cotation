import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast, ToastContainer } from './Toast'

// Fonction utilitaire pour formater les dates
const formatDate = (dateValue: any): string => {
  if (!dateValue || dateValue === '' || dateValue === null || dateValue === undefined) {
    return 'N/A'
  }
  
  try {
    let date: Date
    
    if (typeof dateValue === 'number') {
      if (dateValue < 10000000000) {
        date = new Date(dateValue * 1000)
      } else if (dateValue > 10000000000 && dateValue < 4102444800000) {
        date = new Date(dateValue)
      } else {
        return 'Timestamp invalide'
      }
    } else if (typeof dateValue === 'string') {
      const cleanDate = dateValue.toString().trim()
      
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(cleanDate)) {
        return cleanDate
      }
      
      if (/^\d{2}-\d{2}-\d{4}$/.test(cleanDate)) {
        const [day, month, year] = cleanDate.split('-')
        return `${day}/${month}/${year}`
      }
      
      if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
        const [year, month, day] = cleanDate.split('-')
        return `${day}/${month}/${year}`
      }
      
      if (/^\d+$/.test(cleanDate)) {
        const timestamp = parseInt(cleanDate)
        if (timestamp < 10000000000) {
          date = new Date(timestamp * 1000)
        } else if (timestamp > 10000000000 && timestamp < 4102444800000) {
          date = new Date(timestamp)
        } else {
          return 'Timestamp invalide'
        }
      } else {
        date = new Date(cleanDate)
        
        if (isNaN(date.getTime())) {
          const parts = cleanDate.split(/[\/\-.]/)
          if (parts.length === 3) {
            const formats = [
              new Date(`${parts[2]}-${parts[1]}-${parts[0]}`),
              new Date(`${parts[1]}/${parts[0]}/${parts[2]}`),
              new Date(`${parts[0]}-${parts[1]}-${parts[2]}`),
            ]
            
            for (const testDate of formats) {
              if (!isNaN(testDate.getTime())) {
                date = testDate
                break
              }
            }
          }
        }
      }
    } else {
      return 'Format non supporté'
    }
    
    if (isNaN(date.getTime())) {
      return 'Date invalide'
    }
    
    const year = date.getFullYear()
    if (year < 1900 || year > 2100) {
      return 'Année invalide'
    }
    
    const day = date.getDate().toString().padStart(2, '0')
    const month = (date.getMonth() + 1).toString().padStart(2, '0')
    const fullYear = date.getFullYear()
    
    return `${day}/${month}/${fullYear}`
  } catch (error) {
    console.error('Erreur lors du formatage de la date:', error, 'Valeur:', dateValue)
    return 'Erreur de formatage'
  }
}

interface FormData {
  // Informations générales
  reference: string
  titre: string
  description: string
  date_creation: number
  
  // Contact
  nom_client: string
  email_client: string
  telephone_client: string
  
  // Détails
  priorite: 'basse' | 'moyenne' | 'haute' | 'urgente'
  statut: 'en_attente' | 'en_cours' | 'termine' | 'annule'
  categorie: string
  
  // Dates
  date_echeance: string
  date_rappel: string
  
  // Notes
  notes: string
  
  // Documents
  documents: Array<{nom: string, type: string, date: string, fichier: File | null}>
}

export default function EnhancedForm() {
  const navigate = useNavigate()
  const toast = useToast()
  
  const [loading, setLoading] = useState(false)
  const [currentStep, setCurrentStep] = useState(1)
  const [editMode, setEditMode] = useState(false)
  
  const [formData, setFormData] = useState<FormData>({
    // Informations générales
    reference: '',
    titre: '',
    description: '',
    date_creation: Date.now(),
    
    // Contact
    nom_client: '',
    email_client: '',
    telephone_client: '',
    
    // Détails
    priorite: 'moyenne',
    statut: 'en_attente',
    categorie: '',
    
    // Dates
    date_echeance: '',
    date_rappel: '',
    
    // Notes
    notes: '',
    
    // Documents
    documents: []
  })

  const steps = [
    { id: 1, title: 'Informations générales', icon: '📋' },
    { id: 2, title: 'Contact et détails', icon: '👤' },
    { id: 3, title: 'Documents', icon: '📄' },
    { id: 4, title: 'Validation', icon: '✅' }
  ]

  const categories = [
    'Administration',
    'Finance',
    'Technique',
    'Commercial',
    'Support',
    'Autre'
  ]

  // Validation par étape
  const isStepValid = (step: number): boolean => {
    switch (step) {
      case 1:
        return formData.titre.trim() !== '' && formData.categorie !== ''
      case 2:
        return formData.nom_client.trim() !== '' && formData.email_client.trim() !== ''
      case 3:
        return true // Les documents sont optionnels
      case 4:
        return true // Validation finale
      default:
        return false
    }
  }

  // Génération automatique de référence
  useEffect(() => {
    if (!formData.reference && formData.titre && formData.categorie) {
      const categorieCode = formData.categorie.substring(0, 3).toUpperCase()
      const titreCode = formData.titre.substring(0, 3).toUpperCase()
      const dateCode = new Date().toISOString().slice(2, 4) + new Date().toISOString().slice(5, 7)
      const randomCode = Math.floor(Math.random() * 1000).toString().padStart(3, '0')
      setFormData(prev => ({
        ...prev,
        reference: `${categorieCode}-${titreCode}-${dateCode}-${randomCode}`
      }))
    }
  }, [formData.titre, formData.categorie, formData.reference])

  // Gestionnaires d'événements
  const handleInputChange = (field: keyof FormData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleFileChange = (index: number, file: File | null) => {
    const newDocuments = [...formData.documents]
    newDocuments[index] = { ...newDocuments[index], fichier: file }
    setFormData(prev => ({ ...prev, documents: newDocuments }))
  }

  const addDocument = () => {
    setFormData(prev => ({
      ...prev,
      documents: [...prev.documents, { 
        nom: '', 
        type: 'PDF', 
        date: new Date().toISOString().split('T')[0], 
        fichier: null 
      }]
    }))
  }

  const removeDocument = (index: number) => {
    setFormData(prev => ({
      ...prev,
      documents: prev.documents.filter((_, i) => i !== index)
    }))
  }

  const handleNext = () => {
    if (isStepValid(currentStep)) {
      setCurrentStep(prev => Math.min(prev + 1, steps.length))
    } else {
      toast.error('Veuillez remplir tous les champs obligatoires', 'Validation')
    }
  }

  const handlePrevious = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1))
  }

  const handleSubmit = async () => {
    setLoading(true)
    try {
      // Simulation d'une soumission API
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      toast.success('Formulaire soumis avec succès!', 'Succès')
      console.log('Données soumises:', formData)
      
      // Navigation ou autre action après soumission
      setTimeout(() => {
        navigate('/accueil')
      }, 1500)
    } catch (error) {
      toast.error('Erreur lors de la soumission', 'Erreur')
      console.error('Erreur:', error)
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setFormData({
      reference: '',
      titre: '',
      description: '',
      date_creation: Date.now(),
      nom_client: '',
      email_client: '',
      telephone_client: '',
      priorite: 'moyenne',
      statut: 'en_attente',
      categorie: '',
      date_echeance: '',
      date_rappel: '',
      notes: '',
      documents: []
    })
    setCurrentStep(1)
  }

  // Styles CSS
  const styles = `
    .enhanced-form {
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    }
    
    .step-indicator {
      display: flex;
      justify-content: space-between;
      margin-bottom: 30px;
      position: relative;
    }
    
    .step-indicator::before {
      content: '';
      position: absolute;
      top: 20px;
      left: 0;
      right: 0;
      height: 2px;
      background: #e0e0e0;
      z-index: 1;
    }
    
    .step {
      display: flex;
      flex-direction: column;
      align-items: center;
      position: relative;
      z-index: 2;
    }
    
    .step-circle {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: #f5f5f5;
      border: 2px solid #e0e0e0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: bold;
      margin-bottom: 8px;
      transition: all 0.3s ease;
    }
    
    .step.active .step-circle {
      background: #007bff;
      border-color: #007bff;
      color: white;
    }
    
    .step.completed .step-circle {
      background: #28a745;
      border-color: #28a745;
      color: white;
    }
    
    .step-title {
      font-size: 12px;
      text-align: center;
      color: #666;
    }
    
    .form-container {
      background: white;
      border-radius: 8px;
      padding: 30px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.1);
      margin-bottom: 20px;
    }
    
    .form-group {
      margin-bottom: 20px;
    }
    
    .form-group label {
      display: block;
      margin-bottom: 5px;
      font-weight: 600;
      color: #333;
    }
    
    .form-group input,
    .form-group select,
    .form-group textarea {
      width: 100%;
      padding: 10px;
      border: 1px solid #ddd;
      border-radius: 4px;
      font-size: 14px;
      transition: border-color 0.3s ease;
    }
    
    .form-group input:focus,
    .form-group select:focus,
    .form-group textarea:focus {
      outline: none;
      border-color: #007bff;
      box-shadow: 0 0 0 2px rgba(0,123,255,0.25);
    }
    
    .form-group textarea {
      resize: vertical;
      min-height: 100px;
    }
    
    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
    }
    
    .priority-selector {
      display: flex;
      gap: 10px;
    }
    
    .priority-btn {
      padding: 8px 16px;
      border: 1px solid #ddd;
      background: white;
      border-radius: 4px;
      cursor: pointer;
      transition: all 0.3s ease;
    }
    
    .priority-btn.selected {
      background: #007bff;
      color: white;
      border-color: #007bff;
    }
    
    .document-item {
      border: 1px solid #ddd;
      border-radius: 4px;
      padding: 15px;
      margin-bottom: 10px;
    }
    
    .document-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }
    
    .btn {
      padding: 10px 20px;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-weight: 600;
      transition: all 0.3s ease;
    }
    
    .btn-primary {
      background: #007bff;
      color: white;
    }
    
    .btn-primary:hover {
      background: #0056b3;
    }
    
    .btn-secondary {
      background: #6c757d;
      color: white;
    }
    
    .btn-secondary:hover {
      background: #545b62;
    }
    
    .btn-success {
      background: #28a745;
      color: white;
    }
    
    .btn-success:hover {
      background: #1e7e34;
    }
    
    .btn-danger {
      background: #dc3545;
      color: white;
    }
    
    .btn-danger:hover {
      background: #c82333;
    }
    
    .form-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 30px;
    }
    
    .navigation-buttons {
      display: flex;
      gap: 10px;
    }
    
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    
    .fade-in {
      animation: fadeIn 0.3s ease-in-out;
    }
  `

  return (
    <>
      <style>{styles}</style>
      <div className="enhanced-form">
        <h1 style={{ textAlign: 'center', marginBottom: '30px', color: '#333' }}>
          {editMode ? 'Modifier le formulaire' : 'Nouveau formulaire'}
        </h1>
        
        {/* Indicateur d'étapes */}
        <div className="step-indicator">
          {steps.map((step, index) => (
            <div 
              key={step.id} 
              className={`step ${currentStep > index ? 'completed' : currentStep === index + 1 ? 'active' : ''}`}
            >
              <div className="step-circle">
                {currentStep > index ? '✓' : step.id}
              </div>
              <div className="step-title">{step.title}</div>
            </div>
          ))}
        </div>

        {/* Contenu du formulaire */}
        <div className="form-container fade-in">
          {/* Étape 1: Informations générales */}
          {currentStep === 1 && (
            <div>
              <h3 style={{ marginBottom: '20px', color: '#333' }}>
                {steps[0].icon} {steps[0].title}
              </h3>
              
              <div className="form-group">
                <label>Référence</label>
                <input
                  type="text"
                  value={formData.reference}
                  disabled
                  style={{ backgroundColor: '#f5f5f5' }}
                />
              </div>

              <div className="form-group">
                <label>Titre *</label>
                <input
                  type="text"
                  value={formData.titre}
                  onChange={(e) => handleInputChange('titre', e.target.value)}
                  placeholder="Entrez le titre"
                  required
                />
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  placeholder="Entrez la description"
                />
              </div>

              <div className="form-group">
                <label>Catégorie *</label>
                <select
                  value={formData.categorie}
                  onChange={(e) => handleInputChange('categorie', e.target.value)}
                  required
                >
                  <option value="">Sélectionner une catégorie</option>
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Priorité</label>
                <div className="priority-selector">
                  {(['basse', 'moyenne', 'haute', 'urgente'] as const).map(priority => (
                    <button
                      key={priority}
                      type="button"
                      className={`priority-btn ${formData.priorite === priority ? 'selected' : ''}`}
                      onClick={() => handleInputChange('priorite', priority)}
                      style={{
                        backgroundColor: formData.priorite === priority ? 
                          (priority === 'urgente' ? '#dc3545' : 
                           priority === 'haute' ? '#fd7e14' : 
                           priority === 'moyenne' ? '#007bff' : '#6c757d') : 'white',
                        color: formData.priorite === priority ? 'white' : '#333',
                        borderColor: formData.priorite === priority ? 
                          (priority === 'urgente' ? '#dc3545' : 
                           priority === 'haute' ? '#fd7e14' : 
                           priority === 'moyenne' ? '#007bff' : '#6c757d') : '#ddd'
                      }}
                    >
                      {priority.charAt(0).toUpperCase() + priority.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Étape 2: Contact et détails */}
          {currentStep === 2 && (
            <div>
              <h3 style={{ marginBottom: '20px', color: '#333' }}>
                {steps[1].icon} {steps[1].title}
              </h3>
              
              <div className="form-row">
                <div className="form-group">
                  <label>Nom du client *</label>
                  <input
                    type="text"
                    value={formData.nom_client}
                    onChange={(e) => handleInputChange('nom_client', e.target.value)}
                    placeholder="Entrez le nom du client"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Email du client *</label>
                  <input
                    type="email"
                    value={formData.email_client}
                    onChange={(e) => handleInputChange('email_client', e.target.value)}
                    placeholder="client@example.com"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Téléphone du client</label>
                <input
                  type="tel"
                  value={formData.telephone_client}
                  onChange={(e) => handleInputChange('telephone_client', e.target.value)}
                  placeholder="+243 XXX XXX XXX"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Date d'échéance</label>
                  <input
                    type="date"
                    value={formData.date_echeance}
                    onChange={(e) => handleInputChange('date_echeance', e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label>Date de rappel</label>
                  <input
                    type="date"
                    value={formData.date_rappel}
                    onChange={(e) => handleInputChange('date_rappel', e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Statut</label>
                <select
                  value={formData.statut}
                  onChange={(e) => handleInputChange('statut', e.target.value)}
                >
                  <option value="en_attente">En attente</option>
                  <option value="en_cours">En cours</option>
                  <option value="termine">Terminé</option>
                  <option value="annule">Annulé</option>
                </select>
              </div>

              <div className="form-group">
                <label>Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => handleInputChange('notes', e.target.value)}
                  placeholder="Ajoutez des notes supplémentaires..."
                />
              </div>
            </div>
          )}

          {/* Étape 3: Documents */}
          {currentStep === 3 && (
            <div>
              <h3 style={{ marginBottom: '20px', color: '#333' }}>
                {steps[2].icon} {steps[2].title}
              </h3>
              
              <button
                type="button"
                className="btn btn-primary"
                onClick={addDocument}
                style={{ marginBottom: '20px' }}
              >
                ➕ Ajouter un document
              </button>

              {formData.documents.length === 0 ? (
                <div style={{
                  padding: '40px',
                  textAlign: 'center',
                  backgroundColor: '#f8f9fa',
                  borderRadius: '8px',
                  color: '#6c757d'
                }}>
                  Aucun document ajouté. Cliquez sur "Ajouter un document" pour commencer.
                </div>
              ) : (
                <div>
                  {formData.documents.map((doc, index) => (
                    <div key={index} className="document-item">
                      <div className="document-header">
                        <h4>Document {index + 1}</h4>
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => removeDocument(index)}
                        >
                          🗑️ Supprimer
                        </button>
                      </div>
                      <div className="form-row">
                        <div className="form-group">
                          <label>Nom du document</label>
                          <input
                            type="text"
                            value={doc.nom}
                            onChange={(e) => {
                              const newDocuments = [...formData.documents]
                              newDocuments[index] = { ...newDocuments[index], nom: e.target.value }
                              setFormData(prev => ({ ...prev, documents: newDocuments }))
                            }}
                            placeholder="Nom du document"
                          />
                        </div>
                        <div className="form-group">
                          <label>Type</label>
                          <select
                            value={doc.type}
                            onChange={(e) => {
                              const newDocuments = [...formData.documents]
                              newDocuments[index] = { ...newDocuments[index], type: e.target.value }
                              setFormData(prev => ({ ...prev, documents: newDocuments }))
                            }}
                          >
                            <option value="PDF">PDF</option>
                            <option value="Word">Word</option>
                            <option value="Excel">Excel</option>
                            <option value="Image">Image</option>
                            <option value="Autre">Autre</option>
                          </select>
                        </div>
                      </div>
                      <div className="form-row">
                        <div className="form-group">
                          <label>Date</label>
                          <input
                            type="date"
                            value={doc.date}
                            onChange={(e) => {
                              const newDocuments = [...formData.documents]
                              newDocuments[index] = { ...newDocuments[index], date: e.target.value }
                              setFormData(prev => ({ ...prev, documents: newDocuments }))
                            }}
                          />
                        </div>
                        <div className="form-group">
                          <label>Fichier</label>
                          <input
                            type="file"
                            onChange={(e) => handleFileChange(index, e.target.files?.[0] || null)}
                            accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Étape 4: Validation */}
          {currentStep === 4 && (
            <div>
              <h3 style={{ marginBottom: '20px', color: '#333' }}>
                {steps[3].icon} {steps[3].title}
              </h3>
              
              <div style={{
                backgroundColor: '#f8f9fa',
                padding: '20px',
                borderRadius: '8px',
                marginBottom: '20px'
              }}>
                <h4 style={{ marginBottom: '15px', color: '#333' }}>Récapitulatif</h4>
                <div style={{ display: 'grid', gap: '10px' }}>
                  <div><strong>Référence:</strong> {formData.reference}</div>
                  <div><strong>Titre:</strong> {formData.titre}</div>
                  <div><strong>Catégorie:</strong> {formData.categorie}</div>
                  <div><strong>Priorité:</strong> {formData.priorite}</div>
                  <div><strong>Client:</strong> {formData.nom_client}</div>
                  <div><strong>Email:</strong> {formData.email_client}</div>
                  <div><strong>Statut:</strong> {formData.statut}</div>
                  <div><strong>Documents:</strong> {formData.documents.length} fichier(s)</div>
                </div>
              </div>

              <div style={{
                backgroundColor: '#d4edda',
                border: '1px solid #c3e6cb',
                padding: '15px',
                borderRadius: '8px',
                marginBottom: '20px'
              }}>
                <h4 style={{ marginBottom: '10px', color: '#155724' }}>✅ Validation</h4>
                <div style={{ color: '#155724' }}>
                  {isStepValid(1) && isStepValid(2) ? 
                    'Tous les champs obligatoires sont remplis. Vous pouvez soumettre le formulaire.' : 
                    'Veuillez revenir aux étapes précédentes pour remplir les champs obligatoires.'}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Actions du formulaire */}
        <div className="form-actions">
          <div className="navigation-buttons">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handlePrevious}
              disabled={currentStep === 1}
            >
              ← Précédent
            </button>
            
            {currentStep < steps.length ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleNext}
                disabled={!isStepValid(currentStep)}
              >
                Suivant →
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-success"
                onClick={handleSubmit}
                disabled={!isStepValid(currentStep) || loading}
              >
                {loading ? '⏳ Soumission...' : '✅ Soumettre'}
              </button>
            )}
          </div>
          
          <button
            type="button"
            className="btn btn-secondary"
            onClick={resetForm}
          >
            🔄 Réinitialiser
          </button>
        </div>
      </div>

      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
    </>
  )
}
