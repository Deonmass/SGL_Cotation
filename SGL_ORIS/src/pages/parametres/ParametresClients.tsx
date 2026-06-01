import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast, ToastContainer } from '../../components/Toast'
import { supabase } from '../../lib/supabase'

// Fonction pour générer un timestamp unique pour l'ID
const generateUniqueId = () => {
  return Date.now() + Math.floor(Math.random() * 1000)
}

interface Client {
  id: string;
  nom: string;
  pays_sige: string;
  adresse_facturation: string;
  statut: boolean;
  categorie: string;
}

interface Categorie {
  id: number;
  nom: string;
}

interface ContactPerson {
  id?: string;
  id_client: string;
  nom_complet: string;
  email: string;
  contact: string;
  fonction: string;
}

export default function ParametresClients() {
  const navigate = useNavigate()
  const toast = useToast()
  const [clients, setClients] = useState<Client[]>([])
  const [categories, setCategories] = useState<Categorie[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [refreshProgress, setRefreshProgress] = useState(0)
  const [showCategorieModal, setShowCategorieModal] = useState(false)
  const [categorieForm, setCategorieForm] = useState({ nom: '' })
  const [editingCategorieId, setEditingCategorieId] = useState<number | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [showFilterBlock, setShowFilterBlock] = useState(false)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; item: Client | null }>({ x: 0, y: 0, item: null })
  const [selectedRow, setSelectedRow] = useState<string | null>(null)
  const [showDetails, setShowDetails] = useState(false)
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [formData, setFormData] = useState({ name: '', pays_sige: '', adresse_facturation: '', statut: true, categorie: 'National' })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{show: boolean, id: string, name: string}>({show: false, id: '', name: ''})
  const [showFormModal, setShowFormModal] = useState(false)
  const [filterCategory, setFilterCategory] = useState<string>('')
  const [filterCountry, setFilterCountry] = useState<string>('')
  const [contacts, setContacts] = useState<ContactPerson[]>([])
  const [clientContacts, setClientContacts] = useState<ContactPerson[]>([])
  const [isFormLocked, setIsFormLocked] = useState(false)

  useEffect(() => {
    loadClients()
    loadCategories()
  }, [])

  const loadCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('clients_categorie')
        .select('*')
        .order('id', { ascending: true })
      
      if (error) {
        console.error('Erreur lors du chargement des catégories:', error)
        toast.error('Erreur lors du chargement des catégories', 'Erreur')
      } else {
        setCategories(data || [])
      }
    } catch (error) {
      console.error('Erreur lors du chargement des catégories:', error)
    }
  }

  const loadClients = async () => {
    try {
      setRefreshing(true)
      
      // Utilisation de Supabase pour charger les clients
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .order('nom', { ascending: true })
      
      if (error) {
        console.error('Erreur Supabase:', error)
        setClients([])
      } else {
        console.log('Clients chargés depuis Supabase:', data)
        setClients(data || [])
      }
        
    } catch (error) {
      console.error('Error lors du chargement des clients:', error)
      setClients([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const loadContacts = async (clientId: string) => {
    try {
      const { data, error } = await supabase
        .from('client_poc')
        .select('*')
        .eq('id_client', clientId)
        .order('nom_complet', { ascending: true })
      
      if (error) {
        console.error('Erreur chargement contacts POC:', error)
        setContacts([])
      } else {
        setContacts(data || [])
      }
    } catch (error) {
      console.error('Error lors du chargement des contacts POC:', error)
      setContacts([])
    }
  }
  // Filtrer et rechercher les clients
  const filteredClients = clients.filter(client => {
    const matchesSearch = client.nom.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategory = !filterCategory || client.categorie === filterCategory
    const matchesCountry = !filterCountry || client.pays_sige === filterCountry
    return matchesSearch && matchesCategory && matchesCountry
  })

  
  const saveContacts = async (clientId: string): Promise<boolean> => {
    try {
      // Supprimer tous les contacts existants pour ce client
      const { error: deleteError } = await supabase.from('client_poc').delete().eq('id_client', clientId)
      
      if (deleteError) {
        console.error('Erreur suppression contacts POC existants:', deleteError)
        return false
      }
      
      // Insérer les nouveaux contacts
      if (contacts.length > 0) {
        const contactsToInsert = contacts.map(c => ({
          nom_complet: c.nom_complet,
          email: c.email,
          contact: c.contact,
          fonction: c.fonction,
          id_client: clientId
        }))
        
        const { error: insertError } = await supabase.from('client_poc').insert(contactsToInsert)
        if (insertError) {
          console.error('Erreur insertion contacts POC:', insertError)
          return false
        }
      }
      
      return true
    } catch (error) {
      console.error('Error lors de la sauvegarde des contacts POC:', error)
      return false
    }
  }
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      if (editingId) {
        // Mise à jour d'un client existant
        const { error } = await supabase
          .from('clients')
          .update({
            nom: formData.name,
            pays_sige: formData.pays_sige,
            adresse_facturation: formData.adresse_facturation,
            statut: formData.statut,
            categorie: formData.categorie
          })
          .eq('id', editingId)
        
        if (error) {
          console.error('Erreur mise à jour Supabase:', error)
          toast.error('Erreur lors de la mise à jour du client', 'Erreur')
        } else {
          toast.success('Client mis à jour avec succès!', 'Succès')
          const clientId = editingId
          const contactsSaved = await saveContacts(clientId)
          if (!contactsSaved) {
            toast.error('Erreur lors de la sauvegarde des contacts POC', 'Erreur')
          }
          setFormData({ name: '', pays_sige: '', adresse_facturation: '', statut: true, categorie: 'National' })
          setEditingId(null)
          setShowFormModal(false)
          await loadClients()
        }
      } else {
        // Ajout d'un nouveau client - générer un ID manuellement si nécessaire
        const newClientId = generateUniqueId()
        
        // Essayer d'abord sans spécifier l'ID (auto increment)
        const { data, error: clientError } = await supabase
          .from('clients')
          .insert({
            nom: formData.name,
            pays_sige: formData.pays_sige,
            adresse_facturation: formData.adresse_facturation,
            statut: formData.statut,
            categorie: formData.categorie
          })
          .select()
          .single()
        
        if (clientError) {
          // Si l'auto increment ne fonctionne pas, essayer avec un ID manuel
          console.log('Auto increment échoué, essai avec ID manuel:', clientError)
          
          const { data: dataWithId, error: manualIdError } = await supabase
            .from('clients')
            .insert({
              id: newClientId,
              nom: formData.name,
              pays_sige: formData.pays_sige,
              adresse_facturation: formData.adresse_facturation,
              statut: formData.statut,
              categorie: formData.categorie
            })
            .select()
            .single()
          
          if (manualIdError) {
            console.error('Erreur insertion client avec ID manuel:', manualIdError)
            toast.error('Erreur lors de l\'ajout du client: ' + manualIdError.message, 'Erreur')
          } else if (dataWithId) {
            // Sauvegarder les contacts avec l'ID manuel
            let contactsSaveSuccess = true
            if (contacts.length > 0) {
              contactsSaveSuccess = await saveContacts(dataWithId.id)
              if (!contactsSaveSuccess) {
                toast.error('Erreur lors de la sauvegarde des contacts POC', 'Erreur')
              }
            }
            
            if (contactsSaveSuccess) {
              toast.success('Client ajouté avec succès!', 'Succès')
              setFormData({ name: '', pays_sige: '', adresse_facturation: '', statut: true, categorie: 'National' })
              setEditingId(null)
              setShowFormModal(false)
              await loadClients()
            }
          }
        } else if (data) {
          // Sauvegarder les contacts avec l'ID auto-généré
          let contactsSaveSuccess = true
          if (contacts.length > 0) {
            contactsSaveSuccess = await saveContacts(data.id)
            if (!contactsSaveSuccess) {
              toast.error('Erreur lors de la sauvegarde des contacts POC', 'Erreur')
            }
          }
          
          if (contactsSaveSuccess) {
            toast.success('Client ajouté avec succès!', 'Succès')
            setFormData({ name: '', pays_sige: '', adresse_facturation: '', statut: true, categorie: 'National' })
            setEditingId(null)
            setShowFormModal(false)
            await loadClients()
          }
        }
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur lors de l\'opération: ' + (error as Error).message, 'Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEdit = (client: any) => {
    setFormData({ 
      name: client.nom,
      pays_sige: client.pays_sige || '',
      adresse_facturation: client.adresse_facturation || '',
      statut: client.statut !== undefined ? client.statut : true,
      categorie: client.categorie || 'National'
    })
    setEditingId(client.id)
    loadContacts(client.id)
    setShowFormModal(true)
  }

  const handleDelete = (id: string, name: string) => {
    setDeleteConfirm({show: true, id, name})
  }

  const confirmDelete = async () => {
    try {
      const { error } = await supabase
        .from('clients')
        .delete()
        .eq('id', deleteConfirm.id)
      
      if (error) {
        console.error('Erreur suppression Supabase:', error)
        toast.error('Erreur lors de la suppression: ' + error.message, 'Erreur')
      } else {
        toast.success('Client supprimé avec succès!', 'Succès')
        await loadClients()
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Erreur lors de la suppression: ' + (error as Error).message, 'Erreur')
    } finally {
      setDeleteConfirm({show: false, id: '', name: ''})
    }
  }

  const cancelDelete = () => {
    setDeleteConfirm({show: false, id: '', name: ''})
  }

  // CRUD Catégories
  const handleAddCategorie = async () => {
    if (!categorieForm.nom.trim()) {
      toast.error('Le nom de la catégorie est requis', 'Erreur')
      return
    }

    try {
      const { error } = await supabase
        .from('clients_categorie')
        .insert({ nom: categorieForm.nom.trim() })

      if (error) {
        console.error('Erreur lors de l\'ajout de la catégorie:', error)
        toast.error('Erreur lors de l\'ajout de la catégorie', 'Erreur')
      } else {
        toast.success('Catégorie ajoutée avec succès', 'Succès')
        setCategorieForm({ nom: '' })
        loadCategories()
      }
    } catch (error) {
      console.error('Erreur lors de l\'ajout de la catégorie:', error)
      toast.error('Erreur lors de l\'ajout de la catégorie', 'Erreur')
    }
  }

  const handleUpdateCategorie = async () => {
    if (!categorieForm.nom.trim()) {
      toast.error('Le nom de la catégorie est requis', 'Erreur')
      return
    }

    try {
      const { error } = await supabase
        .from('clients_categorie')
        .update({ nom: categorieForm.nom.trim() })
        .eq('id', editingCategorieId!)

      if (error) {
        console.error('Erreur lors de la mise à jour de la catégorie:', error)
        toast.error('Erreur lors de la mise à jour de la catégorie', 'Erreur')
      } else {
        toast.success('Catégorie mise à jour avec succès', 'Succès')
        setCategorieForm({ nom: '' })
        setEditingCategorieId(null)
        loadCategories()
      }
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la catégorie:', error)
      toast.error('Erreur lors de la mise à jour de la catégorie', 'Erreur')
    }
  }

  const handleDeleteCategorie = async (id: number, nom: string) => {
    if (!window.confirm(`Êtes-vous sûr de vouloir supprimer la catégorie "${nom}" ?`)) {
      return
    }

    try {
      const { error } = await supabase
        .from('clients_categorie')
        .delete()
        .eq('id', id)

      if (error) {
        console.error('Erreur lors de la suppression de la catégorie:', error)
        toast.error('Erreur lors de la suppression de la catégorie', 'Erreur')
      } else {
        toast.success('Catégorie supprimée avec succès', 'Succès')
        loadCategories()
      }
    } catch (error) {
      console.error('Erreur lors de la suppression de la catégorie:', error)
      toast.error('Erreur lors de la suppression de la catégorie', 'Erreur')
    }
  }

  const handleEditCategorie = (categorie: Categorie) => {
    setCategorieForm({ nom: categorie.nom })
    setEditingCategorieId(categorie.id)
  }

  const handleCancelCategorie = () => {
    setCategorieForm({ nom: '' })
    setEditingCategorieId(null)
  }

  const handleCategorieSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingCategorieId) {
      handleUpdateCategorie()
    } else {
      handleAddCategorie()
    }
  }

  // Fonction pour obtenir le drapeau d'un pays
  const getCountryFlag = (country: string) => {
    // Debug: afficher le pays reçu
    console.log('Pays reçu:', country)
    
    const countryFlags: { [key: string]: string } = {
      'Afghanistan': '🇦🇫',
  'Albanie': '🇦🇱',
  'Algérie': '🇩🇿',
  'Andorre': '🇦🇩',
  'Antigua-et-Barbuda': '🇦🇬',
  'Argentine': '🇦🇷',
  'Arménie': '🇦🇲',
  'Autriche': '🇦🇹',
  'Azerbaïdjan': '🇦🇿',
  'Bhoutan': '🇧🇹',
  'Bosnie-Herzégovine': '🇧🇦',
  'Burundi': '🇧🇮',
  'Gabon': '🇬🇦',
  'Gambie': '🇬🇲',
  'Géorgie': '🇬🇪',
  'Grenade': '🇬🇩',
  'Liechtenstein': '🇱🇮',
  'Malaisie': '🇲🇾',
  'Maldives': '🇲🇻',
  'Mali': '🇲🇱',
  'Marshall': '🇲🇭',
  'Maurice': '🇲🇺',
  'Mauritanie': '🇲🇷',
  'Mongolie': '🇲🇳',
  'Monténégro': '🇲🇪',
  'Oman': '🇴🇲',
  'Ouganda': '🇺🇬',
  'Pays-Bas': '🇳🇱',
  'Saint-Marin': '🇸🇲',
  'Samoa': '🇼🇸',
  'Suriname': '🇸🇷',
  'Timor Oriental': '🇹🇱',
  'Turkménistan': '🇹🇲',
  'Tuvalu': '🇹🇻',
  'Ukraine': '🇺🇦',
  'Uruguay': '🇺🇾',
  'Vatican': '🇻🇦',
  'Venezuela': '🇻🇪',
      'Afrique du Sud': '🇿🇦',
      'Allemagne': '🇩🇪',
      'Angola': '🇦🇴',
      'Arabie Saoudite': '🇸🇦',
      'Australie': '🇦🇺',
      'Bahamas': '🇧🇸',
      'Bangladesh': '🇧🇩',
      'Barbade': '🇧🇧',
      'Belgique': '🇧🇪',
      'Belize': '🇧🇿',
      'Bénin': '🇧🇯',
      'Biélorussie': '🇧🇾',
      'Bolivie': '🇧🇴',
      'Botswana': '🇧🇼',
      'Brésil': '🇧🇷',
      'Brunei': '🇧🇳',
      'Bulgarie': '🇧🇬',
      'Burkina Faso': '🇧🇫',
      'Cambodge': '🇰🇭',
      'Cameroun': '🇨🇲',
      'Canada': '🇨🇦',
      'Cap-Vert': '🇨🇻',
      'Chili': '🇨🇱',
      'Chine': '🇨🇳',
      'Chypre': '🇨🇾',
      'Colombie': '🇨🇴',
      'Comores': '🇰🇲',
      'Congo': '🇨🇬',
      'Corée du Nord': '🇰🇵',
      'Corée du Sud': '🇰🇷',
      'Costa Rica': '🇨🇷',
      "Côte d'Ivoire": '🇨🇮',
      'Croatie': '🇭🇷',
      'Cuba': '🇨🇺',
      'Danemark': '🇩🇰',
      'Djibouti': '🇩🇯',
      'Dominique': '🇩🇲',
      'Égypte': '🇪🇬',
      'Émirats Arabes Unis': '🇦🇪',
      'Équateur': '🇪🇨',
      'Érythrée': '🇪🇷',
      'Espagne': '🇪🇸',
      'Estonie': '🇪🇪',
      'États-Unis': '🇺🇸',
      'Fidji': '🇫🇯',
      'Finlande': '🇫🇮',
      'France': '🇫🇷',
      'Ghana': '🇬🇭',
      'Grèce': '🇬🇷',
      'Guatemala': '🇬🇹',
      'Guinée': '🇬🇳',
      'Guinée-Bissau': '🇬🇼',
      'Guyane': '🇬🇾',
      'Haïti': '🇭🇹',
      'Honduras': '🇭🇳',
      'Hongrie': '🇭🇺',
      'Inde': '🇮🇳',
      'Indonésie': '🇮🇩',
      'Iran': '🇮🇷',
      'Irak': '🇮🇶',
      'Irlande': '🇮🇪',
      'Islande': '🇮🇸',
      'Israël': '🇮🇱',
      'Italie': '🇮🇹',
      'Jamaïque': '🇯🇲',
      'Japon': '🇯🇵',
      'Jordanie': '🇯🇴',
      'Kazakhstan': '🇰🇿',
      'Kenya': '🇰🇪',
      'Kirghizistan': '🇰🇾',
      'Koweït': '🇰🇼',
      'Laos': '🇱🇦',
      'Lettonie': '🇱🇻',
      'Liban': '🇱🇧',
      'Lesotho': '🇱🇸',
      'Libéria': '🇱🇷',
      'Libye': '🇱🇾',
      'Lituanie': '🇱🇹',
      'Luxembourg': '🇱🇺',
      'Macédoine': '🇲🇰',
      'Madagascar': '🇲🇬',
      'Malte': '🇲🇹',
      'Maroc': '🇲🇦',
      'Mexique': '🇲🇽',
      'Micronésie': '🇫🇲',
      'Moldavie': '🇲🇩',
      'Monaco': '🇲🇨',
      'Myanmar': '🇲🇲',
      'Namibie': '🇳🇦',
      'Nauru': '🇳🇷',
      'Népal': '🇳🇵',
      'Nicaragua': '🇳🇮',
      'Niger': '🇳🇪',
      'Nigéria': '🇳🇬',
      'Niue': '🇳🇺',
      'Norvège': '🇳🇴',
      'Nouvelle-Zélande': '🇳🇿',
      'Ouzbékistan': '🇺🇿',
      'Pakistan': '🇵🇰',
      'Palaos': '🇵🇼',
      'Panama': '🇵🇦',
      'Papouasie-Nouvelle-Guinée': '🇵🇬',
      'Paraguay': '🇵🇾',
      'Pérou': '🇵🇪',
      'Philippines': '🇵🇭',
      'Pologne': '🇵🇱',
      'Porto Rico': '🇵🇷',
      'Portugal': '🇵🇹',
      'Qatar': '🇶🇦',
      'Roumanie': '🇷🇴',
      'Royaume-Uni': '🇬🇧',
      'Russie': '🇷🇺',
      'Rwanda': '🇷🇼',
      'Saint-Christophe-et-Niévès': '🇰🇳',
      'Sainte-Lucie': '🇱🇨',
      'Saint-Vincent-et-les-Grenadines': '🇻🇨',
      'Sao Tomé-et-Principe': '🇸🇹',
      'Sénégal': '🇸🇳',
      'Serbie': '🇷🇸',
      'Seychelles': '🇸🇨',
      'Sierra Leone': '🇸🇱',
      'Singapour': '🇸🇬',
      'Slovaquie': '🇸🇰',
      'Slovénie': '🇸🇮',
      'Somalie': '🇸🇴',
      'Soudan': '🇸🇩',
      'Sri Lanka': '🇱🇰',
      'Suisse': '🇨🇭',
      'Suède': '🇸🇪',
      'Syrie': '🇸🇾',
      'Tadjikistan': '🇹🇯',
      'Tanzanie': '🇹🇿',
      'Thaïlande': '🇹🇭',
      'Togo': '🇹🇬',
      'Tonga': '🇹🇴',
      'Trinité-et-Tobago': '🇹🇹',
      'Tunisie': '🇹🇳',
      'Turquie': '🇹🇷',
      'Viêt Nam': '🇻🇳',
      'Yémen': '🇾🇪',
      'Zambie': '🇿🇲',
      'Zimbabwe': '🇿🇼',
      // Catégories spéciales
      'International': '🌍',
      'Local': '🏠',
      'Entreprise': '🏢',
      'Particulier': '👤',
      'Gouvernemental': '🏛️',
      'ONG': '🏢',
      'Aide Humanitaire': '🤝',
      'Transitaire': '🚚',
      'Compagnie Maritime': '⚓',
      'Agence de developpement': '🏢',
      'Transport et logistique': '🚛',
      'Organisations Internationales': '🌍',
      'National': '🇺🇸',
      'Autre': '🏳'
    }
    
    return countryFlags[country] || '🌍'
  }

  // Fonctions utilitaires
  const handleContextMenu = (e: React.MouseEvent, item: Client) => {
    e.preventDefault()
    setSelectedRow(item.id)
    setContextMenu({ x: e.clientX, y: e.clientY, item })
  }

  const handleRowClick = async (client: Client) => {
    setSelectedClient(client)
    setShowDetails(true)
    // Charger les contacts du client sélectionné
    await loadClientContacts(client.id)
  }

  const loadClientContacts = async (clientId: string) => {
    try {
      const { data, error } = await supabase
        .from('client_poc')
        .select('*')
        .eq('id_client', clientId)
        .order('nom_complet', { ascending: true })
      
      if (error) {
        console.error('Erreur chargement contacts client:', error)
        setClientContacts([])
      } else {
        setClientContacts(data || [])
      }
    } catch (error) {
      console.error('Error lors du chargement des contacts client:', error)
      setClientContacts([])
    }
  }

  const handleContextMenuAction = (action: string, item: Client) => {
    switch (action) {
      case 'visualiser':
        handleRowClick(item)
        break
      case 'modifier':
        handleEdit(item)
        break
      case 'supprimer':
        handleDelete(item.id, item.nom)
        break
    }
    setContextMenu({ x: 0, y: 0, item: null })
    setSelectedRow(null)
  }

  const handleSearch = (term: string) => {
    setSearchTerm(term)
  }

  const handleClearSearch = () => {
    setSearchTerm('')
  }

  const handleRefresh = () => {
    setIsRefreshing(true)
    setRefreshProgress(0)
    
    // Simulation de progression
    const progressInterval = setInterval(() => {
      setRefreshProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval)
          return 100
        }
        return prev + 20
      })
    }, 300)
    
    // Simulation de chargement des données
    setTimeout(() => {
      setIsRefreshing(false)
      setRefreshProgress(0)
      loadClients()
      console.log('Données actualisées')
    }, 2000)
  }

  const handleExportExcel = () => {
    // Logique d'exportation Excel
    console.log('Exportation vers Excel en cours...')
  }

  const handleFilterClick = (e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation()
    }
    setShowFilterBlock(!showFilterBlock)
  }

  const handleClickOutside = () => {
    setContextMenu({ x: 0, y: 0, item: null })
    setSelectedRow(null)
  }

  useEffect(() => {
    const handleGlobalClick = (event: MouseEvent) => {
      if (contextMenu.item) {
        handleClickOutside()
      }
    }

    document.addEventListener('click', handleGlobalClick)
    return () => {
      document.removeEventListener('click', handleGlobalClick)
    }
  }, [contextMenu.item])

  return (
    <>
      <style>{`
        .parametres-clients {
          padding: 0;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }
        
        .progress-bar-container {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 3px;
          background-color: rgba(220, 53, 69, 0.1);
          z-index: 9999;
        }
        
        .progress-bar {
          height: 100%;
          background: linear-gradient(90deg, #dc3545 0%, #ff6b6b 100%);
          transition: width 0.3s ease;
          box-shadow: 0 0 4px rgba(220, 53, 69, 0.5);
        }
        
        .page-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
          padding: 15px 20px;
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        
        .page-header > div {
          display: flex;
          align-items: center;
          gap: 15px;
          margin: 0;
        }
        
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 20px;
          margin-bottom: 30px;
          padding: 0 20px;
        }
        
        .stat-card {
          background: white;
          padding: 20px;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          border-left: 4px solid #007bff;
        }
        
        .stat-card.success {
          border-left-color: #28a745;
        }
        
        .stat-card.warning {
          border-left-color: #ffc107;
        }
        
        .stat-card.danger {
          border-left-color: #dc3545;
        }
        
        .stat-value {
          font-size: 24px;
          font-weight: bold;
          margin-bottom: 5px;
        }
        
        .stat-label {
          color: #666;
          font-size: 14px;
        }
        
        .table-container {
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          overflow: hidden;
          margin: 0 20px;
        }
        
        .data-table {
          width: 100%;
          border-collapse: collapse;
        }
        
        .data-table th {
          background: #f8f9fa;
          padding: 12px;
          text-align: left;
          font-weight: 600;
          color: #333;
          border-bottom: 2px solid #dee2e6;
        }
        
        .data-table td {
          padding: 12px;
          border-bottom: 1px solid #dee2e6;
        }
        
        .data-table tr:hover {
          background: #f8f9fa;
          transform: translateY(-1px);
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          transition: all 0.2s ease;
        }
        
        .data-table tr.selected {
          background: #e9ecef !important;
        }
        
        .status-badge {
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: 600;
          color: white;
        }
        
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0,0,0,0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 0 20px;
        }
        
        .modal-content {
          background: white;
          padding: 0;
          border-radius: 12px;
          max-width: 800px;
          width: 90%;
          max-height: 95vh;
          overflow: hidden;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        }
        
        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
        }
        
        .modal-close {
          background: none;
          border: none;
          font-size: 24px;
          cursor: pointer;
          color: #666;
        }
        
        .detail-row {
          display: flex;
          justify-content: space-between;
          padding: 10px 0;
          border-bottom: 1px solid #eee;
        }
        
        .detail-label {
          font-weight: 600;
          color: #333;
        }
        
        .detail-value {
          color: #666;
        }
        
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes slideDown {
          from { opacity: 0; max-height: 0; transform: translateY(-20px); }
          to { opacity: 1; max-height: 500px; transform: translateY(0); }
        }
        
        @keyframes slideUp {
          from { opacity: 1; max-height: 500px; transform: translateY(0); }
          to { opacity: 0; max-height: 0; transform: translateY(-20px); }
        }
        
        .fade-in {
          animation: fadeIn 0.3s ease-in-out;
        }
        
        .filter-block-enter {
          animation: slideDown 0.4s ease-out forwards;
        }
        
        .filter-block-exit {
          animation: slideUp 0.3s ease-in forwards;
        }
      `}</style>

      <div className="parametres-clients">
        {/* Barre de progression */}
        {isRefreshing && (
          <div className="progress-bar-container">
            <div 
              className="progress-bar"
              style={{ width: `${refreshProgress}%` }}
            ></div>
          </div>
        )}

        {/* En-tête de page sans margin */}
        <div className="page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <i className="nav-icon fas fa-building" style={{ fontSize: '20px', color: '#000', fontWeight: 'normal' }}></i>
            <h1 style={{ margin: 0, color: '#333', fontSize: '20px', fontWeight: 'normal' }}>
              Paramètres des Clients
            </h1>
          </div>
          
          {/* Icônes d'action à droite */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Recherche */}
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                placeholder="Rechercher..."
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                style={{
                  padding: '8px 12px 8px 35px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '14px',
                  width: searchFocused ? '280px' : '200px',
                  outline: 'none',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  boxShadow: searchFocused ? '0 0 0 2px rgba(0, 123, 255, 0.25)' : 'none'
                }}
              />
              <i 
                className="fas fa-search" 
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: searchFocused ? '#007bff' : '#666',
                  fontSize: '14px',
                  transition: 'color 0.3s ease'
                }}
              ></i>
              {searchTerm && (
                <button
                  onClick={handleClearSearch}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#f8f9fa'
                    e.currentTarget.style.color = '#dc3545'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent'
                    e.currentTarget.style.color = '#666'
                  }}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#666',
                    fontSize: '12px',
                    padding: '2px',
                    borderRadius: '2px',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <i className="fas fa-times"></i>
                </button>
              )}
            </div>
            
            {/* Refresh */}
            <button
              onClick={handleRefresh}
              style={{
                background: 'white',
                border: '1px solid #ddd',
                borderRadius: '4px',
                padding: '8px 12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '14px',
                color: '#666',
                transition: 'all 0.3s ease',
                transform: 'scale(1)',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)'
                e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.2)'
                e.currentTarget.style.background = 'linear-gradient(135deg, #007bff 0%, #0056b3 100%)'
                e.currentTarget.style.color = 'white'
                e.currentTarget.style.borderColor = '#007bff'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)'
                e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)'
                e.currentTarget.style.background = 'white'
                e.currentTarget.style.color = '#666'
                e.currentTarget.style.borderColor = '#ddd'
              }}
            >
              <i className="fas fa-sync-alt"></i>
              <span>Actualiser</span>
            </button>
            
            {/* Export Excel */}
            <button
              onClick={handleExportExcel}
              style={{
                background: 'white',
                border: '1px solid #ddd',
                borderRadius: '4px',
                padding: '8px 12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '14px',
                color: '#666',
                transition: 'all 0.3s ease',
                transform: 'scale(1)',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)'
                e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.2)'
                e.currentTarget.style.background = 'linear-gradient(135deg, #28a745 0%, #1e7e34 100%)'
                e.currentTarget.style.color = 'white'
                e.currentTarget.style.borderColor = '#28a745'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)'
                e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)'
                e.currentTarget.style.background = 'white'
                e.currentTarget.style.color = '#666'
                e.currentTarget.style.borderColor = '#ddd'
              }}
            >
              <i className="fas fa-file-excel"></i>
              <span>Exporter</span>
            </button>
            
            {/* Filtres */}
            <button
              onClick={handleFilterClick}
              style={{
                background: 'white',
                border: '1px solid #ddd',
                borderRadius: '4px',
                padding: '8px 12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '14px',
                color: '#666',
                transition: 'all 0.3s ease',
                transform: 'scale(1)',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)'
                e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.2)'
                e.currentTarget.style.background = 'linear-gradient(135deg, #dc3545 0%, #c82333 100%)'
                e.currentTarget.style.color = 'white'
                e.currentTarget.style.borderColor = '#dc3545'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)'
                e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)'
                e.currentTarget.style.background = 'white'
                e.currentTarget.style.color = '#666'
                e.currentTarget.style.borderColor = '#ddd'
              }}
            >
              <i className="fas fa-filter"></i>
              <span>Filtres</span>
            </button>
            
            {/* Ajouter Client */}
            <button
              onClick={() => setShowFormModal(true)}
              style={{
                background: 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                padding: '8px 12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '14px',
                fontWeight: '600',
                transition: 'all 0.3s ease',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)'
                e.currentTarget.style.boxShadow = '0 4px 8px rgba(40, 167, 69, 0.3)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)'
                e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)'
              }}
            >
              <i className="fas fa-plus"></i>
              <span>Ajouter Client</span>
            </button>
            <button
              onClick={() => setShowCategorieModal(true)}
              style={{
                background: 'linear-gradient(135deg, #007bff 0%, #0056b3 100%)',
                border: 'none',
                borderRadius: '4px',
                padding: '8px 12px',
                cursor: 'pointer',
                color: 'white',
                fontSize: '14px',
                fontWeight: '600',
                transition: 'all 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)'
                e.currentTarget.style.boxShadow = '0 4px 8px rgba(0, 123, 255, 0.3)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)'
                e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)'
              }}
            >
              <i className="fas fa-tags"></i>
              <span>Gérer les catégories</span>
            </button>
                  
          </div>
        </div>

        {/* Bloc de filtres au-dessus du contenu */}
        {showFilterBlock && (
          <div style={{ padding: '0 20px', paddingBottom: '20px' }}>
            <div 
              className={showFilterBlock ? 'filter-block-enter' : 'filter-block-exit'}
              style={{
                background: 'white',
                borderRadius: '8px',
                padding: '20px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                marginBottom: '20px'
              }}
            >
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '15px',
                marginBottom: '15px'
              }}>
                <i className="fas fa-filter" style={{ color: '#dc3545', fontSize: '16px' }}></i>
                <h3 style={{ margin: 0, fontSize: '16px', color: '#333', fontWeight: '600' }}>
                  Filtres rapides
                </h3>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px', color: '#555' }}>
                    Catégorie
                  </label>
                  <select
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">Toutes les catégories</option>
                    <option value="National">National</option>
                    <option value="International">International</option>
                  </select>
                </div>
                
                <div>
                  <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px', color: '#555' }}>
                    Pays
                  </label>
                  <select
                    value={filterCountry}
                    onChange={(e) => setFilterCountry(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '14px'
                    }}
                  >
                    <option value="">Tous les pays</option>
                    {Array.from(new Set(clients.map(c => c.pays_sige).filter(Boolean))).map(country => (
                      <option key={country} value={country}>{country}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Statistiques */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value">{clients.length}</div>
            <div className="stat-label">Total Clients</div>
          </div>
          <div className="stat-card success">
            <div className="stat-value">{clients.filter(c => c.categorie === 'International').length}</div>
            <div className="stat-label">Client International</div>
          </div>
          <div className="stat-card warning">
            <div className="stat-value">{clients.filter(c => c.categorie === 'National').length}</div>
            <div className="stat-label">Client National</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{clients.filter(c => {
              const createdAt = new Date(c.created_at || '')
              const currentMonth = new Date().getMonth()
              const currentYear = new Date().getFullYear()
              return createdAt.getMonth() === currentMonth && createdAt.getFullYear() === currentYear
            }).length}</div>
            <div className="stat-label">Nouveaux ce mois</div>
          </div>
          <div className="stat-card success">
            <div className="stat-value">
              <div style={{ fontSize: '18px', marginBottom: '5px' }}>
                {clients.filter(c => c.statut === true).length}
              </div>
              <div style={{ fontSize: '12px', color: '#666' }}>Actifs</div>
              <div style={{ fontSize: '12px', color: '#dc3545', marginTop: '2px' }}>
                {clients.filter(c => c.statut === false).length} Inactifs
              </div>
            </div>
            <div className="stat-label">Statut</div>
          </div>
        </div>


        {/* Tableau des clients */}
        <div className="stats-grid" style={{ overflowX: 'hidden',padding :'20px', marginRight: '20px', marginLeft:'20px', background:'white' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Nom</th>
                <th>Pays</th>
                <th>Adresse Facturation</th>
                <th>Statut</th>
                <th>Catégorie</th>
              </tr>
            </thead>
            <tbody>
              {filteredClients.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '40px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '15px' }}>
                    <i className="fas fa-users" style={{ fontSize: '48px', color: '#6c757d' }}></i>
                    <div style={{ fontSize: '16px', color: '#6c757d', fontWeight: '500' }}>
                      Aucun client enregistré
                    </div>
                    <div style={{ fontSize: '14px', color: '#adb5bd' }}>
                      {searchTerm ? 'Aucun client ne correspond à votre recherche' : 'Commencez par ajouter votre premier client'}
                    </div>
                    {!searchTerm && (
                      <button
                        onClick={() => setShowFormModal(true)}
                        style={{
                          padding: '10px 20px',
                          background: 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
                          border: 'none',
                          borderRadius: '6px',
                          color: 'white',
                          fontSize: '14px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          transition: 'all 0.3s ease'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = 'scale(1.05)'
                          e.currentTarget.style.boxShadow = '0 4px 8px rgba(40, 167, 69, 0.3)'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = 'scale(1)'
                          e.currentTarget.style.boxShadow = 'none'
                        }}
                      >
                        <i className="fas fa-plus"></i>
                        Ajouter un client
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              filteredClients.map((client) => (
                <tr 
                  key={client.id}
                  className={selectedRow === client.id ? 'selected' : ''}
                  onContextMenu={(e) => handleContextMenu(e, client)}
                  style={{ cursor: 'context-menu' }}
                >
                  <td>{client.id}</td>
                  <td>{client.nom}</td>
                  <td>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '16px' }}>{getCountryFlag(client.pays_sige)}</span>
                    {client.pays_sige || '-'}
                  </span>
                </td>
                  <td>{client.adresse_facturation || '-'}</td>
                  <td>
                    <span style={{
                      padding: '4px 8px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      backgroundColor: client.statut ? '#28a745' : '#dc3545',
                      color: 'white'
                    }}>
                      {client.statut ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                  <td>{client.categorie || '-'}</td>
                </tr>
              ))
            )}
            </tbody>
          </table>
        </div>

        {/* Menu contextuel */}
        {contextMenu.item && (
          <div 
            className="context-menu"
            style={{ 
              left: contextMenu.x,
              top: contextMenu.y
            }}
          >
            <div style={{ padding: '8px', fontWeight: 'bold', borderBottom: '1px solid #e9ecef', marginBottom: '8px' }}>
              {contextMenu.item.nom}
            </div>
            <div
              className="context-menu-item"
              onClick={() => handleContextMenuAction('visualiser', contextMenu.item!)}
            >
              <i className="fas fa-eye"></i>
              Visualiser
            </div>
            <div
              className="context-menu-item"
              onClick={() => handleContextMenuAction('modifier', contextMenu.item!)}
            >
              <i className="fas fa-edit"></i>
              Modifier
            </div>
            <div
              className="context-menu-item"
              onClick={() => handleContextMenuAction('supprimer', contextMenu.item!)}
              style={{ color: '#dc3545' }}
            >
              <i className="fas fa-trash"></i>
              Supprimer
            </div>
          </div>
        )}

        {/* Modal de formulaire d'ajout/modification */}
        {showFormModal && (
          <div className="modal-overlay">
            <div className="modal-content" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
              <div className="modal-header" style={{ padding: '20px', borderBottom: '1px solid #dee2e6', background: 'linear-gradient(135deg, #ffffff 0%, #d3d3d4 100%)', position: 'sticky', top: '0', zIndex: '10' }}>
                <h2 style={{ margin: 0, fontSize: '18px', color: 'black', fontWeight: 'bold' }}>
                  {editingId ? 'Modifier le Client' : 'Ajouter un Client'}
                </h2>
                <button 
                  className="modal-close"
                  onClick={() => {
                    setShowFormModal(false)
                    setEditingId(null)
                  }}
                  style={{ color: 'white', fontSize: '24px', background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  ×
                </button>
              </div>
              <form onSubmit={handleSubmit} style={{ padding: '20px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '15px', marginBottom: '15px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px', color: '#555', fontWeight: 'bold' }}>
                      Nom du client *
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                      placeholder="Entrez le nom du client"
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '14px'
                      }}
                    />
                  </div>
                </div>
                
                <div style={{ marginBottom: '15px' }}>
                  <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px', color: '#555', fontWeight: 'bold' }}>
                    Adresse Facturation
                  </label>
                  <textarea
                    value={formData.adresse_facturation}
                    onChange={(e) => setFormData({ ...formData, adresse_facturation: e.target.value })}
                    rows={3}
                    placeholder="Entrez l'adresse de facturation"
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '14px',
                      resize: 'vertical'
                    }}
                  />
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '15px', marginBottom: '20px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px', color: '#555', fontWeight: 'bold' }}>
                      Pays Siège
                    </label>
                    <input
                      type="text"
                      value={formData.pays_sige}
                      onChange={(e) => setFormData({ ...formData, pays_sige: e.target.value })}
                      placeholder="Tapez pour rechercher un pays..."
                      list="pays-list"
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '14px'
                      }}
                    />
                    <datalist id="pays-list">
                      <option value="Afghanistan" />
                      <option value="Afrique du Sud" />
                      <option value="Albanie" />
                      <option value="Algérie" />
                      <option value="Allemagne" />
                      <option value="Andorre" />
                      <option value="Angola" />
                      <option value="Antigua-et-Barbuda" />
                      <option value="Arabie Saoudite" />
                      <option value="Argentine" />
                      <option value="Arménie" />
                      <option value="Australie" />
                      <option value="Autriche" />
                      <option value="Azerbaïdjan" />
                      <option value="Bahamas" />
                      <option value="Bangladesh" />
                      <option value="Barbade" />
                      <option value="Belgique" />
                      <option value="Belize" />
                      <option value="Bénin" />
                      <option value="Bhoutan" />
                      <option value="Biélorussie" />
                      <option value="Bolivie" />
                      <option value="Bosnie-Herzégovine" />
                      <option value="Botswana" />
                      <option value="Brésil" />
                      <option value="Brunei" />
                      <option value="Bulgarie" />
                      <option value="Burkina Faso" />
                      <option value="Burundi" />
                      <option value="Cambodge" />
                      <option value="Cameroun" />
                      <option value="Canada" />
                      <option value="Cap-Vert" />
                      <option value="Chili" />
                      <option value="Chine" />
                      <option value="Chypre" />
                      <option value="Colombie" />
                      <option value="Comores" />
                      <option value="Congo-Brazzaville" />
                      <option value="Congo-Kinshasa (RDC)" />
                      <option value="Corée du Nord" />
                      <option value="Corée du Sud" />
                      <option value="Costa Rica" />
                      <option value="Côte d'Ivoire" />
                      <option value="Croatie" />
                      <option value="Cuba" />
                      <option value="Danemark" />
                      <option value="Djibouti" />
                      <option value="Dominique" />
                      <option value="Égypte" />
                      <option value="Émirats Arabes Unis" />
                      <option value="Équateur" />
                      <option value="Érythrée" />
                      <option value="Espagne" />
                      <option value="Estonie" />
                      <option value="États-Unis" />
                      <option value="Ethiopie" />
                      <option value="Fidji" />
                      <option value="Finlande" />
                      <option value="France" />
                      <option value="Gabon" />
                      <option value="Gambie" />
                      <option value="Géorgie" />
                      <option value="Ghana" />
                      <option value="Grèce" />
                      <option value="Grenade" />
                      <option value="Guatemala" />
                      <option value="Guinée" />
                      <option value="Guinée-Bissau" />
                      <option value="Guinée équatoriale" />
                      <option value="Guyana" />
                      <option value="Haïti" />
                      <option value="Honduras" />
                      <option value="Hongrie" />
                      <option value="Inde" />
                      <option value="Indonésie" />
                      <option value="Iran" />
                      <option value="Iraq" />
                      <option value="Irlande" />
                      <option value="Islande" />
                      <option value="Israël" />
                      <option value="Italie" />
                      <option value="Jamaïque" />
                      <option value="Japon" />
                      <option value="Jordanie" />
                      <option value="Kazakhstan" />
                      <option value="Kenya" />
                      <option value="Kirghizistan" />
                      <option value="Kiribati" />
                      <option value="Koweït" />
                      <option value="Laos" />
                      <option value="Lesotho" />
                      <option value="Lettonie" />
                      <option value="Liban" />
                      <option value="Liberia" />
                      <option value="Libye" />
                      <option value="Liechtenstein" />
                      <option value="Lituanie" />
                      <option value="Luxembourg" />
                      <option value="Macédoine du Nord" />
                      <option value="Madagascar" />
                      <option value="Malaisie" />
                      <option value="Malawi" />
                      <option value="Maldives" />
                      <option value="Mali" />
                      <option value="Malte" />
                      <option value="Maroc" />
                      <option value="Marshall" />
                      <option value="Maurice" />
                      <option value="Mauritanie" />
                      <option value="Mexique" />
                      <option value="Micronésie" />
                      <option value="Moldavie" />
                      <option value="Monaco" />
                      <option value="Mongolie" />
                      <option value="Monténégro" />
                      <option value="Mozambique" />
                      <option value="Myanmar" />
                      <option value="Namibie" />
                      <option value="Nauru" />
                      <option value="Népal" />
                      <option value="Nicaragua" />
                      <option value="Niger" />
                      <option value="Nigeria" />
                      <option value="Niue" />
                      <option value="Norvège" />
                      <option value="Nouvelle-Zélande" />
                      <option value="Oman" />
                      <option value="Ouganda" />
                      <option value="Ouzbékistan" />
                      <option value="Pakistan" />
                      <option value="Palaos" />
                      <option value="Palestine" />
                      <option value="Panama" />
                      <option value="Papouasie-Nouvelle-Guinée" />
                      <option value="Paraguay" />
                      <option value="Pays-Bas" />
                      <option value="Pérou" />
                      <option value="Philippines" />
                      <option value="Pologne" />
                      <option value="Portugal" />
                      <option value="Qatar" />
                      <option value="Roumanie" />
                      <option value="Royaume-Uni" />
                      <option value="Russie" />
                      <option value="Rwanda" />
                      <option value="Saint-Christophe-et-Niévès" />
                      <option value="Sainte-Lucie" />
                      <option value="Saint-Marin" />
                      <option value="Saint-Vincent-et-les Grenadines" />
                      <option value="Salomon" />
                      <option value="Salvador" />
                      <option value="Samoa" />
                      <option value="Sao Tomé-et-Principe" />
                      <option value="Sénégal" />
                      <option value="Serbie" />
                      <option value="Seychelles" />
                      <option value="Sierra Leone" />
                      <option value="Singapour" />
                      <option value="Slovaquie" />
                      <option value="Slovénie" />
                      <option value="Somalie" />
                      <option value="Soudan" />
                      <option value="Soudan du Sud" />
                      <option value="Sri Lanka" />
                      <option value="Suède" />
                      <option value="Suisse" />
                      <option value="Suriname" />
                      <option value="Swaziland" />
                      <option value="Syrie" />
                      <option value="Tadjikistan" />
                      <option value="Tanzanie" />
                      <option value="Tchad" />
                      <option value="Thaïlande" />
                      <option value="Togo" />
                      <option value="Tonga" />
                      <option value="Trinité-et-Tobago" />
                      <option value="Tunisie" />
                      <option value="Turkménistan" />
                      <option value="Turquie" />
                      <option value="Tuvalu" />
                      <option value="Ukraine" />
                      <option value="Uruguay" />
                      <option value="Vanuatu" />
                      <option value="Vatican" />
                      <option value="Venezuela" />
                      <option value="Viêt Nam" />
                      <option value="Yémen" />
                      <option value="Zambie" />
                      <option value="Zimbabwe" />
                    </datalist>
                  </div>
                  
                  <div>
                    <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px', color: '#555', fontWeight: 'bold' }}>
                      Statut
                    </label>
                    <select
                      value={formData.statut.toString()}
                      onChange={(e) => setFormData({ ...formData, statut: e.target.value === 'true' })}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '14px'
                      }}
                    >
                      <option value="true">Actif</option>
                      <option value="false">Inactif</option>
                    </select>
                  </div>
                  
                  <div>
                    <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px', color: '#555', fontWeight: 'bold' }}>
                      Catégorie
                    </label>
                    <select
                      value={formData.categorie}
                      onChange={(e) => setFormData({ ...formData, categorie: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '14px'
                      }}
                    >
                      <option value="">Sélectionner une catégorie</option>
                      {categories.map((categorie) => (
                        <option key={categorie.id} value={categorie.nom}>
                          {categorie.nom}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                
                {/* Section Personnes de Contact - Tableau éditable */}
                <div style={{ marginBottom: '20px' }}>
                  <div style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center',
                    marginBottom: '15px',
                    paddingBottom: '10px',
                    borderBottom: '2px solid #e9ecef'
                  }}>
                    <h4 style={{ margin: 0, fontSize: '16px', color: '#495057', fontWeight: 'bold' }}>
                      Personnes de Contact
                    </h4>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      <span style={{ fontSize: '12px', color: '#6c757d' }}>
                        {contacts.length} contact(s)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const newContact: ContactPerson = {
                            id: Date.now(),
                            nom_complet: '',
                            email: '',
                            contact: '',
                            fonction: ''
                          }
                          setContacts([...contacts, newContact])
                        }}
                        style={{
                          padding: '6px 12px',
                          border: 'none',
                          borderRadius: '3px',
                          background: '#28a745',
                          color: 'white',
                          cursor: 'pointer',
                          fontSize: '12px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                      >
                        <i className="fas fa-plus"></i>
                        Ajouter une ligne
                      </button>
                    </div>
                  </div>
                  
                  {/* Tableau éditable des contacts */}
                  <div style={{ 
                    border: '1px solid #dee2e6', 
                    borderRadius: '4px', 
                    overflow: 'hidden' 
                  }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#e9ecef' }}>
                          <th style={{ padding: '10px', textAlign: 'left', fontSize: '13px', fontWeight: 'bold', color: '#495057' }}>Nom complet</th>
                          <th style={{ padding: '10px', textAlign: 'left', fontSize: '13px', fontWeight: 'bold', color: '#495057' }}>Email</th>
                          <th style={{ padding: '10px', textAlign: 'left', fontSize: '13px', fontWeight: 'bold', color: '#495057' }}>Téléphone</th>
                          <th style={{ padding: '10px', textAlign: 'left', fontSize: '13px', fontWeight: 'bold', color: '#495057' }}>Fonction</th>
                          <th style={{ padding: '10px', textAlign: 'center', fontSize: '13px', fontWeight: 'bold', color: '#495057' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {contacts.map((contact, index) => (
                          <tr key={contact.id} style={{ borderBottom: '1px solid #dee2e6', backgroundColor: index % 2 === 0 ? '#ffffff' : '#f8f9fa' }}>
                            <td style={{ padding: '8px' }}>
                              <input
                                type="text"
                                value={contact.nom_complet}
                                onChange={(e) => {
                                  const updatedContacts = [...contacts]
                                  updatedContacts[index] = { ...contact, nom_complet: e.target.value }
                                  setContacts(updatedContacts)
                                }}
                                placeholder="Nom complet"
                                style={{
                                  width: '100%',
                                  padding: '6px 8px',
                                  border: '1px solid #ddd',
                                  borderRadius: '3px',
                                  fontSize: '12px',
                                  backgroundColor: contact.nom_complet === '' ? '#fff3cd' : 'white'
                                }}
                              />
                            </td>
                            <td style={{ padding: '8px' }}>
                              <input
                                type="email"
                                value={contact.email}
                                onChange={(e) => {
                                  const updatedContacts = [...contacts]
                                  updatedContacts[index] = { ...contact, email: e.target.value }
                                  setContacts(updatedContacts)
                                }}
                                placeholder="Email"
                                style={{
                                  width: '100%',
                                  padding: '6px 8px',
                                  border: '1px solid #ddd',
                                  borderRadius: '3px',
                                  fontSize: '12px',
                                  backgroundColor: contact.email === '' ? '#fff3cd' : 'white'
                                }}
                              />
                            </td>
                            <td style={{ padding: '8px' }}>
                              <input
                                type="text"
                                value={contact.contact}
                                onChange={(e) => {
                                  const updatedContacts = [...contacts]
                                  updatedContacts[index] = { ...contact, contact: e.target.value }
                                  setContacts(updatedContacts)
                                }}
                                placeholder="Téléphone"
                                style={{
                                  width: '100%',
                                  padding: '6px 8px',
                                  border: '1px solid #ddd',
                                  borderRadius: '3px',
                                  fontSize: '12px'
                                }}
                              />
                            </td>
                            <td style={{ padding: '8px' }}>
                              <input
                                type="text"
                                value={contact.fonction}
                                onChange={(e) => {
                                  const updatedContacts = [...contacts]
                                  updatedContacts[index] = { ...contact, fonction: e.target.value }
                                  setContacts(updatedContacts)
                                }}
                                placeholder="Fonction"
                                style={{
                                  width: '100%',
                                  padding: '6px 8px',
                                  border: '1px solid #ddd',
                                  borderRadius: '3px',
                                  fontSize: '12px'
                                }}
                              />
                            </td>
                            <td style={{ padding: '8px', textAlign: 'center' }}>
                              <button
                                onClick={() => {
                                  if (contact.nom_complet === '' || contact.email === '') {
                                    return
                                  }
                                  setContacts(contacts.filter((_, i) => i !== index))
                                }}
                                style={{
                                  padding: '4px 8px',
                                  border: 'none',
                                  borderRadius: '3px',
                                  background: '#dc3545',
                                  color: 'white',
                                  cursor: 'pointer',
                                  fontSize: '11px',
                                  transition: 'all 0.2s ease'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.background = '#c82333'
                                  e.currentTarget.style.transform = 'scale(1.05)'
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.background = '#dc3545'
                                  e.currentTarget.style.transform = 'scale(1)'
                                }}
                                title="Supprimer cette ligne"
                              >
                                <i className="fas fa-trash"></i>
                              </button>
                            </td>
                          </tr>
                        ))}
                        {contacts.length === 0 && (
                          <tr>
                            <td colSpan={5} style={{ 
                              padding: '20px', 
                              textAlign: 'center', 
                              color: '#6c757d', 
                              fontSize: '13px',
                              fontStyle: 'italic'
                            }}>
                              Aucun contact ajouté. Cliquez sur "Ajouter une ligne" pour commencer.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  
                  {contacts.length > 0 && (
                    <div style={{ 
                      marginTop: '10px', 
                      padding: '10px', 
                      backgroundColor: '#f8f9fa', 
                      borderRadius: '4px',
                      fontSize: '12px',
                      color: '#6c757d'
                    }}>
                      <i className="fas fa-info-circle"></i> Les champs avec fond jaune sont obligatoires (Nom complet et Email).
                    </div>
                  )}
                </div>
                
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowFormModal(false)
                      setEditingId(null)
                    }}
                    style={{
                      padding: '10px 20px',
                      border: 'none',
                      borderRadius: '4px',
                      background: 'linear-gradient(135deg, #6c757d 0%, #5a6268 100%)',
                      color: 'white',
                      cursor: 'pointer',
                      fontWeight: 'bold',
                      transition: 'all 0.3s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'scale(1.05)'
                      e.currentTarget.style.boxShadow = '0 4px 8px rgba(108, 117, 125, 0.3)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'scale(1)'
                      e.currentTarget.style.boxShadow = 'none'
                    }}
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{
                      padding: '10px 20px',
                      border: 'none',
                      borderRadius: '4px',
                      background: submitting ? 'linear-gradient(135deg, #6c757d 0%, #5a6268 100%)' : 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
                      color: 'white',
                      cursor: submitting ? 'not-allowed' : 'pointer',
                      fontWeight: 'bold',
                      transition: 'all 0.3s ease'
                    }}
                    onMouseEnter={(e) => {
                      if (!submitting) {
                        e.currentTarget.style.transform = 'scale(1.05)'
                        e.currentTarget.style.boxShadow = '0 4px 8px rgba(40, 167, 69, 0.3)'
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'scale(1)'
                      e.currentTarget.style.boxShadow = 'none'
                    }}
                  >
                    {submitting ? 'En cours...' : (editingId ? 'Modifier' : 'Ajouter')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal de détails */}
        {showDetails && selectedClient && (
          <div className="modal-overlay">
            <div className="modal-content" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
              <div className="modal-header" style={{ padding: '20px', borderBottom: '1px solid #dee2e6', background: 'white', position: 'sticky', top: '0', zIndex: '10' }}>
                <h2 style={{ margin: 0, fontSize: '18px', color: 'black', fontWeight: 'bold' }}>Détails du Client</h2>
                <button 
                  className="modal-close"
                  onClick={() => {
                    setShowDetails(false)
                    setSelectedClient(null)
                    setClientContacts([])
                  }}
                  style={{ color: 'black', fontSize: '24px', background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  ×
                </button>
              </div>
              <div style={{ padding: '20px' }}>
                <div className="detail-row">
                  <span className="detail-label">ID:</span>
                  <span className="detail-value">{selectedClient.id}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Nom:</span>
                  <span className="detail-value">{selectedClient.nom}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Pays SIGE:</span>
                  <span className="detail-value">{selectedClient.pays_sige || '-'}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Adresse Facturation:</span>
                  <span className="detail-value">{selectedClient.adresse_facturation || '-'}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Catégorie:</span>
                  <span className="detail-value">{selectedClient.categorie}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Statut:</span>
                  <span className="detail-value">
                    <span style={{
                      padding: '4px 8px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      backgroundColor: selectedClient.statut ? '#28a745' : '#dc3545',
                      color: 'white'
                    }}>
                      {selectedClient.statut ? 'Actif' : 'Inactif'}
                    </span>
                  </span>
                </div>
                
                {/* Section POC du client en tableau */}
                <div style={{ marginTop: '30px', borderTop: '1px solid #dee2e6', paddingTop: '20px' }}>
                  <h3 style={{ margin: '0 0 15px 0', fontSize: '16px', color: 'black', fontWeight: 'bold' }}>
                    Personnes de Contact (POC)
                  </h3>
                  {clientContacts.length > 0 ? (
                    <div style={{ overflowX: 'hidden' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #dee2e6', borderRadius: '4px', overflow: 'hidden' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f8f9fa' }}>
                            <th style={{ padding: '12px', textAlign: 'left', fontSize: '13px', fontWeight: 'bold', color: '#495057', borderBottom: '1px solid #dee2e6' }}>Nom complet</th>
                            <th style={{ padding: '12px', textAlign: 'left', fontSize: '13px', fontWeight: 'bold', color: '#495057', borderBottom: '1px solid #dee2e6' }}>Email</th>
                            <th style={{ padding: '12px', textAlign: 'left', fontSize: '13px', fontWeight: 'bold', color: '#495057', borderBottom: '1px solid #dee2e6' }}>Téléphone</th>
                            <th style={{ padding: '12px', textAlign: 'left', fontSize: '13px', fontWeight: 'bold', color: '#495057', borderBottom: '1px solid #dee2e6' }}>Fonction</th>
                          </tr>
                        </thead>
                        <tbody>
                          {clientContacts.map((contact: ContactPerson, index: number) => (
                            <tr key={index} style={{ backgroundColor: index % 2 === 0 ? '#ffffff' : '#f8f9fa' }}>
                              <td style={{ padding: '12px', borderBottom: '1px solid #dee2e6' }}>
                                <strong style={{ color: '#495057' }}>{contact.nom_complet}</strong>
                              </td>
                              <td style={{ padding: '12px', borderBottom: '1px solid #dee2e6' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <i className="fas fa-envelope" style={{ color: '#007bff' }}></i>
                                  {contact.email}
                                </div>
                              </td>
                              <td style={{ padding: '12px', borderBottom: '1px solid #dee2e6' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <i className="fas fa-phone" style={{ color: '#28a745' }}></i>
                                  {contact.contact || '-'}
                                </div>
                              </td>
                              <td style={{ padding: '12px', borderBottom: '1px solid #dee2e6' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <i className="fas fa-briefcase" style={{ color: '#ffc107' }}></i>
                                  {contact.fonction || '-'}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '20px', color: '#6c757d' }}>
                      <i className="fas fa-users" style={{ fontSize: '24px', marginBottom: '10px' }}></i>
                      <div>Aucune personne de contact enregistrée</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal de confirmation de suppression */}
        {deleteConfirm.show && (
          <div className="modal-overlay">
            <div className="modal-content">
              <div className="modal-header" style={{ backgroundColor: '#dc3545', color: 'white', padding: '20px' }}>
                <h3 style={{ margin: 0, fontSize: '18px' }}>⚠️ Confirmation de suppression</h3>
              </div>
              <div style={{ padding: '20px' }}>
                <p style={{ marginBottom: '15px', fontSize: '16px' }}>
                  Êtes-vous sûr de vouloir supprimer le client suivant ?
                </p>
                <div style={{
                  backgroundColor: '#f8f9fa',
                  padding: '15px',
                  borderRadius: '4px',
                  marginBottom: '15px'
                }}>
                  <strong>ID:</strong> {deleteConfirm.id}<br />
                  <strong>Nom:</strong> {deleteConfirm.name}
                </div>
                <p style={{ fontSize: '12px', color: '#666' }}>
                  Cette action est irréversible.
                </p>
              </div>
              <div style={{ padding: '15px 20px', borderTop: '1px solid #dee2e6', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  onClick={() => setDeleteConfirm({ show: false, id: '', name: '' })}
                  style={{
                    padding: '8px 16px',
                    border: '1px solid #6c757d',
                    borderRadius: '4px',
                    background: 'white',
                    color: '#6c757d',
                    cursor: 'pointer'
                  }}
                >
                  Annuler
                </button>
                <button
                  onClick={confirmDelete}
                  style={{
                    padding: '8px 16px',
                    border: 'none',
                    borderRadius: '4px',
                    background: '#dc3545',
                    color: 'white',
                    cursor: 'pointer'
                  }}
                >
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de gestion des catégories */}
        {showCategorieModal && (
          <div className="modal-overlay">
            <div className="modal-content" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
              <div className="modal-header" style={{ padding: '20px', borderBottom: '1px solid #dee2e6', background: 'white', position: 'sticky', top: '0', zIndex: '10' }}>
                <h2 style={{ margin: 0, fontSize: '18px', color: 'black', fontWeight: 'bold' }}>
                  Gérer les Catégories
                </h2>
                <button 
                  className="modal-close"
                  onClick={() => {
                    setShowCategorieModal(false)
                    handleCancelCategorie()
                  }}
                  style={{ color: 'black', fontSize: '24px', background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  ×
                </button>
              </div>
              <div style={{ padding: '20px', display: 'flex', gap: '20px' }}>
                {/* Liste des catégories à gauche */}
                <div style={{ flex: 1, borderRight: '1px solid #dee2e6', paddingRight: '20px' }}>
                  <h3 style={{ margin: '0 0 15px 0', fontSize: '16px', color: '#333', fontWeight: '600' }}>
                    Liste des catégories
                  </h3>
                  <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                    {categories.map((categorie) => (
                      <div key={categorie.id} style={{ 
                        padding: '12px', 
                        borderBottom: '1px solid #f8f9fa',
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center',
                        transition: 'background 0.2s ease'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8f9fa'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}
                      >
                        <span style={{ fontSize: '14px', color: '#333' }}>{categorie.nom}</span>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            onClick={() => handleEditCategorie(categorie)}
                            style={{
                              background: '#007bff',
                              border: 'none',
                              borderRadius: '4px',
                              padding: '4px 8px',
                              cursor: 'pointer',
                              color: 'white',
                              fontSize: '12px'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#0056b3'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#007bff'}
                          >
                            <i className="fas fa-edit"></i>
                          </button>
                          <button
                            onClick={() => handleDeleteCategorie(categorie.id, categorie.nom)}
                            style={{
                              background: '#dc3545',
                              border: 'none',
                              borderRadius: '4px',
                              padding: '4px 8px',
                              cursor: 'pointer',
                              color: 'white',
                              fontSize: '12px'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#c82333'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#dc3545'}
                          >
                            <i className="fas fa-trash"></i>
                          </button>
                        </div>
                      </div>
                    ))}
                    {categories.length === 0 && (
                      <div style={{ textAlign: 'center', padding: '40px', color: '#6c757d' }}>
                        <i className="fas fa-tags" style={{ fontSize: '24px', marginBottom: '10px' }}></i>
                        <div>Aucune catégorie enregistrée</div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Formulaire à droite */}
                <div style={{ flex: 1, paddingLeft: '20px' }}>
                  <h3 style={{ margin: '0 0 15px 0', fontSize: '16px', color: '#333', fontWeight: '600' }}>
                    {editingCategorieId ? 'Modifier la catégorie' : 'Ajouter une catégorie'}
                  </h3>
                  <form onSubmit={handleCategorieSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '14px', color: '#555', marginBottom: '8px', fontWeight: '500' }}>
                        Nom de la catégorie
                      </label>
                      <input
                        type="text"
                        value={categorieForm.nom}
                        onChange={(e) => setCategorieForm({ nom: e.target.value })}
                        placeholder="Entrez le nom de la catégorie"
                        style={{
                          width: '100%',
                          padding: '12px',
                          border: '2px solid #e9ecef',
                          borderRadius: '6px',
                          fontSize: '14px',
                          outline: 'none',
                          transition: 'all 0.3s ease'
                        }}
                        onFocus={(e) => {
                          e.currentTarget.style.borderColor = '#007bff'
                          e.currentTarget.style.boxShadow = '0 0 0 2px rgba(0,123,255,0.25)'
                        }}
                        onBlur={(e) => {
                          e.currentTarget.style.borderColor = '#e9ecef'
                          e.currentTarget.style.boxShadow = 'none'
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        onClick={handleCancelCategorie}
                        style={{
                          padding: '10px 20px',
                          border: '2px solid #6c757d',
                          borderRadius: '6px',
                          background: 'white',
                          color: '#6c757d',
                          fontSize: '14px',
                          cursor: 'pointer',
                          fontWeight: '500'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8f9fa'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        style={{
                          padding: '10px 20px',
                          border: 'none',
                          borderRadius: '6px',
                          background: 'linear-gradient(135deg, #007bff 0%, #0056b3 100%)',
                          color: 'white',
                          fontSize: '14px',
                          cursor: 'pointer',
                          fontWeight: '500'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'linear-gradient(135deg, #0056b3 0%, #004085 100%)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'linear-gradient(135deg, #007bff 0%, #0056b3 100%)'}
                      >
                        {editingCategorieId ? 'Mettre à jour' : 'Ajouter'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
      
      <style>{`
        .table-container {
          background: white;
          border-radius: 2px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          overflow: hidden;
          padding: 0 20px;
          margin-right: 20px;
        }
        
        .data-table {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
        }
        
        .data-table th {
          background: #f8f9fa;
          padding: 8px;
          text-align: left;
          font-weight: 600;
          color: #333;
          border-bottom: 2px solid #dee2e6;
          white-space: nowrap;
        }
        
        .data-table td {
          padding: 8px;
          border-bottom: 1px solid #dee2e6;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        
        .data-table tr:hover {
          background: #f8f9fa;
          transform: translateY(-1px);
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          transition: all 0.2s ease;
        }
        
        .data-table tr.selected {
          background: #e9ecef !important;
        }
        
        .status-badge {
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: 600;
          color: white;
        }
        
        /* Context menu */
        .context-menu {
          position: fixed;
          background: white;
          border: 1px solid #e9ecef;
          border-radius: 8px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.15);
          padding: 8px 0;
          z-index: 1001;
          min-width: 180px;
        }
        
        .context-menu-item {
          padding: 10px 16px;
          cursor: pointer;
          font-size: 14px;
          color: #333;
          transition: background 0.2s ease;
          display: flex;
          align-items: center;
          gap: 10px;
        }
        
        .context-menu-item:hover {
          background: #f8f9fa;
        }
        
        .context-menu-item i {
          width: 16px;
          text-align: center;
        }
                
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        .fade-in {
          animation: fadeIn 0.3s ease-in-out;
        }
      `}</style>
    </>
  )
}
