/**
 * Exemple d'utilisation de l'API Stein pour les pages de paramètres
 * Ce fichier montre comment remplacer SheetDB par Stein API
 */

import { useState, useEffect } from 'react'
import { useToast } from '../components/Toast'
import { steinApi, SteinData } from './steinApi'

/**
 * Exemple d'implémentation pour ParametresBureau avec Stein API
 */
export function useSteinBureaux() {
  const toast = useToast()
  const [bureaux, setBureaux] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    loadBureaux()
  }, [])

  const loadBureaux = async () => {
    try {
      setRefreshing(true)
      
      // Utilisation de Stein API
      const response = await steinApi.getBureaux()
      
      console.log('Réponse Stein API pour BUREAU:', response)
      
      if (response.success && response.data) {
        const dataArray = Array.isArray(response.data) ? response.data : []
        
        if (dataArray.length === 0) {
          console.warn('Aucun bureau trouvé')
          setBureaux([])
          toast.success('Aucun bureau trouvé', 'Information')
        } else {
          // Mapper les données pour les bureaux
          const bureauxData = dataArray.map((item: any, index: number) => ({
            id: item.id || item.ID || index.toString(),
            code: item.code || item.Code || '-',
            nom: item.name || item.Name || item.nom || item.Nom || '-',
            ...item
          })).sort((a: any, b: any) => a.nom.localeCompare(b.nom))
          
          console.log('Bureaux mappés:', bureauxData)
          setBureaux(bureauxData)
          toast.success(`${bureauxData.length} bureau(x) chargé(s) avec succès`, 'Succès')
        }
      } else {
        console.error('Erreur Stein API:', response.error)
        toast.error('Erreur lors du chargement des bureaux', 'Erreur')
        setBureaux([])
      }
    } catch (error) {
      console.error('Error lors du chargement des bureaux:', error)
      toast.error('Erreur de connexion au serveur', 'Erreur')
      setBureaux([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleAddBureau = async (formData: SteinData) => {
    try {
      const response = await steinApi.addBureau(formData)
      
      if (response.success) {
        toast.success('Bureau ajouté avec succès!', 'Succès')
        await loadBureaux() // Recharger la liste
        return true
      } else {
        toast.error('Erreur lors de l\'ajout du bureau', 'Erreur')
        return false
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur lors de l\'opération', 'Erreur')
      return false
    }
  }

  const handleUpdateBureau = async (condition: SteinData, formData: SteinData) => {
    try {
      const response = await steinApi.updateBureau(condition, formData)
      
      if (response.success) {
        toast.success('Bureau mis à jour avec succès!', 'Succès')
        await loadBureaux() // Recharger la liste
        return true
      } else {
        toast.error('Erreur lors de la mise à jour du bureau', 'Erreur')
        return false
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur lors de l\'opération', 'Erreur')
      return false
    }
  }

  const handleDeleteBureau = async (condition: SteinData) => {
    try {
      const response = await steinApi.deleteBureau(condition)
      
      if (response.success) {
        toast.success('Bureau supprimé avec succès!', 'Succès')
        await loadBureaux() // Recharger la liste
        return true
      } else {
        toast.error('Erreur lors de la suppression du bureau', 'Erreur')
        return false
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur lors de la suppression', 'Erreur')
      return false
    }
  }

  return {
    bureaux,
    loading,
    refreshing,
    loadBureaux,
    handleAddBureau,
    handleUpdateBureau,
    handleDeleteBureau
  }
}

/**
 * Exemple d'implémentation pour ParametresServices avec Stein API
 */
export function useSteinServices() {
  const toast = useToast()
  const [services, setServices] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    loadServices()
  }, [])

  const loadServices = async () => {
    try {
      setRefreshing(true)
      
      const response = await steinApi.getServices()
      
      console.log('Réponse Stein API pour SERVICES:', response)
      
      if (response.success && response.data) {
        const dataArray = Array.isArray(response.data) ? response.data : []
        
        if (dataArray.length === 0) {
          console.warn('Aucun service trouvé')
          setServices([])
          toast.success('Aucun service trouvé', 'Information')
        } else {
          const servicesData = dataArray.map((item: any, index: number) => ({
            id: item.id || item.ID || index.toString(),
            code: item.code || item.Code || '-',
            nom: item.name || item.Name || item.nom || item.Nom || '-',
            ...item
          })).sort((a: any, b: any) => a.nom.localeCompare(b.nom))
          
          console.log('Services mappés:', servicesData)
          setServices(servicesData)
          toast.success(`${servicesData.length} service(s) chargé(s) avec succès`, 'Succès')
        }
      } else {
        console.error('Erreur Stein API:', response.error)
        toast.error('Erreur lors du chargement des services', 'Erreur')
        setServices([])
      }
    } catch (error) {
      console.error('Error lors du chargement des services:', error)
      toast.error('Erreur de connexion au serveur', 'Erreur')
      setServices([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleAddService = async (formData: SteinData) => {
    try {
      const response = await steinApi.addService(formData)
      
      if (response.success) {
        toast.success('Service ajouté avec succès!', 'Succès')
        await loadServices()
        return true
      } else {
        toast.error('Erreur lors de l\'ajout du service', 'Erreur')
        return false
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur lors de l\'opération', 'Erreur')
      return false
    }
  }

  const handleUpdateService = async (condition: SteinData, formData: SteinData) => {
    try {
      const response = await steinApi.updateService(condition, formData)
      
      if (response.success) {
        toast.success('Service mis à jour avec succès!', 'Succès')
        await loadServices()
        return true
      } else {
        toast.error('Erreur lors de la mise à jour du service', 'Erreur')
        return false
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur lors de l\'opération', 'Erreur')
      return false
    }
  }

  const handleDeleteService = async (condition: SteinData) => {
    try {
      const response = await steinApi.deleteService(condition)
      
      if (response.success) {
        toast.success('Service supprimé avec succès!', 'Succès')
        await loadServices()
        return true
      } else {
        toast.error('Erreur lors de la suppression du service', 'Erreur')
        return false
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur lors de la suppression', 'Erreur')
      return false
    }
  }

  return {
    services,
    loading,
    refreshing,
    loadServices,
    handleAddService,
    handleUpdateService,
    handleDeleteService
  }
}

/**
 * Exemple d'intégration dans un composant React
 */
/*
// Exemple pour ParametresBureau.tsx
import { useState } from 'react'
import { useToast } from '../components/Toast'
import { steinApi } from '../api/steinApi'

export default function ParametresBureau() {
  const toast = useToast()
  const [bureaux, setBureaux] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [formData, setFormData] = useState({ code: '', name: '' })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Charger les bureaux au montage
  useEffect(() => {
    const loadBureaux = async () => {
      try {
        const response = await steinApi.getBureaux()
        if (response.success && response.data) {
          const bureauxData = response.data.map((item: any, index: number) => ({
            id: item.id || index.toString(),
            code: item.code || '-',
            nom: item.name || '-'
          }))
          setBureaux(bureauxData)
          toast.success('Bureaux chargés avec succès', 'Succès')
        }
      } catch (error) {
        toast.error('Erreur lors du chargement', 'Erreur')
      } finally {
        setLoading(false)
      }
    }
    
    loadBureaux()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      if (editingId) {
        // Mise à jour
        const condition = { code: editingId }
        const response = await steinApi.updateBureau(condition, formData)
        if (response.success) {
          toast.success('Bureau mis à jour', 'Succès')
          setFormData({ code: '', name: '' })
          setEditingId(null)
          // Recharger
          const loadResponse = await steinApi.getBureaux()
          if (loadResponse.success && loadResponse.data) {
            setBureaux(loadResponse.data)
          }
        }
      } else {
        // Ajout
        const response = await steinApi.addBureau(formData)
        if (response.success) {
          toast.success('Bureau ajouté', 'Succès')
          setFormData({ code: '', name: '' })
          // Recharger
          const loadResponse = await steinApi.getBureaux()
          if (loadResponse.success && loadResponse.data) {
            setBureaux(loadResponse.data)
          }
        }
      }
    } catch (error) {
      toast.error('Erreur lors de l\'opération', 'Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (code: string) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce bureau ?')) {
      try {
        const response = await steinApi.deleteBureau({ code })
        if (response.success) {
          toast.success('Bureau supprimé', 'Succès')
          // Recharger
          const loadResponse = await steinApi.getBureaux()
          if (loadResponse.success && loadResponse.data) {
            setBureaux(loadResponse.data)
          }
        }
      } catch (error) {
        toast.error('Erreur lors de la suppression', 'Erreur')
      }
    }
  }

  // ... reste du composant JSX
}
*/
